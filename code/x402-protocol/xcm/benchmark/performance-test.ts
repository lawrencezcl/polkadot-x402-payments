/**
 * XCM协议性能测试
 * 测试XCM协议在各种负载下的性能表现
 */

import {
  XCMProtocol,
  XCMMessageHandler,
  XCMMessageRouter,
  XCMSecurityManager,
  XCMTrackingManager,
  XCMPaymentCoordinator,
  createTestConfig,
  X402PaymentRequest,
  ChainType,
  XCMMessageType
} from '../index';
import { Logger } from '../src/utils/logger';

const logger = new Logger('XCMBenchmark');

/**
 * XCM协议性能测试套件
 */
export class XCMPerformanceTest {
  private results: {
    messageCreation: number[];
    messageRouting: number[];
    messageSigning: number[];
    messageEncryption: number[];
    messageProcessing: number[];
    paymentCoordination: number[];
  };

  constructor() {
    this.results = {
      messageCreation: [],
      messageRouting: [],
      messageSigning: [],
      messageEncryption: [],
      messageProcessing: [],
      paymentCoordination: []
    };
  }

  /**
   * 运行所有性能测试
   */
  async runAllBenchmarks(): Promise<{
    messageCreation: BenchmarkResult;
    messageRouting: BenchmarkResult;
    messageSigning: BenchmarkResult;
    messageEncryption: BenchmarkResult;
    messageProcessing: BenchmarkResult;
    paymentCoordination: BenchmarkResult;
  }> {
    logger.info('开始运行XCM协议性能测试');

    const messageCreation = await this.benchmarkMessageCreation();
    const messageRouting = await this.benchmarkMessageRouting();
    const messageSigning = await this.benchmarkMessageSigning();
    const messageEncryption = await this.benchmarkMessageEncryption();
    const messageProcessing = await this.benchmarkMessageProcessing();
    const paymentCoordination = await this.benchmarkPaymentCoordination();

    logger.info('XCM协议性能测试完成');

    return {
      messageCreation,
      messageRouting,
      messageSigning,
      messageEncryption,
      messageProcessing,
      paymentCoordination
    };
  }

  /**
   * 消息创建性能测试
   */
  private async benchmarkMessageCreation(): Promise<BenchmarkResult> {
    logger.info('开始消息创建性能测试');
    
    const handler = new XCMMessageHandler();
    const iterations = 1000;
    const times: number[] = [];

    for (let i = 0; i < iterations; i++) {
      const start = Date.now();
      
      await handler.createMessage(
        XCMMessageType.PAYMENT_REQUEST,
        {
          chainId: 'ethereum',
          chainType: ChainType.EVM,
          endpoint: 'https://eth-rpc.example.com',
          accountId: '0x1234567890123456789012345678901234567890'
        },
        {
          chainId: 'polkadot',
          chainType: ChainType.PARACHAIN,
          endpoint: 'wss://rpc.polkadot.io',
          accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
        },
        {
          sessionId: `session_${i}`,
          payment: {
            amount: '1000000000000000000',
            asset: 'ETH',
            network: 'ethereum'
          },
          timestamp: Date.now()
        }
      );
      
      const end = Date.now();
      times.push(end - start);
    }

    return this.calculateBenchmarkResult(times, '消息创建');
  }

  /**
   * 消息路由性能测试
   */
  private async benchmarkMessageRouting(): Promise<BenchmarkResult> {
    logger.info('开始消息路由性能测试');
    
    const router = new XCMMessageRouter();
    
    // 添加测试路由
    await router.addRoute({
      routeId: 'test_route',
      sourceChainId: 'ethereum',
      destinationChainId: 'polkadot',
      status: 'active',
      weight: 100,
      latencyThreshold: 5000,
      successRateThreshold: 95,
      fees: {
        baseFee: '0.001',
        perWeightFee: '0.0001',
        minimumFee: '0.001',
        token: 'DOT'
      },
      validatorEndpoints: ['wss://rpc.polkadot.io'],
      lastUpdated: Date.now()
    });

    const iterations = 100;
    const times: number[] = [];

    for (let i = 0; i < iterations; i++) {
      const testMessage = {
        version: 3,
        id: `test_msg_${i}`,
        source: {
          chainId: 'ethereum',
          chainType: ChainType.EVM,
          endpoint: 'https://eth-rpc.example.com',
          accountId: '0x1234567890123456789012345678901234567890'
        },
        destination: {
          chainId: 'polkadot',
          chainType: ChainType.PARACHAIN,
          endpoint: 'wss://rpc.polkadot.io',
          accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
        },
        type: XCMMessageType.PAYMENT_REQUEST,
        payload: {
          sessionId: `session_${i}`,
          payment: {
            amount: '1000000000000000000',
            asset: 'ETH',
            network: 'ethereum'
          },
          timestamp: Date.now()
        },
        timestamp: Date.now(),
        priority: 200
      };

      const start = Date.now();
      await router.routeMessage(testMessage);
      const end = Date.now();
      times.push(end - start);
    }

    return this.calculateBenchmarkResult(times, '消息路由');
  }

