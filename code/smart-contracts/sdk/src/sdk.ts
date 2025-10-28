import { ApiPromise, WsProvider, Keyring } from '@polkadot/api';
import { ContractPromise } from '@polkadot/api-contract';
import { KeyringPair } from '@polkadot/keyring/types';
import { u8aToHex, hexToU8a, isHex } from '@polkadot/util';
import { cryptoWaitReady } from '@polkadot/util-crypto';
import EventEmitter from 'eventemitter3';
import { v4 as uuidv4 } from 'uuid';

import {
  NetworkConfig,
  ContractConfig,
  PaymentRequest,
  Payment,
  BalanceInfo,
  TransactionResult,
  EventData,
  SDKConfig,
  GasConfig,
  TransactionOptions,
  ContractCall,
  ContractQuery,
  ContractResponse,
  SDKState,
  ConnectionStatus
} from './types';

import {
  getNetworkConfig,
  getContractConfig,
  createSDKConfig,
  DEFAULT_GAS_CONFIG
} from './config';

import {
  X402SDKError,
  ErrorHandler,
  defaultErrorHandler,
  createNetworkError,
  createTimeoutError,
  createContractNotInitializedError,
  createAccountNotLoadedError,
  createTransactionError,
  createValidationError,
  ERROR_CODES
} from './errors';

import {
  EventManager,
  ContractEventListener,
  EventFilter,
  defaultEventManager
} from './events';

import {
  SDKMetricsManager,
  defaultMetricsManager,
  GasAnalyzer,
  defaultGasAnalyzer,
  NetworkMonitor,
  defaultNetworkMonitor,
  performanceMonitor
} from './metrics';

import {
  PluginManager,
  defaultPluginManager,
  registerBuiltInPlugins
} from './plugins';

import {
  Logger,
  defaultLogger,
  LoggerFactory,
  defaultLoggerFactory,
  performanceLogger,
  errorLogger
} from './logger';

/**
 * X402 智能合约交互SDK
 */
export class X402ContractSDK extends EventEmitter {
  private api: ApiPromise | null = null;
  private contract: ContractPromise | null = null;
  private keyring: Keyring;
  private currentAccount: KeyringPair | null = null;
  private networkConfig: NetworkConfig | null = null;
  private contractConfig: ContractConfig | null = null;
  private sdkConfig: SDKConfig;
  private gasConfig: GasConfig;
  private isConnected: boolean = false;
  private isInitialized: boolean = false;
  private connectionStatus: ConnectionStatus;
  
  // 管理器
  private errorHandler: ErrorHandler;
  private eventManager: EventManager;
  private metricsManager: SDKMetricsManager;
  private gasAnalyzer: GasAnalyzer;
  private networkMonitor: NetworkMonitor;
  private pluginManager: PluginManager;
  private logger: Logger;

  // 状态
  private state: SDKState;
  private eventSubscriptions: Map<string, any> = new Map();
  private transactionQueue: Map<string, Promise<any>> = new Map();

  constructor(
    networkConfig?: Partial<NetworkConfig>,
    contractConfig?: Partial<ContractConfig>,
    sdkConfig?: Partial<SDKConfig>,
    options: {
      errorHandler?: ErrorHandler;
      eventManager?: EventManager;
      metricsManager?: SDKMetricsManager;
      gasAnalyzer?: GasAnalyzer;
      networkMonitor?: NetworkMonitor;
      pluginManager?: PluginManager;
      logger?: Logger;
    } = {}
  ) {
    super();
    
    // 初始化配置
    this.sdkConfig = createSDKConfig(sdkConfig);
    this.gasConfig = DEFAULT_GAS_CONFIG;
    
    // 初始化管理器
    this.errorHandler = options.errorHandler || defaultErrorHandler;
    this.eventManager = options.eventManager || defaultEventManager;
    this.metricsManager = options.metricsManager || defaultMetricsManager;
    this.gasAnalyzer = options.gasAnalyzer || defaultGasAnalyzer;
    this.networkMonitor = options.networkMonitor || defaultNetworkMonitor;
    this.pluginManager = options.pluginManager || defaultPluginManager;
    this.logger = options.logger || defaultLogger;
    
    // 初始化Keyring
    this.keyring = new Keyring({ type: 'sr25519' });
    
    // 初始化状态
    this.state = {
      initialized: false,
      connected: false,
      currentAccount: null,
      networkConfig: null,
      contractConfig: null,
      lastBlockNumber: 0,
      connectionStatus: {
        connected: false,
        connecting: false,
        disconnected: true,
        reconnectAttempts: 0
      }
    };
    
    this.connectionStatus = this.state.connectionStatus;
    
    // 注册内置插件
    registerBuiltInPlugins();
  }

