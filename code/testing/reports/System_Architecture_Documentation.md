# X402支付系统架构文档

## 📋 文档概述

**文档版本**: v1.0  
**创建日期**: 2025年10月28日  
**最后更新**: 2025年10月28日  
**维护团队**: X402技术团队  

---

## 🏗️ 系统架构概览

### 整体架构图

```mermaid
graph TB
    subgraph "用户层"
        A[Web浏览器]
        B[移动应用]
        C[第三方集成]
    end
    
    subgraph "CDN/负载均衡层"
        D[CloudFlare CDN]
        E[负载均衡器]
    end
    
    subgraph "应用层"
        F[React前端应用]
        G[API网关]
        H[认证服务]
    end
    
    subgraph "业务服务层"
        I[支付服务]
        J[区块链服务]
        K[跨链服务]
        L[用户服务]
        M[通知服务]
    end
    
    subgraph "数据层"
        N[PostgreSQL数据库]
        O[Redis缓存]
        P[文件存储]
    end
    
    subgraph "区块链层"
        Q[Ethereum]
        R[Polygon]
        S[BSC]
        T[Arbitrum]
        U[Polkadot]
    end
    
    subgraph "监控层"
        V[Prometheus]
        W[Grafana]
        X[Loki]
        Y[AlertManager]
    end
    
    A --> D
    B --> D
    C --> D
    D --> E
    E --> F
    F --> G
    G --> H
    G --> I
    G --> J
    G --> K
    G --> L
    G --> M
    I --> N
    I --> O
    J --> Q
    J --> R
    J --> S
    K --> T
    K --> U
    L --> N
    M --> O
    
    V --> I
    V --> J
    V --> K
    W --> V
    X --> I
    X --> J
    X --> K
    Y --> V
```

---

## 🔧 技术栈详情

### 前端技术栈

| 技术组件 | 版本 | 用途 | 选择理由 |
|---------|------|------|----------|
| React | 18.2+ | UI框架 | 生态成熟，组件化开发 |
| TypeScript | 5.0+ | 类型系统 | 提高代码质量和开发效率 |
| Vite | 4.0+ | 构建工具 | 快速构建和热更新 |
| Tailwind CSS | 3.0+ | 样式框架 | 原子化CSS，快速开发 |
| React Router | 6.0+ | 路由管理 | 声明式路由，代码分割 |
| React Query | 4.0+ | 数据获取 | 强大的数据同步和缓存 |
| Zustand | 4.0+ | 状态管理 | 轻量级，TypeScript友好 |

### 后端技术栈

| 技术组件 | 版本 | 用途 | 选择理由 |
|---------|------|------|----------|
| Supabase | Latest | BaaS平台 | 快速开发，实时功能 |
| PostgreSQL | 15+ | 主数据库 | ACID特性，丰富功能 |
| Edge Functions | Latest | 无服务器函数 | 全球分布，低延迟 |
| Deno | 1.30+ | 运行时 | 安全，现代化 |
| TypeScript | 5.0+ | 开发语言 | 类型安全，开发效率 |

### 区块链技术栈

| 区块链网络 | 用途 | 集成方式 | 特点 |
|-----------|------|----------|------|
| Ethereum | 主要支付网络 | Web3.js/Ethers.js | 去中心化程度高 |
| Polygon | 低费用网络 | Polygon SDK | 快速，费用低 |
| BSC | 生态网络 | Binance Connect | 生态丰富 |
| Arbitrum | Layer2扩容 | Arbitrum SDK | 高吞吐量 |
| Polkadot | 跨链网络 | Substrate/Polkadot.js | 跨链能力 |

### 基础设施技术栈

| 技术组件 | 版本 | 用途 | 选择理由 |
|---------|------|------|----------|
| Docker | 20.10+ | 容器化 | 环境一致性 |
| Docker Compose | 2.0+ | 编排工具 | 简单易用 |
| Nginx | Alpine | 反向代理 | 高性能，稳定 |
| Traefik | v3 | 服务网格 | 自动服务发现 |
| Redis | 7.0+ | 缓存 | 高性能内存存储 |
| Prometheus | Latest | 监控 | 云原生监控标准 |

---

## 📊 数据架构

### 数据库设计

#### 核心数据表

