# 🚀 Polkadot API 快速开始指南

本指南将帮助您快速上手使用Polkadot.js API集成模块。

## 📦 安装依赖

项目已包含所有必要依赖：

```bash
cd /workspace/code/polkadot-network
npm install
```

## ⚡ 5分钟快速体验

### 1. 基础连接

```typescript
// quick-start.ts
import { createPolkadotApiManager } from './api/api-manager';

async function quickStart() {
  try {
    console.log('🔗 连接到Polkadot网络...');
    
    // 创建API管理器
    const apiManager = createPolkadotApiManager({
      network: 'westend', // 使用测试网
      wsUrl: 'wss://westend-rpc.polkadot.io',
    });
    
    // 监听连接事件
    apiManager.on('connected', () => {
      console.log('✅ 连接成功！');
    });
    
    // 初始化连接
    await apiManager.initialize();
    
    // 获取网络信息
    const networkInfo = await apiManager.getNetworkInfo();
    console.log('📊 网络信息:', networkInfo);
    
    // 检查连接状态
    console.log('🔌 连接状态:', apiManager.isConnected() ? '已连接' : '未连接');
    
    // 清理资源
    await apiManager.destroy();
    console.log('🧹 资源清理完成');
    
  } catch (error) {
    console.error('❌ 错误:', error.message);
  }
}

quickStart();
```

运行：
```bash
npx ts-node quick-start.ts
```

### 2. 账户操作

```typescript
// account-demo.ts
import { createPolkadotApiManager } from './api/api-manager';

async function accountDemo() {
  const apiManager = createPolkadotApiManager({
    network: 'westend',
    wsUrl: 'wss://westend-rpc.polkadot.io',
  });
  
  await apiManager.initialize();
  
  // 测试账户地址
  const address = '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY';
  
  console.log('👤 获取账户信息...');
  const accountInfo = await apiManager.getAccountInfo(address);
  console.log('💰 账户余额:', accountInfo.balance);
  
  // 订阅余额变化
  console.log('📡 订阅余额变化...');
  const unsubscribe = apiManager.subscribeBalance(address, (balance) => {
    console.log('🔔 余额更新:', balance);
  });
  
  // 10秒后取消订阅
  setTimeout(() => {
    unsubscribe();
    console.log('⏹️ 取消订阅');
    apiManager.destroy();
  }, 10000);
}

accountDemo();
```

### 3. 订阅新区块

```typescript
// block-demo.ts
import { createPolkadotApiManager } from './api/api-manager';

async function blockDemo() {
  const apiManager = createPolkadotApiManager({
    network: 'westend',
    wsUrl: 'wss://westend-rpc.polkadot.io',
  });
  
  await apiManager.initialize();
  
  console.log('📦 订阅新区块...');
  
  let blockCount = 0;
  const unsubscribe = apiManager.subscribeNewBlocks((block) => {
    blockCount++;
    console.log(`🆕 新区块 #${block.number}, 哈希: ${block.hash.substring(0, 10)}...`);
    
    // 收到5个区块后停止
    if (blockCount >= 5) {
      console.log('✅ 订阅完成');
      unsubscribe();
      apiManager.destroy();
    }
  });
}

blockDemo();
```

## 🔧 常用配置

### 网络配置

```typescript
// polkadot主网
const polkadotConfig = {
  network: 'polkadot',
  wsUrl: 'wss://rpc.polkadot.io',
};

// kusama网络
const kusamaConfig = {
  network: 'kusama',
  wsUrl: 'wss://kusama-rpc.polkadot.io',
};

// westend测试网
const westendConfig = {
  network: 'westend',
  wsUrl: 'wss://westend-rpc.polkadot.io',
};

