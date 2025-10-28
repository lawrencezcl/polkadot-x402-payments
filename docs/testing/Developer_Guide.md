# X402支付系统开发者指南

**文档版本**: v1.0  
**适用版本**: X402支付系统 v1.0+  
**最后更新**: 2025-10-28  

---

## 📋 目录

1. [开发环境搭建](#1-开发环境搭建)
2. [系统架构](#2-系统架构)
3. [API文档](#3-api文档)
4. [SDK使用](#4-sdk使用)
5. [智能合约开发](#5-智能合约开发)
6. [前端开发](#6-前端开发)
7. [后端开发](#7-后端开发)
8. [数据库设计](#8-数据库设计)
9. [测试指南](#9-测试指南)
10. [部署指南](#10-部署指南)
11. [监控和日志](#11-监控和日志)
12. [安全开发](#12-安全开发)
13. [最佳实践](#13-最佳实践)
14. [常见问题](#14-常见问题)

---

## 1. 开发环境搭建

### 1.1 系统要求

#### 最低要求
- **操作系统**: Windows 10 / macOS 10.15 / Ubuntu 20.04+
- **内存**: 8GB RAM
- **存储**: 50GB 可用空间
- **网络**: 稳定的互联网连接

#### 推荐配置
- **操作系统**: 最新版本
- **内存**: 16GB+ RAM
- **存储**: 100GB+ SSD
- **网络**: 高速宽带连接

### 1.2 必需软件

#### 版本控制
```bash
# Git
git --version  # 需要 2.30+

# 配置Git
git config --global user.name "Your Name"
git config --global user.email "your.email@example.com"
```

#### 运行时环境
```bash
# Node.js
node --version  # 需要 18+
npm --version   # 需要 8+

# 安装Node.js (使用nvm)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
nvm install 18
nvm use 18

# Docker & Docker Compose
docker --version  # 需要 20.10+
docker-compose --version  # 需要 2.0+

# 安装Docker (Ubuntu)
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER

# 安装Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/download/v2.20.0/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose
```

#### 开发工具
```bash
# 代码编辑器 (VS Code)
# 下载: https://code.visualstudio.com/

# 推荐的VS Code扩展
code --install-extension dbaeumer.vscode-eslint
code --install-extension esbenp.prettier-vscode
code --install-extension bradlc.vscode-tailwindcss
code --install-extension ms-vscode.vscode-typescript-next
```

### 1.3 项目克隆

```bash
# 克隆主仓库
git clone https://github.com/your-org/x402-payment-system.git
cd x402-payment-system

# 克隆子模块 (如果有)
git submodule update --init --recursive

# 查看项目结构
tree -L 3
```

### 1.4 环境配置

#### 环境变量设置
```bash
# 复制环境变量模板
cp .env.example .env.development

# 编辑环境变量
vim .env.development
```

#### .env.development 示例
```bash
# 应用配置
NODE_ENV=development
APP_NAME=X402-Payment-System
APP_VERSION=1.0.0
APP_PORT=3000

# 数据库配置
DATABASE_URL=postgresql://x402_dev:dev_password@localhost:5432/x402_dev
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_NAME=x402_dev
DATABASE_USER=x402_dev
DATABASE_PASSWORD=dev_password

# Redis配置
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=redis_password
REDIS_DB=0

# Supabase配置 (开发环境)
SUPABASE_URL=http://localhost:54321
SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# 区块链配置 (测试网)
ETHEREUM_RPC_URL=https://sepolia.infura.io/v3/your_project_id
POLYGON_RPC_URL=https://rpc-mumbai.maticvigil.com
BSC_RPC_URL=https://data-seed-prebsc-1-s1.binance.org:8545

# 安全配置
JWT_SECRET=your_jwt_secret_key
ENCRYPTION_KEY=your_encryption_key
CSRF_SECRET=your_csrf_secret

# 开发工具配置
DEBUG=true
LOG_LEVEL=debug
HOT_RELOAD=true

# 测试配置
TEST_DATABASE_URL=postgresql://x402_test:test_password@localhost:5432/x402_test
```

### 1.5 依赖安装

```bash
# 安装项目依赖
npm install

# 安装全局依赖
npm install -g @nestjs/cli
npm install -g prisma
npm install -g jest

# 安装子项目依赖
cd packages/client && npm install
cd ../server && npm install
cd ../smart-contracts && npm install
```

### 1.6 数据库设置

#### 启动开发数据库
```bash
# 使用Docker启动PostgreSQL
docker run --name x402-postgres-dev \
  -e POSTGRES_DB=x402_dev \
  -e POSTGRES_USER=x402_dev \
  -e POSTGRES_PASSWORD=dev_password \
  -p 5432:5432 \
  -d postgres:15

# 启动Redis
docker run --name x402-redis-dev \
  -p 6379:6379 \
  -d redis:7-alpine
```

#### 数据库迁移
```bash
# 生成迁移文件
npm run migrate:generate

# 运行迁移
npm run migrate:up

# 查看迁移状态
npm run migrate:status

# 回滚迁移
npm run migrate:down
```

#### 种子数据
```bash
# 填充测试数据
npm run seed

# 重置数据库
npm run db:reset
```

### 1.7 启动开发服务

```bash
# 启动所有服务
npm run dev

# 或分别启动
npm run dev:server    # 后端服务
npm run dev:client    # 前端服务
npm run dev:worker    # 后台任务
```

### 1.8 验证安装

```bash
# 检查服务状态
curl http://localhost:3000/health

# 检查数据库连接
npm run db:test

# 运行测试
npm test

# 检查代码质量
npm run lint
npm run type-check
```

---

## 2. 系统架构

### 2.1 整体架构

```
┌─────────────────────────────────────────────────────────────┐
│                        客户端层                             │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          │
│  │ Web Frontend│  │ Mobile App  │  │  API Client │          │
│  │   React     │  │   React     │  │    SDK      │          │
│  │   TypeScript│  │   Native    │  │  JavaScript │          │
│  └─────────────┘  └─────────────┘  └─────────────┘          │
└─────────────────────────────┬───────────────────────────────┘
                              │
┌─────────────────────────────▼───────────────────────────────┐
│                      API网关层                               │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          │
│  │   Nginx     │  │  Rate Limit │  │   Auth      │          │
│  │ (Reverse    │  │   Gateway   │  │ Middleware  │          │
│  │   Proxy)    │  │             │  │             │          │
│  └─────────────┘  └─────────────┘  └─────────────┘          │
└─────────────────────────────┬───────────────────────────────┘
                              │
┌─────────────────────────────▼───────────────────────────────┐
│                      应用服务层                               │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          │
│  │    Auth     │  │  Payment    │  │ Blockchain  │          │
│  │   Service   │  │   Service   │  │   Service   │          │
│  └─────────────┘  └─────────────┘  └─────────────┘          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          │
│  │   User      │  │   Admin     │  │   Monitor   │          │
│  │   Service   │  │   Service   │  │   Service   │          │
│  └─────────────┘  └─────────────┘  └─────────────┘          │
└─────────────────────────────┬───────────────────────────────┘
                              │
┌─────────────────────────────▼───────────────────────────────┐
│                      数据存储层                               │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          │
│  │ PostgreSQL  │  │    Redis    │  │   S3        │          │
│  │ (Primary    │  │   (Cache)   │  │ (Files)     │          │
│  │   DB)       │  │             │  │             │          │
│  └─────────────┘  └─────────────┘  └─────────────┘          │
└─────────────────────────────┬───────────────────────────────┘
                              │
┌─────────────────────────────▼───────────────────────────────┐
│                      区块链层                                 │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          │
│  │ Ethereum    │  │   Polygon   │  │     BSC     │          │
│  │  Network    │  │   Network   │  │   Network   │          │
│  └─────────────┘  └─────────────┘  └─────────────┘          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          │
│  │  Polkadot   │  │   Kusama    │  │   Cross     │          │
│  │  Network    │  │   Network   │  │    Chain    │          │
│  └─────────────┘  └─────────────┘  └─────────────┘          │
└─────────────────────────────────────────────────────────────┘
```

### 2.2 技术栈

#### 前端技术栈
```typescript
// 核心框架
- React 18+
- TypeScript 4.9+
- Next.js 13+ (SSR/SSG)

// 状态管理
- Redux Toolkit
- React Query
- Zustand (轻量级)

// UI组件
- Tailwind CSS
- Headless UI
- Radix UI

// 工具库
- Axios (HTTP客户端)
- React Hook Form
- Zod (数据验证)
- Date-fns (日期处理)
```

#### 后端技术栈
```typescript
// 核心框架
- Node.js 18+
- NestJS 10+
- TypeScript 4.9+

// 数据库
- PostgreSQL 15+
- Prisma ORM
- Redis 7+

// 消息队列
- Bull (Redis-based)
- Apache Kafka

// 认证授权
- JWT
- Passport.js
- OAuth 2.0

// 工具库
- class-validator
- class-transformer
- Winston (日志)
- Pino (高性能日志)
```

#### 区块链技术栈
```rust
// 智能合约
- Rust (ink!)
- Substrate
- OpenBrush

// 区块链交互
- ethers.js
- web3.js
- polkadot.js

// 跨链协议
- XCM (Cross-Consensus Message)
- XCMP (Cross-Chain Message Passing)
```

### 2.3 微服务架构

#### 服务拆分
```typescript
// 用户认证服务
export class AuthService {
  // 用户注册
  async register(userData: RegisterDto): Promise<User>
  
  // 用户登录
  async login(credentials: LoginDto): Promise<AuthResult>
  
  // JWT令牌验证
  async validateToken(token: string): Promise<User>
}

// 支付服务
export class PaymentService {
  // 创建支付
  async createPayment(data: CreatePaymentDto): Promise<Payment>
  
  // 处理支付
  async processPayment(paymentId: string): Promise<PaymentResult>
  
  // 支付状态查询
  async getPaymentStatus(paymentId: string): Promise<PaymentStatus>
}

// 区块链服务
export class BlockchainService {
  // 部署合约
  async deployContract(contractData: ContractData): Promise<string>
  
  // 发送交易
  async sendTransaction(txData: TransactionData): Promise<string>
  
  // 查询链上数据
  async queryChainData(query: ChainQuery): Promise<any>
}
```

#### 服务间通信
```typescript
// HTTP API调用
import { HttpService } from '@nestjs/axios'

export class PaymentService {
  constructor(private httpService: HttpService) {}
  
  async processPayment(paymentId: string) {
    // 调用区块链服务
    const response = await this.httpService.axiosRef.post(
      `${this.blockchainServiceUrl}/transactions`,
      { paymentId }
    )
    return response.data
  }
}

// 消息队列通信
import { InjectQueue } from '@nestjs/bull'
import { Queue } from 'bull'

export class PaymentService {
  constructor(@InjectQueue('payment') private paymentQueue: Queue) {}
  
  async createPayment(data: CreatePaymentDto) {
    // 添加到处理队列
    await this.paymentQueue.add('process-payment', data)
    return payment
  }
}
```

### 2.4 数据流架构

#### 支付流程数据流
```mermaid
graph TD
    A[用户创建支付] --> B[验证支付信息]
    B --> C[保存到数据库]
    C --> D[添加到处理队列]
    D --> E[区块链服务处理]
    E --> F[更新支付状态]
    F --> G[发送通知]
    G --> H[记录日志]
```

#### 数据一致性保证
```typescript
// 使用事务确保数据一致性
export class PaymentService {
  async createPayment(data: CreatePaymentDto) {
    return this.$transaction(async (prisma) => {
      // 创建支付记录
      const payment = await prisma.payment.create({
        data: {
          ...data,
          status: 'pending'
        }
      })
      
      // 更新用户余额
      await prisma.user.update({
        where: { id: data.userId },
        data: {
          pendingBalance: {
            increment: data.amount
          }
        }
      })
      
      return payment
    })
  }
}
```

---

## 3. API文档

### 3.1 API概览

#### 基础信息
- **基础URL**: `https://api.x402.com/v1`
- **认证方式**: Bearer Token (JWT)
- **数据格式**: JSON
- **字符编码**: UTF-8

#### 通用响应格式
```typescript
// 成功响应
{
  "success": true,
  "data": {
    // 响应数据
  },
  "message": "操作成功",
  "timestamp": "2025-10-28T15:59:22.000Z"
}

// 错误响应
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "请求参数验证失败",
    "details": {
      "field": "amount",
      "reason": "金额必须大于0"
    }
  },
  "timestamp": "2025-10-28T15:59:22.000Z"
}
```

#### 状态码说明
| 状态码 | 说明 |
|--------|------|
| 200 | 请求成功 |
| 201 | 创建成功 |
| 400 | 请求参数错误 |
| 401 | 未授权 |
| 403 | 禁止访问 |
| 404 | 资源不存在 |
| 409 | 资源冲突 |
| 422 | 数据验证失败 |
| 429 | 请求频率限制 |
| 500 | 服务器内部错误 |

### 3.2 认证API

#### 用户注册
```http
POST /auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "SecurePassword123!",
  "firstName": "John",
  "lastName": "Doe"
}
```

**响应示例**:
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "usr_123456789",
      "email": "user@example.com",
      "firstName": "John",
      "lastName": "Doe",
      "createdAt": "2025-10-28T15:59:22.000Z"
    },
    "tokens": {
      "accessToken": "eyJhbGciOiJIUzI1NiIs...",
      "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
      "expiresIn": 3600
    }
  }
}
```

#### 用户登录
```http
POST /auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "SecurePassword123!"
}
```

#### 刷新令牌
```http
POST /auth/refresh
Content-Type: application/json

{
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

#### 登出
```http
POST /auth/logout
Authorization: Bearer {accessToken}
```

### 3.3 支付API

#### 创建支付
```http
POST /payments
Authorization: Bearer {accessToken}
Content-Type: application/json

{
  "recipientAddress": "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
  "amount": 100.00,
  "assetType": "USDC",
  "network": "ethereum",
  "description": "Payment for services",
  "metadata": {
    "orderId": "ORD-123456",
    "customerId": "CUST-789"
  }
}
```

**响应示例**:
```json
{
  "success": true,
  "data": {
    "payment": {
      "id": "pay_987654321",
      "userId": "usr_123456789",
      "recipientAddress": "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
      "amount": 100.00,
      "assetType": "USDC",
      "network": "ethereum",
      "status": "pending",
      "transactionHash": null,
      "createdAt": "2025-10-28T15:59:22.000Z",
      "estimatedConfirmationTime": 300
    }
  }
}
```

#### 获取支付列表
```http
GET /payments?page=1&limit=20&status=completed&network=ethereum
Authorization: Bearer {accessToken}
```

**查询参数**:
- `page`: 页码 (默认: 1)
- `limit`: 每页数量 (默认: 20, 最大: 100)
- `status`: 支付状态 (pending, processing, completed, failed, cancelled)
- `network`: 区块链网络 (ethereum, polygon, bsc, polkadot)
- `assetType`: 资产类型 (USDC, ETH, BTC, etc.)
- `dateFrom`: 开始日期 (ISO 8601)
- `dateTo`: 结束日期 (ISO 8601)

#### 获取支付详情
```http
GET /payments/{paymentId}
Authorization: Bearer {accessToken}
```

#### 取消支付
```http
PATCH /payments/{paymentId}/cancel
Authorization: Bearer {accessToken}

{
  "reason": "用户主动取消"
}
```

### 3.4 区块链API

#### 获取网络状态
```http
GET /blockchain/networks
```

**响应示例**:
```json
{
  "success": true,
  "data": {
    "networks": [
      {
        "id": "ethereum",
        "name": "Ethereum Mainnet",
        "chainId": 1,
        "status": "connected",
        "blockNumber": 18500000,
        "averageGasPrice": "20000000000",
        "estimatedConfirmationTime": 300
      },
      {
        "id": "polygon",
        "name": "Polygon",
        "chainId": 137,
        "status": "connected",
        "blockNumber": 45000000,
        "averageGasPrice": "30000000000",
        "estimatedConfirmationTime": 60
      }
    ]
  }
}
```

#### 部署智能合约
```http
POST /blockchain/contracts/deploy
Authorization: Bearer {accessToken}
Content-Type: application/json

{
  "contractType": "payment",
  "network": "ethereum",
  "parameters": {
    "owner": "0x1234567890123456789012345678901234567890",
    "feeRecipient": "0x0987654321098765432109876543210987654321"
  }
}
```

#### 查询交易状态
```http
GET /blockchain/transactions/{transactionHash}
Authorization: Bearer {accessToken}
```

### 3.5 用户管理API

#### 获取用户信息
```http
GET /users/profile
Authorization: Bearer {accessToken}
```

#### 更新用户信息
```http
PATCH /users/profile
Authorization: Bearer {accessToken}
Content-Type: application/json

{
  "firstName": "John",
  "lastName": "Doe",
  "phone": "+1234567890",
  "company": "Acme Corp"
}
```

#### 获取用户统计
```http
GET /users/statistics
Authorization: Bearer {accessToken}
```

**响应示例**:
```json
{
  "success": true,
  "data": {
    "totalPayments": 156,
    "totalVolume": 12500.00,
    "successRate": 98.5,
    "averageAmount": 80.13,
    "lastPaymentDate": "2025-10-28T15:59:22.000Z"
  }
}
```

### 3.6 Webhook API

#### 注册Webhook
```http
POST /webhooks
Authorization: Bearer {accessToken}
Content-Type: application/json

{
  "url": "https://your-app.com/webhooks/x402",
  "events": ["payment.created", "payment.completed", "payment.failed"],
  "secret": "your-webhook-secret"
}
```

#### Webhook事件类型
- `payment.created`: 支付已创建
- `payment.processing`: 支付处理中
- `payment.completed`: 支付已完成
- `payment.failed`: 支付失败
- `payment.cancelled`: 支付已取消

#### Webhook示例
```json
{
  "event": "payment.completed",
  "timestamp": "2025-10-28T15:59:22.000Z",
  "data": {
    "payment": {
      "id": "pay_987654321",
      "status": "completed",
      "transactionHash": "0x1234567890abcdef...",
      "confirmations": 12
    }
  }
}
```

### 3.7 错误代码

#### 认证错误
| 错误代码 | 说明 |
|----------|------|
| `AUTH_001` | 无效的访问令牌 |
| `AUTH_002` | 访问令牌已过期 |
| `AUTH_003` | 刷新令牌无效 |
| `AUTH_004` | 账户已被禁用 |
| `AUTH_005` | 需要重新登录 |

#### 支付错误
| 错误代码 | 说明 |
|----------|------|
| `PAY_001` | 余额不足 |
| `PAY_002` | 无效的收款地址 |
| `PAY_003` | 金额超出限制 |
| `PAY_004` | 网络不支持 |
| `PAY_005` | 支付已过期 |
| `PAY_006` | 交易被拒绝 |

#### 系统错误
| 错误代码 | 说明 |
|----------|------|
| `SYS_001` | 区块链网络不可用 |
| `SYS_002` | 智能合约执行失败 |
| `SYS_003` | Gas费不足 |
| `SYS_004` | 服务暂时不可用 |
| `SYS_005` | 请求频率超限 |

---

## 4. SDK使用

### 4.1 JavaScript/TypeScript SDK

#### 安装
```bash
npm install @x402/sdk
```

#### 基本使用
```typescript
import { X402Client } from '@x402/sdk'

// 初始化客户端
const client = new X402Client({
  apiKey: 'your-api-key',
  apiSecret: 'your-api-secret',
  environment: 'production', // 或 'development'
  timeout: 30000
})

// 创建支付
async function createPayment() {
  try {
    const payment = await client.payments.create({
      recipientAddress: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
      amount: 100.00,
      assetType: 'USDC',
      network: 'ethereum',
      description: 'Payment for services'
    })
    
    console.log('Payment created:', payment.id)
    return payment
  } catch (error) {
    console.error('Payment creation failed:', error)
  }
}

// 查询支付状态
async function getPaymentStatus(paymentId: string) {
  try {
    const payment = await client.payments.get(paymentId)
    console.log('Payment status:', payment.status)
    return payment
  } catch (error) {
    console.error('Failed to get payment:', error)
  }
}

// 监听支付事件
client.payments.on('payment.completed', (payment) => {
  console.log('Payment completed:', payment.id)
})

client.payments.on('payment.failed', (payment) => {
  console.log('Payment failed:', payment.id, payment.error)
})
```

#### 完整示例
```typescript
import { X402Client, PaymentStatus } from '@x402/sdk'

class PaymentManager {
  private client: X402Client
  
  constructor() {
    this.client = new X402Client({
      apiKey: process.env.X402_API_KEY!,
      apiSecret: process.env.X402_API_SECRET!,
      environment: process.env.NODE_ENV === 'production' ? 'production' : 'development'
    })
  }
  
  // 创建并处理支付
  async processPayment(paymentData: {
    recipientAddress: string
    amount: number
    assetType: string
    network: string
    description?: string
  }) {
    try {
      // 创建支付
      const payment = await this.client.payments.create(paymentData)
      console.log(`Payment created: ${payment.id}`)
      
      // 监听支付状态变化
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('Payment timeout'))
        }, 5 * 60 * 1000) // 5分钟超时
        
        this.client.payments.on(`payment.${payment.id}`, (event) => {
          if (event.status === PaymentStatus.COMPLETED) {
            clearTimeout(timeout)
            resolve(event.payment)
          } else if (event.status === PaymentStatus.FAILED) {
            clearTimeout(timeout)
            reject(new Error(event.error || 'Payment failed'))
          }
        })
      })
    } catch (error) {
      console.error('Payment processing failed:', error)
      throw error
    }
  }
  
  // 批量支付
  async batchPayment(payments: Array<{
    recipientAddress: string
    amount: number
    assetType: string
    network: string
  }>) {
    const results = []
    
    for (const paymentData of payments) {
      try {
        const result = await this.processPayment(paymentData)
        results.push({ success: true, data: result })
      } catch (error) {
        results.push({ success: false, error: error.message })
      }
      
      // 添加延迟避免频率限制
      await new Promise(resolve => setTimeout(resolve, 100))
    }
    
    return results
  }
  
  // 获取支付统计
  async getPaymentStats(dateRange: { from: Date; to: Date }) {
    const stats = await this.client.payments.getStats({
      from: dateRange.from.toISOString(),
      to: dateRange.to.toISOString()
    })
    
    return {
      totalPayments: stats.totalCount,
      totalVolume: stats.totalVolume,
      successRate: stats.successRate,
      averageAmount: stats.averageAmount
    }
  }
}

// 使用示例
async function main() {
  const manager = new PaymentManager()
  
  // 单个支付
  try {
    const payment = await manager.processPayment({
      recipientAddress: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
      amount: 100.00,
      assetType: 'USDC',
      network: 'ethereum',
      description: 'Service payment'
    })
    console.log('Payment completed:', payment.id)
  } catch (error) {
    console.error('Payment failed:', error)
  }
  
  // 批量支付
  const batchResults = await manager.batchPayment([
    {
      recipientAddress: '0x1234567890123456789012345678901234567890',
      amount: 50.00,
      assetType: 'USDC',
      network: 'ethereum'
    },
    {
      recipientAddress: '0x0987654321098765432109876543210987654321',
      amount: 75.00,
      assetType: 'ETH',
      network: 'polygon'
    }
  ])
  
  console.log('Batch results:', batchResults)
  
  // 统计信息
  const stats = await manager.getPaymentStats({
    from: new Date('2025-01-01'),
    to: new Date()
  })
  console.log('Payment statistics:', stats)
}

main().catch(console.error)
```

### 4.2 React Hooks

#### 安装
```bash
npm install @x402/react-hooks
```

#### 使用示例
```typescript
import React from 'react'
import { useX402Payments } from '@x402/react-hooks'

function PaymentForm() {
  const {
    createPayment,
    getPayment,
    payments,
    loading,
    error
  } = useX402Payments()
  
  const [formData, setFormData] = React.useState({
    recipientAddress: '',
    amount: '',
    assetType: 'USDC',
    network: 'ethereum'
  })
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    try {
      const payment = await createPayment({
        recipientAddress: formData.recipientAddress,
        amount: parseFloat(formData.amount),
        assetType: formData.assetType,
        network: formData.network
      })
      
      console.log('Payment created:', payment.id)
    } catch (error) {
      console.error('Payment creation failed:', error)
    }
  }
  
  if (loading) return <div>Loading...</div>
  if (error) return <div>Error: {error.message}</div>
  
  return (
    <form onSubmit={handleSubmit}>
      <input
        type="text"
        placeholder="Recipient Address"
        value={formData.recipientAddress}
        onChange={(e) => setFormData({ ...formData, recipientAddress: e.target.value })}
      />
      <input
        type="number"
        placeholder="Amount"
        value={formData.amount}
        onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
      />
      <select
        value={formData.assetType}
        onChange={(e) => setFormData({ ...formData, assetType: e.target.value })}
      >
        <option value="USDC">USDC</option>
        <option value="ETH">ETH</option>
        <option value="BTC">BTC</option>
      </select>
      <button type="submit">Create Payment</button>
    </form>
  )
}

function PaymentList() {
  const { payments, loading, error } = useX402Payments()
  
  if (loading) return <div>Loading payments...</div>
  if (error) return <div>Error: {error.message}</div>
  
  return (
    <div>
      <h2>Recent Payments</h2>
      {payments.map((payment) => (
        <div key={payment.id}>
          <p>ID: {payment.id}</p>
          <p>Amount: {payment.amount} {payment.assetType}</p>
          <p>Status: {payment.status}</p>
          <p>Created: {new Date(payment.createdAt).toLocaleString()}</p>
        </div>
      ))}
    </div>
  )
}
```

### 4.3 Python SDK

#### 安装
```bash
pip install x402-python-sdk
```

#### 使用示例
```python
from x402 import X402Client
from x402.models import PaymentCreate, PaymentStatus

# 初始化客户端
client = X402Client(
    api_key='your-api-key',
    api_secret='your-api-secret',
    environment='production'
)

# 创建支付
def create_payment():
    payment_data = PaymentCreate(
        recipient_address='0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
        amount=100.00,
        asset_type='USDC',
        network='ethereum',
        description='Payment for services'
    )
    
    try:
        payment = client.payments.create(payment_data)
        print(f"Payment created: {payment.id}")
        return payment
    except Exception as e:
        print(f"Payment creation failed: {e}")
        return None

# 查询支付状态
def get_payment_status(payment_id):
    try:
        payment = client.payments.get(payment_id)
        print(f"Payment status: {payment.status}")
        return payment
    except Exception as e:
        print(f"Failed to get payment: {e}")
        return None

# 批量支付
def batch_payments(payment_list):
    results = []
    
    for payment_data in payment_list:
        try:
            payment = client.payments.create(payment_data)
            results.append({'success': True, 'data': payment})
        except Exception as e:
            results.append({'success': False, 'error': str(e)})
    
    return results

# 使用示例
if __name__ == '__main__':
    # 创建支付
    payment = create_payment()
    
    if payment:
        # 查询状态
        status = get_payment_status(payment.id)
        
        # 监听状态变化
        def on_payment_update(payment):
            print(f"Payment {payment.id} status: {payment.status}")
            
            if payment.status == PaymentStatus.COMPLETED:
                print(f"Payment {payment.id} completed!")
            elif payment.status == PaymentStatus.FAILED:
                print(f"Payment {payment.id} failed!")
        
        client.payments.subscribe(payment.id, on_payment_update)
```

### 4.4 Go SDK

#### 安装
```bash
go get github.com/x402/go-sdk
```

#### 使用示例
```go
package main

import (
    "context"
    "fmt"
    "log"
    
    "github.com/x402/go-sdk"
    "github.com/x402/go-sdk/models"
)

func main() {
    // 初始化客户端
    client := x402.NewClient(&x402.Config{
        APIKey:    "your-api-key",
        APISecret: "your-api-secret",
        Environment: "production",
    })
    
    // 创建支付
    paymentData := &models.PaymentCreate{
        RecipientAddress: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
        Amount:    100.00,
        AssetType: "USDC",
        Network:   "ethereum",
        Description: "Payment for services",
    }
    
    payment, err := client.Payments.Create(context.Background(), paymentData)
    if err != nil {
        log.Fatalf("Payment creation failed: %v", err)
    }
    
    fmt.Printf("Payment created: %s\n", payment.ID)
    
    // 查询支付状态
    payment, err = client.Payments.Get(context.Background(), payment.ID)
    if err != nil {
        log.Fatalf("Failed to get payment: %v", err)
    }
    
    fmt.Printf("Payment status: %s\n", payment.Status)
    
    // 监听支付事件
    events := make(chan *models.PaymentEvent, 10)
    err = client.Payments.Subscribe(context.Background(), payment.ID, events)
    if err != nil {
        log.Fatalf("Failed to subscribe to payment events: %v", err)
    }
    
    for event := range events {
        fmt.Printf("Payment event: %s - %s\n", event.Type, event.Payment.Status)
        
        if event.Payment.Status == models.PaymentStatusCompleted {
            fmt.Printf("Payment %s completed!\n", event.Payment.ID)
            break
        }
    }
}
```

---

## 5. 智能合约开发

### 5.1 合约架构

#### 合约层次结构
```
contracts/
├── interfaces/
│   ├── IPayment.sol
│   ├── ICrossChain.sol
│   └── IERC20.sol
├── core/
│   ├── Payment.sol
│   ├── Escrow.sol
│   └── MultiSig.sol
├── bridges/
│   ├── EthereumBridge.sol
│   ├── PolygonBridge.sol
│   └── CrossChainBridge.sol
├── libraries/
│   ├── PaymentLib.sol
│   ├── SecurityLib.sol
│   └── MathLib.sol
└── utils/
    ├── Ownable.sol
    ├── Pausable.sol
    └── ReentrancyGuard.sol
```

#### 基础合约接口
```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

interface IPayment {
    enum PaymentStatus {
        Pending,
        Processing,
        Completed,
        Failed,
        Cancelled
    }
    
    struct Payment {
        uint256 id;
        address payer;
        address recipient;
        uint256 amount;
        address asset;
        string network;
        PaymentStatus status;
        uint256 createdAt;
        uint256 updatedAt;
        bytes32 transactionHash;
    }
    
    event PaymentCreated(
        uint256 indexed paymentId,
        address indexed payer,
        address indexed recipient,
        uint256 amount,
        address asset
    );
    
    event PaymentCompleted(
        uint256 indexed paymentId,
        bytes32 indexed transactionHash
    );
    
    event PaymentFailed(
        uint256 indexed paymentId,
        string reason
    );
    
    function createPayment(
        address recipient,
        uint256 amount,
        address asset,
        string calldata network
    ) external returns (uint256 paymentId);
    
    function processPayment(uint256 paymentId) external;
    
    function cancelPayment(uint256 paymentId) external;
    
    function getPayment(uint256 paymentId) external view returns (Payment memory);
    
    function getPaymentStatus(uint256 paymentId) external view returns (PaymentStatus);
}
```

### 5.2 核心支付合约

#### Payment.sol 实现
```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "./interfaces/IPayment.sol";
import "./utils/Ownable.sol";
import "./utils/Pausable.sol";
import "./utils/ReentrancyGuard.sol";
import "./libraries/PaymentLib.sol";

contract Payment is IPayment, Ownable, Pausable, ReentrancyGuard {
    using PaymentLib for PaymentLib.PaymentData;
    
    // 状态变量
    mapping(uint256 => PaymentLib.PaymentData) public payments;
    mapping(address => uint256[]) public userPayments;
    mapping(address => bool) public authorizedOperators;
    
    uint256 private _nextPaymentId = 1;
    uint256 public constant MAX_PAYMENT_AMOUNT = 1000000 ether;
    uint256 public constant PAYMENT_TIMEOUT = 3600; // 1小时
    
    // 修饰符
    modifier onlyOperator() {
        require(
            authorizedOperators[msg.sender] || msg.sender == owner(),
            "Payment: caller is not operator"
        );
        _;
    }
    
    modifier validPayment(uint256 paymentId) {
        require(paymentId > 0 && paymentId < _nextPaymentId, "Payment: invalid ID");
        _;
    }
    
    // 事件
    event OperatorAdded(address indexed operator);
    event OperatorRemoved(address indexed operator);
    event PaymentTimeout(uint256 indexed paymentId);
    
    // 构造函数
    constructor() {
        authorizedOperators[msg.sender] = true;
        emit OperatorAdded(msg.sender);
    }
    
    // 创建支付
    function createPayment(
        address recipient,
        uint256 amount,
        address asset,
        string calldata network
    ) external override whenNotPaused nonReentrant returns (uint256 paymentId) {
        require(recipient != address(0), "Payment: invalid recipient");
        require(amount > 0, "Payment: invalid amount");
        require(amount <= MAX_PAYMENT_AMOUNT, "Payment: amount too large");
        require(asset != address(0), "Payment: invalid asset");
        require(bytes(network).length > 0, "Payment: invalid network");
        
        paymentId = _nextPaymentId++;
        
        PaymentLib.PaymentData memory payment = PaymentLib.PaymentData({
            id: paymentId,
            payer: msg.sender,
            recipient: recipient,
            amount: amount,
            asset: asset,
            network: network,
            status: PaymentStatus.Pending,
            createdAt: block.timestamp,
            updatedAt: block.timestamp,
            transactionHash: bytes32(0)
        });
        
        payments[paymentId] = payment;
        userPayments[msg.sender].push(paymentId);
        
        emit PaymentCreated(paymentId, msg.sender, recipient, amount, asset);
        
        return paymentId;
    }
    
    // 处理支付
    function processPayment(uint256 paymentId) 
        external 
        override 
        onlyOperator 
        validPayment(paymentId) 
        nonReentrant 
    {
        PaymentLib.PaymentData storage payment = payments[paymentId];
        
        require(payment.status == PaymentStatus.Pending, "Payment: not pending");
        require(
            block.timestamp <= payment.createdAt + PAYMENT_TIMEOUT,
            "Payment: timeout"
        );
        
        payment.status = PaymentStatus.Processing;
        payment.updatedAt = block.timestamp;
        
        // 模拟区块链交易
        bytes32 txHash = keccak256(
            abi.encodePacked(paymentId, block.timestamp, block.difficulty)
        );
        payment.transactionHash = txHash;
        
        emit PaymentProcessing(paymentId);
        
        // 模拟异步处理
        _processPaymentAsync(paymentId);
    }
    
    // 异步处理支付
    function _processPaymentAsync(uint256 paymentId) internal {
        // 这里应该调用区块链网络API进行实际交易
        // 简化实现，模拟交易成功
        PaymentLib.PaymentData storage payment = payments[paymentId];
        
        payment.status = PaymentStatus.Completed;
        payment.updatedAt = block.timestamp;
        
        emit PaymentCompleted(paymentId, payment.transactionHash);
    }
    
    // 取消支付
    function cancelPayment(uint256 paymentId) 
        external 
        override 
        validPayment(paymentId) 
        nonReentrant 
    {
        PaymentLib.PaymentData storage payment = payments[paymentId];
        
        require(
            msg.sender == payment.payer || 
            authorizedOperators[msg.sender] || 
            msg.sender == owner(),
            "Payment: not authorized"
        );
        
        require(payment.status == PaymentStatus.Pending, "Payment: not pending");
        
        payment.status = PaymentStatus.Cancelled;
        payment.updatedAt = block.timestamp;
        
        emit PaymentCancelled(paymentId, msg.sender);
    }
    
    // 获取支付信息
    function getPayment(uint256 paymentId) 
        external 
        view 
        override 
        validPayment(paymentId) 
        returns (Payment memory) 
    {
        PaymentLib.PaymentData storage payment = payments[paymentId];
        
        return Payment({
            id: payment.id,
            payer: payment.payer,
            recipient: payment.recipient,
            amount: payment.amount,
            asset: payment.asset,
            network: payment.network,
            status: payment.status,
            createdAt: payment.createdAt,
            updatedAt: payment.updatedAt,
            transactionHash: payment.transactionHash
        });
    }
    
    // 获取支付状态
    function getPaymentStatus(uint256 paymentId) 
        external 
        view 
        override 
        validPayment(paymentId) 
        returns (PaymentStatus) 
    {
        return payments[paymentId].status;
    }
    
    // 获取用户支付列表
    function getUserPayments(address user) 
        external 
        view 
        returns (uint256[] memory) 
    {
        return userPayments[user];
    }
    
    // 添加操作员
    function addOperator(address operator) external onlyOwner {
        require(operator != address(0), "Payment: invalid operator");
        authorizedOperators[operator] = true;
        emit OperatorAdded(operator);
    }
    
    // 移除操作员
    function removeOperator(address operator) external onlyOwner {
        require(operator != owner(), "Payment: cannot remove owner");
        authorizedOperators[operator] = false;
        emit OperatorRemoved(operator);
    }
    
    // 暂停/恢复合约
    function pause() external onlyOwner {
        _pause();
    }
    
    function unpause() external onlyOwner {
        _unpause();
    }
    
    // 事件声明
    event PaymentProcessing(uint256 indexed paymentId);
    event PaymentCancelled(uint256 indexed paymentId, address indexed canceller);
}
```

### 5.3 库合约

#### PaymentLib.sol
```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "../interfaces/IPayment.sol";

library PaymentLib {
    struct PaymentData {
        uint256 id;
        address payer;
        address recipient;
        uint256 amount;
        address asset;
        string network;
        IPayment.PaymentStatus status;
        uint256 createdAt;
        uint256 updatedAt;
        bytes32 transactionHash;
    }
    
    function isValid(PaymentData memory payment) internal pure returns (bool) {
        return payment.payer != address(0) && 
               payment.recipient != address(0) && 
               payment.amount > 0 && 
               payment.asset != address(0) &&
               bytes(payment.network).length > 0;
    }
    
    function isCompleted(PaymentData memory payment) internal pure returns (bool) {
        return payment.status == IPayment.PaymentStatus.Completed;
    }
    
    function isPending(PaymentData memory payment) internal pure returns (bool) {
        return payment.status == IPayment.PaymentStatus.Pending;
    }
    
    function canBeCancelled(PaymentData memory payment) internal pure returns (bool) {
        return payment.status == IPayment.PaymentStatus.Pending;
    }
}
```

### 5.4 跨链桥合约

#### CrossChainBridge.sol
```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "./interfaces/ICrossChain.sol";
import "./utils/Ownable.sol";
import "./utils/Pausable.sol";

contract CrossChainBridge is ICrossChain, Ownable, Pausable {
    // 状态变量
    mapping(bytes32 => bool) public processedTransfers;
    mapping(address => bool) public authorizedRelayers;
    
    uint256 public constant BRIDGE_FEE = 0.001 ether;
    uint256 public constant MIN_TRANSFER_AMOUNT = 0.01 ether;
    uint256 public constant MAX_TRANSFER_AMOUNT = 1000 ether;
    
    // 修饰符
    modifier onlyRelayer() {
        require(authorizedRelayers[msg.sender], "CrossChainBridge: not relayer");
        _;
    }
    
    // 构造函数
    constructor() {
        authorizedRelayers[msg.sender] = true;
    }
    
    // 发起跨链转移
    function initiateTransfer(
        address token,
        uint256 amount,
        uint256 targetChainId,
        address recipient
    ) external payable override whenNotPaused returns (bytes32 transferId) {
        require(amount >= MIN_TRANSFER_AMOUNT, "CrossChainBridge: amount too small");
        require(amount <= MAX_TRANSFER_AMOUNT, "CrossChainBridge: amount too large");
        require(recipient != address(0), "CrossChainBridge: invalid recipient");
        require(msg.value >= BRIDGE_FEE, "CrossChainBridge: insufficient fee");
        
        transferId = keccak256(
            abi.encodePacked(
                msg.sender,
                token,
                amount,
                targetChainId,
                recipient,
                block.timestamp,
                block.difficulty
            )
        );
        
        // 锁定代币 (简化实现)
        // 实际实现中需要调用ERC20的transferFrom
        
        emit TransferInitiated(
            transferId,
            msg.sender,
            token,
            amount,
            targetChainId,
            recipient
        );
        
        return transferId;
    }
    
    // 完成跨链转移
    function completeTransfer(
        bytes32 transferId,
        address token,
        uint256 amount,
        address recipient
    ) external override onlyRelayer whenNotPaused {
        require(!processedTransfers[transferId], "CrossChainBridge: already processed");
        
        processedTransfers[transferId] = true;
        
        // 转移代币给接收者 (简化实现)
        // 实际实现中需要调用ERC20的transfer
        
        emit TransferCompleted(transferId, recipient, token, amount);
    }
    
    // 添加中继器
    function addRelayer(address relayer) external onlyOwner {
        require(relayer != address(0), "CrossChainBridge: invalid relayer");
        authorizedRelayers[relayer] = true;
        emit RelayerAdded(relayer);
    }
    
    // 移除中继器
    function removeRelayer(address relayer) external onlyOwner {
        require(relayer != owner(), "CrossChainBridge: cannot remove owner");
        authorizedRelayers[relayer] = false;
        emit RelayerRemoved(relayer);
    }
    
    // 设置桥接费用
    function setBridgeFee(uint256 newFee) external onlyOwner {
        BRIDGE_FEE = newFee;
        emit BridgeFeeUpdated(newFee);
    }
    
    // 事件
    event TransferInitiated(
        bytes32 indexed transferId,
        address indexed sender,
        address indexed token,
        uint256 amount,
        uint256 targetChainId,
        address recipient
    );
    
    event TransferCompleted(
        bytes32 indexed transferId,
        address indexed recipient,
        address indexed token,
        uint256 amount
    );
    
    event RelayerAdded(address indexed relayer);
    event RelayerRemoved(address indexed relayer);
    event BridgeFeeUpdated(uint256 newFee);
}
```

### 5.5 合约部署

#### 部署脚本
```typescript
// scripts/deploy.ts
import { ethers } from 'hardhat'
import { verify } from '../utils/verify'

async function main() {
  console.log('Deploying Payment Contract...')
  
  // 获取部署者账户
  const [deployer] = await ethers.getSigners()
  console.log('Deploying with account:', deployer.address)
  console.log('Account balance:', (await deployer.getBalance()).toString())
  
  // 部署Payment合约
  const Payment = await ethers.getContractFactory('Payment')
  const payment = await Payment.deploy()
  await payment.deployed()
  
  console.log('Payment contract deployed to:', payment.address)
  
  // 部署CrossChainBridge合约
  const CrossChainBridge = await ethers.getContractFactory('CrossChainBridge')
  const bridge = await CrossChainBridge.deploy()
  await bridge.deployed()
  
  console.log('CrossChainBridge contract deployed to:', bridge.address)
  
  // 验证合约
  if (process.env.ETHERSCAN_API_KEY) {
    console.log('Waiting for block confirmations...')
    await payment.deployTransaction.wait(6)
    await bridge.deployTransaction.wait(6)
    
    await verify(payment.address, [])
    await verify(bridge.address, [])
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
```

#### 部署配置
```typescript
// hardhat.config.ts
import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";
import * as dotenv from 'dotenv'

dotenv.config()

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.19",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200
      }
    }
  },
  networks: {
    hardhat: {
      chainId: 1337,
    },
    localhost: {
      url: "http://127.0.0.1:8545",
    },
    sepolia: {
      url: process.env.SEPOLIA_RPC_URL || "",
      accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [],
    },
    polygon: {
      url: process.env.POLYGON_RPC_URL || "",
      accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [],
    },
    bsc: {
      url: process.env.BSC_RPC_URL || "",
      accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [],
    }
  },
  etherscan: {
    apiKey: process.env.ETHERSCAN_API_KEY,
  },
  gasReporter: {
    enabled: process.env.REPORT_GAS !== undefined,
    currency: "USD",
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
  },
};

export default config;
```

### 5.6 合约测试

#### 单元测试
```typescript
// test/Payment.test.ts
import { expect } from "chai"
import { ethers } from "hardhat"

describe("Payment Contract", function () {
  let payment: any
  let owner: any
  let user1: any
  let user2: any

  beforeEach(async function () {
    ;[owner, user1, user2] = await ethers.getSigners()
    
    const Payment = await ethers.getContractFactory("Payment")
    payment = await Payment.deploy()
    await payment.deployed()
  })

  describe("Payment Creation", function () {
    it("Should create a payment successfully", async function () {
      const tx = await payment.connect(user1).createPayment(
        user2.address,
        ethers.utils.parseEther("1.0"),
        ethers.constants.AddressZero,
        "ethereum"
      )
      
      const receipt = await tx.wait()
      const event = receipt.events?.find((e: any) => e.event === "PaymentCreated")
      
      expect(event?.args?.payer).to.equal(user1.address)
      expect(event?.args?.recipient).to.equal(user2.address)
      expect(event?.args?.amount).to.equal(ethers.utils.parseEther("1.0"))
    })

    it("Should revert with invalid recipient", async function () {
      await expect(
        payment.connect(user1).createPayment(
          ethers.constants.AddressZero,
          ethers.utils.parseEther("1.0"),
          ethers.constants.AddressZero,
          "ethereum"
        )
      ).to.be.revertedWith("Payment: invalid recipient")
    })

    it("Should revert with invalid amount", async function () {
      await expect(
        payment.connect(user1).createPayment(
          user2.address,
          0,
          ethers.constants.AddressZero,
          "ethereum"
        )
      ).to.be.revertedWith("Payment: invalid amount")
    })
  })

  describe("Payment Processing", function () {
    let paymentId: number

    beforeEach(async function () {
      const tx = await payment.connect(user1).createPayment(
        user2.address,
        ethers.utils.parseEther("1.0"),
        ethers.constants.AddressZero,
        "ethereum"
      )
      const receipt = await tx.wait()
      const event = receipt.events?.find((e: any) => e.event === "PaymentCreated")
      paymentId = event?.args?.paymentId?.toNumber()
    })

    it("Should process payment successfully", async function () {
      await payment.connect(owner).processPayment(paymentId)
      
      const paymentData = await payment.getPayment(paymentId)
      expect(paymentData.status).to.equal(2) // Processing
    })

    it("Should complete payment", async function () {
      await payment.connect(owner).processPayment(paymentId)
      
      // 等待异步处理完成
      await new Promise(resolve => setTimeout(resolve, 1000))
      
      const paymentData = await payment.getPayment(paymentId)
      expect(paymentData.status).to.equal(3) // Completed
    })

    it("Should revert if not operator", async function () {
      await expect(
        payment.connect(user1).processPayment(paymentId)
      ).to.be.revertedWith("Payment: caller is not operator")
    })
  })

  describe("Payment Cancellation", function () {
    let paymentId: number

    beforeEach(async function () {
      const tx = await payment.connect(user1).createPayment(
        user2.address,
        ethers.utils.parseEther("1.0"),
        ethers.constants.AddressZero,
        "ethereum"
      )
      const receipt = await tx.wait()
      const event = receipt.events?.find((e: any) => e.event === "PaymentCreated")
      paymentId = event?.args?.paymentId?.toNumber()
    })

    it("Should cancel payment by payer", async function () {
      await payment.connect(user1).cancelPayment(paymentId)
      
      const paymentData = await payment.getPayment(paymentId)
      expect(paymentData.status).to.equal(4) // Cancelled
    })

    it("Should cancel payment by operator", async function () {
      await payment.connect(owner).cancelPayment(paymentId)
      
      const paymentData = await payment.getPayment(paymentId)
      expect(paymentData.status).to.equal(4) // Cancelled
    })

    it("Should revert if not authorized", async function () {
      await expect(
        payment.connect(user2).cancelPayment(paymentId)
      ).to.be.revertedWith("Payment: not authorized")
    })
  })
})
```

#### 集成测试
```typescript
// test/integration.test.ts
import { expect } from "chai"
import { ethers } from "hardhat"

describe("Payment Integration Tests", function () {
  let payment: any
  let bridge: any
  let owner: any
  let user1: any
  let user2: any

  beforeEach(async function () {
    ;[owner, user1, user2] = await ethers.getSigners()
    
    // 部署合约
    const Payment = await ethers.getContractFactory("Payment")
    payment = await Payment.deploy()
    await payment.deployed()
    
    const CrossChainBridge = await ethers.getContractFactory("CrossChainBridge")
    bridge = await CrossChainBridge.deploy()
    await bridge.deployed()
  })

  it("Should complete full payment lifecycle", async function () {
    // 1. 创建支付
    const createTx = await payment.connect(user1).createPayment(
      user2.address,
      ethers.utils.parseEther("1.0"),
      ethers.constants.AddressZero,
      "ethereum"
    )
    
    const createReceipt = await createTx.wait()
    const createEvent = createReceipt.events?.find((e: any) => e.event === "PaymentCreated")
    const paymentId = createEvent?.args?.paymentId?.toNumber()
    
    expect(paymentId).to.be.greaterThan(0)
    
    // 2. 处理支付
    await payment.connect(owner).processPayment(paymentId)
    
    // 3. 等待处理完成
    await new Promise(resolve => setTimeout(resolve, 1000))
    
    // 4. 验证支付完成
    const paymentData = await payment.getPayment(paymentId)
    expect(paymentData.status).to.equal(3) // Completed
  })

  it("Should handle cross-chain transfer", async function () {
    // 1. 发起跨链转移
    const transferTx = await bridge.connect(user1).initiateTransfer(
      ethers.constants.AddressZero,
      ethers.utils.parseEther("0.1"),
      137, // Polygon chain ID
      user2.address,
      { value: ethers.utils.parseEther("0.001") } // Bridge fee
    )
    
    const transferReceipt = await transferTx.wait()
    const transferEvent = transferReceipt.events?.find((e: any) => e.event === "TransferInitiated")
    const transferId = transferEvent?.args?.transferId
    
    expect(transferId).to.not.equal("0x0000000000000000000000000000000000000000000000000000000000000000")
    
    // 2. 完成跨链转移
    await bridge.connect(owner).completeTransfer(
      transferId,
      ethers.constants.AddressZero,
      ethers.utils.parseEther("0.1"),
      user2.address
    )
    
    // 3. 验证转移已处理
    expect(await bridge.processedTransfers(transferId)).to.be.true
  })
})
```

---

## 📞 技术支持

### 开发支持
- **技术文档**: https://docs.x402.com
- **API文档**: https://api.x402.com/docs
- **开发者社区**: https://dev.x402.com
- **GitHub**: https://github.com/x402

### 联系方式
- **技术支持**: dev@x402.com
- **商务合作**: business@x402.com
- **安全问题**: security@x402.com

---

**文档版本**: v1.0  
**最后更新**: 2025-10-28  
**下次更新**: 2026-01-28  

*本指南为X402支付系统的开发者提供全面的技术参考，如有任何技术问题，请联系开发团队。*
