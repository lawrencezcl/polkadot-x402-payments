/**
 * 跨链支付测试工具函数的单元测试
 */

const { 
  NetworkUtils, 
  ValidationUtils, 
  PerformanceUtils, 
  FileUtils, 
  RandomUtils,
  TimeUtils,
  ErrorUtils 
} = require('../utils/test-utils');

describe('测试工具函数', () => {
  
  describe('ValidationUtils', () => {
    
    describe('地址格式验证', () => {
      test('应该验证有效的Substrate地址', () => {
        const validAddress = '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY';
        expect(ValidationUtils.isValidAddress(validAddress, 'ss58')).toBe(true);
      });
      
      test('应该验证有效的Ethereum地址', () => {
        const validAddress = '0x742d35Cc6634C0532925a3b8D4c9c96C7a0c9c6f';
        expect(ValidationUtils.isValidAddress(validAddress, 'ethereum')).toBe(true);
      });
      
      test('应该拒绝无效的地址', () => {
        const invalidAddress = 'invalid_address';
        expect(ValidationUtils.isValidAddress(invalidAddress, 'ss58')).toBe(false);
        expect(ValidationUtils.isValidAddress(invalidAddress, 'ethereum')).toBe(false);
      });
      
      test('应该处理null和undefined地址', () => {
        expect(ValidationUtils.isValidAddress(null)).toBe(false);
        expect(ValidationUtils.isValidAddress(undefined)).toBe(false);
      });
    });
    
    describe('金额格式验证', () => {
      test('应该验证有效的金额', () => {
        expect(ValidationUtils.isValidAmount('1000000000000000000')).toBe(true);
        expect(ValidationUtils.isValidAmount(1000000000000000000n)).toBe(true);
        expect(ValidationUtils.isValidAmount(0n)).toBe(true);
      });
      
      test('应该拒绝负数金额', () => {
        expect(ValidationUtils.isValidAmount('-100')).toBe(false);
        expect(ValidationUtils.isValidAmount(-100n)).toBe(false);
      });
      
      test('应该拒绝无效格式', () => {
        expect(ValidationUtils.isValidAmount('invalid')).toBe(false);
        expect(ValidationUtils.isValidAmount(null)).toBe(false);
      });
    });
    
    describe('交易哈希验证', () => {
      test('应该验证有效的交易哈希', () => {
        const validHash = '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef';
        expect(ValidationUtils.isValidTransactionHash(validHash)).toBe(true);
      });
      
      test('应该拒绝无效的交易哈希', () => {
        expect(ValidationUtils.isValidTransactionHash('invalid_hash')).toBe(false);
        expect(ValidationUtils.isValidTransactionHash('0x123')).toBe(false);
      });
    });
    
    describe('XCM消息验证', () => {
      test('应该验证有效的XCM消息', () => {
        const validMessage = {
          V3: {
            instructions: [
              { WithdrawAsset: [{ id: { Concrete: { parents: 0, interior: { Here: true } } }, fun: { Fungible: 1000000000000 } }] }
            ]
          }
        };
        
        const result = ValidationUtils.validateXCMMessage(validMessage);
        expect(result.valid).toBe(true);
        expect(result.error).toBeUndefined();
      });
      
      test('应该拒绝无效的XCM消息', () => {
        const invalidMessage = { V2: {} };
        const result = ValidationUtils.validateXCMMessage(invalidMessage);
        expect(result.valid).toBe(false);
        expect(result.error).toContain('不支持的XCM版本');
      });
      
      test('应该拒绝空消息', () => {
        expect(ValidationUtils.validateXCMMessage(null).valid).toBe(false);
        expect(ValidationUtils.validateXCMMessage({}).valid).toBe(false);
      });
    });
  });
  
  describe('RandomUtils', () => {
    
    test('应该生成有效的随机地址', () => {
      const address = RandomUtils.generateRandomAddress('ss58');
      expect(address).toHaveLength(48);
      expect(address).toStartWith('5');
      expect(ValidationUtils.isValidAddress(address, 'ss58')).toBe(true);
    });
    
    test('应该生成有效的随机金额', () => {
      const min = 1000000n;
      const max = 1000000000000n;
      const amount = RandomUtils.generateRandomAmount(min, max);
      
      expect(typeof amount).toBe('bigint');
      expect(amount).toBeGreaterThanOrEqual(min);
      expect(amount).toBeLessThanOrEqual(max);
    });
    
    test('应该生成有效的随机交易哈希', () => {
      const hash = RandomUtils.generateRandomTransactionHash();
      expect(hash).toHaveLength(66); // 0x + 64 hex chars
      expect(hash).toStartWith('0x');
      expect(ValidationUtils.isValidTransactionHash(hash)).toBe(true);
    });
    
    test('应该生成有效的随机链ID', () => {
      const chainId = RandomUtils.generateRandomChainId();
      const validChains = ['polkadot', 'kusama', 'ethereum', 'binance', 'avalanche', 'fantom'];
      expect(validChains).toContain(chainId);
    });
  });
  
  describe('TimeUtils', () => {
    
    test('应该正确格式化持续时间', () => {
      expect(TimeUtils.formatDuration(1000)).toBe('1s');
      expect(TimeUtils.formatDuration(60000)).toBe('1m 0s');
      expect(TimeUtils.formatDuration(3661000)).toBe('1h 1m 1s');
    });
    
    test('应该返回有效的ISO时间字符串', () => {
      const isoString = TimeUtils.getISOString();
      expect(typeof isoString).toBe('string');
      expect(isoString).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    });
    
    test('应该返回有效的Unix时间戳', () => {
      const timestamp = TimeUtils.getTimestamp();
      expect(typeof timestamp).toBe('number');
      expect(timestamp).toBeGreaterThan(0);
    });
  });
  
  describe('PerformanceUtils', () => {
    
    test('应该正确测量函数执行时间', async () => {
      const testFunction = async (data) => {
        await new Promise(resolve => setTimeout(resolve, 100));
        return data * 2;
      };
      
      const result = await PerformanceUtils.measureExecutionTime(testFunction, 5);
      
      expect(result.result).toBe(10);
      expect(result.executionTime).toBeGreaterThanOrEqual(100);
      expect(result.executionTime).toBeLessThan(200);
      expect(result.timestamp).toBeDefined();
    });
    
    test('应该正确计算统计指标', () => {
      const values = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
      const stats = PerformanceUtils.calculateStatistics(values);
      
      expect(stats.count).toBe(10);
      expect(stats.min).toBe(1);
      expect(stats.max).toBe(10);
      expect(stats.mean).toBe(5.5);
      expect(stats.median).toBe(5.5);
      expect(stats.p95).toBe(9.5);
      expect(stats.p99).toBe(9.9);
    });
    
    test('应该处理空数组', () => {
      const stats = PerformanceUtils.calculateStatistics([]);
      
      expect(stats.count).toBe(0);
      expect(stats.min).toBe(0);
      expect(stats.max).toBe(0);
      expect(stats.mean).toBe(0);
    });
  });
  
  describe('ErrorUtils', () => {
    
    test('应该创建自定义错误', () => {
      const error = ErrorUtils.createError('测试错误', 'TEST_ERROR', { details: '额外信息' });
      
      expect(error.message).toBe('测试错误');
      expect(error.code).toBe('TEST_ERROR');
      expect(error.details).toEqual({ details: '额外信息' });
    });
    
    test('应该正确分类错误', () => {
      expect(ErrorUtils.categorizeError(new Error('Network connection failed'))).toBe('network');
      expect(ErrorUtils.categorizeError(new Error('Request timeout'))).toBe('timeout');
      expect(ErrorUtils.categorizeError(new Error('Validation error'))).toBe('validation');
      expect(ErrorUtils.categorizeError(new Error('Unknown error'))).toBe('unknown');
    });
    
    test('重试装饰器应该正常工作', async () => {
      let callCount = 0;
      const testFunction = async () => {
        callCount++;
        if (callCount < 3) {
          throw new Error('Temporary error');
        }
        return 'success';
      };
      
      const retryFunction = ErrorUtils.retry(testFunction, 3, 10);
      const result = await retryFunction();
      
      expect(result).toBe('success');
      expect(callCount).toBe(3);
    });
  });
});