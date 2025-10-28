/**
 * AssetHub测试网主程序
 */

import { AssetHubAdapter } from './assethub.adapter';
import { HTTP402Server } from '../../server/http402.server';
import { X402Client } from '../../client/x402.client';
import { MonitoringSystem } from '../../monitoring/monitoring.system';
import { Logger } from '../../utils/logger';
import { getTestnetConfig } from '../../config/testnet.config';

export class AssetHubTestnet {
  private logger: Logger;
  private config: any;
  private networkAdapter: AssetHubAdapter;
  private httpServer: HTTP402Server;
  private client: X402Client;
  private monitoring: MonitoringSystem;

  constructor() {
    this.logger = new Logger('AssetHubTestnet');
    this.config = getTestnetConfig('assethub');
    this.networkAdapter = new AssetHubAdapter();
    
    // 初始化组件
    this.initializeComponents();
  }

  private initializeComponents(): void {
    try {
      this.logger.info('Initializing AssetHub testnet components');

      // HTTP 402服务器
      this.httpServer = new HTTP402Server();

      // X402客户端
      this.client = new X402Client({
        serverUrl: `http://localhost:${this.config.http402.port}`,
        merchantId: 'assethub-merchant-001',
        merchantPrivateKey: 'assethub-merchant-private-key',
        timeout: this.config.http402.timeout,
        retries: 3,
        retryDelay: 1000,
      });

      // 监控系统
      this.monitoring = new MonitoringSystem(
        this.config.monitoring,
        this.networkAdapter,
        (this.httpServer as any).transactionManager
      );

      this.logger.info('AssetHub testnet components initialized');

    } catch (error) {
      this.logger.error('Failed to initialize components', error);
      throw error;
    }
  }

  /**
   * 启动AssetHub测试网
   */
  public async start(): Promise<void> {
    try {
      this.logger.info('Starting AssetHub testnet');

      // 初始化网络适配器
      await this.networkAdapter.initialize();

      // 启动监控系统
      await this.monitoring.start();

      // 启动HTTP服务器
      await this.httpServer.start();

      this.logger.info('AssetHub testnet started successfully', {
        network: this.config.network,
        port: this.config.http402.port,
        wsUrl: this.config.wsUrl,
      });

    } catch (error) {
      this.logger.error('Failed to start AssetHub testnet', error);
      throw error;
    }
  }

  /**
   * 停止AssetHub测试网
   */
  public async stop(): Promise<void> {
    try {
      this.logger.info('Stopping AssetHub testnet');

      // 停止HTTP服务器
      await this.httpServer.stop();

      // 停止监控系统
      await this.monitoring.stop();

      // 断开网络连接
      await this.networkAdapter.disconnect();

      this.logger.info('AssetHub testnet stopped');

    } catch (error) {
      this.logger.error('Error stopping AssetHub testnet', error);
    }
  }

  /**
   * 获取网络信息
   */
  public async getNetworkInfo(): Promise<any> {
    try {
      return await this.networkAdapter.getAssetHubInfo();
    } catch (error) {
      this.logger.error('Failed to get network info', error);
      throw error;
    }
  }

  /**
   * 获取余额
   */
  public async getBalance(address: string, assetId?: number): Promise<any> {
    try {
      return await this.networkAdapter.getAssetHubBalance(address, assetId);
    } catch (error) {
      this.logger.error('Failed to get balance', error);
      throw error;
    }
  }

  /**
   * 发送交易
   */
  public async sendTransaction(params: {
    from: string;
    to: string;
    amount: string;
    memo?: string;
  }): Promise<string> {
    try {
      return await this.networkAdapter.sendAssetHubTransaction(params);
    } catch (error) {
      this.logger.error('Failed to send transaction', error);
      throw error;
    }
  }

  /**
   * 资产转账
   */
  public async transferAsset(params: {
    from: string;
    to: string;
    assetId: number;
    amount: string;
  }): Promise<string> {
    try {
      return await this.networkAdapter.transferAsset(params);
    } catch (error) {
      this.logger.error('Failed to transfer asset', error);
      throw error;
    }
  }

  /**
   * 查询资产余额
   */
  public async getAssetBalance(address: string, assetId: number): Promise<any> {
    try {
      return await this.networkAdapter.getAssetBalance(address, assetId);
    } catch (error) {
      this.logger.error('Failed to get asset balance', error);
      throw error;
    }
  }

  /**
   * 查询资产元数据
   */
  public async getAssetMetadata(assetId: number): Promise<any> {
    try {
      return await this.networkAdapter.getAssetMetadata(assetId);
    } catch (error) {
      this.logger.error('Failed to get asset metadata', error);
      throw error;
    }
  }

  /**
   * 获取所有资产列表
   */
  public async getAllAssets(): Promise<any[]> {
    try {
      return await this.networkAdapter.getAllAssets();
    } catch (error) {
      this.logger.error('Failed to get all assets', error);
      throw error;
    }
  }