```sql
-- 用户表
CREATE TABLE profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id),
    username VARCHAR(50) UNIQUE,
    email VARCHAR(255),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- 支付表
CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES profiles(id),
    amount DECIMAL(18, 8) NOT NULL,
    currency VARCHAR(10) NOT NULL,
    status VARCHAR(20) DEFAULT 'pending',
    blockchain_network VARCHAR(50),
    transaction_hash VARCHAR(100),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- 区块链网络表
CREATE TABLE blockchain_networks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(50) NOT NULL,
    chain_id INTEGER NOT NULL,
    rpc_url TEXT NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW()
);

-- 交易表
CREATE TABLE transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_id UUID REFERENCES payments(id),
    from_address VARCHAR(100) NOT NULL,
    to_address VARCHAR(100) NOT NULL,
    amount DECIMAL(18, 8) NOT NULL,
    gas_fee DECIMAL(18, 8),
    status VARCHAR(20) DEFAULT 'pending',
    block_number BIGINT,
    transaction_hash VARCHAR(100) UNIQUE,
    created_at TIMESTAMP DEFAULT NOW(),
    confirmed_at TIMESTAMP
);

-- API密钥表
CREATE TABLE api_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES profiles(id),
    key_name VARCHAR(100) NOT NULL,
    api_key VARCHAR(255) UNIQUE NOT NULL,
    permissions JSONB,
    is_active BOOLEAN DEFAULT true,
    last_used_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW()
);
```

#### 数据关系图

```mermaid
erDiagram
    profiles ||--o{ payments : creates
    profiles ||--o{ api_keys : owns
    payments ||--o{ transactions : includes
    blockchain_networks ||--o{ payments : supports
    blockchain_networks ||--o{ transactions : processes
    
    profiles {
        uuid id PK
        uuid user_id FK
        varchar username
        varchar email
        timestamp created_at
        timestamp updated_at
    }
    
    payments {
        uuid id PK
        uuid user_id FK
        decimal amount
        varchar currency
        varchar status
        varchar blockchain_network
        varchar transaction_hash
        timestamp created_at
        timestamp updated_at
    }
    
    transactions {
        uuid id PK
        uuid payment_id FK
        varchar from_address
        varchar to_address
        decimal amount
        decimal gas_fee
        varchar status
        bigint block_number
        varchar transaction_hash
        timestamp created_at
        timestamp confirmed_at
    }
    
    blockchain_networks {
        uuid id PK
        varchar name
        integer chain_id
        text rpc_url
        boolean is_active
        timestamp created_at
    }
    
    api_keys {
        uuid id PK
        uuid user_id FK
        varchar key_name
        varchar api_key
        jsonb permissions
        boolean is_active
        timestamp last_used_at
        timestamp created_at
    }
```

### 缓存策略

#### Redis缓存设计

```typescript
// 缓存键命名规范
const CACHE_KEYS = {
  USER_PROFILE: (userId: string) => `user:profile:${userId}`,
  PAYMENT_STATUS: (paymentId: string) => `payment:status:${paymentId}`,
  BLOCKCHAIN_BALANCE: (address: string, network: string) => 
    `blockchain:balance:${network}:${address}`,
  EXCHANGE_RATE: (currency: string) => `exchange:rate:${currency}`,
  NETWORK_STATUS: (network: string) => `network:status:${network}`,
  API_RATE_LIMIT: (apiKey: string) => `rate:limit:${apiKey}`,
} as const;

// 缓存TTL配置
const CACHE_TTL = {
  SHORT: 300,    // 5分钟 - 动态数据
  MEDIUM: 1800,  // 30分钟 - 半静态数据
  LONG: 3600,    // 1小时 - 相对静态数据
  DAY: 86400,    // 1天 - 静态配置数据
} as const;
```

---

## 🔄 服务架构

### 微服务设计

#### 服务职责划分

