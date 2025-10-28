# Rococo跨链桥合约部署指南

## 概述

本项目提供了一套完整的Rococo测试网跨链桥智能合约部署解决方案，包括合约代码、部署脚本、配置参数和测试套件。

## 项目结构

```
rococo/
├── contracts/
│   └── CrossChainBridge.sol          # 跨链桥主合约
├── config/
│   └── rococo-config.json            # Rococo网络配置
├── scripts/
│   ├── deploy-rococo.sh              # 主部署脚本
│   ├── deploy-contract.js            # 合约部署逻辑
│   └── run-tests.sh                  # 测试运行脚本
├── tests/
│   └── test-bridge.js                # 完整功能测试
├── xcm/
│   └── xcm-config.json               # XCM跨链消息配置
└── README.md                         # 本文件
```

## 功能特性

### 核心功能
- ✅ 跨链资产转移
- ✅ XCM消息传递
- ✅ 多链支持 (Rococo, Kusama, Polkadot)
- ✅ 验证者共识机制
- ✅ 资产锁定/解锁
- ✅ 费用管理
- ✅ 紧急暂停功能

### 安全特性
- 🔒 多重签名验证
- 🔒 速率限制
- 🔒 紧急暂停机制
- 🔒 资产隔离
- 🔒 权限管理

### 监控特性
- 📊 实时统计
- 📊 转移追踪
- 📊 性能监控
- 📊 告警系统

## 快速开始

### 前置要求

1. **安装依赖**
   ```bash
   # Node.js (v16+)
   node --version
   
   # npm
   npm --version
   
   # 合约编译器
   npm install -g solc
   ```

2. **设置环境变量**
   ```bash
   export ROCOCO_PRIVATE_KEY="your_private_key_here"
   export CONTRACT_ADDRESS="deployed_contract_address"
   ```

3. **准备账户**
   - 确保账户有足够的ROC代币用于部署和交易费用
   - 推荐账户余额: > 1 ROC

### 部署步骤

#### 1. 编译合约
```bash
# 进入项目目录
cd code/smart-contracts/deployment/rococo

# 编译合约
solc --optimize --output-dir ./artifacts \
     --abi --bin \
     contracts/CrossChainBridge.sol
```

#### 2. 部署合约
```bash
# 运行部署脚本
./scripts/deploy-rococo.sh rococo your_private_key

# 或者使用环境变量
ROCOCO_PRIVATE_KEY=your_key ./scripts/deploy-rococo.sh
```

#### 3. 验证部署
```bash
# 检查合约状态
node scripts/verify-deployment.js --contract-address $CONTRACT_ADDRESS
```

### 测试验证

#### 运行完整测试套件
```bash
# 运行所有测试
./scripts/run-tests.sh

# 单独运行特定测试
node tests/test-bridge.js
```

#### 测试项目
- ✅ 网络连接测试
- ✅ 合约基础功能测试
- ✅ 跨链转移功能测试
- ✅ 验证者管理测试
- ✅ 资产配置测试

## 配置说明

### 网络配置 (rococo-config.json)

```json
{
  "network": {
    "name": "Rococo",
    "chainId": "rococo",
    "rpc": {
      "default": "wss://rococo-rpc.polkadot.io"
    }
  },
  "deployment": {
    "gasLimit": {
      "deployment": 3000000,
      "transfer": 200000,
      "crossChain": 500000
    }
  }
}
```

### XCM配置 (xcm-config.json)

```json
{
  "xcm": {
    "version": 3,
    "networks": {
      "rococo": { "parachainId": 0 },
      "kusama": { "parachainId": 0 },
      "polkadot": { "parachainId": 0 }
    },
    "channels": {
      "rococo_to_kusama": {
        "bidirectional": true,
        "fee": "10000000000"
      }
    }
  }
}
```

## 合约接口

### 主要方法

#### 1. 锁定并转移资产
```solidity
function lockAndTransfer(
    address asset,
    uint256 amount,
    address recipient,
    string calldata toChain
) external returns (bytes32)
```

#### 2. 验证并解锁
```solidity
function verifyAndUnlock(
    bytes32 transferId,
    bool success
) external onlyValidator
```

#### 3. 查询转移状态
```solidity
function getTransfer(bytes32 transferId) 
    external view returns (TransferRecord memory)
```

#### 4. 获取桥接统计
```solidity
function getBridgeStats() external view returns (
    uint256 totalTransfers,
    uint256 totalVolume,
    uint256 activeTransfers
)
```

### 事件

