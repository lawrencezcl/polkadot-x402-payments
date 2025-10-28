/**
 * 以太坊桥接功能主入口
 */

export { Web3Integration } from './web3-integration';
export { BridgeContractHandler } from './bridge-contract';
export { AssetManager } from './asset-manager';
export { TransactionVerifier } from './transaction-verifier';
export { NetworkMonitor } from './network-monitor';

export * from './types';
export * from './config';

// 主要的桥接管理器类
import { Web3Integration } from './web3-integration';
import { BridgeContractHandler } from './bridge-contract';
import { AssetManager } from './asset-manager';
import { TransactionVerifier } from './transaction-verifier';
import { NetworkMonitor } from './network-monitor';
import { BridgeConfig, CrossChainTransaction, TransactionStatus } from './types';
import { DEFAULT_CONFIG } from './config';
import winston from 'winston';
import { LOG_CONFIG } from './config';

export class EthereumBridgeManager {
  private web3Integration: Web3Integration;
  private bridgeContract: BridgeContractHandler;
  private assetManager: AssetManager;
  private transactionVerifier: TransactionVerifier;
  private networkMonitor: NetworkMonitor;
  private logger: winston.Logger;
  private config: BridgeConfig;

  constructor(config: BridgeConfig = DEFAULT_CONFIG) {
    this.config = config;
    this.logger = winston.createLogger({
      level: LOG_CONFIG.level,
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
      ),
      transports: [
        new winston.transports.Console(),
        new winston.transports.File({ filename: 'logs/ethereum-bridge.log' })
      ]
    });

    // 初始化各个组件
    this.web3Integration = new Web3Integration(config.ethereum);
    this.bridgeContract = new BridgeContractHandler(
      config.contractAddress,
      this.web3Integration,
      config.ethereum.privateKey
    );
    this.assetManager = new AssetManager(this.web3Integration, this.bridgeContract);
    this.transactionVerifier = new TransactionVerifier(this.web3Integration, this.bridgeContract);
    this.networkMonitor = new NetworkMonitor(this.web3Integration);