```typescript
// 支付服务
interface PaymentService {
  createPayment(request: CreatePaymentRequest): Promise<Payment>;
  getPayment(id: string): Promise<Payment>;
  updatePaymentStatus(id: string, status: PaymentStatus): Promise<void>;
  listPayments(userId: string, filters: PaymentFilters): Promise<Payment[]>;
}

// 区块链服务
interface BlockchainService {
  getBalance(address: string, network: string): Promise<Balance>;
  sendTransaction(transaction: TransactionRequest): Promise<string>;
  getTransactionStatus(txHash: string, network: string): Promise<TransactionStatus>;
  estimateGas(transaction: TransactionRequest, network: string): Promise<GasEstimate>;
}

// 跨链服务
interface CrossChainService {
  initiateBridge(bridgeRequest: BridgeRequest): Promise<BridgeTransaction>;
  getBridgeStatus(transactionId: string): Promise<BridgeStatus>;
  getSupportedRoutes(): Promise<BridgeRoute[]>;
  estimateBridgeCost(request: BridgeRequest): Promise<BridgeCost>;
}

// 用户服务
interface UserService {
  createProfile(userData: CreateUserRequest): Promise<UserProfile>;
  updateProfile(userId: string, updates: UpdateUserRequest): Promise<UserProfile>;
  getProfile(userId: string): Promise<UserProfile>;
  validateApiKey(apiKey: string): Promise<ApiKeyValidation>;
}

// 通知服务
interface NotificationService {
  sendEmail(email: EmailRequest): Promise<void>;
  sendWebhook(webhook: WebhookRequest): Promise<void>;
  sendPushNotification(notification: PushNotificationRequest): Promise<void>;
}
```

#### 服务间通信

```typescript
// 事件驱动架构
interface EventBus {
  publish<T>(event: string, data: T): Promise<void>;
  subscribe<T>(event: string, handler: EventHandler<T>): void;
}

// 事件类型定义
enum EventType {
  PAYMENT_CREATED = 'payment.created',
  PAYMENT_CONFIRMED = 'payment.confirmed',
  PAYMENT_FAILED = 'payment.failed',
  TRANSACTION_MINED = 'transaction.mined',
  BRIDGE_INITIATED = 'bridge.initiated',
  BRIDGE_COMPLETED = 'bridge.completed',
  USER_REGISTERED = 'user.registered',
}

// 事件处理器
class PaymentEventHandler {
  async handlePaymentCreated(event: PaymentCreatedEvent) {
    // 发送确认邮件
    await this.notificationService.sendEmail({
      to: event.userEmail,
      subject: 'Payment Created',
      template: 'payment-created',
      data: { paymentId: event.paymentId }
    });
    
    // 更新用户统计
    await this.analyticsService.trackPaymentCreated(event.userId);
    
    // 触发区块链交易
    await this.blockchainService.initiatePaymentTransaction(event.paymentId);
  }
}
```

---

## 🔒 安全架构

### 安全层次设计

```mermaid
graph TB
    subgraph "网络安全层"
        A[WAF防火墙]
        B[DDoS防护]
        C[IP白名单]
    end
    
    subgraph "应用安全层"
        D[身份认证]
        E[授权控制]
        F[API限流]
        G[输入验证]
    end
    
    subgraph "数据安全层"
        H[数据加密]
        I[传输加密]
        J[密钥管理]
        K[数据脱敏]
    end
    
    subgraph "区块链安全层"
        L[智能合约审计]
        M[多重签名]
        N[交易验证]
        O[私钥管理]
    end
    
    A --> D
    B --> E
    C --> F
    D --> H
    E --> I
    F --> J
    G --> K
    H --> L
    I --> M
    J --> N
    K --> O
```

### 认证授权机制

```typescript
// JWT Token结构
interface JWTPayload {
  sub: string;           // 用户ID
  email: string;         // 用户邮箱
  role: UserRole;        // 用户角色
  permissions: string[]; // 权限列表
  iat: number;           // 签发时间
  exp: number;           // 过期时间
  jti: string;           // Token ID
}

// RBAC权限模型
enum UserRole {
  ADMIN = 'admin',
  USER = 'user',
  MERCHANT = 'merchant',
  API_CLIENT = 'api_client',
}

interface Permission {
  resource: string;      // 资源名称
  action: string;        // 操作类型
  conditions?: Record<string, any>; // 附加条件
}

// 权限检查装饰器
function RequirePermission(permission: Permission) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;
    
    descriptor.value = async function (...args: any[]) {
      const user = this.getCurrentUser();
      const hasPermission = await this.authorizationService.checkPermission(
        user, 
        permission
      );
      
      if (!hasPermission) {
        throw new ForbiddenError('Insufficient permissions');
      }
      
      return originalMethod.apply(this, args);
    };
  };
}
```

### 数据加密策略

