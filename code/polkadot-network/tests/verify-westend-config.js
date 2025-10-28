#!/usr/bin/env node

/**
 * Westend配置验证脚本
 * 验证所有配置文件和测试脚本是否正确创建
 */

const fs = require('fs');
const path = require('path');

console.log('🔍 Westend测试网配置验证\n');
console.log('=' .repeat(50));

const requiredFiles = [
  {
    path: 'config/westend-config.ts',
    description: 'Westend测试网完整配置',
    expectedContent: ['WESTEND_BASE_CONFIG', 'WESTEND_RPC_ENDPOINTS', 'WESTEND_CONFIG']
  },
  {
    path: 'tests/westend-connection-test.ts',
    description: 'Westend连接测试脚本',
    expectedContent: ['WestendConnectionTester', 'runWestendConnectionTest']
  },
  {
    path: 'tests/run-westend-test.sh',
    description: '快速启动脚本',
    expectedContent: ['#!/bin/bash', 'westend']
  },
  {
    path: 'examples/westend-demo.ts',
    description: 'Westend演示脚本',
    expectedContent: ['demonstrateWestendConfig', 'showConfigInfo']
  },
  {
    path: 'WESTEND_SETUP.md',
    description: '配置说明文档',
    expectedContent: ['Westend测试网配置说明', '快速开始']
  },
  {
    path: 'WESTEND_CONFIG_SUMMARY.md',
    description: '配置完成总结',
    expectedContent: ['任务完成情况', '创建的文件']
  }
];

let allFilesExist = true;
let allContentValid = true;

requiredFiles.forEach(file => {
  const filePath = path.join(__dirname, '..', file.path);
  const exists = fs.existsSync(filePath);
  
  console.log(`\n📄 ${file.description}`);
  console.log(`   路径: ${file.path}`);
  console.log(`   状态: ${exists ? '✅ 存在' : '❌ 不存在'}`);
  
  if (!exists) {
    allFilesExist = false;
    return;
  }
  
  // 检查文件内容
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    const missingContent = file.expectedContent.filter(keyword => !content.includes(keyword));
    
    if (missingContent.length > 0) {
      console.log(`   内容检查: ❌ 缺少内容 - ${missingContent.join(', ')}`);
      allContentValid = false;
    } else {
      console.log(`   内容检查: ✅ 完整`);
      console.log(`   文件大小: ${(content.length / 1024).toFixed(1)} KB`);
    }
  } catch (error) {
    console.log(`   内容检查: ❌ 读取失败 - ${error.message}`);
    allContentValid = false;
  }
});

// 检查package.json中的脚本
console.log('\n📦 Package.json脚本检查');
const packageJsonPath = path.join(__dirname, '..', 'package.json');
try {
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  const scripts = packageJson.scripts || {};
  
  const requiredScripts = ['test:westend', 'demo:westend'];
  requiredScripts.forEach(script => {
    const exists = script in scripts;
    console.log(`   ${script}: ${exists ? '✅' : '❌'}`);
    if (exists) {
      console.log(`      命令: ${scripts[script]}`);
    }
  });
} catch (error) {
  console.log(`   ❌ 无法读取package.json: ${error.message}`);
}

// 检查网络配置
console.log('\n🌐 网络配置检查');
const networkConfigPath = path.join(__dirname, '..', 'src', 'config', 'network-config.ts');
try {
  const content = fs.readFileSync(networkConfigPath, 'utf8');
  const hasWestend = content.includes('WESTEND_TESTNET');
  console.log(`   Westend配置: ${hasWestend ? '✅' : '❌'}`);
} catch (error) {
  console.log(`   ❌ 无法读取network-config.ts: ${error.message}`);
}

// 最终总结
console.log('\n' + '=' .repeat(50));
console.log('📋 验证总结');
console.log('=' .repeat(50));
console.log(`文件存在: ${allFilesExist ? '✅ 通过' : '❌ 失败'}`);
console.log(`内容验证: ${allContentValid ? '✅ 通过' : '❌ 失败'}`);

if (allFilesExist && allContentValid) {
  console.log('\n🎉 所有配置验证通过！');
  console.log('\n📚 使用说明:');
  console.log('   1. 运行测试: npm run test:westend');
  console.log('   2. 运行演示: npm run demo:westend');
  console.log('   3. 查看文档: cat WESTEND_SETUP.md');
  console.log('   4. 快速启动: ./tests/run-westend-test.sh');
  process.exit(0);
} else {
  console.log('\n❌ 验证失败，请检查上述错误');
  process.exit(1);
}