// 自定义网络
const customConfig = {
  network: 'custom',
  wsUrl: 'wss://your-custom-endpoint.com',
  wsOptions: {
    connectTimeout: 30000,
    maxPayload: 100 * 1024 * 1024,
  },
};
```

### 高级配置

```typescript
const advancedConfig = {
  network: 'polkadot',
  wsUrl: 'wss://rpc.polkadot.io',
  wsOptions: {
    autoConnect: true,
    connectTimeout: 30000,
    maxPayload: 100 * 1024 * 1024,
    protocols: ['polkadot'],
  },
  apiOptions: {
    timeout: 30000,
  },
  timeout: 30000,
  retryAttempts: 5,
  retryDelay: 2000,
};
```

## 🛠️ 错误处理

```typescript
import { createPolkadotApiManager } from './api/api-manager';

async function withErrorHandling() {
  const apiManager = createPolkadotApiManager({
    network: 'westend',
    wsUrl: 'wss://westend-rpc.polkadot.io',
  });
  
  // 监听错误事件
  apiManager.on('connectionError', (error) => {
    console.error('🔴 连接错误:', error.message);
  });
  
  apiManager.on('reconnectAttempt', (attempt) => {
    console.log(`🔄 重连尝试 ${attempt}`);
  });
  
  apiManager.on('reconnected', () => {
    console.log('✅ 重连成功');
  });
  
  try {
    await apiManager.initialize();
    console.log('🎉 连接成功');
  } catch (error) {
    console.error('❌ 连接失败:', error.message);
  }
}
```

## 📊 状态监控

```typescript
async function monitorConnection() {
  const apiManager = createPolkadotApiManager({
    network: 'westend',
    wsUrl: 'wss://westend-rpc.polkadot.io',
  });
  
  // 定期检查连接状态
  setInterval(() => {
    const isConnected = apiManager.isConnected();
    console.log(`📡 连接状态: ${isConnected ? '✅ 已连接' : '❌ 未连接'}`);
  }, 5000);
  
  await apiManager.initialize();
}
```

## 🧪 运行测试

```bash
# 运行API测试
npm run test:api

# 运行所有示例
npm run examples
```

## 📚 更多资源

- 📖 **详细文档**: 查看 `api/README.md`
- 💡 **使用示例**: 查看 `api/examples.ts`
- 🧪 **测试用例**: 查看 `api/test.ts`
- 📋 **集成报告**: 查看 `api/INTEGRATION_REPORT.md`

## 🔗 集成到X402支付系统

```typescript
// x402-integration.ts
import { createPolkadotApiManager } from './polkadot-network/api';

class X402PaymentSystem {
  private apiManager: any;
  
  async initialize() {
    this.apiManager = createPolkadotApiManager({
      network: 'polkadot',
      wsUrl: process.env.POLKADOT_WS_URL,
    });
    
    await this.apiManager.initialize();
  }
  
  async processPayment(paymentData: any) {
    // 创建交易
    const extrinsic = this.apiManager.getApi().tx.balances.transfer(
      paymentData.recipient,
      paymentData.amount
    );
    
    // 发送交易
    const result = await this.apiManager.sendTransaction(
      this.signer,
      extrinsic
    );
    
    return result;
  }
}
```

## ❓ 常见问题

### Q: 连接超时怎么办？
A: 增加连接超时时间：
```typescript
wsOptions: {
  connectTimeout: 60000, // 60秒
}
```

### Q: 如何处理网络断开？
A: 启用自动重连：
```typescript
const reconnectManager = new ReconnectManager(connectionManager);
reconnectManager.enableAutoReconnect();
```

### Q: 如何优化性能？
A: 使用缓存和批量操作：
```typescript
// 缓存网络信息
const networkInfo = await apiManager.getNetworkInfo();

// 批量获取账户信息
const accounts = await Promise.all([
  apiManager.getAccountInfo(addr1),
  apiManager.getAccountInfo(addr2),
]);
```

## 🎯 下一步

1. ✅ 运行快速开始示例
2. 📖 阅读详细文档
3. 🔧 根据需求调整配置
4. 🧪 运行完整测试
5. 🚀 集成到您的应用

---

**快速开始完成！** 🎉 现在您已经掌握了Polkadot API的基本使用方法。