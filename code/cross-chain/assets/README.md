# 跨链资产转移系统

支持X402支付的跨链资产转移功能，提供完整的资产锁定、验证、状态跟踪、失败恢复和监控功能。

## 功能特性

### 🔒 跨链资产锁定机制
- 支持原生币和ERC-20代币锁定
- 原子性锁定操作
- 批量锁定支持
- 锁定状态实时查询
- 自动超时处理

### ✅ 资产转移验证
- 多层验证机制
- 签名验证
- 余额验证
- 金额范围验证
- 链支持验证
- 风险评估

### 📊 转移状态跟踪
- 实时状态更新
- 状态历史记录
- 转移搜索功能
- 指标统计
- 数据导入导出

### 🔧 转移失败恢复
- 自动故障检测
- 多种恢复策略
- 指数退避重试
- 升级告警机制
- 手动恢复支持

### 📈 资产转移监控
- 实时系统监控
- 多维度告警
- 性能指标跟踪
- 链健康状态监控
- 可视化统计

## 安装依赖

```bash
npm install ethers
```

## 快速开始

### 1. 基础使用

```typescript
import { JsonRpcProvider, Wallet } from 'ethers';
import { CrossChainAssetsManager, AssetInfo } from './assets';

async function example() {
  // 初始化提供者和签名者
  const provider = new JsonRpcProvider('https://mainnet.infura.io/v3/YOUR_KEY');
  const signer = new Wallet('YOUR_PRIVATE_KEY', provider);

  // 创建管理器
  const manager = new CrossChainAssetsManager({
    provider,
    signer,
    options: {
      autoRecovery: true,
      monitoringEnabled: true
    }
  });

  // 准备转移参数
  const transferRequest = {
    fromChain: 1, // 以太坊主网
    toChain: 137, // Polygon
    asset: {
      symbol: 'ETH',
      decimals: 18,
      chainId: 1,
      minAmount: '0.001',
      maxAmount: '1000'
    } as AssetInfo,
    amount: '0.1',
    sender: await signer.getAddress(),
    recipient: '0x1234567890123456789012345678901234567890',
    privateKey: 'YOUR_PRIVATE_KEY'
  };

  // 启动转移
  const result = await manager.initiateTransfer(transferRequest);
  
  if (result.success) {
    console.log('转移已启动:', result.transferId);
    
    // 监控状态
    const transfer = manager.getTransferStatus(result.transferId!);
    console.log('当前状态:', transfer?.status);
  }
}
```

### 2. 批量转移

```typescript
// 准备多个转移请求
const batchRequests = [
  {
    fromChain: 1,
    toChain: 137,
    asset: { symbol: 'ETH', decimals: 18, chainId: 1, minAmount: '0.001', maxAmount: '1000' },
    amount: '0.01',
    sender: await signer.getAddress(),
    recipient: '0x1234567890123456789012345678901234567890',
    privateKey: 'YOUR_PRIVATE_KEY'
  },
  {
    fromChain: 1,
    toChain: 42161,
    asset: { symbol: 'USDC', decimals: 6, contractAddress: '0x...', chainId: 1, minAmount: '10', maxAmount: '100000' },
    amount: '100',
    sender: await signer.getAddress(),
    recipient: '0x1234567890123456789012345678901234567890',
    privateKey: 'YOUR_PRIVATE_KEY'
  }
];

// 依次执行转移
for (const request of batchRequests) {
  const result = await manager.initiateTransfer(request);
  console.log(`转移 ${result.success ? '成功' : '失败'}:`, result.transferId);
  
  // 添加延迟避免交易冲突
  await new Promise(resolve => setTimeout(resolve, 5000));
}
```

### 3. 状态监控

```typescript
// 监控转移状态
async function monitorTransfer(manager: CrossChainAssetsManager, transferId: string) {
  let attempts = 0;
  const maxAttempts = 30;

  while (attempts < maxAttempts) {
    const transfer = manager.getTransferStatus(transferId);
    
    if (transfer) {
      console.log(`状态: ${transfer.status}`);
      
      if (transfer.status === TransferStatus.COMPLETED) {
        console.log('转移已完成');
        break;
      }
    }

    await new Promise(resolve => setTimeout(resolve, 10000));
    attempts++;
  }
}
```

### 4. 失败恢复

```typescript
// 手动触发恢复
await manager.triggerRecovery('transfer_id');

// 取消恢复
await manager.cancelRecovery('transfer_id');

// 检查恢复状态
const recovery = manager.getRecovery('transfer_id');
console.log('恢复状态:', recovery?.status);
```

### 5. 系统监控

```typescript
// 获取系统指标
const metrics = manager.getMetrics();
console.log('系统指标:', metrics);

// 获取告警
const alerts = manager.getAlerts();
alerts.forEach(alert => {
  console.log(`告警: ${alert.title} - ${alert.message}`);
});

// 解决告警
await manager.resolveAlert('alert_id');
```

## 配置说明

### 基础配置

```typescript
const config = {
  provider: new JsonRpcProvider('RPC_URL'),
  signer: new Wallet('PRIVATE_KEY', provider),
  options: {
    autoRecovery: true,        // 自动恢复
    monitoringEnabled: true,   // 启用监控
    validationStrict: true     // 严格验证
  }
};
```

