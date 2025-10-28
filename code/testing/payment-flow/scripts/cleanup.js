/**
 * 测试环境清理脚本
 */

const { PaymentTestUtils, logger } = require('../utils/test-utils');
const config = require('../configs/test-config');
const fs = require('fs');
const path = require('path');

class TestCleanup {
  constructor() {
    this.testUtils = new PaymentTestUtils(config.test);
  }

  /**
   * 清理测试环境
   */
  async cleanup() {
    logger.info('开始清理测试环境...');

    try {
      // 1. 清理测试数据
      await this.cleanupTestData();

      // 2. 清理测试账户
      await this.cleanupTestAccounts();

      // 3. 清理测试文件
      await this.cleanupTestFiles();

      // 4. 清理监控数据
      await this.cleanupMonitoringData();

      // 5. 关闭连接
      await this.cleanupConnections();

      logger.info('测试环境清理完成');
      return true;

    } catch (error) {
      logger.error('测试环境清理失败:', error);
      throw error;
    }
  }

  /**
   * 清理测试数据
   */
  async cleanupTestData() {
    logger.info('清理测试数据...');

    try {
      // 清理测试支付记录
      await this.cleanupTestPayments();

      // 清理临时交易
      await this.cleanupTempTransactions();

      // 清理测试状态
      await this.cleanupTestStates();

    } catch (error) {
      logger.warn('清理测试数据时出现警告:', error.message);
    }
  }

  /**
   * 清理测试支付记录
   */
  async cleanupTestPayments() {
    try {
      // 在实际环境中，这里会清理数据库中的测试支付记录
      logger.info('清理测试支付记录...');

      // 模拟清理操作
      const axios = require('axios');
      
      try {
        await axios.delete(`${config.test.x402.apiUrl}/payments/test`, {
          timeout: 10000
        });
        logger.info('测试支付记录清理成功');
      } catch (error) {
        if (error.response?.status === 404) {
          logger.info('没有找到测试支付记录');
        } else {
          throw error;
        }
      }

    } catch (error) {
      logger.warn('清理测试支付记录失败:', error.message);
    }
  }

  /**
   * 清理临时交易
   */
  async cleanupTempTransactions() {
    logger.info('清理临时交易...');

    try {
      // 清理以太坊临时交易
      if (this.testUtils.web3) {
        // 在测试环境中，通常不需要显式清理链上交易
        logger.info('以太坊临时交易清理完成');
      }

      // 清理Polkadot临时交易
      if (this.testUtils.polkadotApi) {
        // 在测试环境中，通常不需要显式清理链上交易
        logger.info('Polkadot临时交易清理完成');
      }

    } catch (error) {
      logger.warn('清理临时交易失败:', error.message);
    }
  }

  /**
   * 清理测试状态
   */
  async cleanupTestStates() {
    logger.info('清理测试状态...');

    try {
      // 清理内存中的测试状态
      if (this.testUtils.metrics) {
        this.testUtils.metrics = {
          payments: [],
          errors: [],
          performance: []
        };
        logger.info('内存测试状态清理完成');
      }

    } catch (error) {
      logger.warn('清理测试状态失败:', error.message);
    }
  }

  /**
   * 清理测试账户
   */
  async cleanupTestAccounts() {
    logger.info('清理测试账户...');

    try {
      // 删除测试账户文件
      const accountsPath = path.join(__dirname, '../configs/test-accounts.json');
      if (fs.existsSync(accountsPath)) {
        fs.unlinkSync(accountsPath);
        logger.info('测试账户文件已删除');
      }

      // 在实际环境中，这里可能需要清理链上账户或数据库中的账户信息
      logger.info('测试账户清理完成');

    } catch (error) {
      logger.warn('清理测试账户失败:', error.message);
    }
  }

