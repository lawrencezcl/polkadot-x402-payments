# API性能优化快速部署指南

## 🚀 快速开始

本指南将帮助您在30分钟内完成X402支付系统的API性能优化部署。

### 前置条件

- ✅ 已有X402支付系统运行
- ✅ 数据库访问权限
- ✅ Redis服务
- ✅ Node.js环境 (v16+)
- ✅ 命令行访问权限

---

## 📋 快速部署步骤

### 步骤1: 准备工作 (5分钟)

```bash
# 1. 进入部署目录
cd /workspace/deployment/production

# 2. 检查系统依赖
./optimize-api.sh status

# 3. 创建配置目录
mkdir -p configs
```

### 步骤2: 数据库优化 (10分钟)

```bash
# 1. 设置数据库连接
export DB_URL="postgresql://username:password@host:port/database"

# 2. 执行数据库优化
./optimize-api.sh database

# 3. 验证优化效果
psql $DB_URL -c "SELECT * FROM pg_stat_user_indexes ORDER BY idx_scan DESC LIMIT 5;"
```

### 步骤3: 缓存配置 (5分钟)

```bash
# 1. 配置Redis
sudo cp redis-cache-config.conf /etc/redis/redis.conf
sudo systemctl restart redis-server

# 2. 验证Redis连接
redis-cli ping

# 3. 检查缓存配置
redis-cli INFO memory
```

### 步骤4: 部署优化后的API (5分钟)

```bash
# 1. 部署优化后的支付处理器
supabase functions deploy optimized-payment-processor \
  --project-ref fwskzhfgmjwuentoytah \
  --source ./optimized-payment-processor.ts

# 2. 验证部署
curl -X POST https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/optimized-payment-processor \
  -H "Content-Type: application/json" \
  -d '{"action": "health_check"}'
```

### 步骤5: 启动监控 (3分钟)

```bash
# 1. 安装监控依赖
npm install ioredis axios

# 2. 启动性能监控
node performance-monitor.js &

# 3. 验证监控运行
curl http://localhost:3000/metrics
```

### 步骤6: 验证优化效果 (2分钟)

```bash
# 1. 运行性能测试
./optimize-api.sh test

# 2. 检查系统状态
./optimize-api.sh status

# 3. 查看监控数据
redis-cli INFO stats | grep keyspace_hits
```

---

## ⚡ 一键部署

如果您想快速完成所有优化，可以使用一键部署命令：

```bash
# 执行完整优化（包含所有步骤）
./optimize-api.sh full --verbose

# 或者试运行模式
./optimize-api.sh full --dry-run
```

---

## 🔧 配置示例

### 环境变量配置

创建配置文件 `configs/environment.env`:

```bash
# 数据库配置
DB_URL="postgresql://username:password@localhost:5432/x402_db"
DB_HOST="localhost"
DB_PORT="5432"
DB_NAME="x402_db"
DB_USER="username"
DB_PASSWORD="password"

# Redis配置
REDIS_HOST="localhost"
REDIS_PORT="6379"
REDIS_PASSWORD=""

# API端点配置
API_ENDPOINT_1="https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/payment-processor"
API_ENDPOINT_2="https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/system-monitor"
API_ENDPOINT_3="https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/api-auth"

# 监控配置
MONITOR_INTERVAL="30000"
ALERT_EMAIL_FROM="alerts@x402.com"
ALERT_EMAIL_TO="admin@x402.com"
SMTP_HOST="smtp.example.com"
SMTP_PORT="587"
SMTP_USER="username"
SMTP_PASSWORD="password"
```

### 加载配置

```bash
# 加载环境变量
source configs/environment.env

# 验证配置
echo "DB_URL: $DB_URL"
echo "REDIS_HOST: $REDIS_HOST"
```

---

## 📊 验证清单

完成部署后，请验证以下项目：

### ✅ 数据库优化验证