```typescript
// 敏感数据加密
class EncryptionService {
  private readonly algorithm = 'aes-256-gcm';
  private readonly keyLength = 32;
  
  // 加密敏感数据
  encryptSensitiveData(data: string, key: string): EncryptedData {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipher(this.algorithm, key);
    cipher.setAAD(Buffer.from('x402-payment-system'));
    
    let encrypted = cipher.update(data, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();
    
    return {
      encrypted,
      iv: iv.toString('hex'),
      authTag: authTag.toString('hex'),
    };
  }
  
  // 解密敏感数据
  decryptSensitiveData(encryptedData: EncryptedData, key: string): string {
    const decipher = crypto.createDecipher(this.algorithm, key);
    decipher.setAAD(Buffer.from('x402-payment-system'));
    decipher.setAuthTag(Buffer.from(encryptedData.authTag, 'hex'));
    
    let decrypted = decipher.update(encryptedData.encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  }
}
```

---

## 📈 监控架构

### 监控指标体系

```typescript
// 业务指标
interface BusinessMetrics {
  paymentSuccessRate: number;        // 支付成功率
  averagePaymentAmount: number;      // 平均支付金额
  dailyActiveUsers: number;          // 日活用户数
  crossChainTransactionVolume: number; // 跨链交易量
  blockchainNetworkUptime: Record<string, number>; // 各链可用性
}

// 技术指标
interface TechnicalMetrics {
  responseTime: {
    p50: number;    // 50分位数
    p95: number;    // 95分位数
    p99: number;    // 99分位数
  };
  throughput: number;                // 吞吐量 (req/sec)
  errorRate: number;                 // 错误率
  databaseConnectionPool: {
    active: number;
    idle: number;
    waiting: number;
  };
  cacheHitRate: number;              // 缓存命中率
  memoryUsage: {
    heap: number;
    rss: number;
  };
}

// 区块链指标
interface BlockchainMetrics {
  transactionConfirmationTime: Record<string, number>; // 确认时间
  gasPrice: Record<string, number>;                    // Gas价格
  networkBlockHeight: Record<string, number>;          // 区块高度
  failedTransactions: Record<string, number>;          // 失败交易数
}
```

### 告警规则配置

```yaml
# Prometheus告警规则
groups:
  - name: x402-payment-system
    rules:
      # 高错误率告警
      - alert: HighErrorRate
        expr: rate(http_requests_total{status=~"5.."}[5m]) > 0.1
        for: 2m
        labels:
          severity: warning
        annotations:
          summary: "High error rate detected"
          description: "Error rate is {{ $value }} for the last 5 minutes"
      
      # 支付成功率过低告警
      - alert: LowPaymentSuccessRate
        expr: payment_success_rate < 0.95
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "Payment success rate is too low"
          description: "Payment success rate is {{ $value }}"
      
      # 响应时间过长告警
      - alert: HighResponseTime
        expr: histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m])) > 2
        for: 3m
        labels:
          severity: warning
        annotations:
          summary: "High response time detected"
          description: "95th percentile response time is {{ $value }}s"
      
      # 区块链网络异常告警
      - alert: BlockchainNetworkDown
        expr: blockchain_network_status == 0
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "Blockchain network is down"
          description: "{{ $labels.network }} network is not responding"
```

---

## 🚀 部署架构

### 容器化部署

```yaml
# docker-compose.yml
version: '3.8'

services:
  # 前端应用
  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
    ports:
      - "3000:3000"
    environment:
      - REACT_APP_API_URL=${API_URL}
      - REACT_APP_WS_URL=${WS_URL}
    depends_on:
      - backend
    networks:
      - app-network

  # API网关
  api-gateway:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - ./ssl:/etc/ssl/certs
    depends_on:
      - backend
    networks:
      - app-network

  # 后端服务
  backend:
    image: supabase/supabase:latest
    environment:
      - POSTGRES_PASSWORD=${POSTGRES_PASSWORD}
      - JWT_SECRET=${JWT_SECRET}
      - ANON_KEY=${ANON_KEY}
      - SERVICE_ROLE_KEY=${SERVICE_ROLE_KEY}
    ports:
      - "54321:54321"
    volumes:
      - supabase_data:/var/lib/postgresql/data
      - ./config/supabase:/etc/supabase
    networks:
      - app-network

  # Redis缓存
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    command: redis-server --appendonly yes
    networks:
      - app-network

  # 监控服务
  prometheus:
    image: prom/prometheus:latest
    ports:
      - "9090:9090"
    volumes:
      - ./monitoring/prometheus.yml:/etc/prometheus/prometheus.yml
      - prometheus_data:/prometheus
    networks:
      - app-network

  grafana:
    image: grafana/grafana:latest
    ports:
      - "3001:3000"
    environment:
      - GF_SECURITY_ADMIN_PASSWORD=${GRAFANA_PASSWORD}
    volumes:
      - grafana_data:/var/lib/grafana
      - ./monitoring/grafana:/etc/grafana/provisioning
    networks:
      - app-network

volumes:
  supabase_data:
  redis_data:
  prometheus_data:
  grafana_data:

networks:
  app-network:
    driver: bridge
```

