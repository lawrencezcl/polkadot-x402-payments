#!/usr/bin/env node

/**
 * X402协议监控工具
 */

const http = require('http');
const https = require('https');
const { URL } = require('url');

// 颜色输出
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
};

function log(message, color = colors.reset) {
  console.log(`${color}${message}${colors.reset}`);
}

function logSuccess(message) {
  log(`✓ ${message}`, colors.green);
}

function logError(message) {
  log(`✗ ${message}`, colors.red);
}

function logWarning(message) {
  log(`⚠ ${message}`, colors.yellow);
}

function logInfo(message) {
  log(`ℹ ${message}`, colors.blue);
}

// 监控配置
const networks = {
  westend: {
    name: 'Westend',
    url: 'http://localhost:3001',
    expectedStatus: 200,
    timeout: 5000,
  },
  rococo: {
    name: 'Rococo',
    url: 'http://localhost:3002',
    expectedStatus: 200,
    timeout: 5000,
  },
  assethub: {
    name: 'AssetHub',
    url: 'http://localhost:3003',
    expectedStatus: 200,
    timeout: 5000,
  },
};

// HTTP请求函数
function makeRequest(url, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const startTime = Date.now();
    const client = url.startsWith('https') ? https : http;

    const req = client.get(url, { timeout }, (res) => {
      const endTime = Date.now();
      const responseTime = endTime - startTime;

      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          responseTime,
          headers: res.headers,
          data: data,
        });
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });
  });
}

// 检查健康状态
async function checkHealth(url, networkName) {
  try {
    const response = await makeRequest(`${url}/health`);
    
    if (response.statusCode === 200) {
      const healthData = JSON.parse(response.data);
      logSuccess(`${networkName}: 健康 (${response.statusCode}, ${response.responseTime}ms)`);
      
      if (healthData.uptime) {
        const uptimeHours = Math.floor(healthData.uptime / 3600);
        const uptimeMinutes = Math.floor((healthData.uptime % 3600) / 60);
        logInfo(`  运行时间: ${uptimeHours}h ${uptimeMinutes}m`);
      }
      
      return true;
    } else {
      logWarning(`${networkName}: 状态异常 (${response.statusCode})`);
      return false;
    }
  } catch (error) {
    logError(`${networkName}: 连接失败 - ${error.message}`);
    return false;
  }
}

// 检查X402端点
async function checkX402Endpoints(url, networkName) {
  const endpoints = [
    { path: '/api/x402/info', name: '协议信息' },
    { path: '/api/x402/network-status', name: '网络状态' },
  ];

  for (const endpoint of endpoints) {
    try {
      const response = await makeRequest(`${url}${endpoint.path}`);
      
      if (response.statusCode === 200) {
        logSuccess(`${networkName} - ${endpoint.name}: 正常`);
      } else {
        logWarning(`${networkName} - ${endpoint.name}: 状态 ${response.statusCode}`);
      }
    } catch (error) {
      logError(`${networkName} - ${endpoint.name}: 失败 - ${error.message}`);
    }
  }
}

// 检查支付请求端点
async function checkPaymentEndpoint(url, networkName) {
  try {
    const paymentData = JSON.stringify({
      merchantId: 'monitor-test',
      amount: '1000000000000',
      currency: networkName === 'Westend' ? 'WND' : networkName === 'Rococo' ? 'ROC' : 'ACA',
      description: '监控测试支付',
      callbackUrl: 'https://example.com/callback',
    });

    const response = await makeRequest(`${url}/api/x402/payment-request`, 10000);
    
    if (response.statusCode === 402) {
      logSuccess(`${networkName} - 支付请求: HTTP 402 (正确)`);
      return true;
    } else {
      logWarning(`${networkName} - 支付请求: 状态 ${response.statusCode} (期望 402)`);
      return false;
    }
  } catch (error) {
    logError(`${networkName} - 支付请求: 失败 - ${error.message}`);
    return false;
  }
}

