import { ApiPromise, WsProvider, Keyring } from '@polkadot/api';
import { ContractPromise } from '@polkadot/api-contract';
import { KeyringPair } from '@polkadot/keyring/types';
import { u8aToHex, hexToU8a, isHex } from '@polkadot/util';
import { cryptoWaitReady } from '@polkadot/util-crypto';
import EventEmitter from 'eventemitter3';
import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';

// 类型定义
export interface NetworkConfig {
  name: string;
  rpcUrl: string;
  chainId?: number;
  decimals?: number;
  symbol?: string;
}

export interface ContractConfig {
  address: string;
  abi: any;
  network: string;
}

export interface PaymentRequest {
  recipient: string;
  amount: string;
  expiry: number;
  description: string;
  paymentType?: 'Regular' | 'Subscription' | 'Installment' | 'Escrow';
  metadata?: string;
}

export interface Payment {
  paymentId: string;
  payer: string;
  recipient: string;
  amount: string;
  paidAmount: string;
  timestamp: number;
  status: 'Pending' | 'Completed' | 'Cancelled' | 'Expired' | 'Partial' | 'Refunding';
  expiry: number;
  description: string;
  paymentType: string;
  metadata: string;
  fee: string;
}

export interface ContractInfo {
  version: number;
  admin: string;
  paused: boolean;
  paymentCount: number;
  feeRate: number;
  totalVolume: string;
  totalFees: string;
}

export interface BalanceInfo {
  account: string;
  balance: string;
}

export interface TransactionResult {
  hash: string;
  status: 'pending' | 'success' | 'error';
  blockNumber?: number;
  error?: string;
}

export interface EventData {
  type: string;
  data: any;
  blockNumber: number;
  timestamp: number;
}

export class X402PaymentSDK extends EventEmitter {
  private api: ApiPromise | null = null;
  private contract: ContractPromise | null = null;
  private keyring: Keyring;
  private currentAccount: KeyringPair | null = null;
  private networkConfig: NetworkConfig;
  private contractConfig: ContractConfig;
  private isConnected: boolean = false;
  private eventSubscriptions: Map<string, any> = new Map();

  constructor(networkConfig: NetworkConfig, contractConfig: ContractConfig) {
    super();
    this.networkConfig = networkConfig;
    this.contractConfig = contractConfig;
    this.keyring = new Keyring({ type: 'sr25519' });
  }

  /**
   * 初始化SDK
   */
  async initialize(): Promise<void> {
    try {
      // 初始化加密库
      await cryptoWaitReady();

      // 连接网络
      const provider = new WsProvider(this.networkConfig.rpcUrl);
      this.api = await ApiPromise.create({ provider });

      // 创建合约实例
      this.contract = new ContractPromise(
        this.api,
        this.contractConfig.abi,
        this.contractConfig.address
      );

      this.isConnected = true;
      this.emit('connected', { network: this.networkConfig.name });

    } catch (error) {
      this.emit('error', { type: 'initialization', error });
      throw new Error(`SDK初始化失败: ${error}`);
    }
  }

  /**
   * 加载账户
   */
  async loadAccount(mnemonicOrPrivateKey: string, type: 'mnemonic' | 'privateKey' = 'mnemonic'): Promise<void> {
    try {
      if (!this.isConnected) {
        throw new Error('SDK未初始化，请先调用initialize()');
      }

      if (type === 'mnemonic') {
        this.currentAccount = this.keyring.addFromMnemonic(mnemonicOrPrivateKey);
      } else {
        this.currentAccount = this.keyring.addFromSeed(hexToU8a(mnemonicOrPrivateKey));
      }

      this.emit('accountLoaded', { 
        address: this.currentAccount.address,
        publicKey: u8aToHex(this.currentAccount.publicKey)
      });

    } catch (error) {
      this.emit('error', { type: 'account_loading', error });
      throw new Error(`账户加载失败: ${error}`);
    }
  }

  /**
   * 获取账户余额
   */
  async getBalance(accountAddress?: string): Promise<BalanceInfo> {
    try {
      if (!this.api) {
        throw new Error('API未初始化');
      }

      const address = accountAddress || (this.currentAccount?.address || '');
      
      if (!address) {
        throw new Error('未指定账户地址');
      }

      const balance = await this.api.query.system.account(address);
      
      return {
        account: address,
        balance: balance.data.free.toString()
      };

    } catch (error) {
      this.emit('error', { type: 'balance_query', error });
      throw new Error(`获取余额失败: ${error}`);
    }
  }