  /**
   * 初始化SDK
   */
  @performanceLogger(defaultLogger, 'SDK初始化')
  @errorLogger(defaultLogger)
  async initialize(): Promise<void> {
    try {
      this.logger.info('开始初始化X402合约SDK');
      
      // 初始化加密库
      await cryptoWaitReady();
      
      // 加载网络配置
      this.networkConfig = getNetworkConfig(this.sdkConfig.network);
      this.state.networkConfig = this.networkConfig;
      
      // 加载合约配置
      this.contractConfig = getContractConfig(this.sdkConfig.contract);
      this.state.contractConfig = this.contractConfig;
      
      // 连接网络
      await this.connectToNetwork();
      
      // 创建合约实例
      await this.createContractInstance();
      
      // 初始化插件
      await this.pluginManager.initializePlugins(this);
      
      // 启动事件监听
      this.startEventListening();
      
      // 更新状态
      this.state.initialized = true;
      this.isInitialized = true;
      
      this.logger.info('X402合约SDK初始化完成');
      this.emit('initialized');
      
    } catch (error) {
      const sdkError = this.errorHandler.handle(error as Error);
      this.logger.error('SDK初始化失败', { error: sdkError });
      throw sdkError;
    }
  }

  /**
   * 连接网络
   */
  @performanceLogger(defaultLogger, '网络连接')
  private async connectToNetwork(): Promise<void> {
    try {
      this.updateConnectionStatus({ connecting: true });
      
      const provider = new WsProvider(this.networkConfig!.rpcUrl);
      this.api = await ApiPromise.create({ 
        provider,
        timeout: this.sdkConfig.timeout
      });
      
      // 等待连接就绪
      await this.api.isReady;
      
      this.isConnected = true;
      this.updateConnectionStatus({ 
        connected: true, 
        connecting: false, 
        disconnected: false 
      });
      
      this.logger.info(`成功连接到网络: ${this.networkConfig!.name}`);
      
    } catch (error) {
      this.updateConnectionStatus({ 
        connected: false, 
        connecting: false, 
        disconnected: true,
        error: error instanceof Error ? error.message : String(error)
      });
      
      throw createNetworkError(`连接网络失败: ${error}`);
    }
  }

  /**
   * 创建合约实例
   */
  private async createContractInstance(): Promise<void> {
    if (!this.api) {
      throw createContractNotInitializedError();
    }
    
    this.contract = new ContractPromise(
      this.api,
      this.contractConfig!.abi,
      this.contractConfig!.address
    );
    
    this.logger.info('合约实例创建完成');
  }

  /**
   * 加载账户
   */
  @performanceLogger(defaultLogger, '账户加载')
  @errorLogger(defaultLogger)
  async loadAccount(
    mnemonicOrPrivateKey: string, 
    type: 'mnemonic' | 'privateKey' = 'mnemonic'
  ): Promise<void> {
    try {
      if (!this.isInitialized) {
        throw new X402SDKError(
          ERROR_CODES.CONTRACT_NOT_INITIALIZED,
          'SDK未初始化，请先调用initialize()'
        );
      }
      
      if (type === 'mnemonic') {
        this.currentAccount = this.keyring.addFromMnemonic(mnemonicOrPrivateKey);
      } else {
        this.currentAccount = this.keyring.addFromSeed(hexToU8a(mnemonicOrPrivateKey));
      }
      
      this.state.currentAccount = this.currentAccount;
      
      this.logger.info('账户加载成功', { 
        address: this.currentAccount.address,
        type 
      });
      
      this.emit('accountLoaded', {
        address: this.currentAccount.address,
        publicKey: u8aToHex(this.currentAccount.publicKey)
      });
      
      // 获取账户余额
      await this.updateAccountBalance();
      
    } catch (error) {
      const sdkError = this.errorHandler.handle(error as Error);
      this.logger.error('账户加载失败', { error: sdkError });
      throw sdkError;
    }
  }