// 生成监控报告
function generateReport(results) {
  const total = Object.keys(results).length;
  const healthy = Object.values(results).filter(r => r.healthy).length;
  const successRate = Math.round((healthy / total) * 100);

  console.log('\n' + '='.repeat(50));
  log('📊 监控报告', colors.bright + colors.cyan);
  console.log('='.repeat(50));
  
  log(`总网络数: ${total}`);
  log(`健康网络: ${healthy}`);
  log(`成功率: ${successRate}%`);
  
  if (successRate === 100) {
    logSuccess('🎉 所有网络运行正常！');
  } else if (successRate >= 50) {
    logWarning('⚠ 部分网络存在问题');
  } else {
    logError('❌ 多数网络存在问题');
  }
  
  console.log('='.repeat(50));
}

// 持续监控模式
async function continuousMonitoring(intervalSeconds = 30) {
  log(`🔄 启动持续监控 (间隔: ${intervalSeconds}秒)`, colors.bright + colors.magenta);
  log('按 Ctrl+C 停止监控\n', colors.yellow);

  let iteration = 0;

  while (true) {
    iteration++;
    const timestamp = new Date().toLocaleString();
    
    log(`\n📋 监控轮次 ${iteration} - ${timestamp}`, colors.bright);
    console.log('-'.repeat(50));

    const results = {};

    for (const [key, network] of Object.entries(networks)) {
      const healthy = await checkHealth(network.url, network.name);
      await checkX402Endpoints(network.url, network.name);
      
      if (healthy) {
        await checkPaymentEndpoint(network.url, network.name);
      }
      
      results[key] = { healthy };
      
      // 短暂延迟避免过载
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    generateReport(results);

    // 等待下一个间隔
    await new Promise(resolve => setTimeout(resolve, intervalSeconds * 1000));
  }
}

// 单次检查模式
async function singleCheck() {
  log('🔍 执行单次监控检查', colors.bright + colors.cyan);
  console.log('-'.repeat(50));

  const results = {};

  for (const [key, network] of Object.entries(networks)) {
    const healthy = await checkHealth(network.url, network.name);
    await checkX402Endpoints(network.url, network.name);
    
    if (healthy) {
      await checkPaymentEndpoint(network.url, network.name);
    }
    
    results[key] = { healthy };
    
    // 短暂延迟
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  generateReport(results);
}

// 主函数
async function main() {
  const args = process.argv.slice(2);
  const command = args[0];
  const interval = parseInt(args[1]) || 30;

  switch (command) {
    case 'monitor':
    case 'continuous':
      await continuousMonitoring(interval);
      break;
    
    case 'check':
    case 'single':
      await singleCheck();
      break;
    
    case 'help':
    case '-h':
    case '--help':
      showHelp();
      break;
    
    default:
      if (args.length === 0) {
        await singleCheck();
      } else {
        showHelp();
      }
  }
}

// 显示帮助信息
function showHelp() {
  log('🔧 X402协议监控工具', colors.bright + colors.cyan);
  console.log('\n用法: node monitor.js [命令] [选项]\n');
  
  log('命令:', colors.yellow);
  console.log('  check, single     执行单次监控检查 (默认)');
  console.log('  monitor, continuous  启动持续监控模式\n');
  
  log('选项:', colors.yellow);
  console.log('  [interval]       监控间隔秒数 (默认: 30秒)\n');
  
  log('示例:', colors.yellow);
  console.log('  node monitor.js check');
  console.log('  node monitor.js monitor 60');
  console.log('  node monitor.js continuous 15\n');
}

// 错误处理
process.on('unhandledRejection', (error) => {
  logError(`未处理的Promise拒绝: ${error.message}`);
});

process.on('uncaughtException', (error) => {
  logError(`未捕获的异常: ${error.message}`);
});

// 捕获中断信号
process.on('SIGINT', () => {
  log('\n\n👋 监控已停止', colors.yellow);
  process.exit(0);
});

process.on('SIGTERM', () => {
  log('\n\n👋 监控已停止', colors.yellow);
  process.exit(0);
});

// 运行主函数
if (require.main === module) {
  main().catch(error => {
    logError(`监控工具运行失败: ${error.message}`);
    process.exit(1);
  });
}