  /**
   * 创建支付请求
   */
  public async createPaymentRequest(params: {
    amount: string;
    currency: string;
    description: string;
    callbackUrl?: string;
  }): Promise<any> {
    try {
      return await this.client.createPaymentRequest(params);
    } catch (error) {
      this.logger.error('Failed to create payment request', error);
      throw error;
    }
  }

  /**
   * 处理支付
   */
  public async processPayment(params: {
    amount: string;
    currency: string;
    description: string;
  }): Promise<any> {
    try {
      return await this.client.processPayment(params);
    } catch (error) {
      this.logger.error('Failed to process payment', error);
      throw error;
    }
  }

  /**
   * 获取监控状态
   */
  public getMonitoringStatus(): any {
    return {
      health: this.monitoring.getHealthStatus(),
      metrics: this.monitoring.getMetrics(),
      stats: this.monitoring.getMonitoringStats(),
    };
  }

  /**
   * 执行AssetHub特定的测试用例
   */
  public async runTests(): Promise<any> {
    const results = {
      network: 'assethub',
      tests: [],
      passed: 0,
      failed: 0,
    };

    try {
      this.logger.info('Running AssetHub testnet tests');

      // 测试1: 网络连接
      try {
        const networkInfo = await this.getNetworkInfo();
        results.tests.push({
          name: 'Network Connection',
          status: 'passed',
          data: networkInfo,
        });
        results.passed++;
      } catch (error) {
        results.tests.push({
          name: 'Network Connection',
          status: 'failed',
          error: error.message,
        });
        results.failed++;
      }

      // 测试2: 余额查询
      try {
        const testAddress = '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY';
        const balance = await this.getBalance(testAddress);
        results.tests.push({
          name: 'Balance Query',
          status: 'passed',
          data: balance,
        });
        results.passed++;
      } catch (error) {
        results.tests.push({
          name: 'Balance Query',
          status: 'failed',
          error: error.message,
        });
        results.failed++;
      }

      // 测试3: HTTP 402服务器
      try {
        const isHealthy = await this.client.healthCheck();
        results.tests.push({
          name: 'HTTP 402 Server',
          status: isHealthy ? 'passed' : 'failed',
          data: { healthy: isHealthy },
        });
        if (isHealthy) results.passed++;
        else results.failed++;
      } catch (error) {
        results.tests.push({
          name: 'HTTP 402 Server',
          status: 'failed',
          error: error.message,
        });
        results.failed++;
      }

      // 测试4: 创建支付请求
      try {
        const paymentRequest = await this.createPaymentRequest({
          amount: '200000000000', // 0.2 ACA
          currency: 'ACA',
          description: 'Test payment on AssetHub',
        });
        results.tests.push({
          name: 'Payment Request Creation',
          status: 'passed',
          data: { paymentId: paymentRequest.paymentId },
        });
        results.passed++;
      } catch (error) {
        results.tests.push({
          name: 'Payment Request Creation',
          status: 'failed',
          error: error.message,
        });
        results.failed++;
      }

      // 测试5: 资产查询
      try {
        const assets = await this.getAllAssets();
        results.tests.push({
          name: 'Asset Query',
          status: 'passed',
          data: { assetsCount: assets.length },
        });
        results.passed++;
      } catch (error) {
        results.tests.push({
          name: 'Asset Query',
          status: 'failed',
          error: error.message,
        });
        results.failed++;
      }

      // 测试6: 监控系统
      try {
        const monitoringStatus = this.getMonitoringStatus();
        results.tests.push({
          name: 'Monitoring System',
          status: 'passed',
          data: { healthStatus: monitoringStatus.health.status },
        });
        results.passed++;
      } catch (error) {
        results.tests.push({
          name: 'Monitoring System',
          status: 'failed',
          error: error.message,
        });
        results.failed++;
      }

      this.logger.info('AssetHub testnet tests completed', {
        total: results.tests.length,
        passed: results.passed,
        failed: results.failed,
      });

      return results;

    } catch (error) {
      this.logger.error('Test execution failed', error);
      throw error;
    }
  }
}

// 如果直接运行此文件
if (require.main === module) {
  const assetHubTestnet = new AssetHubTestnet();
  
  // 处理进程退出
  process.on('SIGINT', async () => {
    console.log('\nShutting down AssetHub testnet...');
    await assetHubTestnet.stop();
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    console.log('\nShutting down AssetHub testnet...');
    await assetHubTestnet.stop();
    process.exit(0);
  });

  // 启动测试网
  assetHubTestnet.start()
    .then(() => {
      console.log('AssetHub testnet is running...');
      console.log('Press Ctrl+C to stop');
    })
    .catch((error) => {
      console.error('Failed to start AssetHub testnet:', error);
      process.exit(1);
    });
}