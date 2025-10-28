/**
 * 测试系统验证脚本
 * 检查所有测试文件是否正确创建
 */

const fs = require('fs');
const path = require('path');

const testFiles = [
  // 测试文件
  'network-connection.test.ts',
  'network-switching.test.ts',
  'api-functionality.test.ts',
  'performance.test.ts',
  
  // 核心文件
  'test-runner.ts',
  'test-config.ts',
  'run-tests.js',
  'examples.ts',
  
  // Jest配置
  'jest.config.js',
  'setup.ts',
  'teardown.ts',
  
  // 文档
  'README.md',
  'TESTING_REPORT.md',
  
  // 脚本
  'demo.sh'
];

const requiredDirectories = [
  'reports'
];

function checkFile(filePath) {
  const fullPath = path.join(__dirname, filePath);
  if (fs.existsSync(fullPath)) {
    const stats = fs.statSync(fullPath);
    const sizeKB = (stats.size / 1024).toFixed(2);
    console.log(`✅ ${filePath} (${sizeKB} KB)`);
    return true;
  } else {
    console.log(`❌ ${filePath} - 文件不存在`);
    return false;
  }
}

function checkDirectory(dirPath) {
  const fullPath = path.join(__dirname, dirPath);
  if (fs.existsSync(fullPath)) {
    console.log(`✅ ${dirPath}/ - 目录存在`);
    return true;
  } else {
    console.log(`❌ ${dirPath}/ - 目录不存在`);
    return false;
  }
}

function main() {
  console.log('🔍 波卡网络测试系统验证');
  console.log('==========================\n');
  
  let allFilesExist = true;
  let allDirsExist = true;
  
  // 检查目录
  console.log('📁 检查目录结构:');
  requiredDirectories.forEach(dir => {
    if (!checkDirectory(dir)) {
      allDirsExist = false;
    }
  });
  console.log('');
  
  // 检查文件
  console.log('📄 检查测试文件:');
  testFiles.forEach(file => {
    if (!checkFile(file)) {
      allFilesExist = false;
    }
  });
  console.log('');
  
  // 检查package.json脚本
  console.log('📦 检查package.json脚本:');
  try {
    const packagePath = path.join(__dirname, '../package.json');
    const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
    const testScripts = [
      'test:quick',
      'test:dev', 
      'test:full',
      'test:prod',
      'test:network',
      'test:performance',
      'test:examples',
      'test:help'
    ];
    
    testScripts.forEach(script => {
      if (packageJson.scripts && packageJson.scripts[script]) {
        console.log(`✅ ${script}: ${packageJson.scripts[script]}`);
      } else {
        console.log(`❌ ${script} - 脚本不存在`);
        allFilesExist = false;
      }
    });
  } catch (error) {
    console.log(`❌ 无法读取package.json: ${error.message}`);
    allFilesExist = false;
  }
  console.log('');
  
  // 检查TypeScript配置
  console.log('🔧 检查TypeScript配置:');
  try {
    const tsconfigPath = path.join(__dirname, '../tsconfig.json');
    if (fs.existsSync(tsconfigPath)) {
      console.log('✅ tsconfig.json 存在');
    } else {
      console.log('❌ tsconfig.json 不存在');
      allFilesExist = false;
    }
  } catch (error) {
    console.log(`❌ 检查tsconfig.json失败: ${error.message}`);
    allFilesExist = false;
  }
  console.log('');
  
  // 总结
  console.log('📊 验证结果总结:');
  console.log('==================');
  
  if (allFilesExist && allDirsExist) {
    console.log('✅ 所有文件和目录都已正确创建！');
    console.log('');
    console.log('🎯 接下来的步骤:');
    console.log('  1. 运行 "npm install" 安装依赖');
    console.log('  2. 运行 "npm run build" 构建项目');
    console.log('  3. 运行 "npm run test:quick" 进行快速测试');
    console.log('  4. 查看 "tests/README.md" 了解详细使用方法');
    console.log('');
    console.log('🚀 测试命令:');
    console.log('  npm run test:quick      - 快速测试');
    console.log('  npm run test:full       - 完整测试');
    console.log('  npm run test:examples   - 运行示例');
    console.log('  npm run test:help       - 显示帮助');
    
    return true;
  } else {
    console.log('❌ 存在缺失的文件或目录，请检查上述错误信息');
    return false;
  }
}

if (require.main === module) {
  const success = main();
  process.exit(success ? 0 : 1);
}

module.exports = { checkFile, checkDirectory, main };