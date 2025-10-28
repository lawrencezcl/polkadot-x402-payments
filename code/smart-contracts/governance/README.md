# 智能合约权限和治理系统

## 概述

本系统为多网络智能合约提供完整的权限管理和治理解决方案，包括多网络权限管理、合约升级治理、多签验证、紧急停止机制和安全监控。

## 系统架构

### 核心组件

1. **多网络权限管理** (`multi-network/`)
   - 网络权限配置和管理
   - 跨网络权限同步
   - 网络状态监控

2. **合约升级和治理** (`governance/`)
   - 提案管理系统
   - 投票机制
   - 合约升级流程

3. **多签和权限验证** (`multisig/`)
   - 多重签名验证
   - 权限签名管理
   - 交易授权机制

4. **紧急停止和安全机制** (`security/`)
   - 紧急停止功能
   - 访问控制管理
   - 安全策略执行

5. **权限管理工具和监控** (`tools/`)
   - 权限管理工具
   - 治理监控
   - 审计日志

## 功能特性

### 🔒 多网络权限管理
- 支持 Ethereum、Polkadot、BSC 等多个网络
- 统一的权限配置和管理
- 跨网络权限同步机制

### 🏛️ 合约升级治理
- 提案创建和投票机制
- 升级执行流程
- 版本管理和回滚

### ✍️ 多重签名验证
- 支持多种多签方案
- 签名验证和聚合
- 权限级别管理

### 🚨 安全机制
- 紧急停止功能
- 访问控制
- 安全审计

### 📊 监控和审计
- 实时监控
- 审计日志
- 权限变更追踪

## 快速开始

### 安装依赖

```bash
npm install
# 或
yarn install
```

### 配置网络

```typescript
import { NetworkManager } from './multi-network/network-manager';

const networkManager = new NetworkManager({
  networks: {
    ethereum: {
      rpc: 'https://mainnet.infura.io/v3/YOUR_KEY',
      chainId: 1,
      contracts: {
        governance: '0x...',
        multisig: '0x...'
      }
    },
    polkadot: {
      rpc: 'wss://rpc.polkadot.io',
      chainId: 0,
      contracts: {
        governance: '...',
        multisig: '...'
      }
    }
  }
});
```

### 创建治理提案

```typescript
import { ProposalManager } from './governance/proposal-manager';

const proposalManager = new ProposalManager(networkManager);

const proposal = await proposalManager.createProposal({
  title: '升级合约版本',
  description: '升级到 v2.0 版本',
  actions: [
    {
      target: '0x...',
      value: 0,
      data: '0x...'
    }
  ],
  votingPeriod: 86400, // 24小时
  requiredQuorum: 0.1 // 10% 参与率
});
```

### 多签验证

```typescript
import { MultisigManager } from './multisig/multisig-manager';

const multisigManager = new MultisigManager(networkManager);

await multisigManager.addSignature({
  proposalId: 'proposal_123',
  signer: '0x...',
  signature: '0x...'
});

const isValid = await multisigManager.verifySignatures({
  proposalId: 'proposal_123',
  requiredSignatures: 3
});
```

## 使用示例

### 基本权限管理

```typescript
import { PermissionManager } from './multi-network/permission-manager';

const permissionManager = new PermissionManager(networkManager);

// 检查权限
const hasPermission = await permissionManager.checkPermission({
  network: 'ethereum',
  address: '0x...',
  action: 'upgrade_contract'
});

// 授权操作
await permissionManager.grantPermission({
  network: 'ethereum',
  address: '0x...',
  action: 'upgrade_contract',
  expiresAt: Date.now() + 86400000 // 24小时后过期
});
```

### 紧急停止

```typescript
import { EmergencyStop } from './security/emergency-stop';

const emergencyStop = new EmergencyStop(networkManager);

// 触发紧急停止
await emergencyStop.trigger({
  reason: '检测到安全漏洞',
  emergencyLevel: 'HIGH'
});

// 恢复服务
await emergencyStop.resume({
  authorization: '0x...'
});
```

## 测试

运行测试套件：

```bash
npm test
```

运行特定测试：

```bash
npm test -- --grep "权限管理"
```

## 安全注意事项

1. **私钥安全**: 确保私钥安全存储，避免泄露
2. **权限最小化**: 只授予必要的最小权限
3. **审计跟踪**: 定期审查权限变更日志
4. **紧急响应**: 建立紧急响应流程

## 贡献指南

1. Fork 项目
2. 创建特性分支
3. 提交更改
4. 推送到分支
5. 创建 Pull Request

## 许可证

MIT License

## 联系方式

如有问题，请创建 Issue 或联系开发团队。