### Kubernetes部署

```yaml
# k8s-deployment.yml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: x402-payment-frontend
spec:
  replicas: 3
  selector:
    matchLabels:
      app: x402-payment-frontend
  template:
    metadata:
      labels:
        app: x402-payment-frontend
    spec:
      containers:
      - name: frontend
        image: x402/payment-frontend:latest
        ports:
        - containerPort: 3000
        env:
        - name: REACT_APP_API_URL
          valueFrom:
            configMapKeyRef:
              name: x402-config
              key: api-url
        resources:
          requests:
            memory: "256Mi"
            cpu: "250m"
          limits:
            memory: "512Mi"
            cpu: "500m"
        livenessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /ready
            port: 3000
          initialDelaySeconds: 5
          periodSeconds: 5

---
apiVersion: v1
kind: Service
metadata:
  name: x402-payment-frontend-service
spec:
  selector:
    app: x402-payment-frontend
  ports:
  - protocol: TCP
    port: 80
    targetPort: 3000
  type: LoadBalancer

---
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: x402-payment-frontend-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: x402-payment-frontend
  minReplicas: 3
  maxReplicas: 10
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
  - type: Resource
    resource:
      name: memory
      target:
        type: Utilization
        averageUtilization: 80
```

---

## 🔧 配置管理

### 环境配置

```typescript
// 配置接口定义
interface AppConfig {
  database: {
    url: string;
    poolSize: number;
    ssl: boolean;
  };
  redis: {
    host: string;
    port: number;
    password?: string;
    ttl: number;
  };
  blockchain: {
    networks: Record<string, NetworkConfig>;
    defaultGasPrice: number;
    confirmationBlocks: number;
  };
  security: {
    jwtSecret: string;
    bcryptRounds: number;
    rateLimitWindow: number;
    rateLimitMax: number;
  };
  monitoring: {
    prometheusPort: number;
    grafanaPort: number;
    logLevel: 'debug' | 'info' | 'warn' | 'error';
  };
}

// 网络配置
interface NetworkConfig {
  chainId: number;
  rpcUrl: string;
  explorerUrl: string;
  contractAddress: string;
  nativeCurrency: {
    name: string;
    symbol: string;
    decimals: number;
  };
  features: {
    supportsEIP1559: boolean;
    supportsBatch: boolean;
  };
}
```

### 密钥管理

```typescript
// 密钥管理服务
class KeyManagementService {
  // 生成API密钥
  async generateApiKey(userId: string, permissions: Permission[]): Promise<ApiKey> {
    const key = `x402_${crypto.randomBytes(32).toString('hex')}`;
    const hashedKey = await this.hashApiKey(key);
    
    const apiKey = await this.prisma.apiKey.create({
      data: {
        userId,
        keyName: `API Key ${Date.now()}`,
        apiKey: hashedKey,
        permissions: permissions,
        isActive: true,
      },
    });
    
    // 只返回明文密钥一次
    return {
      ...apiKey,
      apiKey: key, // 明文密钥，仅此一次返回
    };
  }
  
  // 验证API密钥
  async validateApiKey(providedKey: string): Promise<ApiKeyValidation> {
    const hashedKey = await this.hashApiKey(providedKey);
    
    const apiKey = await this.prisma.apiKey.findUnique({
      where: { apiKey: hashedKey },
      include: { user: true },
    });
    
    if (!apiKey || !apiKey.isActive) {
      return { valid: false, reason: 'Invalid or inactive API key' };
    }
    
    // 更新最后使用时间
    await this.prisma.apiKey.update({
      where: { id: apiKey.id },
      data: { lastUsedAt: new Date() },
    });
    
    return {
      valid: true,
      userId: apiKey.userId,
      permissions: apiKey.permissions,
    };
  }
}
```

