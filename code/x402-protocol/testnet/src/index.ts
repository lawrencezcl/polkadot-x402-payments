/**
 * X402协议测试网主入口文件
 */

import { WestendTestnet } from './testnets/westend';
import { RococoTestnet } from './testnets/rococo';
import { AssetHubTestnet } from './testnets/assethub';
import { getAllTestnetConfigs } from './config/testnet.config';
import { Logger } from './utils/logger';

export interface TestnetManager {
  start(network: string): Promise<void>;
  stop(network: string): Promise<void>;
  startAll(): Promise<void>;
  stopAll(): Promise<void>;
  getStatus(network?: string): any;
  runTests(network?: string): Promise<any>;
}

class X402TestnetManager implements TestnetManager {
  private logger: Logger;
  private testnets: Map<string, any> = new Map();

  constructor() {
    this.logger = new Logger('X402TestnetManager');
    this.initializeTestnets();
  }

  private initializeTestnets(): void {
    try {
      this.logger.info('Initializing testnets');

      // 初始化Westend
      this.testnets.set('westend', new WestendTestnet());

      // 初始化Rococo
      this.testnets.set('rococo', new RococoTestnet());

      // 初始化AssetHub
      this.testnets.set('assethub', new AssetHubTestnet());

      this.logger.info('Testnets initialized', { 
        count: this.testnets.size,
        networks: Array.from(this.testnets.keys())
      });

    } catch (error) {
      this.logger.error('Failed to initialize testnets', error);
      throw error;
    }
  }

  /**
   * 启动指定测试网
   */
  public async start(network: string): Promise<void> {
    try {
      this.logger.info(`Starting ${network} testnet`);

      const testnet = this.testnets.get(network);
      if (!testnet) {
        throw new Error(`Unknown testnet: ${network}`);
      }

      await testnet.start();
      this.logger.info(`${network} testnet started successfully`);

    } catch (error) {
      this.logger.error(`Failed to start ${network} testnet`, error);
      throw error;
    }
  }

  /**
   * 停止指定测试网
   */
  public async stop(network: string): Promise<void> {
    try {
      this.logger.info(`Stopping ${network} testnet`);

      const testnet = this.testnets.get(network);
      if (!testnet) {
        throw new Error(`Unknown testnet: ${network}`);
      }

      await testnet.stop();
      this.logger.info(`${network} testnet stopped`);

    } catch (error) {
      this.logger.error(`Failed to stop ${network} testnet`, error);
      throw error;
    }
  }

  /**
   * 启动所有测试网
   */
  public async startAll(): Promise<void> {
    try {
      this.logger.info('Starting all testnets');

      const startPromises = Array.from(this.testnets.entries()).map(async ([network, testnet]) => {
        try {
          await testnet.start();
          this.logger.info(`${network} testnet started`);
          return { network, status: 'success' };
        } catch (error) {
          this.logger.error(`Failed to start ${network} testnet`, error);
          return { network, status: 'failed', error: error.message };
        }
      });

      const results = await Promise.all(startPromises);
      const failed = results.filter(r => r.status === 'failed');

      if (failed.length > 0) {
        this.logger.warn('Some testnets failed to start', { failed });
      } else {
        this.logger.info('All testnets started successfully');
      }

    } catch (error) {
      this.logger.error('Failed to start all testnets', error);
      throw error;
    }
  }

  /**
   * 停止所有测试网
   */
  public async stopAll(): Promise<void> {
    try {
      this.logger.info('Stopping all testnets');

      const stopPromises = Array.from(this.testnets.entries()).map(async ([network, testnet]) => {
        try {
          await testnet.stop();
          this.logger.info(`${network} testnet stopped`);
          return { network, status: 'success' };
        } catch (error) {
          this.logger.error(`Failed to stop ${network} testnet`, error);
          return { network, status: 'failed', error: error.message };
        }
      });

      const results = await Promise.all(stopPromises);
      const failed = results.filter(r => r.status === 'failed');

      if (failed.length > 0) {
        this.logger.warn('Some testnets failed to stop', { failed });
      } else {
        this.logger.info('All testnets stopped successfully');
      }

    } catch (error) {
      this.logger.error('Failed to stop all testnets', error);
      throw error;
    }
  }