  /**
   * 更新账户余额
   */
  private async updateAccountBalance(): Promise<void> {
    if (!this.currentAccount || !this.api) return;
    
    try {
      const balance = await this.getBalance();
      this.emit('balanceUpdated', balance);
    } catch (error) {
      this.logger.warn('更新账户余额失败', { error });
    }
  }

  /**
   * 获取账户余额
   */
  @performanceLogger(defaultLogger, '获取余额')
  async getBalance(accountAddress?: string): Promise<BalanceInfo> {
    return this.errorHandler.getRetryManager().execute(async () => {
      if (!this.api) {
        throw createContractNotInitializedError();
      }
      
      const address = accountAddress || this.currentAccount?.address;
      if (!address) {
        throw createAccountNotLoadedError();
      }
      
      const balance = await this.api.query.system.account(address);
      const freeBalance = balance.data.free.toString();
      const reservedBalance = balance.data.reserved.toString();
      const availableBalance = (BigInt(freeBalance) - BigInt(balance.data.frozen.toString())).toString();
      
      return {
        account: address,
        balance: (BigInt(freeBalance) + BigInt(reservedBalance)).toString(),
        freeBalance,
        reservedBalance,
        availableBalance
      };
    });
  }

  /**
   * 执行合约调用
   */
  @performanceLogger(defaultLogger, '合约调用')
  async callContract(call: ContractCall): Promise<ContractResponse> {
    const startTime = Date.now();
    
    try {
      if (!this.contract || !this.currentAccount) {
        throw createContractNotInitializedError();
      }
      
      // 执行前置钩子
      const processedCall = await this.pluginManager.executeBeforeTransactionHooks(call);
      
      // 验证调用参数
      this.validateContractCall(processedCall);
      
      // 获取Gas限制
      const gasLimit = this.estimateGas(processedCall.method, processedCall.options);
      
      // 执行交易
      const result = await this.executeTransaction(processedCall, gasLimit);
      
      // 记录性能指标
      this.metricsManager.recordTransactionEnd(
        startTime,
        processedCall.method,
        result.status === 'success' || result.status === 'finalized',
        undefined,
        result.error
      );
      
      // 执行后置钩子
      await this.pluginManager.executeAfterTransactionHooks(result);
      
      return {
        result: result,
        success: result.status === 'success' || result.status === 'finalized',
        error: result.error
      };
      
    } catch (error) {
      const sdkError = this.errorHandler.handle(error as Error);
      
      // 记录性能指标
      this.metricsManager.recordTransactionEnd(
        startTime,
        call.method,
        false,
        undefined,
        sdkError.message
      );
      
      // 执行错误钩子
      await this.pluginManager.executeErrorHooks(sdkError);
      
      throw sdkError;
    }
  }

  /**
   * 执行查询
   */
  @performanceLogger(defaultLogger, '合约查询')
  async queryContract(query: ContractQuery): Promise<ContractResponse> {
    try {
      if (!this.contract) {
        throw createContractNotInitializedError();
      }
      
      // 验证查询参数
      this.validateContractQuery(query);
      
      // 执行查询
      const method = (this.contract.query as any)[query.method];
      if (!method) {
        throw new X402SDKError(
          ERROR_CODES.CONTRACT_QUERY_FAILED,
          `合约方法不存在: ${query.method}`
        );
      }
      
      const result = await method(
        this.currentAccount?.address || '',
        {},
        this.contractConfig!.address,
        ...query.args
      );
      
      if (result.result.isOk && result.output) {
        return {
          result: result.output,
          success: true,
          output: result.output
        };
      } else {
        throw new X402SDKError(
          ERROR_CODES.CONTRACT_QUERY_FAILED,
          `查询失败: ${result.result.asErr?.toString() || '未知错误'}`
        );
      }
      
    } catch (error) {
      const sdkError = this.errorHandler.handle(error as Error);
      throw sdkError;
    }
  }

