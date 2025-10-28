/**
 * 跨链支付功能的集成测试
 */

const CrossChainTestRunner = require('../run-tests');

describe('跨链支付集成测试', () => {
  
  let runner;
  
  beforeEach(() => {
    runner = new CrossChainTestRunner();
  });
  
  afterEach(() => {
    runner = null;
  });
  
  describe('测试运行器', () => {
    
    test('应该能够初始化测试套件', () => {
      runner.initializeTestSuites();
      expect(runner.testSuites).toBeDefined();
      expect(runner.testSuites.length).toBeGreaterThan(0);
    });
    
    test('应该能够选择测试套件', () => {
      runner.initializeTestSuites();
      
      // 测试选择所有套件
      const allSuites = runner.selectTestSuites('all');
      expect(allSuites.length).toBe(runner.testSuites.length);
      
      // 测试按名称选择
      const xcmSuite = runner.selectTestSuites('XCM跨链消息传递测试');
      expect(xcmSuite.length).toBe(1);
      expect(xcmSuite[0].name).toBe('XCM跨链消息传递测试');
      
      // 测试按关键字选择
      const assetSuites = runner.selectTestSuites('资产');
      expect(assetSuites.length).toBe(1);
      expect(assetSuites[0].name).toContain('资产');
    });
    
    test('应该能够生成摘要', () => {
      // 模拟测试结果
      runner.globalResults = [
        {
          testSuite: '测试套件1',
          results: [
            { testName: '测试1', status: 'passed', duration: 1000 },
            { testName: '测试2', status: 'failed', duration: 500 }
          ]
        },
        {
          testSuite: '测试套件2',
          results: [
            { testName: '测试3', status: 'passed', duration: 800 }
          ]
        }
      ];
      
      const summary = runner.generateSummary();
      
      expect(summary.totalTestSuites).toBe(2);
      expect(summary.totalTests).toBe(3);
      expect(summary.passedTests).toBe(2);
      expect(summary.failedTests).toBe(1);
      expect(summary.passRate).toBe('66.67%');
    });
    
    test('应该能够生成建议', () => {
      // 模拟失败的测试结果
      runner.globalResults = [
        {
          testSuite: 'XCM测试',
          results: [
            { testName: '测试1', status: 'failed', duration: 1000, error: '网络错误' }
          ]
        }
      ];
      
      const recommendations = runner.generateRecommendations();
      
      expect(recommendations.length).toBeGreaterThan(0);
      expect(recommendations[0].category).toBe('测试失败');
      expect(recommendations[0].priority).toBe('high');
    });
  });
  
  describe('配置验证', () => {
    
    test('应该能够加载测试配置', () => {
      const config = require('../config/test-config.js');
      
      expect(config).toBeDefined();
      expect(config.networks).toBeDefined();
      expect(config.testParams).toBeDefined();
      expect(config.benchmarks).toBeDefined();
      expect(config.alerts).toBeDefined();
    });
    
    test('配置应该包含必要的网络', () => {
      const config = require('../config/test-config.js');
      const requiredNetworks = ['polkadot', 'ethereum'];
      
      requiredNetworks.forEach(network => {
        expect(config.networks[network]).toBeDefined();
        expect(config.networks[network].endpoint).toBeDefined();
      });
    });
    
    test('配置应该包含性能基准', () => {
      const config = require('../config/test-config.js');
      
      expect(config.benchmarks.throughputTPS).toBeDefined();
      expect(config.benchmarks.xcmMessageLatency).toBeDefined();
      expect(config.benchmarks.maxCPUUsage).toBeDefined();
    });
  });
  
  describe('工具函数集成', () => {
    
    test('网络工具应该能够检查连接', async () => {
      // 使用一个已知存在的端点进行测试
      const result = await NetworkUtils.testConnection('https://httpbin.org/status/200', 5000);
      expect(typeof result).toBe('boolean');
    });
    
    test('验证工具应该能够验证复杂数据', () => {
      // 测试XCM消息验证
      const complexXCM = {
        V3: {
          instructions: [
            {
              WithdrawAsset: [
                {
                  id: { Concrete: { parents: 0, interior: { Here: true } } },
                  fun: { Fungible: 1000000000000 }
                }
              ]
            },
            {
              DepositAsset: {
                assets: {
                  id: { Concrete: { parents: 0, interior: { Here: true } } },
                  fun: { Fungible: 900000000000 }
                },
                beneficiary: {
                  parents: 0,
                  interior: { X1: { AccountId32: { id: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY' } } }
                }
              }
            }
          ]
        }
      };
      
      const result = ValidationUtils.validateXCMMessage(complexXCM);
      expect(result.valid).toBe(true);
    });
    
    test('性能工具应该能够测量复杂操作', async () => {
      const complexOperation = async (data) => {
        // 模拟复杂的异步操作
        await new Promise(resolve => setTimeout(resolve, 50));
        
        const processed = data.map(item => item * 2);
        
        await new Promise(resolve => setTimeout(resolve, 30));
        
        return processed;
      };
      
      const testData = [1, 2, 3, 4, 5];
      const result = await PerformanceUtils.measureExecutionTime(complexOperation, testData);
      
      expect(Array.isArray(result.result)).toBe(true);
      expect(result.result).toEqual([2, 4, 6, 8, 10]);
      expect(result.executionTime).toBeGreaterThan(80); // 至少80ms
    });
  });
  
  describe('错误处理', () => {
    
    test('应该能够处理网络连接错误', async () => {
      const invalidEndpoint = 'invalid://endpoint';
      const result = await NetworkUtils.testConnection(invalidEndpoint, 1000);
      expect(result).toBe(false);
    });
    
    test('应该能够处理无效的XCM消息', () => {
      const invalidMessages = [
        null,
        undefined,
        {},
        { V2: {} },
        { V3: {} },
        { V3: { instructions: [] } },
        { V3: { instructions: [{ InvalidInstruction: {} }] } }
      ];
      
      invalidMessages.forEach(message => {
        const result = ValidationUtils.validateXCMMessage(message);
        expect(result.valid).toBe(false);
        expect(result.error).toBeDefined();
      });
    });
    
    test('重试机制应该能够处理临时错误', async () => {
      let attemptCount = 0;
      const flakyFunction = async () => {
        attemptCount++;
        if (attemptCount < 3) {
          throw new Error('Temporary failure');
        }
        return 'Success';
      };
      
      const retryFunction = ErrorUtils.retry(flakyFunction, 3, 10);
      const result = await retryFunction();
      
      expect(result).toBe('Success');
      expect(attemptCount).toBe(3);
    });
  });
  
  describe('性能基准', () => {
    
    test('应该能够测量并发操作性能', async () => {
      const operations = Array.from({ length: 5 }, (_, i) => 
        () => PerformanceUtils.measureExecutionTime(
          async (data) => {
            await new Promise(resolve => setTimeout(resolve, 10));
            return data * i;
          },
          i + 1
        )
      );
      
      const results = await PerformanceUtils.executeConcurrently(operations, 3);
      
      expect(results).toHaveLength(5);
      results.forEach(result => {
        expect(result.executionTime).toBeGreaterThanOrEqual(10);
        expect(result.result).toBeDefined();
      });
    });
    
    test('应该能够计算并发性能统计', () => {
      const latencies = [100, 120, 110, 130, 105, 125, 115, 135, 108, 122];
      const stats = PerformanceUtils.calculateStatistics(latencies);
      
      expect(stats.count).toBe(10);
      expect(stats.mean).toBeCloseTo(117, 0);
      expect(stats.min).toBe(100);
      expect(stats.max).toBe(135);
      expect(stats.p95).toBeGreaterThan(stats.median);
    });
  });
});