# 缓存策略优化方案

## 概述

本文档详细说明了X402支付系统的缓存策略优化方案，包括Redis缓存配置、多层缓存架构、缓存预热和失效策略、分布式缓存同步等核心功能。旨在提升系统性能、降低数据库负载、提高用户体验。

## 文档信息

- **创建时间**: 2025-10-28 19:34:40
- **版本**: 1.0
- **环境**: 生产环境
- **系统**: X402支付系统
- **目标**: 缓存性能优化和架构改进

## 目录

1. [Redis缓存策略优化](#1-redis缓存策略优化)
2. [多层缓存架构设计](#2-多层缓存架构设计)
3. [缓存预热和失效策略](#3-缓存预热和失效策略)
4. [分布式缓存配置](#4-分布式缓存配置)
5. [缓存监控和告警](#5-缓存监控和告警)
6. [实施计划](#6-实施计划)
7. [性能基准测试](#7-性能基准测试)
8. [最佳实践](#8-最佳实践)

---

## 1. Redis缓存策略优化

### 1.1 优化后的Redis配置

#### 1.1.1 生产环境Redis配置 (redis-production.conf)

```conf
# Redis生产环境优化配置
# X402支付系统缓存配置 v2.0

# 网络配置优化
bind 0.0.0.0
port 6379
tcp-backlog 2048
timeout 0
tcp-keepalive 60

# 内存管理优化
maxmemory 1gb
maxmemory-policy allkeys-lru
maxmemory-samples 10
lazy-expire yes

# 持久化配置
save 900 1
save 300 10
save 60 10000
stop-writes-on-bgsave-error yes
rdbcompression yes
rdbchecksum yes
dbfilename dump.rdb
dir /data

# AOF配置优化
appendonly yes
appendfilename "appendonly.aof"
appendfsync everysec
no-appendfsync-on-rewrite no
auto-aof-rewrite-percentage 100
auto-aof-rewrite-min-size 64mb
aof-load-truncated yes
aof-use-rdb-preamble yes

# 性能优化配置
hash-max-ziplist-entries 1024
hash-max-ziplist-value 128
list-max-ziplist-size -2
list-compress-depth 1
set-max-intset-entries 1024
zset-max-ziplist-entries 512
zset-max-ziplist-value 128
hll-sparse-max-bytes 3000
stream-node-max-bytes 4096
stream-node-max-entries 100

# 客户端配置优化
client-output-buffer-limit normal 0 0 0
client-output-buffer-limit replica 512mb 128mb 60
client-output-buffer-limit pubsub 64mb 16mb 60
client-query-buffer-limit 2gb
proto-max-bulk-len 1gb

# 频率和动态配置
hz 20
dynamic-hz yes

# 增量同步配置
aof-rewrite-incremental-fsync yes
rdb-save-incremental-fsync yes

# 活跃重哈希
activerehashing yes

# 慢查询日志
slowlog-log-slower-than 5000
slowlog-max-len 256

# 延迟监控
latency-monitor-threshold 50

# 事件通知
notify-keyspace-events Ex

# 安全配置
requirepass ${REDIS_PASSWORD}

# 集群配置
cluster-enabled yes
cluster-config-file nodes-6379.conf
cluster-node-timeout 15000
cluster-require-full-coverage no
```

#### 1.1.2 缓存键命名规范

```javascript
// 缓存键命名规范
const CACHE_KEYS = {
  // 用户相关缓存
  USER_PROFILE: 'user:profile:{userId}',
  USER_SESSION: 'user:session:{sessionId}',
  USER_PERMISSIONS: 'user:permissions:{userId}',
  
  // 支付相关缓存
  PAYMENT_CONFIG: 'payment:config:{network}',
  EXCHANGE_RATES: 'exchange:rates:{base}',
  TRANSACTION_CACHE: 'transaction:{txId}',
  
  // API相关缓存
  API_RESPONSE: 'api:response:{hash}',
  RATE_LIMIT: 'rate:limit:{apiKey}',
  
  // 系统配置缓存
  SYSTEM_CONFIG: 'system:config',
  FEATURE_FLAGS: 'feature:flags',
  
  // 区块链相关缓存
  BLOCK_HEIGHT: 'blockchain:height:{network}',
  NETWORK_STATUS: 'blockchain:status:{network}',
  
  // 会话和令牌缓存
  ACCESS_TOKEN: 'token:access:{tokenId}',
  REFRESH_TOKEN: 'token:refresh:{tokenId}',
  
  // 临时数据缓存
  TEMP_DATA: 'temp:{key}',
  RATE_LIMIT_WINDOW: 'ratelimit:{key}:{window}'
};

// 键过期时间配置
const CACHE_TTL = {
  USER_PROFILE: 3600,        // 1小时
  USER_SESSION: 1800,        // 30分钟
  PAYMENT_CONFIG: 7200,      // 2小时
  EXCHANGE_RATES: 300,       // 5分钟
  TRANSACTION_CACHE: 86400,  // 24小时
  API_RESPONSE: 600,         // 10分钟
  RATE_LIMIT: 60,            // 1分钟
  SYSTEM_CONFIG: 1800,       // 30分钟
  FEATURE_FLAGS: 300,        // 5分钟
  BLOCK_HEIGHT: 30,          // 30秒
  NETWORK_STATUS: 60,        // 1分钟
  ACCESS_TOKEN: 3600,        // 1小时
  REFRESH_TOKEN: 86400,      // 24小时
  TEMP_DATA: 300,            // 5分钟
  RATE_LIMIT_WINDOW: 60      // 1分钟
};
```

### 1.2 Redis集群配置

#### 1.2.1 集群拓扑结构

```yaml
# Redis集群配置 (docker-compose.redis-cluster.yml)
version: '3.8'

services:
  redis-master-1:
    image: redis:7-alpine
    container_name: redis-master-1
    restart: unless-stopped
    ports:
      - "6379:6379"
    command: >
      redis-server 
      --cluster-enabled yes
      --cluster-config-file nodes-6379.conf
      --cluster-node-timeout 15000
      --appendonly yes
      --requirepass ${REDIS_PASSWORD}
      --masterauth ${REDIS_PASSWORD}
    volumes:
      - redis-master-1-data:/data
      - ./config/redis-cluster.conf:/etc/redis/redis.conf
    networks:
      - redis-cluster-network

  redis-master-2:
    image: redis:7-alpine
    container_name: redis-master-2
    restart: unless-stopped
    ports:
      - "6380:6379"
    command: >
      redis-server 
      --cluster-enabled yes
      --cluster-config-file nodes-6380.conf
      --cluster-node-timeout 15000
      --appendonly yes
      --requirepass ${REDIS_PASSWORD}
      --masterauth ${REDIS_PASSWORD}
    volumes:
      - redis-master-2-data:/data
      - ./config/redis-cluster.conf:/etc/redis/redis.conf
    networks:
      - redis-cluster-network

  redis-master-3:
    image: redis:7-alpine
    container_name: redis-master-3
    restart: unless-stopped
    ports:
      - "6381:6379"
    command: >
      redis-server 
      --cluster-enabled yes
      --cluster-config-file nodes-6381.conf
      --cluster-node-timeout 15000
      --appendonly yes
      --requirepass ${REDIS_PASSWORD}
      --masterauth ${REDIS_PASSWORD}
    volumes:
      - redis-master-3-data:/data
      - ./config/redis-cluster.conf:/etc/redis/redis.conf
    networks:
      - redis-cluster-network

  redis-replica-1:
    image: redis:7-alpine
    container_name: redis-replica-1
    restart: unless-stopped
    ports:
      - "6382:6379"
    command: >
      redis-server 
      --cluster-enabled yes
      --cluster-config-file nodes-6382.conf
      --cluster-node-timeout 15000
      --appendonly yes
      --requirepass ${REDIS_PASSWORD}
      --masterauth ${REDIS_PASSWORD}
    volumes:
      - redis-replica-1-data:/data
      - ./config/redis-cluster.conf:/etc/redis/redis.conf
    networks:
      - redis-cluster-network
    depends_on:
      - redis-master-1
      - redis-master-2
      - redis-master-3

  redis-replica-2:
    image: redis:7-alpine
    container_name: redis-replica-2
    restart: unless-stopped
    ports:
      - "6383:6379"
    command: >
      redis-server 
      --cluster-enabled yes
      --cluster-config-file nodes-6383.conf
      --cluster-node-timeout 15000
      --appendonly yes
      --requirepass ${REDIS_PASSWORD}
      --masterauth ${REDIS_PASSWORD}
    volumes:
      - redis-replica-2-data:/data
      - ./config/redis-cluster.conf:/etc/redis/redis.conf
    networks:
      - redis-cluster-network
    depends_on:
      - redis-master-1
      - redis-master-2
      - redis-master-3

  redis-replica-3:
    image: redis:7-alpine
    container_name: redis-replica-3
    restart: unless-stopped
    ports:
      - "6384:6379"
    command: >
      redis-server 
      --cluster-enabled yes
      --cluster-config-file nodes-6384.conf
      --cluster-node-timeout 15000
      --appendonly yes
      --requirepass ${REDIS_PASSWORD}
      --masterauth ${REDIS_PASSWORD}
    volumes:
      - redis-replica-3-data:/data
      - ./config/redis-cluster.conf:/etc/redis/redis.conf
    networks:
      - redis-cluster-network
    depends_on:
      - redis-master-1
      - redis-master-2
      - redis-master-3

volumes:
  redis-master-1-data:
  redis-master-2-data:
  redis-master-3-data:
  redis-replica-1-data:
  redis-replica-2-data:
  redis-replica-3-data:

networks:
  redis-cluster-network:
    driver: bridge
```

---

## 2. 多层缓存架构设计

### 2.1 缓存层次结构

```javascript
// 多层缓存架构实现
class MultiLayerCache {
  constructor() {
    this.layers = {
      L1: new Map(),        // 内存缓存 (最快)
      L2: new RedisClient(), // Redis缓存 (快速)
      L3: new Database()     // 数据库 (最慢)
    };
  }

  async get(key) {
    // L1 缓存检查
    if (this.layers.L1.has(key)) {
      const value = this.layers.L1.get(key);
      console.log(`Cache HIT - L1: ${key}`);
      return value;
    }

    // L2 缓存检查
    try {
      const value = await this.layers.L2.get(key);
      if (value) {
        console.log(`Cache HIT - L2: ${key}`);
        // 回写到L1缓存
        this.layers.L1.set(key, JSON.parse(value), { ttl: 300 });
        return JSON.parse(value);
      }
    } catch (error) {
      console.warn(`L2 Cache error: ${error.message}`);
    }

    // L3 数据库查询
    try {
      const value = await this.layers.L3.findByKey(key);
      if (value) {
        console.log(`Cache HIT - L3: ${key}`);
        // 回写到L1和L2缓存
        await this.set(key, value);
        return value;
      }
    } catch (error) {
      console.error(`L3 Database error: ${error.message}`);
    }

    console.log(`Cache MISS: ${key}`);
    return null;
  }

  async set(key, value, options = {}) {
    const { ttl = 3600, layers = ['L1', 'L2'] } = options;

    // 设置L1缓存
    if (layers.includes('L1')) {
      this.layers.L1.set(key, value, { ttl: Math.min(ttl, 300) });
    }

    // 设置L2缓存
    if (layers.includes('L2')) {
      try {
        await this.layers.L2.setEx(key, ttl, JSON.stringify(value));
      } catch (error) {
        console.warn(`L2 Cache set error: ${error.message}`);
      }
    }
  }

  async delete(key) {
    // 删除所有层的缓存
    this.layers.L1.delete(key);
    try {
      await this.layers.L2.del(key);
    } catch (error) {
      console.warn(`L2 Cache delete error: ${error.message}`);
    }
  }
}
```

### 2.2 缓存策略配置

```javascript
// 缓存策略配置
const CACHE_STRATEGIES = {
  // 写通策略 (Write-Through)
  WRITE_THROUGH: {
    description: '同时写入缓存和数据库',
   适用于: '关键数据一致性要求高的场景',
    implementation: async (key, value, ttl) => {
      await Promise.all([
        cache.set(key, value, { ttl }),
        database.save(key, value)
      ]);
    }
  },

  // 写回策略 (Write-Back)
  WRITE_BACK: {
    description: '先写入缓存，异步写入数据库',
   适用于: '写入性能要求高的场景',
    implementation: async (key, value, ttl) => {
      await cache.set(key, value, { ttl });
      // 异步写入数据库
      queue.add('database-write', { key, value });
    }
  },

  // 旁路缓存策略 (Cache-Aside)
  CACHE_ASIDE: {
    description: '按需加载数据到缓存',
   适用于: '读取多写入少的场景',
    implementation: async (key) => {
      let value = await cache.get(key);
      if (!value) {
        value = await database.find(key);
        if (value) {
          await cache.set(key, value);
        }
      }
      return value;
    }
  },

  // 写绕策略 (Write-Around)
  WRITE_AROUND: {
    description: '直接写入数据库，绕过缓存',
   适用于: '不常访问的数据',
    implementation: async (key, value) => {
      await database.save(key, value);
      // 可选：延迟加载到缓存
      setTimeout(() => cache.set(key, value), 300000);
    }
  }
};

// 应用不同的缓存策略
class CacheStrategyManager {
  constructor() {
    this.strategies = CACHE_STRATEGIES;
  }

  async handleRead(key, strategy = 'CACHE_ASIDE') {
    return await this.strategies[strategy].implementation(key);
  }

  async handleWrite(key, value, strategy = 'WRITE_THROUGH', ttl = 3600) {
    return await this.strategies[strategy].implementation(key, value, ttl);
  }
}
```

### 2.3 CDN缓存配置

```yaml
# CDN缓存配置 (nginx.conf 片段)
http {
  # 静态资源缓存
  location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
    expires 1y;
    add_header Cache-Control "public, immutable";
    add_header Vary "Accept-Encoding";
    gzip_static on;
  }

  # API响应缓存
  location /api/v1/ {
    # 缓存GET请求
    if ($request_method = GET) {
      set $cache_status "cacheable";
    }
    
    # 不缓存POST/PUT/DELETE请求
    if ($request_method != GET) {
      set $cache_status "bypass";
    }

    # 缓存配置
    proxy_cache x402_cache;
    proxy_cache_valid 200 5m;
    proxy_cache_valid 404 1m;
    proxy_cache_use_stale error timeout updating http_500 http_502 http_503 http_504;
    proxy_cache_lock on;
    proxy_cache_lock_timeout 5s;
    
    add_header X-Cache-Status $upstream_cache_status;
  }

  # 缓存区域定义
  proxy_cache_path /var/cache/nginx levels=1:2 keys_zone=x402_cache:10m 
                     max_size=1g inactive=60m use_temp_path=off;
}
```

---

## 3. 缓存预热和失效策略

### 3.1 缓存预热策略

```javascript
// 缓存预热管理器
class CacheWarmer {
  constructor(cache, database) {
    this.cache = cache;
    this.database = database;
    this.warmupTasks = new Map();
  }

  // 注册预热任务
  registerWarmupTask(name, task) {
    this.warmupTasks.set(name, task);
  }

  // 执行预热任务
  async executeWarmup(taskName, options = {}) {
    const task = this.warmupTasks.get(taskName);
    if (!task) {
      throw new Error(`Warmup task not found: ${taskName}`);
    }

    console.log(`Starting cache warmup: ${taskName}`);
    const startTime = Date.now();

    try {
      await task.execute(options);
      const duration = Date.now() - startTime;
      console.log(`Cache warmup completed: ${taskName} (${duration}ms)`);
      return { success: true, duration };
    } catch (error) {
      console.error(`Cache warmup failed: ${taskName}`, error);
      return { success: false, error: error.message };
    }
  }

  // 批量预热
  async warmupAll(options = {}) {
    const results = [];
    const tasks = Array.from(this.warmupTasks.keys());

    console.log(`Starting batch cache warmup: ${tasks.length} tasks`);

    for (const taskName of tasks) {
      const result = await this.executeWarmup(taskName, options);
      results.push({ taskName, ...result });
    }

    return results;
  }
}

// 预热任务定义
const warmupTasks = {
  // 用户配置预热
  userProfiles: {
    description: '预热用户配置数据',
    execute: async (cache, db) => {
      const users = await db.findAllActiveUsers();
      const promises = users.map(async (user) => {
        const profile = await db.getUserProfile(user.id);
        await cache.set(`user:profile:${user.id}`, profile, { ttl: 3600 });
      });
      await Promise.all(promises);
    }
  },

  // 系统配置预热
  systemConfig: {
    description: '预热系统配置',
    execute: async (cache, db) => {
      const configs = await db.getSystemConfigs();
      for (const [key, value] of Object.entries(configs)) {
        await cache.set(`system:config:${key}`, value, { ttl: 1800 });
      }
    }
  },

  // 汇率数据预热
  exchangeRates: {
    description: '预热汇率数据',
    execute: async (cache, db) => {
      const rates = await db.getLatestExchangeRates();
      for (const [pair, rate] of Object.entries(rates)) {
        await cache.set(`exchange:rates:${pair}`, rate, { ttl: 300 });
      }
    }
  },

  // 区块链状态预热
  blockchainStatus: {
    description: '预热区块链状态',
    execute: async (cache, db) => {
      const networks = ['ethereum', 'polkadot', 'bitcoin'];
      for (const network of networks) {
        const status = await db.getBlockchainStatus(network);
        await cache.set(`blockchain:status:${network}`, status, { ttl: 60 });
      }
    }
  }
};

// 定时预热任务
class ScheduledWarmup {
  constructor(warmer) {
    this.warmer = warmer;
    this.schedules = new Map();
  }

  // 添加定时预热
  addSchedule(name, cronExpression, taskName) {
    this.schedules.set(name, { cronExpression, taskName });
  }

  // 启动定时任务
  start() {
    for (const [name, schedule] of this.schedules) {
      console.log(`Starting scheduled warmup: ${name}`);
      // 这里可以使用node-cron或其他调度库
      // cron.schedule(schedule.cronExpression, () => {
      //   this.warmer.executeWarmup(schedule.taskName);
      // });
    }
  }
}
```

### 3.2 缓存失效策略

```javascript
// 缓存失效管理器
class CacheInvalidator {
  constructor(cache) {
    this.cache = cache;
    this.invalidationRules = new Map();
  }

  // 添加失效规则
  addRule(ruleName, rule) {
    this.invalidationRules.set(ruleName, rule);
  }

  // 执行失效
  async invalidate(ruleName, context) {
    const rule = this.invalidationRules.get(ruleName);
    if (!rule) {
      throw new Error(`Invalidation rule not found: ${ruleName}`);
    }

    console.log(`Executing invalidation rule: ${ruleName}`);
    return await rule.execute(context);
  }

  // 批量失效
  async invalidateBatch(rules, context) {
    const results = [];
    for (const ruleName of rules) {
      const result = await this.invalidate(ruleName, context);
      results.push({ ruleName, ...result });
    }
    return results;
  }
}

// 失效规则定义
const invalidationRules = {
  // 用户相关失效
  userProfileChange: {
    description: '用户配置变更时失效相关缓存',
    execute: async (cache, context) => {
      const { userId } = context;
      const keys = [
        `user:profile:${userId}`,
        `user:permissions:${userId}`,
        `user:session:${userId}`
      ];
      
      const promises = keys.map(key => cache.delete(key));
      await Promise.all(promises);
      
      return { deletedKeys: keys.length };
    }
  },

  // 支付配置变更失效
  paymentConfigChange: {
    description: '支付配置变更时失效相关缓存',
    execute: async (cache, context) => {
      const { network } = context;
      const keys = [
        `payment:config:${network}`,
        `exchange:rates:*` // 通配符失效
      ];
      
      // Redis通配符删除
      await cache.deletePattern(keys);
      
      return { deletedPatterns: keys };
    }
  },

  // 系统配置失效
  systemConfigChange: {
    description: '系统配置变更时失效所有相关缓存',
    execute: async (cache) => {
      await cache.deletePattern('system:config:*');
      await cache.deletePattern('feature:flags:*');
      return { deletedPatterns: ['system:config:*', 'feature:flags:*'] };
    }
  },

  // 汇率更新失效
  exchangeRateUpdate: {
    description: '汇率更新时失效汇率缓存',
    execute: async (cache) => {
      await cache.deletePattern('exchange:rates:*');
      return { deletedPatterns: ['exchange:rates:*'] };
    }
  }
};

// 事件驱动的缓存失效
class EventDrivenInvalidation {
  constructor(invalidator) {
    this.invalidator = invalidator;
    this.eventHandlers = new Map();
  }

  // 注册事件处理器
  registerHandler(eventType, handler) {
    this.eventHandlers.set(eventType, handler);
  }

  // 处理事件
  async handleEvent(eventType, eventData) {
    const handler = this.eventHandlers.get(eventType);
    if (!handler) {
      console.warn(`No handler registered for event: ${eventType}`);
      return;
    }

    try {
      await handler(eventData);
      console.log(`Event handled successfully: ${eventType}`);
    } catch (error) {
      console.error(`Event handling failed: ${eventType}`, error);
    }
  }

  // 事件处理器映射
  setupHandlers() {
    this.registerHandler('user.profile.updated', async (data) => {
      await this.invalidator.invalidate('userProfileChange', { userId: data.userId });
    });

    this.registerHandler('payment.config.updated', async (data) => {
      await this.invalidator.invalidate('paymentConfigChange', { network: data.network });
    });

    this.registerHandler('system.config.updated', async () => {
      await this.invalidator.invalidate('systemConfigChange');
    });

    this.registerHandler('exchange.rates.updated', async () => {
      await this.invalidator.invalidate('exchangeRateUpdate');
    });
  }
}
```

### 3.3 TTL优化策略

```javascript
// TTL优化管理器
class TTLOptimizer {
  constructor(cache) {
    this.cache = cache;
    this.ttlRules = new Map();
  }

  // 添加TTL规则
  addRule(name, rule) {
    this.ttlRules.set(name, rule);
  }

  // 计算动态TTL
  calculateTTL(key, baseTTL, context = {}) {
    let ttl = baseTTL;

    // 根据数据访问频率调整TTL
    const accessFrequency = context.accessFrequency || 1;
    if (accessFrequency > 100) {
      ttl *= 1.5; // 高频访问数据延长TTL
    } else if (accessFrequency < 10) {
      ttl *= 0.5; // 低频访问数据缩短TTL
    }

    // 根据数据重要性调整TTL
    const importance = context.importance || 'medium';
    switch (importance) {
      case 'critical':
        ttl = Math.max(ttl, 7200); // 关键数据最少2小时
        break;
      case 'high':
        ttl = Math.max(ttl, 3600); // 高重要性数据最少1小时
        break;
      case 'low':
        ttl = Math.min(ttl, 300); // 低重要性数据最多5分钟
        break;
    }

    // 根据时间调整TTL
    const hour = new Date().getHours();
    if (hour >= 9 && hour <= 17) {
      // 工作时间延长TTL
      ttl *= 1.2;
    } else {
      // 非工作时间缩短TTL
      ttl *= 0.8;
    }

    return Math.round(ttl);
  }

  // 智能TTL调整
  async optimizeTTL(key, currentTTL) {
    const stats = await this.cache.getKeyStats(key);
    const context = {
      accessFrequency: stats.accessCount,
      importance: this.determineImportance(key),
      lastAccess: stats.lastAccess
    };

    const optimizedTTL = this.calculateTTL(key, currentTTL, context);
    
    if (Math.abs(optimizedTTL - currentTTL) > 60) {
      await this.cache.expire(key, optimizedTTL);
      console.log(`TTL optimized for key ${key}: ${currentTTL}s -> ${optimizedTTL}s`);
    }

    return optimizedTTL;
  }

  // 确定数据重要性
  determineImportance(key) {
    if (key.includes('payment') || key.includes('transaction')) {
      return 'critical';
    }
    if (key.includes('user') || key.includes('profile')) {
      return 'high';
    }
    if (key.includes('temp') || key.includes('cache')) {
      return 'low';
    }
    return 'medium';
  }
}
```

---

## 4. 分布式缓存配置

### 4.1 Redis Sentinel配置

```yaml
# Redis Sentinel配置 (docker-compose.sentinel.yml)
version: '3.8'

services:
  redis-master:
    image: redis:7-alpine
    container_name: redis-master
    restart: unless-stopped
    command: redis-server --requirepass ${REDIS_PASSWORD}
    volumes:
      - redis-master-data:/data
      - ./config/redis-master.conf:/etc/redis/redis.conf
    networks:
      - redis-sentinel-network

  redis-replica-1:
    image: redis:7-alpine
    container_name: redis-replica-1
    restart: unless-stopped
    command: redis-server --requirepass ${REDIS_PASSWORD} --replicaof redis-master 6379
    volumes:
      - redis-replica-1-data:/data
      - ./config/redis-replica.conf:/etc/redis/redis.conf
    networks:
      - redis-sentinel-network

  redis-replica-2:
    image: redis:7-alpine
    container_name: redis-replica-2
    restart: unless-stopped
    command: redis-server --requirepass ${REDIS_PASSWORD} --replicaof redis-master 6379
    volumes:
      - redis-replica-2-data:/data
      - ./config/redis-replica.conf:/etc/redis/redis.conf
    networks:
      - redis-sentinel-network

  redis-sentinel-1:
    image: redis:7-alpine
    container_name: redis-sentinel-1
    restart: unless-stopped
    command: redis-sentinel /etc/redis/sentinel.conf
    volumes:
      - ./config/sentinel-1.conf:/etc/redis/sentinel.conf
    networks:
      - redis-sentinel-network
    depends_on:
      - redis-master
      - redis-replica-1
      - redis-replica-2

  redis-sentinel-2:
    image: redis:7-alpine
    container_name: redis-sentinel-2
    restart: unless-stopped
    command: redis-sentinel /etc/redis/sentinel.conf
    volumes:
      - ./config/sentinel-2.conf:/etc/redis/sentinel.conf
    networks:
      - redis-sentinel-network
    depends_on:
      - redis-master
      - redis-replica-1
      - redis-replica-2

  redis-sentinel-3:
    image: redis:7-alpine
    container_name: redis-sentinel-3
    restart: unless-stopped
    command: redis-sentinel /etc/redis/sentinel.conf
    volumes:
      - ./config/sentinel-3.conf:/etc/redis/sentinel.conf
    networks:
      - redis-sentinel-network
    depends_on:
      - redis-master
      - redis-replica-1
      - redis-replica-2

volumes:
  redis-master-data:
  redis-replica-1-data:
  redis-replica-2-data:

networks:
  redis-sentinel-network:
    driver: bridge
```

### 4.2 Sentinel配置文件

```conf
# sentinel-1.conf
port 26379
bind 0.0.0.0
dir /tmp

# 监控主服务器
sentinel monitor mymaster redis-master 6379 2
sentinel auth-pass mymaster ${REDIS_PASSWORD}

# 故障转移配置
sentinel down-after-milliseconds mymaster 30000
sentinel parallel-syncs mymaster 1
sentinel failover-timeout mymaster 180000

# 通知脚本
sentinel notification-script mymaster /etc/redis/notify.sh
sentinel client-reconfig-script mymaster /etc/redis/reconfig.sh

# 安全配置
requirepass ${SENTINEL_PASSWORD}
```

### 4.3 分布式缓存客户端

```javascript
// 分布式缓存客户端
class DistributedCacheClient {
  constructor(config) {
    this.config = config;
    this.clients = new Map();
    this.currentMaster = null;
    this.sentinelClients = [];
    this.hashRing = new ConsistentHash();
    
    this.initializeClients();
  }

  // 初始化客户端
  async initializeClients() {
    // 初始化Sentinel客户端
    for (const sentinelConfig of this.config.sentinels) {
      const client = new SentinelClient(sentinelConfig);
      await client.connect();
      this.sentinelClients.push(client);
    }

    // 获取主服务器
    await this.discoverMaster();
    
    // 初始化缓存客户端
    await this.initializeCacheClients();
  }

  // 发现主服务器
  async discoverMaster() {
    for (const sentinel of this.sentinelClients) {
      try {
        const masterInfo = await sentinel.getMasterAddrByName('mymaster');
        if (masterInfo) {
          this.currentMaster = {
            host: masterInfo.ip,
            port: masterInfo.port
          };
          console.log(`Discovered master: ${this.currentMaster.host}:${this.currentMaster.port}`);
          break;
        }
      } catch (error) {
        console.warn(`Sentinel discovery failed: ${error.message}`);
      }
    }
  }

  // 初始化缓存客户端
  async initializeCacheClients() {
    // 初始化所有Redis节点
    for (const node of this.config.nodes) {
      const client = new RedisClient({
        host: node.host,
        port: node.port,
        password: this.config.password,
        retryDelayOnFailover: 100,
        enableReadyCheck: true,
        maxRetriesPerRequest: 3
      });

      await client.connect();
      this.clients.set(`${node.host}:${node.port}`, client);
      
      // 添加到一致性哈希环
      this.hashRing.addNode(`${node.host}:${node.port}`, node.weight || 1);
    }
  }

  // 获取缓存客户端
  getClient(key) {
    const node = this.hashRing.getNode(key);
    return this.clients.get(node);
  }

  // 分布式SET操作
  async set(key, value, options = {}) {
    const client = this.getClient(key);
    const { ttl = 3600 } = options;

    try {
      await client.setEx(key, ttl, JSON.stringify(value));
      console.log(`Cache SET: ${key} on ${client.options.host}:${client.options.port}`);
      return true;
    } catch (error) {
      console.error(`Cache SET failed: ${key}`, error);
      
      // 故障转移到备用节点
      const fallbackClient = this.getFallbackClient(key);
      if (fallbackClient) {
        try {
          await fallbackClient.setEx(key, ttl, JSON.stringify(value));
          console.log(`Cache SET (fallback): ${key}`);
          return true;
        } catch (fallbackError) {
          console.error(`Cache SET (fallback) failed: ${key}`, fallbackError);
        }
      }
      
      return false;
    }
  }

  // 分布式GET操作
  async get(key) {
    const client = this.getClient(key);

    try {
      const value = await client.get(key);
      if (value) {
        console.log(`Cache HIT: ${key} on ${client.options.host}:${client.options.port}`);
        return JSON.parse(value);
      }
      
      console.log(`Cache MISS: ${key}`);
      return null;
    } catch (error) {
      console.error(`Cache GET failed: ${key}`, error);
      
      // 尝试从其他节点获取
      return await this.getFromFallback(key);
    }
  }

  // 从备用节点获取
  async getFromFallback(key) {
    for (const [nodeName, client] of this.clients) {
      if (client !== this.getClient(key)) {
        try {
          const value = await client.get(key);
          if (value) {
            console.log(`Cache HIT (fallback): ${key} on ${nodeName}`);
            return JSON.parse(value);
          }
        } catch (error) {
          console.warn(`Fallback GET failed: ${nodeName}`, error);
        }
      }
    }
    return null;
  }

  // 获取备用客户端
  getFallbackClient(key) {
    const fallbackNodes = Array.from(this.clients.keys())
      .filter(node => node !== this.hashRing.getNode(key));
    
    if (fallbackNodes.length > 0) {
      const fallbackNode = fallbackNodes[Math.floor(Math.random() * fallbackNodes.length)];
      return this.clients.get(fallbackNode);
    }
    
    return null;
  }

  // 健康检查
  async healthCheck() {
    const results = new Map();
    
    for (const [nodeName, client] of this.clients) {
      try {
        const start = Date.now();
        await client.ping();
        const latency = Date.now() - start;
        
        results.set(nodeName, {
          status: 'healthy',
          latency: latency,
          timestamp: new Date().toISOString()
        });
      } catch (error) {
        results.set(nodeName, {
          status: 'unhealthy',
          error: error.message,
          timestamp: new Date().toISOString()
        });
      }
    }
    
    return results;
  }

  // 关闭连接
  async close() {
    for (const client of this.clients.values()) {
      await client.quit();
    }
    
    for (const sentinel of this.sentinelClients) {
      await sentinel.quit();
    }
  }
}

// 一致性哈希实现
class ConsistentHash {
  constructor() {
    this.ring = new Map();
    this.sortedKeys = [];
  }

  addNode(node, weight = 1) {
    // 为每个节点创建多个虚拟节点
    const virtualNodes = weight * 150; // 150个虚拟节点
    for (let i = 0; i < virtualNodes; i++) {
      const hash = this.hash(`${node}:${i}`);
      this.ring.set(hash, node);
    }
    this.sortedKeys = Array.from(this.ring.keys()).sort((a, b) => a - b);
  }

  removeNode(node) {
    for (const [hash, nodeName] of this.ring.entries()) {
      if (nodeName === node) {
        this.ring.delete(hash);
      }
    }
    this.sortedKeys = Array.from(this.ring.keys()).sort((a, b) => a - b);
  }

  getNode(key) {
    if (this.ring.size === 0) {
      return null;
    }

    const hash = this.hash(key);
    
    // 找到第一个大于等于hash的节点
    for (const ringHash of this.sortedKeys) {
      if (hash <= ringHash) {
        return this.ring.get(ringHash);
      }
    }
    
    // 如果没找到，返回第一个节点（环形结构）
    return this.ring.get(this.sortedKeys[0]);
  }

  hash(key) {
    // 简单的哈希函数
    let hash = 0;
    for (let i = 0; i < key.length; i++) {
      const char = key.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // 转换为32位整数
    }
    return Math.abs(hash);
  }
}
```

### 4.4 缓存同步策略

```javascript
// 缓存同步管理器
class CacheSyncManager {
  constructor(distributedCache) {
    this.cache = distributedCache;
    this.subscribers = new Map();
    this.syncChannels = new Map();
  }

  // 添加同步订阅者
  addSubscriber(channel, subscriber) {
    if (!this.subscribers.has(channel)) {
      this.subscribers.set(channel, new Set());
    }
    this.subscribers.get(channel).add(subscriber);
  }

  // 发布同步消息
  async publish(channel, message) {
    const payload = {
      channel,
      message,
      timestamp: Date.now(),
      id: this.generateMessageId()
    };

    // 发布到Redis Pub/Sub
    await this.cache.publish(channel, JSON.stringify(payload));

    // 本地同步
    await this.localSync(channel, payload);

    console.log(`Sync message published: ${channel}`);
  }

  // 本地同步
  async localSync(channel, payload) {
    const subscribers = this.subscribers.get(channel);
    if (subscribers) {
      const promises = Array.from(subscribers).map(subscriber => 
        subscriber.handleSync(payload)
      );
      await Promise.all(promises);
    }
  }

  // 处理同步消息
  async handleSync(channel, payload) {
    try {
      const { message, key, operation, value } = payload;
      
      switch (operation) {
        case 'SET':
          await this.cache.set(key, value);
          break;
        case 'DEL':
          await this.cache.delete(key);
          break;
        case 'EXPIRE':
          await this.cache.expire(key, message.ttl);
          break;
      }
      
      console.log(`Sync operation applied: ${operation} ${key}`);
    } catch (error) {
      console.error(`Sync operation failed: ${error.message}`);
    }
  }

  // 生成消息ID
  generateMessageId() {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  // 批量同步
  async batchSync(operations) {
    const results = [];
    
    for (const operation of operations) {
      try {
        const result = await this.handleSync(operation.channel, operation.payload);
        results.push({ success: true, operation, result });
      } catch (error) {
        results.push({ success: false, operation, error: error.message });
      }
    }
    
    return results;
  }
}
```

---

## 5. 缓存监控和告警

### 5.1 缓存指标收集

```javascript
// 缓存指标收集器
class CacheMetricsCollector {
  constructor(cache, options = {}) {
    this.cache = cache;
    this.interval = options.interval || 60000; // 1分钟
    this.metrics = new Map();
    this.histograms = new Map();
    this.counters = new Map();
    
    this.startCollection();
  }

  // 开始收集指标
  startCollection() {
    setInterval(() => {
      this.collectMetrics();
    }, this.interval);
  }

  // 收集缓存指标
  async collectMetrics() {
    const timestamp = Date.now();
    
    try {
      // 收集Redis指标
      const redisMetrics = await this.collectRedisMetrics();
      
      // 收集应用层指标
      const appMetrics = await this.collectAppMetrics();
      
      // 收集性能指标
      const performanceMetrics = await this.collectPerformanceMetrics();
      
      const metrics = {
        timestamp,
        redis: redisMetrics,
        application: appMetrics,
        performance: performanceMetrics
      };
      
      this.metrics.set(timestamp, metrics);
      
      // 保持最近24小时的指标
      this.cleanupOldMetrics();
      
    } catch (error) {
      console.error('Metrics collection failed:', error);
    }
  }

  // 收集Redis指标
  async collectRedisMetrics() {
    const info = await this.cache.info();
    
    return {
      used_memory: this.parseRedisValue(info, 'used_memory'),
      used_memory_human: this.parseRedisValue(info, 'used_memory_human'),
      used_memory_peak: this.parseRedisValue(info, 'used_memory_peak'),
      connected_clients: this.parseRedisValue(info, 'connected_clients'),
      total_commands_processed: this.parseRedisValue(info, 'total_commands_processed'),
      keyspace_hits: this.parseRedisValue(info, 'keyspace_hits'),
      keyspace_misses: this.parseRedisValue(info, 'keyspace_misses'),
      hit_rate: this.calculateHitRate(
        this.parseRedisValue(info, 'keyspace_hits'),
        this.parseRedisValue(info, 'keyspace_misses')
      ),
      expired_keys: this.parseRedisValue(info, 'expired_keys'),
      evicted_keys: this.parseRedisValue(info, 'evicted_keys'),
      pubsub_channels: this.parseRedisValue(info, 'pubsub_channels'),
      pubsub_patterns: this.parseRedisValue(info, 'pubsub_patterns')
    };
  }

  // 收集应用层指标
  async collectAppMetrics() {
    return {
      cache_operations: {
        gets: this.counters.get('gets') || 0,
        sets: this.counters.get('sets') || 0,
        deletes: this.counters.get('deletes') || 0,
        hits: this.counters.get('hits') || 0,
        misses: this.counters.get('misses') || 0
      },
      cache_sizes: await this.getCacheSizes(),
      average_response_time: this.histograms.get('response_time') || 0
    };
  }

  // 收集性能指标
  async collectPerformanceMetrics() {
    const start = process.hrtime.bigint();
    
    // 执行一个简单的缓存操作来测量延迟
    await this.cache.ping();
    
    const end = process.hrtime.bigint();
    const latency = Number(end - start) / 1000000; // 转换为毫秒
    
    return {
      ping_latency: latency,
      memory_usage: process.memoryUsage(),
      cpu_usage: process.cpuUsage(),
      uptime: process.uptime()
    };
  }

  // 计算命中率
  calculateHitRate(hits, misses) {
    const total = hits + misses;
    return total > 0 ? (hits / total * 100).toFixed(2) : 0;
  }

  // 解析Redis INFO值
  parseRedisValue(info, key) {
    const regex = new RegExp(`${key}:(\\S+)`, 'm');
    const match = info.match(regex);
    return match ? match[1] : '0';
  }

  // 获取缓存大小
  async getCacheSizes() {
    const sizes = new Map();
    
    // 获取各类缓存的大小
    const patterns = [
      'user:*',
      'payment:*',
      'system:*',
      'exchange:*',
      'blockchain:*'
    ];
    
    for (const pattern of patterns) {
      const keys = await this.cache.keys(pattern);
      sizes.set(pattern, keys.length);
    }
    
    return Object.fromEntries(sizes);
  }

  // 记录操作
  recordOperation(operation, success = true) {
    const counter = this.counters.get(operation) || 0;
    this.counters.set(operation, counter + 1);
    
    if (success) {
      const hitCounter = this.counters.get('hits') || 0;
      this.counters.set('hits', hitCounter + 1);
    } else {
      const missCounter = this.counters.get('misses') || 0;
      this.counters.set('misses', missCounter + 1);
    }
  }

  // 记录响应时间
  recordResponseTime(time) {
    const histogram = this.histograms.get('response_time') || [];
    histogram.push(time);
    
    // 保持最近1000个数据点
    if (histogram.length > 1000) {
      histogram.shift();
    }
    
    this.histograms.set('response_time', histogram);
  }

  // 清理旧指标
  cleanupOldMetrics() {
    const now = Date.now();
    const maxAge = 24 * 60 * 60 * 1000; // 24小时
    
    for (const [timestamp] of this.metrics) {
      if (now - timestamp > maxAge) {
        this.metrics.delete(timestamp);
      }
    }
  }

  // 获取指标报告
  getMetricsReport() {
    const latest = Array.from(this.metrics.values()).pop();
    if (!latest) {
      return null;
    }
    
    return {
      timestamp: latest.timestamp,
      redis: latest.redis,
      application: latest.application,
      performance: latest.performance,
      summary: {
        hit_rate: latest.redis.hit_rate,
        memory_usage: latest.redis.used_memory_human,
        active_clients: latest.redis.connected_clients,
        avg_response_time: this.getAverageResponseTime()
      }
    };
  }

  // 获取平均响应时间
  getAverageResponseTime() {
    const histogram = this.histograms.get('response_time');
    if (!histogram || histogram.length === 0) {
      return 0;
    }
    
    const sum = histogram.reduce((a, b) => a + b, 0);
    return (sum / histogram.length).toFixed(2);
  }
}
```

### 5.2 缓存告警系统

```javascript
// 缓存告警系统
class CacheAlertSystem {
  constructor(metricsCollector, notifier) {
    this.metricsCollector = metricsCollector;
    this.notifier = notifier;
    this.alertRules = new Map();
    this.activeAlerts = new Map();
    this.alertHistory = [];
    
    this.setupAlertRules();
    this.startMonitoring();
  }

  // 设置告警规则
  setupAlertRules() {
    // 命中率告警
    this.alertRules.set('low_hit_rate', {
      metric: 'redis.hit_rate',
      threshold: 80,
      operator: '<',
      duration: 300000, // 5分钟
      severity: 'warning',
      message: 'Cache hit rate is below 80%',
      action: 'check_cache_strategy'
    });

    // 内存使用告警
    this.alertRules.set('high_memory_usage', {
      metric: 'redis.used_memory',
      threshold: 0.8, // 80%
      operator: '>',
      duration: 180000, // 3分钟
      severity: 'critical',
      message: 'Cache memory usage is above 80%',
      action: 'scale_cache_or_evict'
    });

    // 连接数告警
    this.alertRules.set('high_connection_count', {
      metric: 'redis.connected_clients',
      threshold: 100,
      operator: '>',
      duration: 120000, // 2分钟
      severity: 'warning',
      message: 'Too many cache connections',
      action: 'check_connection_leaks'
    });

    // 延迟告警
    this.alertRules.set('high_latency', {
      metric: 'performance.ping_latency',
      threshold: 10, // 10ms
      operator: '>',
      duration: 60000, // 1分钟
      severity: 'warning',
      message: 'Cache latency is too high',
      action: 'check_network_performance'
    });

    // 错误率告警
    this.alertRules.set('high_error_rate', {
      metric: 'application.cache_operations.errors',
      threshold: 5, // 5%
      operator: '>',
      duration: 180000, // 3分钟
      severity: 'critical',
      message: 'Cache error rate is too high',
      action: 'check_cache_health'
    });
  }

  // 开始监控
  startMonitoring() {
    setInterval(() => {
      this.checkAlerts();
    }, 30000); // 每30秒检查一次
  }

  // 检查告警
  checkAlerts() {
    const metrics = this.metricsCollector.getMetricsReport();
    if (!metrics) return;

    for (const [ruleName, rule] of this.alertRules) {
      this.evaluateRule(ruleName, rule, metrics);
    }
  }

  // 评估告警规则
  evaluateRule(ruleName, rule, metrics) {
    const value = this.getMetricValue(metrics, rule.metric);
    if (value === null) return;

    const shouldAlert = this.evaluateCondition(value, rule.threshold, rule.operator);
    const alertKey = `${ruleName}:${rule.metric}`;

    if (shouldAlert) {
      this.handleAlert(alertKey, rule, value, metrics.timestamp);
    } else {
      this.clearAlert(alertKey);
    }
  }

  // 评估条件
  evaluateCondition(value, threshold, operator) {
    switch (operator) {
      case '>':
        return value > threshold;
      case '<':
        return value < threshold;
      case '>=':
        return value >= threshold;
      case '<=':
        return value <= threshold;
      case '==':
        return value == threshold;
      case '!=':
        return value != threshold;
      default:
        return false;
    }
  }

  // 获取指标值
  getMetricValue(metrics, metricPath) {
    const parts = metricPath.split('.');
    let current = metrics;

    for (const part of parts) {
      if (current && typeof current === 'object' && part in current) {
        current = current[part];
      } else {
        return null;
      }
    }

    return current;
  }

  // 处理告警
  handleAlert(alertKey, rule, value, timestamp) {
    // 检查是否已经是活跃告警
    if (this.activeAlerts.has(alertKey)) {
      const alert = this.activeAlerts.get(alertKey);
      const duration = timestamp - alert.firstSeen;

      // 检查是否满足持续时间要求
      if (duration < rule.duration) {
        return;
      }

      // 更新最后触发时间
      alert.lastTriggered = timestamp;
      return;
    }

    // 创建新告警
    const alert = {
      ruleName: alertKey,
      rule: rule,
      value: value,
      firstSeen: timestamp,
      lastTriggered: timestamp,
      severity: rule.severity,
      status: 'active'
    };

    this.activeAlerts.set(alertKey, alert);

    // 发送通知
    this.sendAlert(alert);

    // 执行告警动作
    this.executeAlertAction(rule.action, { rule, value, metrics: this.metricsCollector.getMetricsReport() });

    console.log(`Alert triggered: ${alertKey} = ${value} (${rule.severity})`);
  }

  // 清除告警
  clearAlert(alertKey) {
    const alert = this.activeAlerts.get(alertKey);
    if (alert) {
      alert.status = 'resolved';
      alert.resolvedAt = Date.now();
      
      // 移动到历史记录
      this.alertHistory.push(alert);
      this.activeAlerts.delete(alertKey);

      console.log(`Alert resolved: ${alertKey}`);
    }
  }

  // 发送告警通知
  async sendAlert(alert) {
    const message = {
      title: `Cache Alert: ${alert.rule.message}`,
      description: `Metric: ${alert.rule.metric}\nValue: ${alert.value}\nSeverity: ${alert.severity}\nTime: ${new Date(alert.firstSeen).toISOString()}`,
      severity: alert.severity,
      timestamp: alert.firstSeen,
      metadata: {
        rule: alert.rule,
        value: alert.value
      }
    };

    await this.notifier.send(message);
  }

  // 执行告警动作
  async executeAlertAction(action, context) {
    switch (action) {
      case 'check_cache_strategy':
        await this.checkCacheStrategy(context);
        break;
      case 'scale_cache_or_evict':
        await this.scaleCacheOrEvict(context);
        break;
      case 'check_connection_leaks':
        await this.checkConnectionLeaks(context);
        break;
      case 'check_network_performance':
        await this.checkNetworkPerformance(context);
        break;
      case 'check_cache_health':
        await this.checkCacheHealth(context);
        break;
    }
  }

  // 检查缓存策略
  async checkCacheStrategy(context) {
    console.log('Checking cache strategy...');
    // 实现缓存策略检查逻辑
  }

  // 扩展缓存或清理
  async scaleCacheOrEvict(context) {
    console.log('Scaling cache or evicting data...');
    // 实现缓存扩展或数据清理逻辑
  }

  // 检查连接泄漏
  async checkConnectionLeaks(context) {
    console.log('Checking for connection leaks...');
    // 实现连接泄漏检查逻辑
  }

  // 检查网络性能
  async checkNetworkPerformance(context) {
    console.log('Checking network performance...');
    // 实现网络性能检查逻辑
  }

  // 检查缓存健康状态
  async checkCacheHealth(context) {
    console.log('Checking cache health...');
    // 实现缓存健康检查逻辑
  }

  // 获取告警状态
  getAlertStatus() {
    return {
      active: Array.from(this.activeAlerts.values()),
      history: this.alertHistory.slice(-100), // 最近100条历史记录
      summary: {
        total_active: this.activeAlerts.size,
        critical: Array.from(this.activeAlerts.values()).filter(a => a.severity === 'critical').length,
        warning: Array.from(this.activeAlerts.values()).filter(a => a.severity === 'warning').length
      }
    };
  }
}
```

### 5.3 监控仪表板配置

```yaml
# Grafana缓存监控仪表板配置
apiVersion: 1

providers:
  - name: 'cache-monitoring'
    orgId: 1
    folder: 'X402 Payment System'
    type: file
    disableDeletion: false
    updateIntervalSeconds: 10
    allowUiUpdates: true
    options:
      path: /etc/grafana/provisioning/dashboards/cache

---
# Prometheus告警规则
groups:
  - name: cache.rules
    rules:
      - alert: CacheHitRateLow
        expr: redis_keyspace_hits_total / (redis_keyspace_hits_total + redis_keyspace_misses_total) * 100 < 80
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "Cache hit rate is low"
          description: "Cache hit rate is {{ $value }}% for the last 5 minutes"

      - alert: CacheMemoryUsageHigh
        expr: redis_memory_used_bytes / redis_memory_max_bytes * 100 > 80
        for: 3m
        labels:
          severity: critical
        annotations:
          summary: "Cache memory usage is high"
          description: "Cache memory usage is {{ $value }}%"

      - alert: CacheConnectionsHigh
        expr: redis_connected_clients > 100
        for: 2m
        labels:
          severity: warning
        annotations:
          summary: "Too many cache connections"
          description: "Cache has {{ $value }} active connections"

      - alert: CacheLatencyHigh
        expr: redis_ping_latency_ms > 10
        for: 1m
        labels:
          severity: warning
        annotations:
          summary: "Cache latency is high"
          description: "Cache ping latency is {{ $value }}ms"
```

---

## 6. 实施计划

### 6.1 实施阶段

#### 阶段1: 基础优化 (第1-2周)
- [ ] 升级Redis配置
- [ ] 实施基础缓存策略
- [ ] 配置多层缓存架构
- [ ] 建立监控基础

#### 阶段2: 分布式架构 (第3-4周)
- [ ] 部署Redis集群
- [ ] 配置Redis Sentinel
- [ ] 实施一致性哈希
- [ ] 建立分布式同步机制

#### 阶段3: 高级功能 (第5-6周)
- [ ] 实施缓存预热策略
- [ ] 配置智能失效机制
- [ ] 优化TTL策略
- [ ] 完善告警系统

#### 阶段4: 优化调试 (第7-8周)
- [ ] 性能调优
- [ ] 压力测试
- [ ] 故障演练
- [ ] 文档完善

### 6.2 部署脚本

```bash
#!/bin/bash
# 缓存优化部署脚本

set -e

echo "开始部署缓存优化方案..."

# 1. 备份现有配置
echo "备份现有配置..."
cp /etc/redis/redis.conf /etc/redis/redis.conf.backup.$(date +%Y%m%d_%H%M%S)

# 2. 更新Redis配置
echo "更新Redis配置..."
cp deployment/config/redis-production.conf /etc/redis/redis.conf

# 3. 重启Redis服务
echo "重启Redis服务..."
systemctl restart redis-server
systemctl enable redis-server

# 4. 验证Redis状态
echo "验证Redis状态..."
redis-cli ping

# 5. 部署缓存应用
echo "部署缓存应用..."
cd deployment
docker-compose -f docker-compose.redis-cluster.yml up -d

# 6. 初始化缓存数据
echo "初始化缓存数据..."
node scripts/cache-init.js

# 7. 启动监控
echo "启动监控服务..."
docker-compose -f docker-compose.monitoring.yml up -d

# 8. 验证部署
echo "验证部署..."
curl -f http://localhost:3000/api/cache/health || exit 1

echo "缓存优化方案部署完成！"
```

### 6.3 回滚计划

```bash
#!/bin/bash
# 缓存优化回滚脚本

set -e

echo "开始回滚缓存优化..."

# 1. 停止新服务
echo "停止缓存集群..."
docker-compose -f deployment/docker-compose.redis-cluster.yml down

# 2. 恢复Redis配置
echo "恢复Redis配置..."
cp /etc/redis/redis.conf.backup.* /etc/redis/redis.conf

# 3. 重启Redis服务
echo "重启Redis服务..."
systemctl restart redis-server

# 4. 清理缓存数据
echo "清理新缓存数据..."
redis-cli FLUSHALL

# 5. 验证回滚
echo "验证回滚..."
redis-cli ping

echo "缓存优化回滚完成！"
```

---

## 7. 性能基准测试

### 7.1 性能测试脚本

```javascript
// 缓存性能测试
class CachePerformanceTest {
  constructor(cache) {
    this.cache = cache;
    this.results = {
      read: [],
      write: [],
      delete: []
    };
  }

  // 读性能测试
  async testReadPerformance(keyCount = 1000, concurrency = 100) {
    console.log(`Starting read performance test: ${keyCount} keys, ${concurrency} concurrent`);
    
    const keys = Array.from({ length: keyCount }, (_, i) => `test:read:${i}`);
    const startTime = process.hrtime.bigint();
    
    // 预填充数据
    for (const key of keys) {
      await this.cache.set(key, `value_${key}`, { ttl: 3600 });
    }
    
    // 执行并发读取测试
    const promises = Array.from({ length: concurrency }, async () => {
      const testStart = process.hrtime.bigint();
      
      for (const key of keys) {
        await this.cache.get(key);
      }
      
      const testEnd = process.hrtime.bigint();
      return Number(testEnd - testStart) / 1000000; // 转换为毫秒
    });
    
    const durations = await Promise.all(promises);
    const endTime = process.hrtime.bigint();
    
    const totalDuration = Number(endTime - startTime) / 1000000;
    const operations = keyCount * concurrency;
    
    this.results.read = {
      totalDuration,
      operations,
      avgDuration: durations.reduce((a, b) => a + b, 0) / durations.length,
      minDuration: Math.min(...durations),
      maxDuration: Math.max(...durations),
      throughput: (operations / totalDuration * 1000).toFixed(2) // ops/sec
    };
    
    console.log('Read performance test completed:', this.results.read);
    return this.results.read;
  }

  // 写性能测试
  async testWritePerformance(keyCount = 1000, concurrency = 100) {
    console.log(`Starting write performance test: ${keyCount} keys, ${concurrency} concurrent`);
    
    const keys = Array.from({ length: keyCount }, (_, i) => `test:write:${i}`);
    const startTime = process.hrtime.bigint();
    
    const promises = Array.from({ length: concurrency }, async () => {
      const testStart = process.hrtime.bigint();
      
      for (const key of keys) {
        await this.cache.set(key, `value_${key}`, { ttl: 3600 });
      }
      
      const testEnd = process.hrtime.bigint();
      return Number(testEnd - testStart) / 1000000;
    });
    
    const durations = await Promise.all(promises);
    const endTime = process.hrtime.bigint();
    
    const totalDuration = Number(endTime - startTime) / 1000000;
    const operations = keyCount * concurrency;
    
    this.results.write = {
      totalDuration,
      operations,
      avgDuration: durations.reduce((a, b) => a + b, 0) / durations.length,
      minDuration: Math.min(...durations),
      maxDuration: Math.max(...durations),
      throughput: (operations / totalDuration * 1000).toFixed(2)
    };
    
    console.log('Write performance test completed:', this.results.write);
    return this.results.write;
  }

  // 删除性能测试
  async testDeletePerformance(keyCount = 1000, concurrency = 100) {
    console.log(`Starting delete performance test: ${keyCount} keys, ${concurrency} concurrent`);
    
    const keys = Array.from({ length: keyCount }, (_, i) => `test:delete:${i}`);
    
    // 预填充数据
    for (const key of keys) {
      await this.cache.set(key, `value_${key}`, { ttl: 3600 });
    }
    
    const startTime = process.hrtime.bigint();
    
    const promises = Array.from({ length: concurrency }, async () => {
      const testStart = process.hrtime.bigint();
      
      for (const key of keys) {
        await this.cache.delete(key);
      }
      
      const testEnd = process.hrtime.bigint();
      return Number(testEnd - testStart) / 1000000;
    });
    
    const durations = await Promise.all(promises);
    const endTime = process.hrtime.bigint();
    
    const totalDuration = Number(endTime - startTime) / 1000000;
    const operations = keyCount * concurrency;
    
    this.results.delete = {
      totalDuration,
      operations,
      avgDuration: durations.reduce((a, b) => a + b, 0) / durations.length,
      minDuration: Math.min(...durations),
      maxDuration: Math.max(...durations),
      throughput: (operations / totalDuration * 1000).toFixed(2)
    };
    
    console.log('Delete performance test completed:', this.results.delete);
    return this.results.delete;
  }

  // 运行完整测试套件
  async runFullTestSuite() {
    console.log('Starting full cache performance test suite...');
    
    // 清理测试数据
    await this.cleanup();
    
    // 运行各项测试
    const readResults = await this.testReadPerformance();
    const writeResults = await this.testWritePerformance();
    const deleteResults = await this.testDeletePerformance();
    
    // 清理测试数据
    await this.cleanup();
    
    const summary = {
      timestamp: new Date().toISOString(),
      read: readResults,
      write: writeResults,
      delete: deleteResults,
      overall: {
        totalOperations: readResults.operations + writeResults.operations + deleteResults.operations,
        avgThroughput: (
          parseFloat(readResults.throughput) + 
          parseFloat(writeResults.throughput) + 
          parseFloat(deleteResults.throughput)
        ) / 3
      }
    };
    
    console.log('Performance test suite completed:', summary);
    return summary;
  }

  // 清理测试数据
  async cleanup() {
    const patterns = ['test:read:*', 'test:write:*', 'test:delete:*'];
    
    for (const pattern of patterns) {
      const keys = await this.cache.keys(pattern);
      if (keys.length > 0) {
        await this.cache.delete(...keys);
      }
    }
  }

  // 生成测试报告
  generateReport() {
    return {
      testSuite: 'Cache Performance Test',
      timestamp: new Date().toISOString(),
      results: this.results,
      recommendations: this.generateRecommendations()
    };
  }

  // 生成优化建议
  generateRecommendations() {
    const recommendations = [];
    
    if (this.results.read.throughput < 10000) {
      recommendations.push({
        type: 'performance',
        message: 'Read throughput is below 10K ops/sec, consider optimizing cache configuration',
        priority: 'high'
      });
    }
    
    if (this.results.write.throughput < 5000) {
      recommendations.push({
        type: 'performance',
        message: 'Write throughput is below 5K ops/sec, consider using write-behind strategy',
        priority: 'medium'
      });
    }
    
    if (this.results.read.avgDuration > 10) {
      recommendations.push({
        type: 'latency',
        message: 'Average read latency is high, consider implementing local caching',
        priority: 'high'
      });
    }
    
    return recommendations;
  }
}
```

### 7.2 压力测试配置

```yaml
# 压力测试配置
load_test_config:
  scenarios:
    read_heavy:
      weight: 70
      operations:
        - type: GET
          weight: 90
        - type: SET
          weight: 10
    
    write_heavy:
      weight: 20
      operations:
        - type: GET
          weight: 30
        - type: SET
          weight: 70
    
    mixed:
      weight: 10
      operations:
        - type: GET
          weight: 50
        - type: SET
          weight: 30
        - type: DEL
          weight: 20
  
  ramping:
    initial_users: 10
    target_users: 1000
    ramp_up_time: 300s  # 5分钟
  
  duration: 1800s  # 30分钟
  
  key_patterns:
    - pattern: "user:profile:{userId}"
      ttl: 3600
    - pattern: "payment:config:{network}"
      ttl: 7200
    - pattern: "exchange:rates:{base}"
      ttl: 300
    - pattern: "transaction:{txId}"
      ttl: 86400
```

---

## 8. 最佳实践

### 8.1 缓存设计原则

1. **数据一致性优先**: 确保缓存数据与源数据的一致性
2. **性能优化**: 合理设置TTL，避免频繁更新
3. **内存管理**: 监控内存使用，及时清理过期数据
4. **容错设计**: 缓存失效时不影响核心业务逻辑
5. **监控告警**: 建立完善的监控和告警机制

### 8.2 使用建议

#### 8.2.1 键设计
```javascript
// 好的键设计实践
const GOOD_KEYS = {
  // 使用命名空间
  USER_PROFILE: 'user:profile:{userId}',
  PAYMENT_DATA: 'payment:data:{paymentId}',
  
  // 包含版本信息
  CONFIG_V1: 'config:v1:system',
  CONFIG_V2: 'config:v2:system',
  
  // 使用哈希避免键冲突
  SESSION_HASH: 'session:{hash(sessionId)}',
  
  // 包含时间维度
  DAILY_STATS: 'stats:daily:{YYYY-MM-DD}',
  HOURLY_METRICS: 'metrics:hourly:{YYYY-MM-DD-HH}'
};

// 避免的键设计
const BAD_KEYS = {
  // 过于通用
  TOO_GENERIC: 'data',
  
  // 缺少分隔符
  NO_SEPARATORS: 'userprofile123',
  
  // 包含敏感信息
  SENSITIVE: 'user:password:user123'
};
```

#### 8.2.2 TTL设置
```javascript
// TTL设置最佳实践
const TTL_GUIDELINES = {
  // 高频访问数据
  HIGH_FREQUENCY: {
    ttl: 3600, // 1小时
    strategy: 'extend_on_access'
  },
  
  // 配置数据
  CONFIG_DATA: {
    ttl: 1800, // 30分钟
    strategy: 'event_based_invalidation'
  },
  
  // 临时数据
  TEMPORARY_DATA: {
    ttl: 300, // 5分钟
    strategy: 'fixed_ttl'
  },
  
  // 会话数据
  SESSION_DATA: {
    ttl: 3600, // 1小时
    strategy: 'sliding_window'
  },
  
  // 静态数据
  STATIC_DATA: {
    ttl: 86400, // 24小时
    strategy: 'manual_invalidation'
  }
};
```

### 8.3 性能优化技巧

```javascript
// 批量操作优化
class BatchCacheOperations {
  constructor(cache) {
    this.cache = cache;
    this.batchSize = 100;
    this.pendingOperations = [];
  }

  // 批量设置
  async batchSet(operations) {
    const batches = this.chunk(operations, this.batchSize);
    const results = [];

    for (const batch of batches) {
      const batchResults = await Promise.all(
        batch.map(op => this.cache.set(op.key, op.value, op.options))
      );
      results.push(...batchResults);
    }

    return results;
  }

  // 批量获取
  async batchGet(keys) {
    const batches = this.chunk(keys, this.batchSize);
    const results = [];

    for (const batch of batches) {
      const batchResults = await Promise.all(
        batch.map(key => this.cache.get(key))
      );
      results.push(...batchResults);
    }

    return results;
  }

  // 数组分块
  chunk(array, size) {
    const chunks = [];
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }
    return chunks;
  }
}

// 连接池优化
class OptimizedCacheConnection {
  constructor(options) {
    this.pool = new Pool({
      host: options.host,
      port: options.port,
      password: options.password,
      min: options.minConnections || 5,
      max: options.maxConnections || 20,
      acquireTimeoutMillis: 30000,
      createTimeoutMillis: 30000,
      destroyTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
      reapIntervalMillis: 1000,
      createRetryIntervalMillis: 200
    });
  }

  async getConnection() {
    return await this.pool.acquire();
  }

  async releaseConnection(client) {
    await this.pool.release(client);
  }

  async withConnection(operation) {
    const client = await this.getConnection();
    try {
      return await operation(client);
    } finally {
      await this.releaseConnection(client);
    }
  }
}
```

### 8.4 故障处理

```javascript
// 缓存故障处理
class CacheFailureHandler {
  constructor(cache, fallbackStore) {
    this.cache = cache;
    this.fallbackStore = fallbackStore;
    this.circuitBreaker = new CircuitBreaker();
    this.retryPolicy = new RetryPolicy();
  }

  // 带故障处理的GET操作
  async getWithFallback(key) {
    try {
      // 检查熔断器状态
      if (this.circuitBreaker.isOpen()) {
        console.log('Circuit breaker is open, using fallback');
        return await this.fallbackStore.get(key);
      }

      // 尝试从缓存获取
      const value = await this.retryPolicy.execute(async () => {
        return await this.cache.get(key);
      });

      // 记录成功
      this.circuitBreaker.recordSuccess();
      return value;

    } catch (error) {
      // 记录失败
      this.circuitBreaker.recordFailure();
      
      // 使用备用存储
      console.warn(`Cache GET failed, using fallback: ${error.message}`);
      return await this.fallbackStore.get(key);
    }
  }

  // 带故障处理的SET操作
  async setWithFallback(key, value, options = {}) {
    try {
      if (this.circuitBreaker.isOpen()) {
        console.log('Circuit breaker is open, skipping cache write');
        return;
      }

      await this.retryPolicy.execute(async () => {
        return await this.cache.set(key, value, options);
      });

      this.circuitBreaker.recordSuccess();

    } catch (error) {
      this.circuitBreaker.recordFailure();
      console.warn(`Cache SET failed: ${error.message}`);
      // 不影响主业务逻辑
    }
  }
}

// 熔断器实现
class CircuitBreaker {
  constructor(options = {}) {
    this.failureThreshold = options.failureThreshold || 5;
    this.timeout = options.timeout || 60000; // 1分钟
    this.failureCount = 0;
    this.lastFailureTime = null;
    this.state = 'CLOSED'; // CLOSED, OPEN, HALF_OPEN
  }

  recordSuccess() {
    this.failureCount = 0;
    this.state = 'CLOSED';
  }

  recordFailure() {
    this.failureCount++;
    this.lastFailureTime = Date.now();

    if (this.failureCount >= this.failureThreshold) {
      this.state = 'OPEN';
    }
  }

  isOpen() {
    if (this.state === 'OPEN') {
      if (Date.now() - this.lastFailureTime > this.timeout) {
        this.state = 'HALF_OPEN';
        return false;
      }
      return true;
    }
    return false;
  }
}

// 重试策略实现
class RetryPolicy {
  constructor(options = {}) {
    this.maxRetries = options.maxRetries || 3;
    this.baseDelay = options.baseDelay || 1000;
    this.maxDelay = options.maxDelay || 10000;
  }

  async execute(operation) {
    let lastError;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error;

        if (attempt === this.maxRetries) {
          throw error;
        }

        // 指数退避
        const delay = Math.min(
          this.baseDelay * Math.pow(2, attempt),
          this.maxDelay
        );

        await this.sleep(delay);
      }
    }

    throw lastError;
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
```

---

## 总结

本缓存策略优化方案为X402支付系统提供了完整的缓存优化解决方案，包括：

1. **Redis配置优化**: 提升性能和稳定性
2. **多层缓存架构**: 实现高效的缓存层次结构
3. **智能预热和失效**: 确保缓存数据的及时性和准确性
4. **分布式缓存**: 支持高可用和水平扩展
5. **完善的监控告警**: 实时监控缓存状态和性能
6. **性能基准测试**: 确保优化效果
7. **最佳实践指导**: 提供实用的优化建议

通过实施此方案，系统将获得显著的性能提升和更好的用户体验。

---

**文档版本**: 1.0  
**创建时间**: 2025-10-28 19:34:40  
**状态**: 待实施 ✅