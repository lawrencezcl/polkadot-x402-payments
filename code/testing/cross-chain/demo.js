/**
 * 跨链支付测试框架演示脚本
 * 展示如何使用测试框架进行跨链支付功能验证
 */

const CrossChainTestRunner = require('./run-tests');
const { NetworkUtils, ValidationUtils, PerformanceUtils } = require('./utils/test-utils');

/**
 * 演示跨链支付测试框架的使用
 */
class CrossChainTestDemo {
  constructor() {
    this.runner = new CrossChainTestRunner();
  }

  /**
   * 运行完整演示
   */
  async runDemo() {
    console.log('🎬 跨链支付测试框架演示开始\n');
    console.log('='.repeat(80));
    
    try {
      // 1. 展示环境检查
      await this.demoEnvironmentCheck();
      
      // 2. 展示网络连接测试
      await this.demoNetworkConnectivity();
      
      // 3. 展示数据验证
      await this.demoDataValidation();
      
      // 4. 展示性能测试
      await this.demoPerformanceTest();
      
      // 5. 展示完整测试套件
      await this.demoFullTestSuite();
      
      // 6. 展示报告生成
      await this.demoReportGeneration();
      
      console.log('\n' + '='.repeat(80));
      console.log('🎉 演示完成！跨链支付测试框架运行正常。');
      
    } catch (error) {
      console.error('❌ 演示过程中发生错误:', error.message);
    }
  }

  /**
   * 演示环境检查
   */
  async demoEnvironmentCheck() {
    console.log('\n📋 1. 环境检查演示');
    console.log('-'.repeat(40));
    
    // 检查Node.js版本
    console.log(`Node.js版本: ${process.version}`);
    console.log(`平台: ${process.platform}`);
    console.log(`架构: ${process.arch}`);
    
    // 检查必要的模块
    const requiredModules = ['fs', 'path', 'crypto', 'util'];
    for (const module of requiredModules) {
      try {
        require.resolve(module);
        console.log(`✅ ${module} 模块可用`);
      } catch (error) {
        console.log(`❌ ${module} 模块不可用`);
      }
    }
    
    // 检查测试配置
    try {
      const config = require('./config/test-config.js');
      console.log(`✅ 测试配置加载成功，包含 ${Object.keys(config.networks).length} 个网络配置`);
    } catch (error) {
      console.log(`❌ 测试配置加载失败: ${error.message}`);
    }
    
    await this.delay(1000);
  }

  /**
   * 演示网络连接测试
   */
  async demoNetworkConnectivity() {
    console.log('\n🌐 2. 网络连接测试演示');
    console.log('-'.repeat(40));
    
    const networks = [
      { name: 'Polkadot', endpoint: 'ws://localhost:9944' },
      { name: 'Ethereum', endpoint: 'http://localhost:8545' },
      { name: 'Binance', endpoint: 'https://data-seed-prebsc-1-s1.binance.org:8545' }
    ];
    
    for (const network of networks) {
      console.log(`测试 ${network.name} 连接: ${network.endpoint}`);
      
      try {
        const isConnected = await NetworkUtils.testConnection(network.endpoint, 3000);
        if (isConnected) {
          console.log(`✅ ${network.name} 连接成功`);
        } else {
          console.log(`⚠️ ${network.name} 连接失败 (模拟环境正常)`);
        }
      } catch (error) {
        console.log(`❌ ${network.name} 连接错误: ${error.message}`);
      }
      
      await this.delay(500);
    }
  }