---

## 📋 运维指南

### 日常运维任务

```bash
#!/bin/bash
# daily-maintenance.sh

echo "Starting daily maintenance tasks..."

# 1. 数据库备份
echo "Creating database backup..."
pg_dump -h $DB_HOST -U $DB_USER -d $DB_NAME > backup_$(date +%Y%m%d_%H%M%S).sql

# 2. 清理过期日志
echo "Cleaning up old logs..."
find /var/log -name "*.log" -mtime +7 -delete

# 3. 更新系统包
echo "Updating system packages..."
apt update && apt upgrade -y

# 4. 重启服务（如需要）
echo "Checking service health..."
docker-compose ps

# 5. 清理Docker资源
echo "Cleaning up Docker resources..."
docker system prune -f

# 6. 更新SSL证书检查
echo "Checking SSL certificate expiry..."
openssl x509 -in /etc/ssl/certs/x402.crt -noout -dates

echo "Daily maintenance completed!"
```

### 故障排除指南

```typescript
// 健康检查端点
app.get('/health', async (req, res) => {
  const health = {
    uptime: process.uptime(),
    timestamp: Date.now(),
    status: 'healthy',
    checks: {
      database: false,
      redis: false,
      blockchain: false,
    }
  };
  
  try {
    // 检查数据库连接
    await prisma.$queryRaw`SELECT 1`;
    health.checks.database = true;
    
    // 检查Redis连接
    await redis.ping();
    health.checks.redis = true;
    
    // 检查区块链网络
    const ethereumStatus = await checkNetworkStatus('ethereum');
    health.checks.blockchain = ethereumStatus.connected;
    
    const allHealthy = Object.values(health.checks).every(check => check);
    health.status = allHealthy ? 'healthy' : 'degraded';
    
    res.status(allHealthy ? 200 : 503).json(health);
  } catch (error) {
    health.status = 'unhealthy';
    health.error = error.message;
    res.status(503).json(health);
  }
});

// 错误处理中间件
app.use((error: Error, req: Request, res: Response, next: NextFunction) => {
  logger.error('Unhandled error:', {
    error: error.message,
    stack: error.stack,
    url: req.url,
    method: req.method,
    ip: req.ip,
  });
  
  // 根据错误类型返回适当的响应
  if (error instanceof ValidationError) {
    return res.status(400).json({
      error: 'Validation Error',
      message: error.message,
      details: error.details,
    });
  }
  
  if (error instanceof BlockchainError) {
    return res.status(503).json({
      error: 'Blockchain Service Unavailable',
      message: error.message,
      retryAfter: 30,
    });
  }
  
  // 默认服务器错误
  res.status(500).json({
    error: 'Internal Server Error',
    message: 'An unexpected error occurred',
  });
});
```

---

## 📞 技术支持

### 联系信息

- **技术支持邮箱**: tech-support@x402.example.com
- **运维支持邮箱**: ops-support@x402.example.com
- **紧急联系**: +1-xxx-xxx-xxxx
- **技术文档**: https://docs.x402.example.com
- **API文档**: https://api.x402.example.com/docs

### 支持渠道

1. **在线文档**: 完整的技术文档和API参考
2. **GitHub仓库**: 开源代码和问题跟踪
3. **Discord社区**: 开发者交流和技术讨论
4. **邮件支持**: 技术问题和bug报告
5. **电话支持**: 紧急问题和生产环境故障

### SLA承诺

- **响应时间**: 
  - 紧急问题: 1小时内
  - 高优先级: 4小时内
  - 中优先级: 1个工作日
  - 低优先级: 3个工作日

- **可用性保证**: 99.9%系统可用性
- **数据备份**: 每日自动备份，保留30天
- **灾难恢复**: RTO < 4小时，RPO < 1小时

---

**文档版本**: v1.0  
**最后更新**: 2025年10月28日  
**下次审查**: 2025年11月28日  

---

*本架构文档将持续更新以反映系统的演进和优化。如有疑问或建议，请联系技术团队。*