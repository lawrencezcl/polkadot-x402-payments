#!/usr/bin/env node
/**
 * X402支付系统缓存性能测试脚本
 * 用于验证缓存策略优化的效果
 */

const Redis = require('ioredis');
const { performance } = require('perf_hooks');

class CachePerformanceTest {
  constructor() {
    this.redis = null;
    this.results = {
      timestamp: new Date().toISOString(),
      tests: {},
      summary: {}
    };
  }

  // 初始化Redis连接
  async init() {
    console.log('初始化Redis连接...');
    
    this.redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: process.env.REDIS_PORT || 6379,
      password: process.env.REDIS_PASSWORD,
      retryDelayOnFailover: 100,
      enableReadyCheck: true,
      maxRetriesPerRequest: 3,
      lazyConnect: true
    });

    this.redis.on('connect', () => console.log('Redis已连接'));
    this.redis.on('error', (err) => console.error('Redis错误:', err));
    this.redis.on('close', () => console.log('Redis连接已关闭'));

    await this.redis.connect();
    console.log('Redis连接成功');
  }

  // 清理测试数据
  async cleanup() {
    console.log('清理测试数据...');
    const patterns = [
      'test:read:*',
      'test:write:*',
      'test:delete:*',
      'test:batch:*',
      'test:concurrent:*'
    ];

    for (const pattern of patterns) {
      const keys = await this.redis.keys(pattern);
      if (keys.length > 0) {
        await this.redis.del(...keys);
      }
    }
  }

  // 读性能测试
  async testReadPerformance(keyCount = 1000, concurrency = 50) {
    console.log(`\n开始读性能测试: ${keyCount}个键, ${concurrency}并发`);
    
    const keys = Array.from({ length: keyCount }, (_, i) => `test:read:${i}`);
    const startTime = performance.now();
    
    // 预填充数据
    console.log('预填充测试数据...');
    const pipeline = this.redis.pipeline();
    for (const key of keys) {
      pipeline.set(key, `value_${key}`, 'EX', 3600);
    }
    await pipeline.exec();
    
    // 执行并发读取测试
    console.log('执行并发读取测试...');
    const promises = Array.from({ length: concurrency }, async () => {
      const testStart = performance.now();
      const testPipeline = this.redis.pipeline();
      
      for (const key of keys) {
        testPipeline.get(key);
      }
      
      await testPipeline.exec();
      const testEnd = performance.now();
      return testEnd - testStart;
    });
    
    const durations = await promises;
    const endTime = performance.now();
    
    const totalDuration = endTime - startTime;
    const operations = keyCount * concurrency;
    
    this.results.tests.read = {
      keyCount,
      concurrency,
      totalDuration: totalDuration.toFixed(2),
      operations,
      avgDuration: (durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(2),
      minDuration: Math.min(...durations).toFixed(2),
      maxDuration: Math.max(...durations).toFixed(2),
      throughput: (operations / (totalDuration / 1000)).toFixed(2),
      unit: 'ops/sec'
    };
    
    console.log('读性能测试完成:', this.results.tests.read);
    return this.results.tests.read;
  }

  // 写性能测试
  async testWritePerformance(keyCount = 1000, concurrency = 50) {
    console.log(`\n开始写性能测试: ${keyCount}个键, ${concurrency}并发`);
    
    const keys = Array.from({ length: keyCount }, (_, i) => `test:write:${i}`);
    const startTime = performance.now();
    
    const promises = Array.from({ length: concurrency }, async () => {
      const testStart = performance.now();
      const testPipeline = this.redis.pipeline();
      
      for (const key of keys) {
        testPipeline.set(key, `value_${key}`, 'EX', 3600);
      }
      
      await testPipeline.exec();
      const testEnd = performance.now();
      return testEnd - testStart;
    });
    
    const durations = await promises;
    const endTime = performance.now();
    
    const totalDuration = endTime - startTime;
    const operations = keyCount * concurrency;
    
    this.results.tests.write = {
      keyCount,
      concurrency,
      totalDuration: totalDuration.toFixed(2),
      operations,
      avgDuration: (durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(2),
      minDuration: Math.min(...durations).toFixed(2),
      maxDuration: Math.max(...durations).toFixed(2),
      throughput: (operations / (totalDuration / 1000)).toFixed(2),
      unit: 'ops/sec'
    };
    
    console.log('写性能测试完成:', this.results.tests.write);
    return this.results.tests.write;
  }

  // 删除性能测试
  async testDeletePerformance(keyCount = 1000, concurrency = 50) {
    console.log(`\n开始删除性能测试: ${keyCount}个键, ${concurrency}并发`);
    
    const keys = Array.from({ length: keyCount }, (_, i) => `test:delete:${i}`);
    
    // 预填充数据
    console.log('预填充测试数据...');
    const pipeline = this.redis.pipeline();
    for (const key of keys) {
      pipeline.set(key, `value_${key}`, 'EX', 3600);
    }
    await pipeline.exec();
    
    const startTime = performance.now();
    
    const promises = Array.from({ length: concurrency }, async () => {
      const testStart = performance.now();
      const testPipeline = this.redis.pipeline();
      
      for (const key of keys) {
        testPipeline.del(key);
      }
      
      await testPipeline.exec();
      const testEnd = performance.now();
      return testEnd - testStart;
    });
    
    const durations = await promises;
    const endTime = performance.now();
    
    const totalDuration = endTime - startTime;
    const operations = keyCount * concurrency;
    
    this.results.tests.delete = {
      keyCount,
      concurrency,
      totalDuration: totalDuration.toFixed(2),
      operations,
      avgDuration: (durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(2),
      minDuration: Math.min(...durations).toFixed(2),
      maxDuration: Math.max(...durations).toFixed(2),
      throughput: (operations / (totalDuration / 1000)).toFixed(2),
      unit: 'ops/sec'
    };
    
    console.log('删除性能测试完成:', this.results.tests.delete);
    return this.results.tests.delete;
  }

  // 批量操作测试
  async testBatchOperations(batchSize = 100, operationCount = 100) {
    console.log(`\n开始批量操作测试: 批次大小${batchSize}, ${operationCount}个批次`);
    
    const startTime = performance.now();
    let totalOperations = 0;
    
    // 批量写入测试
    console.log('批量写入测试...');
    for (let i = 0; i < operationCount; i++) {
      const pipeline = this.redis.pipeline();
      const batchKeys = Array.from({ length: batchSize }, (_, j) => `test:batch:${i}:${j}`);
      
      for (const key of batchKeys) {
        pipeline.set(key, `value_${key}`, 'EX', 3600);
      }
      
      await pipeline.exec();
      totalOperations += batchSize;
    }
    
    const middleTime = performance.now();
    
    // 批量读取测试
    console.log('批量读取测试...');
    for (let i = 0; i < operationCount; i++) {
      const pipeline = this.redis.pipeline();
      const batchKeys = Array.from({ length: batchSize }, (_, j) => `test:batch:${i}:${j}`);
      
      for (const key of batchKeys) {
        pipeline.get(key);
      }
      
      await pipeline.exec();
    }
    
    const endTime = performance.now();
    
    this.results.tests.batch = {
      batchSize,
      operationCount,
      writeDuration: (middleTime - startTime).toFixed(2),
      readDuration: (endTime - middleTime).toFixed(2),
      totalDuration: (endTime - startTime).toFixed(2),
      totalOperations: totalOperations * 2, // 读和写
      writeThroughput: (totalOperations / ((middleTime - startTime) / 1000)).toFixed(2),
      readThroughput: (totalOperations / ((endTime - middleTime) / 1000)).toFixed(2),
      unit: 'ops/sec'
    };
    
    console.log('批量操作测试完成:', this.results.tests.batch);
    return this.results.tests.batch;
  }

  // 内存使用测试
  async testMemoryUsage() {
    console.log('\n测试内存使用情况...');
    
    const info = await this.redis.info('memory');
    const memoryStats = this.parseRedisInfo(info);
    
    this.results.tests.memory = {
      used_memory: memoryStats.used_memory,
      used_memory_human: memoryStats.used_memory_human,
      used_memory_peak: memoryStats.used_memory_peak,
      used_memory_peak_human: memoryStats.used_memory_peak_human,
      mem_fragmentation_ratio: memoryStats.mem_fragmentation_ratio
    };
    
    console.log('内存使用测试完成:', this.results.tests.memory);
    return this.results.tests.memory;
  }

  // 命中率测试
  async testHitRate() {
    console.log('\n测试缓存命中率...');
    
    const testKeys = Array.from({ length: 100 }, (_, i) => `test:hitrate:${i}`);
    
    // 清空相关键
    await this.redis.del(...testKeys);
    
    // 第一轮：全部miss
    const missStart = performance.now();
    for (const key of testKeys) {
      await this.redis.get(key);
    }
    const missEnd = performance.now();
    
    // 第二轮：全部hit
    for (const key of testKeys) {
      await this.redis.set(key, `value_${key}`, 'EX', 3600);
    }
    
    const hitStart = performance.now();
    for (const key of testKeys) {
      await this.redis.get(key);
    }
    const hitEnd = performance.now();
    
    this.results.tests.hitRate = {
      testKeys: testKeys.length,
      missDuration: (missEnd - missStart).toFixed(2),
      hitDuration: (hitEnd - hitStart).toFixed(2),
      improvement: ((missEnd - missStart) / (hitEnd - hitStart)).toFixed(2) + 'x faster'
    };
    
    console.log('命中率测试完成:', this.results.tests.hitRate);
    return this.results.tests.hitRate;
  }

  // 解析Redis INFO输出
  parseRedisInfo(info) {
    const lines = info.split('\r\n');
    const result = {};
    
    for (const line of lines) {
      if (line.includes(':')) {
        const [key, value] = line.split(':');
        result[key] = value;
      }
    }
    
    return result;
  }

  // 生成测试报告
  generateReport() {
    const readThroughput = parseFloat(this.results.tests.read?.throughput || 0);
    const writeThroughput = parseFloat(this.results.tests.write?.throughput || 0);
    const deleteThroughput = parseFloat(this.results.tests.delete?.throughput || 0);
    
    this.results.summary = {
      overall_throughput: ((readThroughput + writeThroughput + deleteThroughput) / 3).toFixed(2),
      performance_grade: this.calculatePerformanceGrade(readThroughput, writeThroughput),
      recommendations: this.generateRecommendations(),
      timestamp: new Date().toISOString()
    };
    
    return this.results;
  }

  // 计算性能等级
  calculatePerformanceGrade(readTps, writeTps) {
    const avgTps = (readTps + writeTps) / 2;
    
    if (avgTps >= 50000) return 'A+ (优秀)';
    if (avgTps >= 30000) return 'A (良好)';
    if (avgTps >= 15000) return 'B (中等)';
    if (avgTps >= 5000) return 'C (一般)';
    return 'D (需要优化)';
  }

  // 生成优化建议
  generateRecommendations() {
    const recommendations = [];
    
    const readTps = parseFloat(this.results.tests.read?.throughput || 0);
    const writeTps = parseFloat(this.results.tests.write?.throughput || 0);
    
    if (readTps < 10000) {
      recommendations.push({
        type: 'performance',
        priority: 'high',
        message: '读性能较低，建议启用Redis Pipeline和批量操作'
      });
    }
    
    if (writeTps < 5000) {
      recommendations.push({
        type: 'performance',
        priority: 'medium',
        message: '写性能较低，建议使用异步写入和写回策略'
      });
    }
    
    const memoryUsage = this.results.tests.memory?.mem_fragmentation_ratio;
    if (memoryUsage && parseFloat(memoryUsage) > 1.5) {
      recommendations.push({
        type: 'memory',
        priority: 'medium',
        message: '内存碎片率较高，建议重启Redis服务'
      });
    }
    
    if (recommendations.length === 0) {
      recommendations.push({
        type: 'general',
        priority: 'info',
        message: '缓存性能表现良好，无需特殊优化'
      });
    }
    
    return recommendations;
  }

  // 运行完整测试套件
  async runFullTestSuite() {
    try {
      console.log('========================================');
      console.log('X402支付系统缓存性能测试开始');
      console.log('========================================');
      
      await this.init();
      
      // 运行各项测试
      await this.testReadPerformance();
      await this.testWritePerformance();
      await this.testDeletePerformance();
      await this.testBatchOperations();
      await this.testMemoryUsage();
      await this.testHitRate();
      
      // 生成报告
      const report = this.generateReport();
      
      // 清理测试数据
      await this.cleanup();
      
      // 输出结果
      console.log('\n========================================');
      console.log('测试结果总结');
      console.log('========================================');
      console.log(JSON.stringify(report, null, 2));
      
      // 保存报告到文件
      const fs = require('fs');
      const reportPath = `/tmp/cache_performance_report_${Date.now()}.json`;
      fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
      console.log(`\n详细报告已保存到: ${reportPath}`);
      
      return report;
      
    } catch (error) {
      console.error('测试过程中发生错误:', error);
      throw error;
    } finally {
      if (this.redis) {
        await this.redis.quit();
      }
    }
  }
}

// 主函数
async function main() {
  const test = new CachePerformanceTest();
  
  try {
    await test.runFullTestSuite();
    console.log('\n✅ 缓存性能测试完成');
    process.exit(0);
  } catch (error) {
    console.error('\n❌ 缓存性能测试失败:', error);
    process.exit(1);
  }
}

// 如果直接运行此脚本
if (require.main === module) {
  main();
}

module.exports = CachePerformanceTest;