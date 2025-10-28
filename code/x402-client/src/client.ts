/**
 * X402 API Client Core Module
 */

import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios'
import { v4 as uuidv4 } from 'uuid'
import {
  ClientConfig,
  PaymentRequest,
  PaymentOffer,
  SignatureData,
  PaymentExecutionResult,
  VerifyResponse,
  SettlementResponse,
  Transaction,
  QueryOptions,
  PaginatedResponse,
  PaymentOptions,
  EventListener,
  ApiResponse
} from './types'
import { ErrorFactory, ErrorHandler } from './errors'
import { RetryExecutor, ExponentialBackoffRetry } from './retry'
import { SignatureManager, SignatureProviderFactory } from './signature'
import { NetworkManagerFactory } from './networks'

/**
 * X402 API客户端
 */
export class X402Client {
  private axios: AxiosInstance
  private config: ClientConfig
  private retryExecutor: RetryExecutor
  private eventListeners: EventListener = {}
  private signatureManager: SignatureManager | null = null
  private networkManager: any = null

  constructor(config: ClientConfig) {
    this.config = {
      timeout: 30000,
      retryAttempts: 3,
      retryDelay: 1000,
      defaultNetwork: 'Base Sepolia',
      defaultAsset: 'USDC',
      enableLogging: false,
      ...config
    }

    this.axios = this.createAxiosInstance()
    this.retryExecutor = new RetryExecutor(
      new ExponentialBackoffRetry({
        attempts: this.config.retryAttempts,
        delay: this.config.retryDelay
      })
    )
  }

  /**
   * 创建Axios实例
   */
  private createAxiosInstance(): AxiosInstance {
    const instance = axios.create({
      baseURL: this.config.apiUrl,
      timeout: this.config.timeout,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'X402-Client/1.0.0'
      }
    })

    // 请求拦截器
    instance.interceptors.request.use(
      (config) => {
        // 添加API密钥
        if (this.config.apiKey) {
          config.headers['Authorization'] = `Bearer ${this.config.apiKey}`
        }

        // 添加请求ID
        config.headers['X-Request-ID'] = uuidv4()

        // 记录请求
        if (this.config.enableLogging) {
          console.log(`[X402] ${config.method?.toUpperCase()} ${config.url}`)
        }

        return config
      },
      (error) => {
        ErrorHandler.logError(error, '请求拦截器错误')
        return Promise.reject(error)
      }
    )

    // 响应拦截器
    instance.interceptors.response.use(
      (response) => {
        // 记录响应
        if (this.config.enableLogging) {
          console.log(`[X402] Response: ${response.status} ${response.config.url}`)
        }

        return response
      },
      (error) => {
        // 处理HTTP错误
        const x402Error = ErrorFactory.fromHttpResponse(error.response || error)
        
        // 记录错误
        if (this.config.enableLogging) {
          ErrorHandler.logError(x402Error, 'API请求失败')
        }

        return Promise.reject(x402Error)
      }
    )