  /**
   * 创建支付
   */
  @performanceLogger(defaultLogger, '创建支付')
  async createPayment(paymentRequest: PaymentRequest): Promise<string> {
    try {
      this.validatePaymentRequest(paymentRequest);
      
      const call: ContractCall = {
        method: 'createPayment',
        args: [
          paymentRequest.recipient,
          paymentRequest.amount,
          paymentRequest.expiry,
          paymentRequest.description,
          paymentRequest.paymentType || 'Regular',
          paymentRequest.metadata || ''
        ],
        options: {
          gasLimit: this.gasConfig.createPayment
        }
      };
      
      const response = await this.callContract(call);
      
      if (response.success && response.result) {
        const paymentId = response.result.toString();
        
        this.emit('paymentCreated', {
          paymentId,
          recipient: paymentRequest.recipient,
          amount: paymentRequest.amount,
          description: paymentRequest.description,
          paymentType: paymentRequest.paymentType
        });
        
        return paymentId;
      } else {
        throw new X402SDKError(
          ERROR_CODES.CONTRACT_CALL_FAILED,
          `创建支付失败: ${response.error}`
        );
      }
      
    } catch (error) {
      const sdkError = this.errorHandler.handle(error as Error);
      this.logger.error('创建支付失败', { error: sdkError });
      throw sdkError;
    }
  }

  /**
   * 执行支付
   */
  @performanceLogger(defaultLogger, '执行支付')
  async executePayment(paymentId: string): Promise<TransactionResult> {
    try {
      this.validatePaymentId(paymentId);
      
      const call: ContractCall = {
        method: 'executePayment',
        args: [paymentId],
        options: {
          gasLimit: this.gasConfig.executePayment
        }
      };
      
      const response = await this.callContract(call);
      
      if (response.success && response.result) {
        const result = response.result as TransactionResult;
        
        this.emit('paymentExecuted', {
          paymentId,
          ...result
        });
        
        return result;
      } else {
        throw new X402SDKError(
          ERROR_CODES.TRANSACTION_FAILED,
          `执行支付失败: ${response.error}`
        );
      }
      
    } catch (error) {
      const sdkError = this.errorHandler.handle(error as Error);
      this.logger.error('执行支付失败', { error: sdkError, paymentId });
      throw sdkError;
    }
  }

  /**
   * 取消支付
   */
  @performanceLogger(defaultLogger, '取消支付')
  async cancelPayment(paymentId: string): Promise<TransactionResult> {
    try {
      this.validatePaymentId(paymentId);
      
      const call: ContractCall = {
        method: 'cancelPayment',
        args: [paymentId],
        options: {
          gasLimit: this.gasConfig.cancelPayment
        }
      };
      
      const response = await this.callContract(call);
      
      if (response.success && response.result) {
        const result = response.result as TransactionResult;
        
        this.emit('paymentCancelled', {
          paymentId,
          ...result
        });
        
        return result;
      } else {
        throw new X402SDKError(
          ERROR_CODES.TRANSACTION_FAILED,
          `取消支付失败: ${response.error}`
        );
      }
      
    } catch (error) {
      const sdkError = this.errorHandler.handle(error as Error);
      this.logger.error('取消支付失败', { error: sdkError, paymentId });
      throw sdkError;
    }
  }

  /**
   * 获取支付信息
   */
  @performanceLogger(defaultLogger, '获取支付信息')
  async getPayment(paymentId: string): Promise<Payment | null> {
    try {
      this.validatePaymentId(paymentId);
      
      const query: ContractQuery = {
        method: 'getPayment',
        args: [paymentId]
      };
      
      const response = await this.queryContract(query);
      
      if (response.success && response.output) {
        return JSON.parse(response.output.toString());
      }
      
      return null;
      
    } catch (error) {
      const sdkError = this.errorHandler.handle(error as Error);
      this.logger.error('获取支付信息失败', { error: sdkError, paymentId });
      throw sdkError;
    }
  }

