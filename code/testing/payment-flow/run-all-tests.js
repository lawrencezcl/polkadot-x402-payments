#!/usr/bin/env node

/**
 * 支付流程测试主启动脚本
 * 统一管理所有测试执行
 */

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

// 颜色输出
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function runCommand(command, args = [], options = {}) {
  return new Promise((resolve, reject) => {
    const proc = spawn(command, args, {
      stdio: 'inherit',
      shell: true,
      ...options
    });

    proc.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`命令执行失败: ${command} ${args.join(' ')} (退出码: ${code})`));
      }
    });

    proc.on('error', reject);
  });
}

async function setupEnvironment() {
  log('\n🔧 设置测试环境...', 'cyan');
  
  try {
    await runCommand('node', ['scripts/setup.js']);
    log('✅ 测试环境设置完成', 'green');
    return true;
  } catch (error) {
    log(`❌ 环境设置失败: ${error.message}`, 'red');
    return false;
  }
}

async function runPaymentFlowTests() {
  log('\n📋 运行支付流程测试...', 'cyan');
  
  try {
    await runCommand('npm', ['test']);
    log('✅ 支付流程测试完成', 'green');
    return true;
  } catch (error) {
    log(`❌ 支付流程测试失败: ${error.message}`, 'red');
    return false;
  }
}

async function runPerformanceTests() {
  log('\n⚡ 运行性能测试...', 'cyan');
  
  try {
    await runCommand('node', ['scripts/performance-test.js']);
    log('✅ 性能测试完成', 'green');
    return true;
  } catch (error) {
    log(`❌ 性能测试失败: ${error.message}`, 'red');
    return false;
  }
}

async function runIntegrationTests() {
  log('\n🔗 运行集成测试...', 'cyan');
  
  try {
    await runCommand('node', ['scripts/integration-test.js']);
    log('✅ 集成测试完成', 'green');
    return true;
  } catch (error) {
    log(`❌ 集成测试失败: ${error.message}`, 'red');
    return false;
  }
}

async function generateReports() {
  log('\n📊 生成测试报告...', 'cyan');
  
  try {
    await runCommand('node', ['scripts/generate-report.js']);
    log('✅ 测试报告生成完成', 'green');
    return true;
  } catch (error) {
    log(`❌ 报告生成失败: ${error.message}`, 'red');
    return false;
  }
}

async function cleanupEnvironment() {
  log('\n🧹 清理测试环境...', 'cyan');
  
  try {
    await runCommand('node', ['scripts/cleanup.js']);
    log('✅ 环境清理完成', 'green');
    return true;
  } catch (error) {
    log(`⚠️  环境清理警告: ${error.message}`, 'yellow');
    return false;
  }
}

async function validateEnvironment() {
  log('\n🔍 验证测试环境...', 'cyan');
  
  try {
    await runCommand('node', ['scripts/setup.js', 'validate']);
    log('✅ 环境验证通过', 'green');
    return true;
  } catch (error) {
    log(`❌ 环境验证失败: ${error.message}`, 'red');
    return false;
  }
}

function showHelp() {
  log('\nX402支付系统完整流程测试套件', 'bright');
  log('用法: node run-all-tests.js [选项]', 'cyan');
  log('\n选项:', 'yellow');
  log('  setup         - 设置测试环境', 'reset');
  log('  test          - 运行支付流程测试', 'reset');
  log('  performance   - 运行性能测试', 'reset');
  log('  integration   - 运行集成测试', 'reset');
  log('  report        - 生成测试报告', 'reset');
  log('  validate      - 验证测试环境', 'reset');
  log('  cleanup       - 清理测试环境', 'reset');
  log('  full          - 运行完整测试套件', 'reset');
  log('  quick         - 快速测试（跳过性能测试）', 'reset');
  log('  help          - 显示此帮助信息', 'reset');
  log('\n示例:', 'yellow');
  log('  node run-all-tests.js full', 'reset');
  log('  node run-all-tests.js quick', 'reset');
  log('  node run-all-tests.js setup test report', 'reset');
}

