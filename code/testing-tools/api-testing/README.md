# API测试工具使用指南

本目录包含了X402支付系统的完整API测试工具，包括Postman集合和Insomnia配置。

## 目录结构

```
api-testing/
├── postman-collection.json    # Postman测试集合
├── insomnia-workspace.json    # Insomnia工作区配置
└── README.md                  # 本文档
```

## Postman使用指南

### 导入集合

1. 打开Postman应用
2. 点击"Import"按钮
3. 选择"Upload Files"
4. 选择`postman-collection.json`文件
5. 点击"Import"完成导入

### 环境配置

1. 在Postman中创建新环境
2. 添加以下环境变量：

| 变量名 | 初始值 | 说明 |
|--------|--------|------|
| baseUrl | http://localhost:3001 | API基础URL |
| walletId | wallet_1 | 默认钱包ID |
| merchantId | test_merchant | 商户ID |

### 运行测试

1. 选择导入的集合
2. 选择配置的环境
3. 点击"Run"按钮运行整个集合
4. 查看测试结果和报告

### 测试覆盖

集合包含以下测试场景：

- ✅ 健康检查
- ✅ 钱包管理（创建、查询）
- ✅ 交易管理（创建、查询）
- ✅ 区块链查询
- ✅ X402支付流程
- ✅ 错误处理

## Insomnia使用指南

### 导入工作区

1. 打开Insomnia应用
2. 点击"Import/Export"按钮
3. 选择"Import Data"
4. 选择`insomnia-workspace.json`文件
5. 点击"Import"完成导入

### 环境配置

1. 在工作区中找到环境配置
2. 更新以下变量：

```json
{
  "base_url": "http://localhost:3001",
  "token": "",
  "wallet_id": "wallet_1",
  "merchant_id": "test_merchant",
  "from_wallet": "wallet_1",
  "to_wallet": "wallet_2"
}
```

### 使用工作区

工作区包含以下文件夹：

- **Health Check**: 服务器健康检查
- **Wallet Management**: 钱包相关操作
- **Transaction Management**: 交易相关操作
- **Blockchain**: 区块链查询
- **X402 Payment**: X402支付流程
- **Error Handling**: 错误处理测试

### 特性说明

- 自动生成时间戳变量
- 预配置请求头
- 响应时间监控
- 错误状态码验证
- JSON格式验证

## API端点说明

### 基础信息

- **基础URL**: `http://localhost:3001`
- **认证方式**: Bearer Token
- **内容类型**: `application/json`

### 主要端点

#### 健康检查
- `GET /api/health` - 服务器健康状态

#### 钱包管理
- `GET /api/wallets` - 获取所有钱包
- `GET /api/wallets/:id` - 获取特定钱包
- `POST /api/wallets` - 创建新钱包

#### 交易管理
- `GET /api/transactions` - 获取交易列表
- `GET /api/transactions/:id` - 获取特定交易
- `POST /api/transactions` - 创建新交易

#### 区块链
- `GET /api/blockchain` - 获取区块链信息
- `GET /api/blockchain/:height` - 获取特定区块

#### X402支付
- `POST /api/x402/pay` - 创建支付
- `GET /api/x402/payment/:id` - 获取支付状态

## 测试场景

### 1. 基础功能测试

```bash
# 1. 检查服务器状态
GET /api/health

# 2. 获取钱包列表
GET /api/wallets

# 3. 创建新钱包
POST /api/wallets
{
  "id": "test_wallet_123"
}

# 4. 创建交易
POST /api/transactions
{
  "from": "wallet_1",
  "to": "test_wallet_123",
  "amount": 100,
  "fee": 1
}
```

### 2. X402支付流程测试

```bash
# 1. 创建支付
POST /api/x402/pay
{
  "merchantId": "test_merchant",
  "amount": 99.99,
  "currency": "USD",
  "description": "测试支付",
  "returnUrl": "http://localhost:3000/success"
}

# 2. 检查支付状态
GET /api/x402/payment/{payment_id}
```

### 3. 错误处理测试

```bash
# 测试不存在的资源
GET /api/wallets/nonexistent
GET /api/transactions/nonexistent
GET /api/blockchain/999999

# 测试缺少必需字段
POST /api/transactions
{
  "from": "wallet_1"
  // 缺少 to 和 amount
}
```

## 性能测试

### 响应时间要求

- 健康检查: < 100ms
- 钱包查询: < 200ms
- 交易创建: < 500ms
- 支付处理: < 1000ms

### 并发测试

可以使用以下工具进行并发测试：

```bash
# 使用curl进行简单并发测试
for i in {1..10}; do
  curl -X GET http://localhost:3001/api/health &
done
wait
```

## 故障排除

### 常见问题

1. **连接被拒绝**
   - 检查服务器是否运行在端口3001
   - 确认防火墙设置

2. **认证失败**
   - 检查Bearer token配置
   - 确认token有效性

3. **响应格式错误**
   - 检查Content-Type头
   - 确认请求体格式

4. **限流触发**
   - 减少请求频率
   - 检查Rate Limit配置

### 调试技巧

1. **启用详细日志**
   ```javascript
   // 在Postman控制台查看详细请求信息
   console.log(pm.response);
   ```

2. **使用环境变量**
   ```javascript
   // 保存响应数据到环境变量
   pm.environment.set('transactionId', pm.response.json().id);
   ```

3. **条件测试**
   ```javascript
   // 根据响应状态执行不同测试
   if (pm.response.code === 200) {
       // 成功测试
   } else {
       // 错误测试
   }
   ```

## 扩展测试

### 添加新测试

1. 在Postman集合中添加新请求
2. 配置预请求脚本
3. 添加测试脚本
4. 更新文档

### 自动化测试

可以将Postman集合集成到CI/CD流水线：

```yaml
# GitHub Actions示例
- name: Run API Tests
  run: |
    npm install -g newman
    newman run postman-collection.json \
      --environment environment.json \
      --reporters cli,json \
      --reporter-json-export results.json
```

## 支持

如有问题或建议，请参考：

- [Postman文档](https://learning.postman.com/)
- [Insomnia文档](https://docs.insomnia.rest/)
- X402系统文档