  /**
   * 充值余额
   */
  @performanceLogger(defaultLogger, '充值余额')
  async deposit(amount: string): Promise<TransactionResult> {
    try {
      this.validateAmount(amount);
      
      const call: ContractCall = {
        method: 'deposit',
        args: [amount],
        options: {
          gasLimit: this.gasConfig.deposit,
          value: amount
        }
      };
      
      const response = await this.callContract(call);
      
      if (response.success && response.result) {
        const result = response.result as TransactionResult;
        
        this.emit('depositCompleted', {
          amount,
          ...result
        });
        
        return result;
      } else {
        throw new X402SDKError(
          ERROR_CODES.TRANSACTION_FAILED,
          `充值失败: ${response.error}`
        );
      }
      
    } catch (error) {
      const sdkError = this.errorHandler.handle(error as Error);
      this.logger.error('充值失败', { error: sdkError, amount });
      throw sdkError;
    }
  }

  /**
   * 提现余额
   */
  @performanceLogger(defaultLogger, '提现余额')
  async withdraw(amount: string): Promise<TransactionResult> {
    try {
      this.validateAmount(amount);
      
      const call: ContractCall = {
        method: 'withdraw',
        args: [amount],
        options: {
          gasLimit: this.gasConfig.withdraw
        }
      };
      
      const response = await this.callContract(call);
      
      if (response.success && response.result) {
        const result = response.result as TransactionResult;
        
        this.emit('withdrawCompleted', {
          amount,
          ...result
        });
        
        return result;
      } else {
        throw new X402SDKError(
          ERROR_CODES.TRANSACTION_FAILED,
          `提现失败: ${response.error}`
        );
      }
      
    } catch (error) {
      const sdkError = this.errorHandler.handle(error as Error);
      this.logger.error('提现失败', { error: sdkError, amount });
      throw sdkError;
    }
  }

  /**
   * 获取合约信息
   */
  @performanceLogger(defaultLogger, '获取合约信息')
  async getContractInfo(): Promise<any> {
    try {
      const query: ContractQuery = {
        method: 'getContractInfo',
        args: []
      };
      
      const response = await this.queryContract(query);
      
      if (response.success && response.output) {
        return JSON.parse(response.output.toString());
      }
      
      throw new X402SDKError(
        ERROR_CODES.CONTRACT_QUERY_FAILED,
        '获取合约信息失败'
      );
      
    } catch (error) {
      const sdkError = this.errorHandler.handle(error as Error);
      this.logger.error('获取合约信息失败', { error: sdkError });
      throw sdkError;
    }
  }

  /**
   * 估算Gas使用量
   */
  private estimateGas(method: string, options?: TransactionOptions): { refTime: number; proofSize: number } {
    const gasConfig = (this.gasConfig as any)[method];
    if (!gasConfig) {
      // 默认Gas配置
      return {
        refTime: 1000000000,
        proofSize: 200000
      };
    }
    
    const multiplier = this.sdkConfig.gasLimitMultiplier;
    return {
      refTime: Math.ceil(gasConfig.refTime * multiplier),
      proofSize: Math.ceil(gasConfig.proofSize * multiplier)
    };
  }