async function main() {
  const args = process.argv.slice(2);
  const command = args[0] || 'help';

  // 检查是否在正确的目录中
  const packageJsonPath = path.join(process.cwd(), 'package.json');
  if (!fs.existsSync(packageJsonPath)) {
    log('❌ 错误: 请在payment-flow目录中运行此脚本', 'red');
    process.exit(1);
  }

  switch (command) {
    case 'help':
      showHelp();
      break;

    case 'setup':
      await setupEnvironment();
      break;

    case 'test':
      await runPaymentFlowTests();
      break;

    case 'performance':
      await runPerformanceTests();
      break;

    case 'integration':
      await runIntegrationTests();
      break;

    case 'report':
      await generateReports();
      break;

    case 'validate':
      await validateEnvironment();
      break;

    case 'cleanup':
      await cleanupEnvironment();
      break;

    case 'full':
      log('\n🚀 开始完整测试套件...', 'bright');
      
      const startTime = Date.now();
      const results = {
        setup: false,
        paymentFlow: false,
        performance: false,
        integration: false,
        report: false,
        cleanup: false
      };

      // 1. 设置环境
      results.setup = await setupEnvironment();
      if (!results.setup) {
        log('❌ 环境设置失败，终止测试', 'red');
        process.exit(1);
      }

      // 2. 运行支付流程测试
      results.paymentFlow = await runPaymentFlowTests();

      // 3. 运行性能测试
      results.performance = await runPerformanceTests();

      // 4. 运行集成测试
      results.integration = await runIntegrationTests();

      // 5. 生成报告
      if (results.paymentFlow || results.performance || results.integration) {
        results.report = await generateReports();
      }

      // 6. 清理环境
      results.cleanup = await cleanupEnvironment();

      // 显示结果摘要
      const endTime = Date.now();
      const duration = ((endTime - startTime) / 1000).toFixed(2);

      log('\n📊 测试执行摘要', 'bright');
      log('=' .repeat(50), 'cyan');
      
      Object.entries(results).forEach(([key, success]) => {
        const status = success ? '✅ 通过' : '❌ 失败';
        const name = {
          setup: '环境设置',
          paymentFlow: '支付流程测试',
          performance: '性能测试',
          integration: '集成测试',
          report: '报告生成',
          cleanup: '环境清理'
        }[key];
        
        log(`${name}: ${status}`, success ? 'green' : 'red');
      });

      const passedTests = Object.values(results).filter(Boolean).length;
      const totalTests = Object.keys(results).length;
      const successRate = ((passedTests / totalTests) * 100).toFixed(1);

      log('=' .repeat(50), 'cyan');
      log(`总耗时: ${duration}秒`, 'yellow');
      log(`成功率: ${successRate}% (${passedTests}/${totalTests})`, 'yellow');

      if (passedTests === totalTests) {
        log('\n🎉 所有测试通过！', 'green');
        process.exit(0);
      } else {
        log('\n⚠️  部分测试失败，请检查日志', 'yellow');
        process.exit(1);
      }
      break;

    case 'quick':
      log('\n⚡ 开始快速测试...', 'bright');
      
      const quickStartTime = Date.now();
      const quickResults = {
        setup: false,
        paymentFlow: false,
        integration: false,
        report: false,
        cleanup: false
      };

      // 快速测试跳过性能测试
      quickResults.setup = await setupEnvironment();
      if (!quickResults.setup) {
        log('❌ 环境设置失败，终止测试', 'red');
        process.exit(1);
      }

      quickResults.paymentFlow = await runPaymentFlowTests();
      quickResults.integration = await runIntegrationTests();
      
      if (quickResults.paymentFlow || quickResults.integration) {
        quickResults.report = await generateReports();
      }

      quickResults.cleanup = await cleanupEnvironment();

      const quickEndTime = Date.now();
      const quickDuration = ((quickEndTime - quickStartTime) / 1000).toFixed(2);

      log('\n📊 快速测试摘要', 'bright');
      log('=' .repeat(50), 'cyan');
      
      Object.entries(quickResults).forEach(([key, success]) => {
        const status = success ? '✅ 通过' : '❌ 失败';
        const name = {
          setup: '环境设置',
          paymentFlow: '支付流程测试',
          integration: '集成测试',
          report: '报告生成',
          cleanup: '环境清理'
        }[key];
        
        log(`${name}: ${status}`, success ? 'green' : 'red');
      });

      const quickPassedTests = Object.values(quickResults).filter(Boolean).length;
      const quickTotalTests = Object.keys(quickResults).length;
      const quickSuccessRate = ((quickPassedTests / quickTotalTests) * 100).toFixed(1);

      log('=' .repeat(50), 'cyan');
      log(`总耗时: ${quickDuration}秒`, 'yellow');
      log(`成功率: ${quickSuccessRate}% (${quickPassedTests}/${quickTotalTests})`, 'yellow');

      if (quickPassedTests === quickTotalTests) {
        log('\n🎉 快速测试通过！', 'green');
      } else {
        log('\n⚠️  部分测试失败', 'yellow');
      }
      break;

    default:
      log(`❌ 未知命令: ${command}`, 'red');
      showHelp();
      process.exit(1);
  }
}

// 错误处理
process.on('unhandledRejection', (reason, promise) => {
  log(`\n❌ 未处理的Promise拒绝: ${reason}`, 'red');
  process.exit(1);
});

process.on('uncaughtException', (error) => {
  log(`\n❌ 未捕获的异常: ${error.message}`, 'red');
  process.exit(1);
});

// 优雅退出
process.on('SIGINT', async () => {
  log('\n\n⚠️  收到中断信号，正在退出...', 'yellow');
  process.exit(0);
});

process.on('SIGTERM', async () => {
  log('\n\n⚠️  收到终止信号，正在退出...', 'yellow');
  process.exit(0);
});

// 运行主函数
main().catch(error => {
  log(`\n❌ 执行失败: ${error.message}`, 'red');
  process.exit(1);
});