  /**
   * 获取合约余额
   */
  async getContractBalance(): Promise<string> {
    try {
      if (!this.contract) {
        throw new Error('合约未初始化');
      }

      const { result, output } = await this.contract.query.getBalance(
        this.currentAccount?.address || '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        {},
        this.contractConfig.address
      );

      if (result.isOk && output) {
        return output.toString();
      }

      throw new Error('查询合约余额失败');

    } catch (error) {
      this.emit('error', { type: 'contract_balance_query', error });
      throw new Error(`获取合约余额失败: ${error}`);
    }
  }

  /**
   * 创建支付
   */
  async createPayment(paymentRequest: PaymentRequest): Promise<string> {
    try {
      if (!this.contract || !this.currentAccount) {
        throw new Error('合约或账户未初始化');
      }

      const { recipient, amount, expiry, description, paymentType = 'Regular', metadata = '' } = paymentRequest;

      // 转换支付类型
      const paymentTypeEnum = this.getPaymentTypeEnum(paymentType);

      const { result, output } = await this.contract.query.createPayment(
        this.currentAccount.address,
        {},
        this.contractConfig.address,
        recipient,
        amount,
        expiry,
        description,
        paymentTypeEnum,
        metadata
      );

      if (result.isOk && output) {
        const paymentId = output.toString();
        
        this.emit('paymentCreated', {
          paymentId,
          recipient,
          amount,
          description,
          paymentType
        });

        return paymentId;
      }

      throw new Error('创建支付失败');

    } catch (error) {
      this.emit('error', { type: 'payment_creation', error });
      throw new Error(`创建支付失败: ${error}`);
    }
  }

  /**
   * 批量创建支付
   */
  async createBatchPayments(payments: PaymentRequest[]): Promise<string[]> {
    try {
      if (!this.contract || !this.currentAccount) {
        throw new Error('合约或账户未初始化');
      }

      // 转换支付请求格式
      const batchPayments = payments.map(payment => ({
        recipient: payment.recipient,
        amount: payment.amount,
        description: payment.description
      }));

      const { result, output } = await this.contract.query.createBatchPayments(
        this.currentAccount.address,
        {},
        this.contractConfig.address,
        batchPayments
      );

      if (result.isOk && output) {
        const paymentIds = JSON.parse(output.toString());
        
        this.emit('batchPaymentCreated', {
          paymentIds,
          count: payments.length,
          totalAmount: payments.reduce((sum, p) => sum + BigInt(p.amount), 0n).toString()
        });

        return paymentIds;
      }

      throw new Error('批量创建支付失败');

    } catch (error) {
      this.emit('error', { type: 'batch_payment_creation', error });
      throw new Error(`批量创建支付失败: ${error}`);
    }
  }

  /**
   * 执行支付
   */
  async executePayment(paymentId: string): Promise<TransactionResult> {
    try {
      if (!this.contract || !this.currentAccount) {
        throw new Error('合约或账户未初始化');
      }

      const gasLimit = this.api?.registry.createType('Weight', {
        refTime: 1000000000,
        proofSize: 200000
      });

      const { result } = await this.contract.tx
        .executePayment({ gasLimit })
        .signAndSend(this.currentAccount, (result) => {
          if (result.status.isInBlock || result.status.isFinalized) {
            const transactionResult: TransactionResult = {
              hash: result.txHash.toString(),
              status: result.status.isFinalized ? 'success' : 'pending',
              blockNumber: result.blockNumber?.toNumber()
            };

            this.emit('paymentExecuted', { paymentId, ...transactionResult });
          }
        });

      return {
        hash: result.txHash.toString(),
        status: 'pending'
      };

    } catch (error) {
      this.emit('error', { type: 'payment_execution', error });
      throw new Error(`执行支付失败: ${error}`);
    }
  }

  /**
   * 取消支付
   */
  async cancelPayment(paymentId: string): Promise<TransactionResult> {
    try {
      if (!this.contract || !this.currentAccount) {
        throw new Error('合约或账户未初始化');
      }

      const gasLimit = this.api?.registry.createType('Weight', {
        refTime: 1000000000,
        proofSize: 200000
      });

      const { result } = await this.contract.tx
        .cancelPayment({ gasLimit })
        .signAndSend(this.currentAccount, (result) => {
          if (result.status.isInBlock || result.status.isFinalized) {
            const transactionResult: TransactionResult = {
              hash: result.txHash.toString(),
              status: result.status.isFinalized ? 'success' : 'pending',
              blockNumber: result.blockNumber?.toNumber()
            };

            this.emit('paymentCancelled', { paymentId, ...transactionResult });
          }
        });

      return {
        hash: result.txHash.toString(),
        status: 'pending'
      };

    } catch (error) {
      this.emit('error', { type: 'payment_cancellation', error });
      throw new Error(`取消支付失败: ${error}`);
    }
  }