  /**
   * 执行交易
   */
  private async executeTransaction(call: ContractCall, gasLimit: { refTime: number; proofSize: number }): Promise<TransactionResult> {
    return new Promise((resolve, reject) => {
      if (!this.contract || !this.currentAccount) {
        reject(createContractNotInitializedError());
        return;
      }
      
      const method = (this.contract.tx as any)[call.method];
      if (!method) {
        reject(new X402SDKError(
          ERROR_CODES.CONTRACT_CALL_FAILED,
          `合约方法不存在: ${call.method}`
        ));
        return;
      }
      
      const tx = method({ 
        gasLimit: this.api!.registry.createType('Weight', gasLimit),
        value: call.value ? this.api!.registry.createType('Balance', call.value) : undefined
      });
      
      const timeout = setTimeout(() => {
        reject(createTimeoutError(`交易执行超时: ${call.method}`, this.sdkConfig.transactionTimeout));
      }, this.sdkConfig.transactionTimeout);
      
      tx.signAndSend(this.currentAccount, (result: any) => {
        clearTimeout(timeout);
        
        if (result.status.isInBlock || result.status.isFinalized) {
          const transactionResult: TransactionResult = {
            hash: result.txHash.toString(),
            status: result.status.isFinalized ? 'finalized' : 'pending',
            blockNumber: result.blockNumber?.toNumber(),
            timestamp: Date.now()
          };
          
          if (result.status.isFinalized) {
            resolve(transactionResult);
          } else {
            // 等待最终确认
            this.waitForFinalization(transactionResult.hash)
              .then(resolve)
              .catch(reject);
          }
        } else if (result.status.isDropped || result.status.isInvalid) {
          reject(createTransactionError(`交易被拒绝: ${result.status.toString()}`));
        }
      }).catch(reject);
    });
  }