    this.logger.info('Ethereum Bridge Manager initialized');
  }

  /**
   * 初始化桥接管理器
   */
  async initialize(): Promise<void> {
    try {
      this.logger.info('Initializing Ethereum Bridge Manager...');

      // 检查网络连接
      const isConnected = await this.web3Integration.checkConnection();
      if (!isConnected) {
        throw new Error('Failed to connect to Ethereum network');
      }

      // 获取网络信息
      const networkInfo = await this.web3Integration.getNetworkInfo();
      this.logger.info('Connected to Ethereum network:', networkInfo);

      // 验证合约地址
      const contractInfo = await this.bridgeContract.getContractNetwork();
      this.logger.info('Bridge contract info:', contractInfo);

      // 开始网络监控
      this.networkMonitor.startMonitoring();

      this.logger.info('Ethereum Bridge Manager initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize Ethereum Bridge Manager:', error);
      throw error;
    }
  }

  /**
   * 关闭桥接管理器
   */
  async shutdown(): Promise<void> {
    try {
      this.logger.info('Shutting down Ethereum Bridge Manager...');

      // 停止网络监控
      this.networkMonitor.stopMonitoring();

      // 清理资源
      this.web3Integration.disconnect();

      this.logger.info('Ethereum Bridge Manager shutdown completed');
    } catch (error) {
      this.logger.error('Error during shutdown:', error);
    }
  }

  /**
   * 锁定ETH资产
   */
  async lockETH(
    fromAddress: string,
    toAddress: string,
    targetChain: string,
    amount: string
  ): Promise<CrossChainTransaction> {
    try {
      this.logger.info(`Locking ETH: ${amount} from ${fromAddress} to ${toAddress}`);

      // 验证参数
      const validation = this.assetManager.validateLockParams(amount, '0x0000000000000000000000000000000000000000', fromAddress);
      if (!validation.isValid) {
        throw new Error(`Validation failed: ${validation.errors.join(', ')}`);
      }

      // 执行锁定
      const transaction = await this.assetManager.lockETH(fromAddress, toAddress, targetChain, amount);

      this.logger.info(`ETH lock initiated: ${transaction.id}`);
      return transaction;
    } catch (error) {
      this.logger.error('Failed to lock ETH:', error);
      throw error;
    }
  }

  /**
   * 锁定ERC20代币
   */
  async lockToken(
    fromAddress: string,
    toAddress: string,
    targetChain: string,
    tokenAddress: string,
    amount: string
  ): Promise<CrossChainTransaction> {
    try {
      this.logger.info(`Locking token: ${amount} ${tokenAddress} from ${fromAddress} to ${toAddress}`);

      // 验证参数
      const validation = this.assetManager.validateLockParams(amount, tokenAddress, fromAddress);
      if (!validation.isValid) {
        throw new Error(`Validation failed: ${validation.errors.join(', ')}`);
      }

      // 执行锁定
      const transaction = await this.assetManager.lockToken(fromAddress, toAddress, targetChain, tokenAddress, amount);

      this.logger.info(`Token lock initiated: ${transaction.id}`);
      return transaction;
    } catch (error) {
      this.logger.error('Failed to lock token:', error);
      throw error;
    }
  }

  /**
   * 批准代币授权
   */
  async approveToken(
    tokenAddress: string,
    ownerAddress: string,
    amount: string
  ): Promise<string> {
    try {
      return await this.assetManager.approveToken(tokenAddress, ownerAddress, amount);
    } catch (error) {
      this.logger.error('Failed to approve token:', error);
      throw error;
    }
  }

  /**
   * 验证交易
   */
  async verifyTransaction(
    transaction: CrossChainTransaction,
    options?: any
  ): Promise<any> {
    try {
      return await this.transactionVerifier.verifyTransaction(transaction, options);
    } catch (error) {
      this.logger.error('Failed to verify transaction:', error);
      throw error;
    }
  }

  /**
   * 获取网络状态
   */
  async getNetworkStatus(): Promise<any> {
    try {
      return await this.web3Integration.getNetworkStatus();
    } catch (error) {
      this.logger.error('Failed to get network status:', error);
      throw error;
    }
  }

  /**
   * 获取锁定资产
   */
  async getLockedAssets(userAddress: string): Promise<any[]> {
    try {
      return await this.assetManager.getLockedAssets(userAddress);
    } catch (error) {
      this.logger.error('Failed to get locked assets:', error);
      throw error;
    }
  }

  /**
   * 获取桥接费用
   */
  async getBridgeFee(amount: string): Promise<string> {
    try {
      return await this.bridgeContract.getBridgeFee(amount);
    } catch (error) {
      this.logger.error('Failed to get bridge fee:', error);
      throw error;
    }
  }

  /**
   * 获取支持的代币
   */
  getSupportedTokens(): any[] {
    return this.assetManager.getSupportedTokens();
  }

  /**
   * 获取资产统计
   */
  getAssetStats(): any {
    return this.assetManager.getAssetStats();
  }

  /**
   * 获取网络统计
   */
  getNetworkStats(): any {
    return this.networkMonitor.getNetworkStats();
  }

  /**
   * 检查网络健康状态
   */
  checkNetworkHealth(): any {
    return this.networkMonitor.checkNetworkHealth();
  }

  /**
   * 生成监控报告
   */
  generateReport(): any {
    return this.networkMonitor.generateReport();
  }

  /**
   * 导出监控数据
   */
  exportMonitoringData(): any {
    return this.networkMonitor.exportMonitoringData();
  }

  /**
   * 获取组件实例
   */
  getWeb3Integration(): Web3Integration {
    return this.web3Integration;
  }

  getBridgeContract(): BridgeContractHandler {
    return this.bridgeContract;
  }

  getAssetManager(): AssetManager {
    return this.assetManager;
  }

  getTransactionVerifier(): TransactionVerifier {
    return this.transactionVerifier;
  }

  getNetworkMonitor(): NetworkMonitor {
    return this.networkMonitor;
  }

  /**
   * 获取配置信息
   */
  getConfig(): BridgeConfig {
    return this.config;
  }

  /**
   * 更新配置
   */
  updateConfig(newConfig: Partial<BridgeConfig>): void {
    this.config = { ...this.config, ...newConfig };
    this.logger.info('Configuration updated');
  }

  /**
   * 检查管理器状态
   */
  getStatus(): {
    isInitialized: boolean;
    isMonitoring: boolean;
    isConnected: boolean;
    networkInfo: any;
    config: BridgeConfig;
  } {
    return {
      isInitialized: true,
      isMonitoring: this.networkMonitor.isRunning(),
      isConnected: this.web3Integration.getProviderInfo().isConnected,
      networkInfo: this.web3Integration.getProviderInfo(),
      config: this.config
    };
  }
}

// 默认导出
export default EthereumBridgeManager;

// 便捷函数
export async function createBridgeManager(config?: BridgeConfig): Promise<EthereumBridgeManager> {
  const manager = new EthereumBridgeManager(config);
  await manager.initialize();
  return manager;
}

export async function quickLockETH(
  fromAddress: string,
  toAddress: string,
  targetChain: string,
  amount: string,
  config?: BridgeConfig
): Promise<CrossChainTransaction> {
  const manager = await createBridgeManager(config);
  try {
    return await manager.lockETH(fromAddress, toAddress, targetChain, amount);
  } finally {
    await manager.shutdown();
  }
}

export async function quickLockToken(
  fromAddress: string,
  toAddress: string,
  targetChain: string,
  tokenAddress: string,
  amount: string,
  config?: BridgeConfig
): Promise<CrossChainTransaction> {
  const manager = await createBridgeManager(config);
  try {
    return await manager.lockToken(fromAddress, toAddress, targetChain, tokenAddress, amount);
  } finally {
    await manager.shutdown();
  }
}