  /**
   * 演示数据验证
   */
  async demoDataValidation() {
    console.log('\n🔍 3. 数据验证演示');
    console.log('-'.repeat(40));
    
    // 验证地址格式
    const addresses = [
      { address: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY', type: 'ss58' },
      { address: '0x742d35Cc6634C0532925a3b8D4c9c96C7a0c9c6f', type: 'ethereum' },
      { address: 'invalid_address', type: 'ss58' }
    ];
    
    console.log('地址格式验证:');
    addresses.forEach(addr => {
      const isValid = ValidationUtils.isValidAddress(addr.address, addr.type);
      console.log(`  ${addr.address.substring(0, 20)}... (${addr.type}): ${isValid ? '✅' : '❌'}`);
    });
    
    // 验证金额格式
    console.log('\n金额格式验证:');
    const amounts = ['1000000000000000000', '0', '-100', 'invalid'];
    amounts.forEach(amount => {
      const isValid = ValidationUtils.isValidAmount(amount);
      console.log(`  ${amount}: ${isValid ? '✅' : '❌'}`);
    });
    
    // 验证交易哈希
    console.log('\n交易哈希验证:');
    const hashes = [
      '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
      'invalid_hash',
      '1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef'
    ];
    hashes.forEach(hash => {
      const isValid = ValidationUtils.isValidTransactionHash(hash);
      console.log(`  ${hash.substring(0, 20)}...: ${isValid ? '✅' : '❌'}`);
    });
    
    // 验证XCM消息
    console.log('\nXCM消息验证:');
    const validXCM = {
      V3: {
        instructions: [
          { WithdrawAsset: [{ id: { Concrete: { parents: 0, interior: { Here: true } } }, fun: { Fungible: 1000000000000 } }] },
          { DepositAsset: { assets: { id: { Concrete: { parents: 0, interior: { Here: true } } }, fun: { Fungible: 900000000000 } }, beneficiary: { parents: 0, interior: { X1: { AccountId32: { id: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY' } } } } } }
        ]
      }
    };
    
    const invalidXCM = { V2: {} };
    
    const validResult = ValidationUtils.validateXCMMessage(validXCM);
    const invalidResult = ValidationUtils.validateXCMMessage(invalidXCM);
    
    console.log(`  有效XCM消息: ${validResult.valid ? '✅' : '❌'}`);
    console.log(`  无效XCM消息: ${invalidResult.valid ? '❌' : '✅'}`);
    
    await this.delay(1000);
  }

  /**
   * 演示性能测试
   */
  async demoPerformanceTest() {
    console.log('\n⚡ 4. 性能测试演示');
    console.log('-'.repeat(40));
    
    // 模拟函数执行时间测量
    console.log('函数执行时间测量:');
    
    const testFunction = async (data) => {
      // 模拟异步处理
      await new Promise(resolve => setTimeout(resolve, Math.random() * 100 + 50));
      return data * 2;
    };
    
    for (let i = 0; i < 3; i++) {
      const result = await PerformanceUtils.measureExecutionTime(testFunction, i + 1);
      console.log(`  执行 ${i + 1}: ${result.executionTime.toFixed(2)}ms`);
    }
    
    // 模拟并发执行
    console.log('\n并发执行测试:');
    const functions = Array.from({ length: 5 }, (_, i) => 
      () => PerformanceUtils.measureExecutionTime(testFunction, i + 1)
    );
    
    const concurrentResults = await PerformanceUtils.executeConcurrently(functions, 3);
    concurrentResults.forEach((result, index) => {
      console.log(`  并发任务 ${index + 1}: ${result.executionTime.toFixed(2)}ms`);
    });
    
    // 统计指标计算
    console.log('\n统计指标计算:');
    const sampleData = [100, 150, 120, 180, 90, 200, 110, 160, 130, 170];
    const stats = PerformanceUtils.calculateStatistics(sampleData);
    
    console.log(`  样本数量: ${stats.count}`);
    console.log(`  平均值: ${stats.mean}ms`);
    console.log(`  中位数: ${stats.median}ms`);
    console.log(`  标准差: ${stats.stdDev}ms`);
    console.log(`  P95: ${stats.p95}ms`);
    
    await this.delay(1000);
  }

  /**
   * 演示完整测试套件
   */
  async demoFullTestSuite() {
    console.log('\n🧪 5. 完整测试套件演示');
    console.log('-'.repeat(40));
    
    console.log('运行快速测试套件 (仅XCM和路由测试)...');
    
    try {
      // 只运行部分测试套件进行演示
      const results = await this.runner.runAllTests({
        testSuites: ['XCM跨链消息传递测试', '跨链支付路由和负载均衡测试'],
        parallel: false,
        generateReport: false,
        saveResults: false
      });
      
      console.log('✅ 演示测试套件执行完成');
      
    } catch (error) {
      console.log(`⚠️ 演示测试套件执行遇到问题: ${error.message}`);
      console.log('这是正常的，因为演示环境中可能没有真实的网络连接');
    }
    
    await this.delay(1000);
  }

  /**
   * 演示报告生成
   */
  async demoReportGeneration() {
    console.log('\n📊 6. 报告生成演示');
    console.log('-'.repeat(40));
    
    // 生成模拟测试结果
    const mockResults = {
      timestamp: new Date().toISOString(),
      summary: {
        totalTestSuites: 5,
        totalTests: 25,
        passedTests: 22,
        failedTests: 3,
        passRate: '88.00%',
        totalDuration: '125.67 秒'
      },
      testSuites: [
        {
          testSuite: 'XCM跨链消息传递测试',
          results: [
            { testName: 'XCM消息发送测试', status: 'passed', duration: 1234 },
            { testName: 'XCM消息接收测试', status: 'passed', duration: 987 },
            { testName: 'XCM消息路由测试', status: 'failed', duration: 543, error: '模拟错误' }
          ]
        },
        {
          testSuite: '跨链资产转移完整性验证测试',
          results: [
            { testName: '转移前余额验证测试', status: 'passed', duration: 456 },
            { testName: '资产转移过程监控测试', status: 'passed', duration: 789 }
          ]
        }
      ],
      recommendations: [
        {
          category: '测试失败',
          priority: 'high',
          description: '有 1 个测试套件存在失败用例，需要优先处理',
          actionItems: ['- 检查 XCM跨链消息传递测试 的失败用例']
        }
      ]
    };
    
    console.log('生成的测试摘要:');
    console.log(`  测试套件总数: ${mockResults.summary.totalTestSuites}`);
    console.log(`  测试用例总数: ${mockResults.summary.totalTests}`);
    console.log(`  通过测试: ${mockResults.summary.passedTests}`);
    console.log(`  失败测试: ${mockResults.summary.failedTests}`);
    console.log(`  成功率: ${mockResults.summary.passRate}`);
    console.log(`  总执行时间: ${mockResults.summary.totalDuration}`);
    
    console.log('\n建议事项:');
    mockResults.recommendations.forEach(rec => {
      console.log(`  [${rec.priority}] ${rec.description}`);
      rec.actionItems.forEach(item => console.log(`    ${item}`));
    });
    
    // 演示文件保存
    try {
      const fs = require('fs');
      const path = require('path');
      
      const reportsDir = './reports';
      if (!fs.existsSync(reportsDir)) {
        fs.mkdirSync(reportsDir, { recursive: true });
      }
      
      const demoReportPath = path.join(reportsDir, 'demo-report.json');
      fs.writeFileSync(demoReportPath, JSON.stringify(mockResults, null, 2));
      console.log(`\n✅ 演示报告已保存到: ${demoReportPath}`);
      
    } catch (error) {
      console.log(`\n⚠️ 报告保存失败: ${error.message}`);
    }
    
    await this.delay(1000);
  }

  /**
   * 延迟函数
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 展示帮助信息
   */
  showHelp() {
    console.log(`
跨链支付测试框架演示脚本

使用方法:
  node demo.js [选项]

选项:
  --help, -h     显示帮助信息
  --full         运行完整演示 (默认)
  --quick        运行快速演示
  --network      仅演示网络测试
  --validation   仅演示数据验证
  --performance  仅演示性能测试

示例:
  node demo.js --full        # 运行完整演示
  node demo.js --quick       # 运行快速演示
  node demo.js --network     # 仅演示网络测试
`);
  }
}

// 主程序入口
if (require.main === module) {
  const args = process.argv.slice(2);
  const demo = new CrossChainTestDemo();
  
  // 解析命令行参数
  if (args.includes('--help') || args.includes('-h')) {
    demo.showHelp();
    process.exit(0);
  }
  
  if (args.includes('--quick')) {
    // 快速演示
    console.log('🚀 运行快速演示...\n');
    demo.runDemo().catch(console.error);
  } else if (args.includes('--network')) {
    // 仅网络测试演示
    console.log('🌐 网络连接测试演示...\n');
    demo.demoNetworkConnectivity().catch(console.error);
  } else if (args.includes('--validation')) {
    // 仅数据验证演示
    console.log('🔍 数据验证演示...\n');
    demo.demoDataValidation().catch(console.error);
  } else if (args.includes('--performance')) {
    // 仅性能测试演示
    console.log('⚡ 性能测试演示...\n');
    demo.demoPerformanceTest().catch(console.error);
  } else {
    // 默认完整演示
    console.log('🎬 跨链支付测试框架完整演示\n');
    demo.runDemo().catch(console.error);
  }
}

module.exports = CrossChainTestDemo;