  /**
   * 等待交易最终确认
   */
  private async waitForFinalization(txHash: string, timeoutMs: number = 60000): Promise<TransactionResult> {
    const startTime = Date.now();
    
    while (Date.now() - startTime < timeoutMs) {
      try {
        const result = await this.verifyTransaction(txHash);
        if (result.status === 'finalized') {
          return result;
        }
        
        // 等待1秒后重试
        await new Promise(resolve => setTimeout(resolve, 1000));
      } catch (error) {
        // 忽略验证错误，继续等待
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
    
    throw createTimeoutError(`交易最终确认超时: ${txHash}`, timeoutMs);
  }

  /**
   * 验证交易状态
   */
  @performanceLogger(defaultLogger, '验证交易')
  async verifyTransaction(hash: string): Promise<TransactionResult> {
    try {
      if (!this.api) {
        throw createContractNotInitializedError();
      }
      
      const txHash = isHex(hash) ? hash : `0x${hash}`;
      
      try {
        const txInfo = await this.api.rpc.chain.getTransaction(txHash);
        
        if (txInfo) {
          const blockHash = txInfo.blockHash;
          const block = await this.api.rpc.chain.getBlock(blockHash);
          const blockNumber = block.block.header.number.toNumber();
          
          return {
            hash,
            status: 'finalized',
            blockNumber,
            blockHash: blockHash.toString(),
            timestamp: Date.now()
          };
        }
      } catch (error) {
        // 交易可能还在内存池中
        return {
          hash,
          status: 'pending',
          timestamp: Date.now()
        };
      }
      
      return {
        hash,
        status: 'pending',
        timestamp: Date.now()
      };
      
    } catch (error) {
      return {
        hash,
        status: 'error',
        error: error instanceof Error ? error.message : String(error),
        timestamp: Date.now()
      };
    }
  }

  /**
   * 启动事件监听
   */
  private startEventListening(): void {
    if (this.sdkConfig.enableLogging) {
      this.eventManager.startPolling(this.sdkConfig.eventPollingInterval);
    }
  }

  /**
   * 订阅事件
   */
  subscribeToEvents(eventName: string, callback: (event: EventData) => void): string {
    return this.eventManager.subscribe(eventName, callback);
  }

  /**
   * 取消事件订阅
   */
  unsubscribeFromEvents(subscriptionId: string): boolean {
    return this.eventManager.unsubscribe(subscriptionId);
  }

  /**
   * 验证支付请求
   */
  private validatePaymentRequest(request: PaymentRequest): void {
    if (!request.recipient || typeof request.recipient !== 'string') {
      throw createValidationError('收款地址无效');
    }
    
    if (!request.amount || isNaN(Number(request.amount)) || Number(request.amount) <= 0) {
      throw createValidationError('支付金额无效');
    }
    
    if (!request.expiry || typeof request.expiry !== 'number' || request.expiry <= 0) {
      throw createValidationError('过期时间无效');
    }
    
    if (!request.description || typeof request.description !== 'string') {
      throw createValidationError('描述信息无效');
    }
  }

  /**
   * 验证支付ID
   */
  private validatePaymentId(paymentId: string): void {
    if (!paymentId || typeof paymentId !== 'string') {
      throw createValidationError('支付ID无效');
    }
  }

  /**
   * 验证金额
   */
  private validateAmount(amount: string): void {
    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
      throw createValidationError('金额无效');
    }
  }

  /**
   * 验证合约调用
   */
  private validateContractCall(call: ContractCall): void {
    if (!call.method || typeof call.method !== 'string') {
      throw createValidationError('方法名无效');
    }
    
    if (!Array.isArray(call.args)) {
      throw createValidationError('参数必须是数组');
    }
  }

  /**
   * 验证合约查询
   */
  private validateContractQuery(query: ContractQuery): void {
    if (!query.method || typeof query.method !== 'string') {
      throw createValidationError('查询方法名无效');
    }
    
    if (!Array.isArray(query.args)) {
      throw createValidationError('查询参数必须是数组');
    }
  }

  /**
   * 更新连接状态
   */
  private updateConnectionStatus(status: Partial<ConnectionStatus>): void {
    this.connectionStatus = { ...this.connectionStatus, ...status };
    this.state.connectionStatus = this.connectionStatus;
    this.emit('connectionStatusChanged', this.connectionStatus);
  }

  /**
   * 断开连接
   */
  @errorLogger(defaultLogger)
  disconnect(): void {
    this.logger.info('断开SDK连接');
    
    // 停止事件监听
    this.eventManager.stopPolling();
    this.eventManager.unsubscribeAll();
    
    // 断开网络连接
    if (this.api) {
      this.api.disconnect();
      this.api = null;
    }
    
    // 销毁插件
    this.pluginManager.destroyPlugins();
    
    // 更新状态
    this.contract = null;
    this.isConnected = false;
    this.isInitialized = false;
    this.state.initialized = false;
    this.state.connected = false;
    
    this.updateConnectionStatus({
      connected: false,
      connecting: false,
      disconnected: true
    });
    
    this.emit('disconnected');
    this.logger.info('SDK连接已断开');
  }

  /**
   * 获取当前账户
   */
  getCurrentAccount(): KeyringPair | null {
    return this.currentAccount;
  }

  /**
   * 获取网络配置
   */
  getNetworkConfig(): NetworkConfig | null {
    return this.networkConfig;
  }

  /**
   * 获取合约配置
   */
  getContractConfig(): ContractConfig | null {
    return this.contractConfig;
  }

  /**
   * 获取SDK配置
   */
  getSDKConfig(): SDKConfig {
    return { ...this.sdkConfig };
  }

  /**
   * 获取SDK状态
   */
  getState(): SDKState {
    return { ...this.state };
  }

  /**
   * 检查连接状态
   */
  isConnectedToNetwork(): boolean {
    return this.isConnected;
  }

  /**
   * 检查初始化状态
   */
  isInitialized(): boolean {
    return this.isInitialized;
  }

  /**
   * 获取性能指标
   */
  getMetrics() {
    return {
      sdk: this.metricsManager.getSDKMetrics(),
      performance: this.metricsManager.getPerformanceStats(),
      gas: this.gasAnalyzer.getAllGasStats(),
      network: this.networkMonitor.getNetworkStatus()
    };
  }

  /**
   * 获取事件管理器
   */
  getEventManager(): EventManager {
    return this.eventManager;
  }

  /**
   * 获取错误处理器
   */
  getErrorHandler(): ErrorHandler {
    return this.errorHandler;
  }

  /**
   * 获取插件管理器
   */
  getPluginManager(): PluginManager {
    return this.pluginManager;
  }

  /**
   * 获取日志器
   */
  getLogger(): Logger {
    return this.logger;
  }

  /**
   * 生成唯一ID
   */
  static generateId(): string {
    return uuidv4();
  }

  /**
   * 销毁SDK
   */
  destroy(): void {
    this.disconnect();
    this.eventManager.destroy();
    this.logger.destroy();
  }
}

export default X402ContractSDK;