  /**
   * 消息签名性能测试
   */
  private async benchmarkMessageSigning(): Promise<BenchmarkResult> {
    logger.info('开始消息签名性能测试');
    
    const securityManager = new XCMSecurityManager(
      {
        algorithm: 'AES-256-GCM',
        kdf: 'PBKDF2',
        keyLength: 32,
        saltLength: 16,
        iterations: 100000
      },
      {
        algorithm: 'Ed25519',
        hash: 'SHA-256',
        keyStrength: 256
      }
    );

    // 生成密钥对
    const keyPair = await securityManager.generateKeyPair();

    const iterations = 100;
    const times: number[] = [];

    for (let i = 0; i < iterations; i++) {
      const testMessage = {
        version: 3,
        id: `test_msg_${i}`,
        source: {
          chainId: 'ethereum',
          chainType: ChainType.EVM,
          endpoint: 'https://eth-rpc.example.com',
          accountId: '0x1234567890123456789012345678901234567890'
        },
        destination: {
          chainId: 'polkadot',
          chainType: ChainType.PARACHAIN,
          endpoint: 'wss://rpc.polkadot.io',
          accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
        },
        type: XCMMessageType.PAYMENT_REQUEST,
        payload: {
          sessionId: `session_${i}`,
          payment: {
            amount: '1000000000000000000',
            asset: 'ETH',
            network: 'ethereum'
          },
          timestamp: Date.now()
        },
        timestamp: Date.now(),
        priority: 200
      };

      const start = Date.now();
      await securityManager.signMessage(testMessage, keyPair.privateKey, keyPair.keyId);
      const end = Date.now();
      times.push(end - start);
    }

    return this.calculateBenchmarkResult(times, '消息签名');
  }

  /**
   * 消息加密性能测试
   */
  private async benchmarkMessageEncryption(): Promise<BenchmarkResult> {
    logger.info('开始消息加密性能测试');
    
    const securityManager = new XCMSecurityManager(
      {
        algorithm: 'AES-256-GCM',
        kdf: 'PBKDF2',
        keyLength: 32,
        saltLength: 16,
        iterations: 100000
      },
      {
        algorithm: 'Ed25519',
        hash: 'SHA-256',
        keyStrength: 256
      }
    );

    // 生成密钥对
    const keyPair = await securityManager.generateKeyPair();

    const iterations = 100;
    const times: number[] = [];

    for (let i = 0; i < iterations; i++) {
      const testMessage = {
        version: 3,
        id: `test_msg_${i}`,
        source: {
          chainId: 'ethereum',
          chainType: ChainType.EVM,
          endpoint: 'https://eth-rpc.example.com',
          accountId: '0x1234567890123456789012345678901234567890'
        },
        destination: {
          chainId: 'polkadot',
          chainType: ChainType.PARACHAIN,
          endpoint: 'wss://rpc.polkadot.io',
          accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
        },
        type: XCMMessageType.PAYMENT_REQUEST,
        payload: {
          sessionId: `session_${i}`,
          payment: {
            amount: '1000000000000000000',
            asset: 'ETH',
            network: 'ethereum'
          },
          timestamp: Date.now()
        },
        timestamp: Date.now(),
        priority: 200
      };

      const start = Date.now();
      await securityManager.encryptMessage(testMessage, keyPair.publicKey, keyPair.privateKey);
      const end = Date.now();
      times.push(end - start);
    }

    return this.calculateBenchmarkResult(times, '消息加密');
  }

  /**
   * 消息处理性能测试
   */
  private async benchmarkMessageProcessing(): Promise<BenchmarkResult> {
    logger.info('开始消息处理性能测试');
    
    const protocol = new XCMProtocol(createTestConfig());
    await protocol.initialize();

    const iterations = 50;
    const times: number[] = [];

    for (let i = 0; i < iterations; i++) {
      const testMessageData = JSON.stringify({
        version: 3,
        id: `test_msg_${i}`,
        source: {
          chainId: 'ethereum',
          chainType: ChainType.EVM,
          endpoint: 'https://eth-rpc.example.com',
          accountId: '0x1234567890123456789012345678901234567890'
        },
        destination: {
          chainId: 'polkadot',
          chainType: ChainType.PARACHAIN,
          endpoint: 'wss://rpc.polkadot.io',
          accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
        },
        type: XCMMessageType.PAYMENT_REQUEST,
        payload: {
          sessionId: `session_${i}`,
          payment: {
            amount: '1000000000000000000',
            asset: 'ETH',
            network: 'ethereum'
          },
          timestamp: Date.now()
        },
        timestamp: Date.now(),
        priority: 200
      });

      const start = Date.now();
      await protocol.processMessage(testMessageData);
      const end = Date.now();
      times.push(end - start);
    }

    await protocol.shutdown();

    return this.calculateBenchmarkResult(times, '消息处理');
  }