  /**
   * 清理测试文件
   */
  async cleanupTestFiles() {
    logger.info('清理测试文件...');

    try {
      const testFiles = [
        '../configs/test-contracts.json',
        '../configs/test-data.json',
        '../configs/monitoring.json',
        '../reports/test.log',
        '../reports/performance-test-results.json',
        '../reports/integration-test-results.json',
        '../reports/prometheus-metrics.txt'
      ];

      let cleanedFiles = 0;

      for (const file of testFiles) {
        const filePath = path.join(__dirname, file);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
          cleanedFiles++;
          logger.debug(`已删除文件: ${file}`);
        }
      }

      // 清理报告目录中的临时文件
      const reportsDir = path.join(__dirname, '../reports');
      if (fs.existsSync(reportsDir)) {
        const files = fs.readdirSync(reportsDir);
        for (const file of files) {
          if (file.endsWith('.tmp') || file.endsWith('.log.tmp')) {
            const filePath = path.join(reportsDir, file);
            fs.unlinkSync(filePath);
            cleanedFiles++;
          }
        }
      }

      logger.info(`测试文件清理完成，删除了 ${cleanedFiles} 个文件`);

    } catch (error) {
      logger.warn('清理测试文件失败:', error.message);
    }
  }

  /**
   * 清理监控数据
   */
  async cleanupMonitoringData() {
    logger.info('清理监控数据...');

    try {
      // 清理Prometheus指标文件
      const metricsPath = path.join(__dirname, '../reports/prometheus-metrics.txt');
      if (fs.existsSync(metricsPath)) {
        fs.unlinkSync(metricsPath);
        logger.info('Prometheus指标文件已删除');
      }

      // 清理日志文件（保留最近的日志）
      const logPath = path.join(__dirname, '../reports/test.log');
      if (fs.existsSync(logPath)) {
        const stats = fs.statSync(logPath);
        const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
        
        if (stats.mtime.getTime() < oneDayAgo) {
          fs.unlinkSync(logPath);
          logger.info('旧的测试日志文件已删除');
        } else {
          logger.info('保留最近的测试日志文件');
        }
      }

      // 清理覆盖率报告
      const coverageDir = path.join(__dirname, '../reports/coverage');
      if (fs.existsSync(coverageDir)) {
        fs.rmSync(coverageDir, { recursive: true, force: true });
        logger.info('覆盖率报告目录已删除');
      }

    } catch (error) {
      logger.warn('清理监控数据失败:', error.message);
    }
  }

  /**
   * 清理连接
   */
  async cleanupConnections() {
    logger.info('清理连接...');

    try {
      // 关闭Web3连接
      if (this.testUtils.web3) {
        // Web3没有显式的断开连接方法
        this.testUtils.web3 = null;
        logger.info('Web3连接已清理');
      }

      // 关闭Polkadot API连接
      if (this.testUtils.polkadotApi) {
        await this.testUtils.polkadotApi.disconnect();
        this.testUtils.polkadotApi = null;
        logger.info('Polkadot API连接已断开');
      }

      // 清理测试工具实例
      await this.testUtils.cleanup();

    } catch (error) {
      logger.warn('清理连接时出现警告:', error.message);
    }
  }

  /**
   * 深度清理
   */
  async deepCleanup() {
    logger.info('开始深度清理...');

    // 执行基本清理
    await this.cleanup();

    try {
      // 清理所有生成的测试文件
      const dirsToClean = [
        path.join(__dirname, '../reports'),
        path.join(__dirname, '../tmp')
      ];

      for (const dir of dirsToClean) {
        if (fs.existsSync(dir)) {
          fs.rmSync(dir, { recursive: true, force: true });
          logger.info(`已删除目录: ${dir}`);
        }
      }

      // 清理node_modules中的测试相关包（如果存在）
      const nodeModulesPath = path.join(__dirname, '../node_modules');
      if (fs.existsSync(nodeModulesPath)) {
        // 只清理测试相关的包，保留核心依赖
        const testPackages = ['jest', 'axios', 'web3', '@polkadot/api'];
        
        for (const pkg of testPackages) {
          const pkgPath = path.join(nodeModulesPath, pkg);
          if (fs.existsSync(pkgPath)) {
            try {
              fs.rmSync(pkgPath, { recursive: true, force: true });
              logger.info(`已删除测试包: ${pkg}`);
            } catch (error) {
              logger.warn(`删除测试包 ${pkg} 失败:`, error.message);
            }
          }
        }
      }

      logger.info('深度清理完成');

    } catch (error) {
      logger.error('深度清理失败:', error);
      throw error;
    }
  }

  /**
   * 生成清理报告
   */
  generateCleanupReport() {
    const report = {
      timestamp: new Date().toISOString(),
      actions: [
        '清理测试数据',
        '清理测试账户',
        '清理测试文件',
        '清理监控数据',
        '清理连接'
      ],
      status: 'completed',
      message: '测试环境清理完成'
    };

    // 保存清理报告
    const reportPath = path.join(__dirname, '../reports/cleanup-report.json');
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

    return report;
  }
}

// 主函数
async function main() {
  const cleanup = new TestCleanup();

  try {
    const args = process.argv.slice(2);
    const command = args[0] || 'cleanup';
    const force = args.includes('--force');

    switch (command) {
      case 'cleanup':
        await cleanup.cleanup();
        const report = cleanup.generateCleanupReport();
        console.log('\n🧹 测试环境清理完成');
        console.log('清理报告:', JSON.stringify(report, null, 2));
        break;

      case 'deep-cleanup':
        if (!force) {
          console.log('⚠️  深度清理将删除所有测试文件，请使用 --force 参数确认');
          process.exit(1);
        }
        await cleanup.deepCleanup();
        console.log('\n🧹 深度清理完成');
        break;

      case 'validate-cleanup':
        const isClean = await cleanup.validateCleanup();
        console.log(`\n环境清理验证: ${isClean ? '通过' : '未完成'}`);
        process.exit(isClean ? 0 : 1);
        break;

      default:
        console.log('用法: node cleanup.js [cleanup|deep-cleanup|validate-cleanup] [--force]');
        process.exit(1);
    }

  } catch (error) {
    console.error('\n❌ 测试环境清理失败:', error.message);
    process.exit(1);
  }
}

// 验证清理是否完成
TestCleanup.prototype.validateCleanup = async function() {
  logger.info('验证清理是否完成...');

  try {
    const dirsToCheck = [
      '../reports',
      '../tmp'
    ];

    for (const dir of dirsToCheck) {
      const dirPath = path.join(__dirname, dir);
      if (fs.existsSync(dirPath)) {
        const files = fs.readdirSync(dirPath);
        if (files.length > 0) {
          logger.info(`目录 ${dir} 仍有文件:`, files);
          return false;
        }
      }
    }

    logger.info('清理验证通过');
    return true;

  } catch (error) {
    logger.error('清理验证失败:', error);
    return false;
  }
};

// 如果直接运行此脚本
if (require.main === module) {
  main();
}

module.exports = TestCleanup;