    return instance
  }

  /**
   * 设置签名管理器
   */
  setSignatureManager(manager: SignatureManager): void {
    this.signatureManager = manager
  }

  /**
   * 设置事件监听器
   */
  setEventListeners(listeners: EventListener): void {
    this.eventListeners = { ...this.eventListeners, ...listeners }
  }

  /**
   * 触发事件
   */
  private emit<K extends keyof EventListener>(event: K, ...args: Parameters<NonNullable<EventListener[K]>>): void {
    const listener = this.eventListeners[event]
    if (listener) {
      try {
        listener(...args as any)
      } catch (error) {
        ErrorHandler.logError(error, `事件监听器错误: ${String(event)}`)
      }
    }
  }

  /**
   * 创建支付
   */
  async createPayment(request: PaymentRequest): Promise<PaymentOffer> {
    try {
      const response = await this.retryExecutor.execute(async () => {
        return await this.axios.post('/payments', {
          ...request,
          metadata: {
            clientVersion: '1.0.0',
            timestamp: Date.now(),
            ...request.metadata
          }
        })
      })

      const paymentOffer: PaymentOffer = response.data.data
      
      this.emit('onPaymentCreated', paymentOffer)
      
      if (this.config.enableLogging) {
        console.log('[X402] 支付创建成功:', paymentOffer.transactionId)
      }

      return paymentOffer
    } catch (error) {
      throw ErrorFactory.configuration('创建支付失败', { error, request })
    }
  }

  /**
   * 签名支付
   */
  async signPayment(
    paymentOffer: PaymentOffer,
    fromAddress?: string,
    authorizationMode?: string,
    additionalData?: Record<string, any>
  ): Promise<SignatureData> {
    if (!this.signatureManager) {
      throw ErrorFactory.configuration('未设置签名管理器')
    }

    try {
      const signerAddress = fromAddress || await this.signatureManager.getSignerAddress()
      const authMode = authorizationMode as any || 'TransferWithAuthorization'
      
      const signatureData = await this.signatureManager.createGenericSignature(
        paymentOffer,
        signerAddress,
        authMode,
        additionalData
      )

      this.emit('onPaymentSigned', signatureData)

      if (this.config.enableLogging) {
        console.log('[X402] 支付签名成功:', signatureData.signature.substring(0, 16) + '...')
      }

      return signatureData
    } catch (error) {
      throw ErrorFactory.signature('支付签名失败', { error, paymentOffer })
    }
  }

  /**
   * 验证支付
   */
  async verifyPayment(
    transactionId: string,
    signatureData: SignatureData
  ): Promise<VerifyResponse> {
    try {
      const response = await this.retryExecutor.execute(async () => {
        return await this.axios.post('/payments/verify', {
          transactionId,
          signatureData,
          facilitatorUrl: this.config.facilitatorUrl
        })
      })

      const result: VerifyResponse = response.data

      this.emit('onPaymentVerified', result)

      if (this.config.enableLogging) {
        console.log('[X402] 支付验证结果:', result.success ? '成功' : '失败')
      }

      return result
    } catch (error) {
      throw ErrorFactory.verification('支付验证失败', { error, transactionId })
    }
  }

  /**
   * 处理支付（链上结算）
   */
  async processPayment(
    transactionId: string,
    facilitatorUrl?: string
  ): Promise<SettlementResponse> {
    try {
      const response = await this.retryExecutor.execute(async () => {
        return await this.axios.post('/payments/settle', {
          transactionId,
          facilitatorUrl: facilitatorUrl || this.config.facilitatorUrl
        })
      })

      const result: SettlementResponse = response.data

      this.emit('onPaymentSettled', result)

      if (this.config.enableLogging) {
        console.log('[X402] 支付结算结果:', result.success ? '成功' : '失败')
      }

      return result
    } catch (error) {
      throw ErrorFactory.configuration('支付处理失败', { error, transactionId })
    }
  }

  /**
   * 执行完整支付流程
   */
  async executePayment(
    request: PaymentRequest,
    options: PaymentOptions = {}
  ): Promise<PaymentExecutionResult> {
    try {
      // 步骤1: 创建支付
      const paymentOffer = await this.createPayment(request)

      // 步骤2: 签名支付
      const signatureData = await this.signPayment(
        paymentOffer,
        options.metadata?.fromAddress,
        options.metadata?.authorizationMode,
        options.metadata?.additionalData
      )

      // 步骤3: 验证支付
      if (!options.skipVerification) {
        const verifyResult = await this.verifyPayment(paymentOffer.transactionId, signatureData)
        if (!verifyResult.success) {
          throw ErrorFactory.verification('支付验证失败', { verifyResult })
        }
      }

      // 步骤4: 链上结算
      const settlementResult = await this.processPayment(
        paymentOffer.transactionId,
        options.facilitatorUrl
      )

      return {
        success: true,
        transaction: settlementResult.transaction,
        blockchainHash: settlementResult.blockchainHash,
        settlementTime: settlementResult.settlementTime,
        metadata: {
          paymentOffer,
          signatureData,
          ...options.metadata
        }
      }
    } catch (error) {
      this.emit('onError', error)
      
      return {
        success: false,
        error: error instanceof Error ? error.message : '支付执行失败',
        metadata: {
          originalRequest: request,
          ...options.metadata
        }
      }
    }
  }

  /**
   * 查询交易
   */
  async getTransaction(transactionId: string): Promise<Transaction> {
    try {
      const response = await this.axios.get(`/transactions/${transactionId}`)
      return response.data.data
    } catch (error) {
      throw ErrorFactory.configuration('查询交易失败', { error, transactionId })
    }
  }

  /**
   * 查询交易列表
   */
  async getTransactions(options: QueryOptions = {}): Promise<PaginatedResponse<Transaction>> {
    try {
      const params = new URLSearchParams()
      
      if (options.limit) params.append('limit', options.limit.toString())
      if (options.offset) params.append('offset', options.offset.toString())
      if (options.status) params.append('status', options.status.join(','))
      if (options.network) params.append('network', options.network)
      if (options.assetType) params.append('assetType', options.assetType)
      if (options.dateFrom) params.append('dateFrom', options.dateFrom.toISOString())
      if (options.dateTo) params.append('dateTo', options.dateTo.toISOString())

      const response = await this.axios.get(`/transactions?${params.toString()}`)
      return response.data
    } catch (error) {
      throw ErrorFactory.configuration('查询交易列表失败', { error, options })
    }
  }

  /**
   * 取消交易
   */
  async cancelTransaction(transactionId: string): Promise<ApiResponse> {
    try {
      const response = await this.axios.post(`/transactions/${transactionId}/cancel`)
      return response.data
    } catch (error) {
      throw ErrorFactory.configuration('取消交易失败', { error, transactionId })
    }
  }

  /**
   * 获取网络状态
   */
  async getNetworkStatus(network?: string): Promise<any> {
    try {
      const response = await this.axios.get('/networks/status', {
        params: { network: network || this.config.defaultNetwork }
      })
      return response.data
    } catch (error) {
      throw ErrorFactory.configuration('获取网络状态失败', { error, network })
    }
  }

  /**
   * 获取支持的网络列表
   */
  async getSupportedNetworks(): Promise<any[]> {
    try {
      const response = await this.axios.get('/networks')
      return response.data.data
    } catch (error) {
      throw ErrorFactory.configuration('获取支持的网络失败', { error })
    }
  }

  /**
   * 获取用户设置
   */
  async getUserSettings(userId?: string): Promise<any> {
    try {
      const response = await this.axios.get('/settings', {
        params: { userId }
      })
      return response.data.data
    } catch (error) {
      throw ErrorFactory.configuration('获取用户设置失败', { error, userId })
    }
  }

  /**
   * 更新用户设置
   */
  async updateUserSettings(settings: any): Promise<any> {
    try {
      const response = await this.axios.put('/settings', settings)
      return response.data.data
    } catch (error) {
      throw ErrorFactory.configuration('更新用户设置失败', { error, settings })
    }
  }

  /**
   * 订阅交易状态变化
   */
  subscribeToTransaction(
    transactionId: string,
    callback: (transaction: Transaction) => void
  ): () => void {
    // 这里应该实现WebSocket或Server-Sent Events订阅
    // 暂时返回空函数
    if (this.config.enableLogging) {
      console.log(`[X402] 订阅交易状态: ${transactionId}`)
    }

    return () => {
      if (this.config.enableLogging) {
        console.log(`[X402] 取消订阅交易: ${transactionId}`)
      }
    }
  }

  /**
   * 健康检查
   */
  async healthCheck(): Promise<boolean> {
    try {
      const response = await this.axios.get('/health')
      return response.status === 200
    } catch (error) {
      return false
    }
  }

  /**
   * 获取客户端配置
   */
  getConfig(): ClientConfig {
    return { ...this.config }
  }

  /**
   * 更新客户端配置
   */
  updateConfig(config: Partial<ClientConfig>): void {
    this.config = { ...this.config, ...config }
    
    // 重新创建Axios实例
    this.axios = this.createAxiosInstance()
  }

  /**
   * 销毁客户端
   */
  destroy(): void {
    // 清理资源
    this.axios = null as any
    this.signatureManager = null
    this.networkManager = null
    this.eventListeners = {}
  }
}