  /**
   * 获取测试网状态
   */
  public getStatus(network?: string): any {
    if (network) {
      const testnet = this.testnets.get(network);
      if (!testnet) {
        throw new Error(`Unknown testnet: ${network}`);
      }

      try {
        return {
          network,
          status: 'running', // 简化处理
          monitoringStatus: testnet.getMonitoringStatus(),
        };
      } catch (error) {
        return {
          network,
          status: 'error',
          error: error.message,
        };
      }
    }

    // 返回所有测试网状态
    const status: any = {
      totalTestnets: this.testnets.size,
      networks: {},
      timestamp: Date.now(),
    };

    for (const [network, testnet] of this.testnets.entries()) {
      try {
        status.networks[network] = {
          status: 'running',
          monitoringStatus: testnet.getMonitoringStatus(),
        };
      } catch (error) {
        status.networks[network] = {
          status: 'error',
          error: error.message,
        };
      }
    }

    return status;
  }

  /**
   * 运行测试
   */
  public async runTests(network?: string): Promise<any> {
    if (network) {
      const testnet = this.testnets.get(network);
      if (!testnet) {
        throw new Error(`Unknown testnet: ${network}`);
      }

      return await testnet.runTests();
    }

    // 运行所有测试网的测试
    const testResults: any = {
      totalTestnets: this.testnets.size,
      results: {},
      summary: {
        total: 0,
        passed: 0,
        failed: 0,
      },
      timestamp: Date.now(),
    };

    for (const [network, testnet] of this.testnets.entries()) {
      try {
        const result = await testnet.runTests();
        testResults.results[network] = result;
        
        testResults.summary.total += result.tests.length;
        testResults.summary.passed += result.passed;
        testResults.summary.failed += result.failed;
        
      } catch (error) {
        testResults.results[network] = {
          network,
          error: error.message,
          status: 'failed',
        };
        testResults.summary.failed++;
      }
    }

    return testResults;
  }

  /**
   * 获取可用网络列表
   */
  public getAvailableNetworks(): string[] {
    return Array.from(this.testnets.keys());
  }

  /**
   * 获取网络配置
   */
  public getNetworkConfig(network: string): any {
    const configs = getAllTestnetConfigs();
    return configs.find(config => config.network === network);
  }
}

// 全局实例
const testnetManager = new X402TestnetManager();

// CLI接口
if (require.main === module) {
  const args = process.argv.slice(2);
  const command = args[0];
  const network = args[1];

  async function handleCommand() {
    try {
      switch (command) {
        case 'start':
          if (network) {
            await testnetManager.start(network);
            console.log(`${network} testnet started`);
          } else {
            await testnetManager.startAll();
            console.log('All testnets started');
          }
          break;

        case 'stop':
          if (network) {
            await testnetManager.stop(network);
            console.log(`${network} testnet stopped`);
          } else {
            await testnetManager.stopAll();
            console.log('All testnets stopped');
          }
          break;

        case 'status':
          const status = testnetManager.getStatus(network);
          console.log(JSON.stringify(status, null, 2));
          break;

        case 'test':
          const testResults = await testnetManager.runTests(network);
          console.log(JSON.stringify(testResults, null, 2));
          break;

        case 'networks':
          console.log('Available networks:', testnetManager.getAvailableNetworks().join(', '));
          break;

        case 'config':
          if (network) {
            const config = testnetManager.getNetworkConfig(network);
            console.log(JSON.stringify(config, null, 2));
          } else {
            console.log('Usage: npm run config -- <network>');
          }
          break;

        default:
          console.log(`
X402 Protocol Testnet Manager

Usage: node dist/index.js <command> [network]

Commands:
  start [network]    - Start all testnets or specific network
  stop [network]     - Stop all testnets or specific network
  status [network]   - Get status of all testnets or specific network
  test [network]     - Run tests for all testnets or specific network
  networks           - List available networks
  config [network]   - Get network configuration

Networks:
  westend            - Westend testnet
  rococo             - Rococo testnet
  assethub           - AssetHub testnet

Examples:
  npm run start
  npm run start -- westend
  npm run test -- rococo
  npm run status
`);
      }
    } catch (error) {
      console.error('Command failed:', error.message);
      process.exit(1);
    }
  }

  handleCommand();
}

export { X402TestnetManager, testnetManager };