```solidity
event BridgeDeployed(address indexed deployer, string network);
event AssetLocked(address indexed asset, address indexed sender, uint256 amount, bytes32 indexed transferId);
event AssetUnlocked(address indexed asset, address indexed recipient, uint256 amount, bytes32 indexed transferId);
event CrossChainTransferInitiated(bytes32 indexed transferId, string fromChain, string toChain, bytes32 messageHash);
event CrossChainTransferCompleted(bytes32 indexed transferId, string fromChain, string toChain);
```

## 使用示例

### JavaScript/TypeScript

```javascript
const { ApiPromise, WsProvider } = require('@polkadot/api');
const { ContractPromise } = require('@polkadot/api-contract');

// 连接网络
const api = await ApiPromise.create({ 
  provider: new WsProvider('wss://rococo-rpc.polkadot.io') 
});

// 创建合约实例
const contract = new ContractPromise(api, abi, contractAddress);

// 执行跨链转移
const result = await contract.query.lockAndTransfer(
  signerAddress,
  { gasLimit: 500000 },
  assetAddress,
  amount,
  recipientAddress,
  'kusama'
);

if (result.isOk) {
  const transferId = result.output.toString();
  console.log('转移ID:', transferId);
}
```

### Python (使用py-substrate-interface)

```python
from substrateinterface import SubstrateInterface

# 连接网络
substrate = SubstrateInterface(
    url="wss://rococo-rpc.polkadot.io",
    ss58_format=42,
    type_registry_preset="rococo"
)

# 准备交易
call = substrate.compose_call(
    call_module='Contracts',
    call_function='call',
    call_params={
        'dest': contract_address,
        'value': 0,
        'gas_limit': 500000,
        'data': encoded_data
    }
)

# 发送交易
result = substrate.submit_extrinsic(call, keypair)
```

## 监控和维护

### 监控指标

1. **交易指标**
   - 转移数量
   - 转移成功率
   - 平均处理时间
   - 失败原因分析

2. **网络指标**
   - 区块确认时间
   - 网络延迟
   - 节点状态

3. **安全指标**
   - 异常转移检测
   - 验证者状态
   - 权限变更

### 维护任务

1. **定期检查**
   ```bash
   # 检查合约状态
   node scripts/health-check.js
   
   # 检查验证者状态
   node scripts/validator-check.js
   ```

2. **更新配置**
   ```bash
   # 更新资产配置
   node scripts/update-config.js --asset ROC --min-amount 1000000000000
   ```

3. **紧急处理**
   ```bash
   # 紧急暂停
   node scripts/emergency-pause.js
   
   # 恢复运营
   node scripts/unpause.js
   ```

## 故障排除

### 常见问题

#### 1. 部署失败
- **问题**: 余额不足
- **解决**: 确保账户有足够的ROC代币

- **问题**: 编译错误
- **解决**: 检查solc版本和依赖

#### 2. 转移失败
- **问题**: 网络连接超时
- **解决**: 检查RPC端点状态

- **问题**: 验证者签名不足
- **解决**: 检查验证者配置

#### 3. XCM消息失败
- **问题**: 消息格式错误
- **解决**: 检查XCM配置

- **问题**: 目标链不可达
- **解决**: 检查网络连接

### 调试工具

```bash
# 查看合约日志
node scripts/view-logs.js --contract $CONTRACT_ADDRESS

# 检查交易状态
node scripts/check-tx.js --hash $TX_HASH

# 测试网络连接
node scripts/test-connection.js
```

## 安全最佳实践

### 1. 私钥管理
- 使用硬件钱包
- 定期轮换私钥
- 多重签名钱包

### 2. 权限控制
- 最小权限原则
- 定期审计权限
- 紧急暂停机制

### 3. 监控告警
- 实时监控转移
- 异常检测告警
- 自动故障转移

## 贡献指南

### 开发环境设置
```bash
# 克隆项目
git clone <repository-url>
cd rococo-bridge

# 安装依赖
npm install

# 运行测试
npm test
```

### 代码规范
- 使用Prettier格式化
- 遵循ESLint规则
- 编写单元测试
- 更新文档

## 许可证

本项目采用MIT许可证。详见LICENSE文件。

## 联系方式

- 项目主页: [GitHub Repository]
- 问题反馈: [Issues]
- 技术支持: [Support Email]

## 更新日志

### v1.0.0 (2025-10-28)
- ✅ 初始版本发布
- ✅ 基础跨链功能
- ✅ XCM消息支持
- ✅ 测试套件
- ✅ 部署脚本

---

**注意**: 这是在Rococo测试网上的部署方案。在生产环境使用前，请务必进行充分的安全审计和测试。