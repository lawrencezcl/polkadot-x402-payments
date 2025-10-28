#!/usr/bin/env node

/**
 * 波卡网络测试脚本
 * 提供简单的命令行接口来运行各种测试
 */

const { NetworkTestRunner } = require('./test-runner');
const { getEnvironmentConfig, loadTestConfig, validateConfig } = require('./test-config');

// 命令行参数解析
function parseArgs() {
  const args = process.argv.slice(2);
  const options: any = {
    env: 'testing',
    help: false,
    verbose: false,
    skipPerformance: false,
    skipNetwork: false,
    networks: '',
    timeout: '',
    output: ''
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    
    switch (arg) {
      case '--help':
      case '-h':
        options.help = true;
        break;
      case '--env':
      case '-e':
        options.env = args[++i];
        break;
      case '--verbose':
      case '-v':
        options.verbose = true;
        break;
      case '--skip-performance':
        options.skipPerformance = true;
        break;
      case '--skip-network':
        options.skipNetwork = true;
        break;
      case '--networks':
        options.networks = args[++i];
        break;
      case '--timeout':
        options.timeout = args[++i];
        break;
      case '--output':
      case '-o':
        options.output = args[++i];
        break;
      default:
        if (arg.startsWith('--')) {
          console.warn(`未知参数: ${arg}`);
        }
    }
  }

  return options;
}

// 显示帮助信息
function showHelp() {
  console.log(`
波卡网络连接测试脚本

用法:
  node run-tests.js [选项]

选项:
  -h, --help              显示此帮助信息
  -e, --env <环境>        设置测试环境 (development|testing|production|quick)
                          默认: testing
  -v, --verbose           详细输出模式
  --skip-performance      跳过性能测试
  --skip-network          跳过网络连接测试
  --networks <网络列表>   指定要测试的网络，用逗号分隔
                          例如: polkadot,kusama,westend
  --timeout <毫秒>        设置测试超时时间
  -o, --output <目录>     设置报告输出目录

环境说明:
  development: 快速测试，只测试主要网络和基本功能
  testing:     标准测试，测试所有配置的网络
  production:  全面测试，包括性能测试和稳定性测试
  quick:       最小测试，仅测试基本连接

示例:
  node run-tests.js                    # 使用默认配置运行测试
  node run-tests.js --env quick        # 快速测试
  node run-tests.js --env development  # 开发环境测试
  node run-tests.js --networks polkadot,kusama  # 只测试指定网络
  node run-tests.js --verbose          # 详细输出
  node run-tests.js --skip-performance # 跳过性能测试

报告输出:
  测试完成后会生成以下报告文件:
  - JSON格式报告: tests/reports/network-test-report-<timestamp>.json
  - Markdown格式报告: tests/reports/network-test-report-<timestamp>.md
`);
}

// 配置测试环境
function configureTestEnvironment(options: any) {
  console.log('🔧 配置测试环境...');
  
  // 获取基础配置
  let config = getEnvironmentConfig(options.env);
  
  // 应用环境变量覆盖
  config = { ...config, ...loadTestConfig() };
  
  // 应用命令行参数覆盖
  if (options.skipPerformance) {
    config.performance.enabled = false;
  }
  
  if (options.skipNetwork) {
    config.networks.testEndpoints = false;
  }
  
  if (options.networks) {
    config.networks.enabled = options.networks.split(',').map((n: string) => n.trim());
  }
  
  if (options.timeout) {
    config.timeout = parseInt(options.timeout);
  }
  
  if (options.output) {
    config.reporting.outputDirectory = options.output;
  }
  
  // 验证配置
  const errors = validateConfig(config);
  if (errors.length > 0) {
    console.error('❌ 配置验证失败:');
    errors.forEach(error => console.error(`  - ${error}`));
    process.exit(1);
  }
  
  console.log('✅ 配置验证通过');
  console.log(`   环境: ${options.env}`);
  console.log(`   测试网络: ${config.networks.enabled.join(', ')}`);
  console.log(`   超时时间: ${config.timeout}ms`);
  console.log(`   性能测试: ${config.performance.enabled ? '启用' : '禁用'}`);
  console.log(`   网络测试: ${config.networks.testEndpoints ? '启用' : '禁用'}`);
  
  return config;
}

// 主函数
async function main() {
  const options = parseArgs();
  
  // 显示帮助
  if (options.help) {
    showHelp();
    return;
  }
  
  try {
    console.log('🚀 波卡网络连接测试开始\n');
    
    // 配置测试环境
    const config = configureTestEnvironment(options);
    
    // 创建测试运行器
    const runner = new NetworkTestRunner();
    
    // 运行测试
    const report = await runner.runAllTests();
    
    // 显示结果摘要
    console.log('\n📊 测试结果摘要:');
    console.log(`   总测试数: ${report.summary.totalTests}`);
    console.log(`   通过: ${report.summary.passed} ✅`);
    console.log(`   失败: ${report.summary.failed} ❌`);
    console.log(`   跳过: ${report.summary.skipped} ⏭️`);
    console.log(`   成功率: ${((report.summary.passed / report.summary.totalTests) * 100).toFixed(1)}%`);
    console.log(`   总耗时: ${(report.summary.duration / 1000).toFixed(2)}秒`);
    
    // 显示网络测试结果
    console.log('\n🌐 网络测试结果:');
    Object.entries(report.networkTests).forEach(([networkName, stats]) => {
      const status = stats.successRate >= 0.8 ? '✅' : stats.successRate >= 0.5 ? '⚠️' : '❌';
      console.log(`   ${status} ${networkName}: ${stats.workingEndpoints}/${stats.endpoints} 端点可用 (${(stats.successRate * 100).toFixed(1)}%)`);
    });
    
    // 显示性能指标
    if (Object.keys(report.performanceMetrics).length > 0) {
      console.log('\n⚡ 性能指标:');
      Object.entries(report.performanceMetrics).forEach(([networkName, metrics]) => {
        console.log(`   ${networkName}: ${metrics.avgResponseTime.toFixed(2)}ms 平均响应时间, ${(metrics.successRate * 100).toFixed(1)}% 成功率`);
      });
    }
    
    // 显示建议
    if (report.recommendations.length > 0) {
      console.log('\n💡 建议:');
      report.recommendations.forEach((rec, index) => {
        console.log(`   ${index + 1}. ${rec}`);
      });
    }
    
    // 决定退出代码
    if (report.summary.failed > 0) {
      console.log('\n❌ 测试失败，存在失败的测试用例');
      process.exit(1);
    } else {
      console.log('\n🎉 所有测试通过!');
      process.exit(0);
    }
    
  } catch (error) {
    console.error('\n💥 测试执行失败:');
    console.error(error);
    
    if (options.verbose) {
      console.error('\n详细错误信息:');
      console.error(error.stack);
    }
    
    process.exit(1);
  }
}

// 错误处理
process.on('unhandledRejection', (reason, promise) => {
  console.error('未处理的Promise拒绝:', reason);
  process.exit(1);
});

process.on('uncaughtException', (error) => {
  console.error('未捕获的异常:', error);
  process.exit(1);
});

// 运行主函数
if (require.main === module) {
  main();
}

module.exports = {
  parseArgs,
  showHelp,
  configureTestEnvironment,
  main
};