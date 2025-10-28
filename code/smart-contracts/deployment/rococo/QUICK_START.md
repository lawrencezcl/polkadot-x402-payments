# Rococo跨链桥快速开始指南

## 🚀 快速部署 (5分钟)

### 1. 环境准备
```bash
# 进入项目目录
cd code/smart-contracts/deployment/rococo

# 检查Node.js版本 (需要v16+)
node --version

# 安装全局依赖
npm install -g solc @polkadot/api-cli
```

### 2. 设置环境变量
```bash
# 设置私钥 (替换为你的实际私钥)
export ROCOCO_PRIVATE_KEY="your_private_key_here"

# 设置合约地址 (部署后设置)
export CONTRACT_ADDRESS="deployed_contract_address"
```

### 3. 一键部署
```bash
# 安装依赖并编译
make setup

# 部署合约
make deploy

# 验证部署
make verify

# 运行测试
make test
```

## 📋 详细步骤

### 步骤1: 编译合约
```bash
# 手动编译
make compile

# 检查编译产物
ls artifacts/
# 应该看到: CrossChainBridge.abi, CrossChainBridge.bin
```

### 步骤2: 部署合约
```bash
# 方式1: 使用脚本
./scripts/deploy-rococo.sh rococo $ROCOCO_PRIVATE_KEY

# 方式2: 使用Node.js
node scripts/deploy-contract.js

# 方式3: 使用Make
make deploy
```

### 步骤3: 验证部署
```bash
# 验证合约状态
node scripts/verify-deployment.js --contract-address=$CONTRACT_ADDRESS

# 或使用Make
make verify
```

### 步骤4: 运行测试
```bash
# 运行完整测试套件
./scripts/run-tests.sh

# 或使用Make
make test

# 单独运行特定测试
node tests/test-bridge.js
```

## 🔧 常用命令

### 运维命令
```bash
# 健康检查
make health

# 查看状态
make status

# 监控模式
make monitor

# 查看日志
make logs

# 备份配置
make backup
```

### 开发命令
```bash
# 清理编译产物
make clean

# 代码格式化
make format

# 代码质量检查
make lint

# 安全检查
make security
```

### 紧急操作
```bash
# 紧急暂停
make emergency-pause

# 恢复运营
make emergency-resume
```

## 📊 验证清单

部署完成后，请验证以下项目：

- [ ] 合约地址可访问
- [ ] 网络连接正常
- [ ] 基础功能测试通过
- [ ] 跨链转移功能正常
- [ ] 验证者管理功能正常
- [ ] 监控告警设置完成

## 🆘 故障排除

### 常见问题

#### 1. 编译失败
```bash
# 检查solc版本
solc --version

# 重新安装依赖
npm install

# 清理后重新编译
make clean && make compile
```

#### 2. 部署失败
```bash
# 检查私钥格式
echo $ROCOCO_PRIVATE_KEY | wc -c  # 应该显示51个字符

# 检查账户余额
# 需要至少1 ROC用于部署

# 检查网络连接
curl -I wss://rococo-rpc.polkadot.io
```

#### 3. 测试失败
```bash
# 检查合约地址
echo $CONTRACT_ADDRESS

# 重新验证部署
make verify

# 查看详细日志
node tests/test-bridge.js --verbose
```

#### 4. 网络连接问题
```bash
# 测试RPC连接
node -e "
const { ApiPromise, WsProvider } = require('@polkadot/api');
const provider = new WsProvider('wss://rococo-rpc.polkadot.io');
const api = new ApiPromise({ provider });
api.isReady.then(() => console.log('✅ 连接成功')).catch(console.error);
"
```

## 📞 获取帮助

### 文档资源
- **完整文档**: README.md
- **部署报告**: DEPLOYMENT_COMPLETE.md
- **配置说明**: config/rococo-config.json
- **XCM配置**: xcm/xcm-config.json

### 技术支持
- **GitHub Issues**: 提交问题报告
- **技术文档**: 查看项目Wiki
- **社区讨论**: 加入Discord频道

### 调试工具
```bash
# 查看系统状态
make health

# 检查网络连接
node scripts/health-check.js

# 验证合约状态
node scripts/verify-deployment.js --contract-address=$CONTRACT_ADDRESS

# 查看详细日志
tail -f logs/deployment.log
```

## 🎯 下一步

部署成功后，你可以：

1. **配置验证者** - 添加更多验证者节点
2. **设置监控** - 配置告警和监控
3. **测试跨链** - 测试与其他链的跨链转移
4. **优化性能** - 调整参数优化性能
5. **准备上线** - 准备主网部署

---

**快速提示**: 记住在生产环境使用前进行充分的安全审计和测试！

**更新时间**: 2025-10-28  
**版本**: v1.0.0