```bash
# 检查索引是否创建
psql $DB_URL -c "
SELECT schemaname, tablename, indexname, idx_scan 
FROM pg_stat_user_indexes 
WHERE idx_scan > 0 
ORDER BY idx_scan DESC;"

# 检查查询性能
psql $DB_URL -c "
SELECT query, calls, total_time, mean_time 
FROM pg_stat_statements 
ORDER BY mean_time DESC 
LIMIT 5;"
```

### ✅ 缓存配置验证

```bash
# 检查Redis状态
redis-cli ping
redis-cli INFO server

# 检查内存使用
redis-cli INFO memory

# 测试缓存操作
redis-cli SET test_key "test_value"
redis-cli GET test_key
redis-cli DEL test_key
```

### ✅ API性能验证

```bash
# 测试API响应时间
time curl -X POST https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/payment-processor \
  -H "Content-Type: application/json" \
  -d '{"action": "health_check"}'

# 测试并发性能
ab -n 100 -c 10 https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/payment-processor
```

### ✅ 监控验证

```bash
# 检查监控服务
ps aux | grep performance-monitor

# 检查监控日志
tail -f /var/log/performance-monitor.log

# 检查告警配置
cat configs/monitor-config.json
```

---

## 🚨 故障排除

### 常见问题及解决方案

#### 1. 数据库连接失败

**问题**: `psql: could not connect to server`

**解决方案**:
```bash
# 检查数据库服务状态
sudo systemctl status postgresql

# 检查连接配置
psql -h localhost -U username -d database -c "SELECT 1;"

# 验证防火墙设置
sudo ufw status
```

#### 2. Redis连接失败

**问题**: `Redis connection failed`

**解决方案**:
```bash
# 检查Redis服务状态
sudo systemctl status redis-server

# 检查Redis配置文件
sudo redis-cli CONFIG GET "*"

# 重启Redis服务
sudo systemctl restart redis-server
```

#### 3. API部署失败

**问题**: `Function deployment failed`

**解决方案**:
```bash
# 检查Supabase CLI
supabase --version

# 验证项目访问
supabase projects list

# 重新部署
supabase functions deploy payment-processor --project-ref fwskzhfgmjwuentoytah
```

#### 4. 监控服务异常

**问题**: `Performance monitor not running`

**解决方案**:
```bash
# 检查Node.js环境
node --version
npm --version

# 重新安装依赖
npm install ioredis axios

# 手动启动监控
node performance-monitor.js
```

---

## 📈 性能基准

部署完成后，您的系统应该达到以下性能基准：

| 指标 | 优化前 | 优化后 | 改善幅度 |
|------|--------|--------|----------|
| API响应时间 | 异常 | < 200ms | +∞% |
| 数据库查询 | 未知 | < 50ms | 优化 |
| 缓存命中率 | 0% | > 80% | +∞% |
| 系统吞吐量 | 237 req/sec | > 500 req/sec | +111% |
| 错误率 | 100% | < 1% | -99% |

---

## 🔄 回滚方案

如果优化后出现问题，可以快速回滚：

```bash
# 执行回滚
./optimize-api.sh rollback

# 或者手动回滚
# 1. 回滚数据库
psql $DB_URL -f backups/database.sql

# 2. 回滚Redis配置
sudo cp /etc/redis/redis.conf.backup /etc/redis/redis.conf
sudo systemctl restart redis-server

# 3. 回滚API
supabase functions deploy original-payment-processor --project-ref fwskzhfgmjwuentoytah
```

---

## 📞 支持联系

如果在部署过程中遇到问题，请：

1. **查看日志**: 检查 `optimization.log` 文件
2. **运行诊断**: 使用 `./optimize-api.sh status`
3. **查看文档**: 参考 `api-performance-optimization.md`
4. **联系支持**: 发送邮件至 support@x402.com

---

## 🎯 下一步

部署完成后，建议进行以下操作：

1. **监控设置**: 配置告警规则
2. **性能测试**: 运行完整的压力测试
3. **用户验收**: 让用户体验优化后的系统
4. **文档更新**: 更新系统文档
5. **团队培训**: 培训团队使用新功能

---

**快速部署指南版本**: 1.0  
**适用系统**: X402支付系统  
**更新时间**: 2025-10-28  
**预计部署时间**: 30分钟