### 转移配置

```typescript
const TRANSFER_CONFIG = {
  TRANSFER_TIMEOUT: 30 * 60 * 1000,    // 转移超时时间
  LOCK_TIMEOUT: 5 * 60 * 1000,         // 锁定超时时间
  VERIFY_TIMEOUT: 10 * 60 * 1000,      // 验证超时时间
  MAX_RETRY_ATTEMPTS: 3,               // 最大重试次数
  RETRY_DELAY: 5000,                   // 重试延迟
  STATUS_CHECK_INTERVAL: 30000,        // 状态检查间隔
  MONITORING_INTERVAL: 10000           // 监控间隔
};
```

### 支持的链

```typescript
const CHAIN_CONFIGS = {
  1: {    // 以太坊主网
    name: 'Ethereum Mainnet',
    rpcUrl: 'https://mainnet.infura.io/v3/YOUR_INFURA_KEY',
    bridgeContract: '0x...',
    tokenContract: '0x...',
    confirmations: 12,
    blockTime: 12,
    nativeCurrency: 'ETH'
  },
  137: {  // Polygon
    name: 'Polygon Mainnet',
    rpcUrl: 'https://polygon-rpc.com',
    bridgeContract: '0x...',
    tokenContract: '0x...',
    confirmations: 12,
    blockTime: 2,
    nativeCurrency: 'MATIC'
  },
  42161: { // Arbitrum
    name: 'Arbitrum One',
    rpcUrl: 'https://arb1.arbitrum.io/rpc',
    bridgeContract: '0x...',
    tokenContract: '0x...',
    confirmations: 20,
    blockTime: 1,
    nativeCurrency: 'ETH'
  }
};
```

## API 参考

### CrossChainAssetsManager

#### 方法

- `initiateTransfer(request)`: 启动跨链资产转移
- `completeTransfer(request)`: 完成跨链资产转移
- `getTransferStatus(transferId)`: 获取转移状态
- `getTransferHistory(transferId)`: 获取转移历史
- `searchTransfers(criteria)`: 搜索转移记录
- `getMetrics()`: 获取系统指标
- `getAlerts()`: 获取告警
- `resolveAlert(alertId)`: 解决告警
- `triggerRecovery(transferId)`: 手动触发恢复
- `cancelRecovery(transferId)`: 取消恢复
- `shutdown()`: 关闭服务

#### 事件

- `trackingStarted`: 跟踪开始
- `statusUpdated`: 状态更新
- `transferCompleted`: 转移完成
- `alertCreated`: 告警创建
- `recoveryCreated`: 恢复创建
- `recoverySuccess`: 恢复成功
- `recoveryFailed`: 恢复失败

### 状态枚举

```typescript
enum TransferStatus {
  PENDING = 'pending',      // 待处理
  LOCKED = 'locked',        // 已锁定
  VERIFIED = 'verified',    // 已验证
  BRIDGING = 'bridging',    // 桥接中
  UNLOCKED = 'unlocked',    // 已解锁
  COMPLETED = 'completed',  // 已完成
  FAILED = 'failed',        // 失败
  CANCELLED = 'cancelled',  // 已取消
  TIMEOUT = 'timeout'       // 超时
}
```

## 最佳实践

### 1. 错误处理

```typescript
try {
  const result = await manager.initiateTransfer(request);
  if (!result.success) {
    console.error('转移失败:', result.error);
    // 处理错误
  }
} catch (error) {
  console.error('异常:', error);
}
```

### 2. 状态监控

```typescript
// 定期检查转移状态
setInterval(() => {
  const transfer = manager.getTransferStatus(transferId);
  if (transfer) {
    console.log(`转移 ${transferId} 状态: ${transfer.status}`);
  }
}, 30000);
```

### 3. 资源清理

```typescript
// 应用关闭时清理资源
process.on('SIGINT', async () => {
  await manager.shutdown();
  process.exit(0);
});
```

### 4. 监控告警

```typescript
// 监听告警事件
manager.transferMonitor.on('alertCreated', (alert) => {
  console.warn(`告警: ${alert.title} - ${alert.message}`);
  
  // 发送通知
  if (alert.severity === 'critical') {
    // 发送紧急通知
  }
});
```

## 安全注意事项

1. **私钥管理**: 永远不要在代码中硬编码私钥，使用环境变量或密钥管理服务
2. **签名验证**: 始终验证转移请求的签名
3. **重放攻击防护**: 使用nonce机制防止重放攻击
4. **金额验证**: 验证转移金额在合理范围内
5. **网络验证**: 验证目标链是否支持跨链转移

## 故障排除

### 常见问题

1. **转移失败**: 检查余额、签名、网络连接
2. **状态不更新**: 检查监控服务是否正常运行
3. **恢复失败**: 检查失败类型和恢复策略
4. **告警频繁**: 检查系统配置和阈值设置

### 调试模式

```typescript
// 启用调试日志
import { Logger } from './utils';
Logger.setLogLevel('debug');
```

## 许可证

MIT License

## 贡献

欢迎提交Issue和Pull Request来改进这个项目。

## 更新日志

### v1.0.0
- 初始版本发布
- 实现基础跨链转移功能
- 添加X402支付支持
- 实现失败恢复机制
- 添加系统监控功能