  /**
   * 获取支付信息
   */
  async getPayment(paymentId: string): Promise<Payment | null> {
    try {
      if (!this.contract) {
        throw new Error('合约未初始化');
      }

      const { result, output } = await this.contract.query.getPayment(
        this.currentAccount?.address || '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        {},
        this.contractConfig.address,
        paymentId
      );

      if (result.isOk && output) {
        const paymentData = JSON.parse(output.toString());
        return paymentData;
      }

      return null;

    } catch (error) {
      this.emit('error', { type: 'payment_query', error });
      throw new Error(`获取支付信息失败: ${error}`);
    }
  }

  /**
   * 充值余额
   */
  async deposit(amount: string): Promise<TransactionResult> {
    try {
      if (!this.contract || !this.currentAccount) {
        throw new Error('合约或账户未初始化');
      }

      const value = this.api?.registry.createType('Balance', amount);
      const gasLimit = this.api?.registry.createType('Weight', {
        refTime: 1000000000,
        proofSize: 200000
      });

      const { result } = await this.contract.tx
        .deposit({ gasLimit, value })
        .signAndSend(this.currentAccount, (result) => {
          if (result.status.isInBlock || result.status.isFinalized) {
            const transactionResult: TransactionResult = {
              hash: result.txHash.toString(),
              status: result.status.isFinalized ? 'success' : 'pending',
              blockNumber: result.blockNumber?.toNumber()
            };

            this.emit('depositCompleted', { amount, ...transactionResult });
          }
        });

      return {
        hash: result.txHash.toString(),
        status: 'pending'
      };

    } catch (error) {
      this.emit('error', { type: 'deposit', error });
      throw new Error(`充值失败: ${error}`);
    }
  }

  /**
   * 提现余额
   */
  async withdraw(amount: string): Promise<TransactionResult> {
    try {
      if (!this.contract || !this.currentAccount) {
        throw new Error('合约或账户未初始化');
      }

      const gasLimit = this.api?.registry.createType('Weight', {
        refTime: 1000000000,
        proofSize: 200000
      });

      const { result } = await this.contract.tx
        .withdraw({ gasLimit })
        .signAndSend(this.currentAccount, (result) => {
          if (result.status.isInBlock || result.status.isFinalized) {
            const transactionResult: TransactionResult = {
              hash: result.txHash.toString(),
              status: result.status.isFinalized ? 'success' : 'pending',
              blockNumber: result.blockNumber?.toNumber()
            };

            this.emit('withdrawCompleted', { amount, ...transactionResult });
          }
        });

      return {
        hash: result.txHash.toString(),
        status: 'pending'
      };

    } catch (error) {
      this.emit('error', { type: 'withdraw', error });
      throw new Error(`提现失败: ${error}`);
    }
  }

  /**
   * 获取合约信息
   */
  async getContractInfo(): Promise<ContractInfo> {
    try {
      if (!this.contract) {
        throw new Error('合约未初始化');
      }

      const { result, output } = await this.contract.query.getContractInfo(
        this.currentAccount?.address || '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        {},
        this.contractConfig.address
      );

      if (result.isOk && output) {
        const info = JSON.parse(output.toString());
        return info;
      }

      throw new Error('获取合约信息失败');

    } catch (error) {
      this.emit('error', { type: 'contract_info_query', error });
      throw new Error(`获取合约信息失败: ${error}`);
    }
  }

  /**
   * 订阅合约事件
   */
  subscribeToEvents(): void {
    if (!this.contract) {
      throw new Error('合约未初始化');
    }

    // 订阅所有合约事件
    const subscription = this.contract.query
      .getContractInfo(this.currentAccount?.address || '', {}, this.contractConfig.address)
      .pipe()
      .subscribe((result) => {
        // 这里可以添加事件处理逻辑
        this.emit('contractEvent', result);
      });

    this.eventSubscriptions.set('contractEvents', subscription);
  }

  /**
   * 取消事件订阅
   */
  unsubscribeFromEvents(): void {
    this.eventSubscriptions.forEach((subscription, key) => {
      if (subscription && typeof subscription.unsubscribe === 'function') {
        subscription.unsubscribe();
      }
      this.eventSubscriptions.delete(key);
    });
  }