/**
 * X402客户端工厂
 */
export class X402ClientFactory {
  /**
   * 创建客户端
   */
  static create(config: ClientConfig): X402Client {
    return new X402Client(config)
  }

  /**
   * 从环境变量创建客户端
   */
  static createFromEnvironment(): X402Client {
    const config: ClientConfig = {
      apiUrl: process.env.X402_API_URL || 'http://localhost:3000/api',
      apiKey: process.env.X402_API_KEY,
      facilitatorUrl: process.env.X402_FACILITATOR_URL,
      defaultNetwork: process.env.X402_DEFAULT_NETWORK || 'Base Sepolia',
      defaultAsset: process.env.X402_DEFAULT_ASSET || 'USDC',
      enableLogging: process.env.X402_DEBUG === 'true'
    }

    return new X402Client(config)
  }

  /**
   * 创建带签名管理的客户端
   */
  static createWithSignature(
    config: ClientConfig,
    networkType: 'EVM' | 'SVM' | 'Polkadot',
    privateKey: string
  ): X402Client {
    const client = new X402Client(config)
    
    // 创建签名提供者
    const signatureProvider = SignatureProviderFactory.createFromPrivateKey(
      networkType,
      privateKey
    )
    
    // 创建签名管理器
    const signatureManager = new SignatureManager(signatureProvider, networkType)
    client.setSignatureManager(signatureManager)

    return client
  }
}