  /**
   * 支付协调性能测试
   */
  private async benchmarkPaymentCoordination(): Promise<BenchmarkResult> {
    logger.info('开始支付协调性能测试');
    
    const protocol = new XCMProtocol(createTestConfig());
    await protocol.initialize();

    const iterations = 20;
    const times: number[] = [];

    for (let i = 0; i < iterations; i++) {
      const paymentRequest: X402PaymentRequest = {
        amount: '1000000000000000000',
        asset: 'ETH',
        network: 'ethereum',
        scheme: 'transferWithAuthorization',
        signature: '0x1234567890abcdef',
        payer: '0x1234567890123456789012345678901234567890',
        payee: '0x0987654321098765432109876543210987654321',
        validAfter: Math.floor(Date.now() / 1000).toString(),
        validBefore: Math.floor(Date.now() / 1000 + 3600).toString(),
        nonce: `test_nonce_${i}`,
        chainId: 1,
        metadata: {
          description: '性能测试支付',
          reference: `perf_test_${i}`
        }
      };

      const destinationChain = {
        chainId: 'polkadot',
        chainType: ChainType.PARACHAIN,
        endpoint: 'wss://rpc.polkadot.io',
        accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
      };

      const start = Date.now();
      await protocol.createCrossChainPayment(paymentRequest, destinationChain);
      const end = Date.now();
      times.push(end - start);
    }

    await protocol.shutdown();

    return this.calculateBenchmarkResult(times, '支付协调');
  }

  /**
   * 计算性能测试结果
   */
  private calculateBenchmarkResult(times: number[], name: string): BenchmarkResult {
    const sorted = times.sort((a, b) => a - b);
    const sum = times.reduce((acc, time) => acc + time, 0);
    const average = sum / times.length;
    const min = Math.min(...times);
    const max = Math.max(...times);
    const median = sorted[Math.floor(sorted.length / 2)];
    const p95 = sorted[Math.floor(sorted.length * 0.95)];
    const p99 = sorted[Math.floor(sorted.length * 0.99)];
    const throughput = 1000 / average; // 每秒操作数

    return {
      name,
      iterations: times.length,
      min,
      max,
      average,
      median,
      p95,
      p99,
      throughput,
      unit: 'ms'
    };
  }

  /**
   * 生成性能报告
   */
  generateReport(results: {
    messageCreation: BenchmarkResult;
    messageRouting: BenchmarkResult;
    messageSigning: BenchmarkResult;
    messageEncryption: BenchmarkResult;
    messageProcessing: BenchmarkResult;
    paymentCoordination: BenchmarkResult;
  }): string {
    let report = '# XCM协议性能测试报告\n\n';
    report += `测试时间: ${new Date().toISOString()}\n\n`;

    Object.values(results).forEach(result => {
      report += `## ${result.name}\n`;
      report += `- 迭代次数: ${result.iterations}\n`;
      report += `- 平均耗时: ${result.average.toFixed(2)} ${result.unit}\n`;
      report += `- 最小耗时: ${result.min.toFixed(2)} ${result.unit}\n`;
      report += `- 最大耗时: ${result.max.toFixed(2)} ${result.unit}\n`;
      report += `- 中位数: ${result.median.toFixed(2)} ${result.unit}\n`;
      report += `- 95%分位数: ${result.p95.toFixed(2)} ${result.unit}\n`;
      report += `- 99%分位数: ${result.p99.toFixed(2)} ${result.unit}\n`;
      report += `- 吞吐量: ${result.throughput.toFixed(2)} ops/sec\n\n`;
    });

    return report;
  }
}

/**
 * 性能测试结果接口
 */
interface BenchmarkResult {
  name: string;
  iterations: number;
  min: number;
  max: number;
  average: number;
  median: number;
  p95: number;
  p99: number;
  throughput: number;
  unit: string;
}

/**
 * 运行性能测试
 */
export async function runPerformanceTest(): Promise<void> {
  const benchmark = new XCMPerformanceTest();
  
  try {
    const results = await benchmark.runAllBenchmarks();
    const report = benchmark.generateReport(results);
    
    console.log(report);
    
    // 保存报告到文件
    const fs = require('fs');
    fs.writeFileSync('performance-report.md', report);
    
    logger.info('性能测试完成，报告已保存到 performance-report.md');
  } catch (error) {
    logger.error('性能测试失败', { error: error.message });
    throw error;
  }
}

// 如果直接运行此文件，执行性能测试
if (require.main === module) {
  runPerformanceTest().catch(error => {
    logger.error('性能测试执行失败', { error: error.message });
    process.exit(1);
  });
}