  /**
   * 暂停合约（仅管理员）
   */
  async pauseContract(): Promise<TransactionResult> {
    try {
      if (!this.contract || !this.currentAccount) {
        throw new Error('合约或账户未初始化');
      }

      const gasLimit = this.api?.registry.createType('Weight', {
        refTime: 1000000000,
        proofSize: 200000
      });

      const { result } = await this.contract.tx
        .pauseContract({ gasLimit })
        .signAndSend(this.currentAccount);

      return {
        hash: result.txHash.toString(),
        status: 'pending'
      };

    } catch (error) {
      this.emit('error', { type: 'contract_pause', error });
      throw new Error(`暂停合约失败: ${error}`);
    }
  }

  /**
   * 恢复合约（仅管理员）
   */
  async unpauseContract(): Promise<TransactionResult> {
    try {
      if (!this.contract || !this.currentAccount) {
        throw new Error('合约或账户未初始化');
      }

      const gasLimit = this.api?.registry.createType('Weight', {
        refTime: 1000000000,
        proofSize: 200000
      });

      const { result } = await this.contract.tx
        .unpauseContract({ gasLimit })
        .signAndSend(this.currentAccount);

      return {
        hash: result.txHash.toString(),
        status: 'pending'
      };

    } catch (error) {
      this.emit('error', { type: 'contract_unpause', error });
      throw new Error(`恢复合约失败: ${error}`);
    }
  }

  /**
   * 估算Gas费用
   */
  async estimateGas(method: string, ...args: any[]): Promise<string> {
    try {
      if (!this.contract || !this.currentAccount) {
        throw new Error('合约或账户未初始化');
      }

      const gasLimit = this.api?.registry.createType('Weight', {
        refTime: 1000000000,
        proofSize: 200000
      });

      // 这里可以根据不同的方法估算Gas
      // 简化实现，返回固定值
      return gasLimit?.toString() || '1000000000';

    } catch (error) {
      this.emit('error', { type: 'gas_estimation', error });
      throw new Error(`Gas估算失败: ${error}`);
    }
  }

  /**
   * 验证交易状态
   */
  async verifyTransaction(hash: string): Promise<TransactionResult> {
    try {
      if (!this.api) {
        throw new Error('API未初始化');
      }

      const txHash = isHex(hash) ? hash : `0x${hash}`;
      const txInfo = await this.api.rpc.chain.getTransaction(txHash);

      if (txInfo) {
        const blockHash = txInfo.blockHash;
        const block = await this.api.rpc.chain.getBlock(blockHash);
        const blockNumber = block.block.header.number.toNumber();

        return {
          hash,
          status: 'success',
          blockNumber
        };
      }

      return {
        hash,
        status: 'pending'
      };

    } catch (error) {
      return {
        hash,
        status: 'error',
        error: error.toString()
      };
    }
  }

  /**
   * 获取支付历史
   */
  async getPaymentHistory(accountAddress?: string, limit: number = 50): Promise<Payment[]> {
    try {
      // 这里可以实现支付历史查询逻辑
      // 简化实现，返回空数组
      return [];

    } catch (error) {
      this.emit('error', { type: 'payment_history', error });
      throw new Error(`获取支付历史失败: ${error}`);
    }
  }

  /**
   * 断开连接
   */
  disconnect(): void {
    this.unsubscribeFromEvents();
    
    if (this.api) {
      this.api.disconnect();
      this.api = null;
    }
    
    this.contract = null;
    this.isConnected = false;
    this.emit('disconnected');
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
  getNetworkConfig(): NetworkConfig {
    return this.networkConfig;
  }

  /**
   * 获取合约配置
   */
  getContractConfig(): ContractConfig {
    return this.contractConfig;
  }

  /**
   * 检查连接状态
   */
  isConnectedToNetwork(): boolean {
    return this.isConnected;
  }

  /**
   * 转换支付类型为枚举
   */
  private getPaymentTypeEnum(paymentType: string): string {
    const typeMap: { [key: string]: string } = {
      'Regular': 'Regular',
      'Subscription': 'Subscription',
      'Installment': 'Installment',
      'Escrow': 'Escrow'
    };

    return typeMap[paymentType] || 'Regular';
  }

  /**
   * 生成唯一ID
   */
  static generateId(): string {
    return uuidv4();
  }
}

export default X402PaymentSDK;
