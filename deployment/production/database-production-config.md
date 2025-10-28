# X402支付系统生产环境数据库配置文档

## 文档信息
- **项目名称**: X402支付系统
- **文档版本**: v1.0
- **创建日期**: 2025-10-28
- **最后更新**: 2025-10-28
- **维护人员**: 数据库管理员

## 目录
1. [概述](#概述)
2. [数据库架构](#数据库架构)
3. [表结构](#表结构)
4. [索引优化](#索引优化)
5. [安全策略](#安全策略)
6. [备份策略](#备份策略)
7. [恢复流程](#恢复流程)
8. [性能监控](#性能监控)
9. [维护指南](#维护指南)
10. [故障排除](#故障排除)

## 概述

X402支付系统是一个基于Supabase的跨链支付解决方案，采用PostgreSQL作为主数据库。本文档详细说明了生产环境的数据库配置、安全策略、备份恢复流程和性能优化方案。

### 系统要求
- PostgreSQL 15+
- Supabase项目
- 最小存储空间: 100GB
- 内存要求: 8GB+
- 网络带宽: 100Mbps+

### 环境信息
- **Supabase URL**: https://fwskzhfgmjwuentoytah.supabase.co
- **数据库版本**: PostgreSQL 15
- **连接池**: PgBouncer
- **SSL**: 启用
- **时区**: UTC

## 数据库架构

### 核心表结构
```sql
-- 用户档案表
CREATE TABLE profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id),
    full_name TEXT,
    role TEXT DEFAULT 'developer' CHECK (role IN ('admin', 'developer', 'operator', 'auditor')),
    avatar_url TEXT,
    organization TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 交易记录表
CREATE TABLE transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id TEXT UNIQUE NOT NULL,
    user_id UUID NOT NULL,
    amount DECIMAL(20, 6) NOT NULL,
    asset_type TEXT NOT NULL,
    network TEXT NOT NULL,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'refunded')),
    blockchain_hash TEXT,
    facilitator_url TEXT,
    payment_payload JSONB,
    signature TEXT,
    verified BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- API密钥表
CREATE TABLE api_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    key_name TEXT NOT NULL,
    api_key TEXT UNIQUE NOT NULL,
    permissions JSONB,
    last_used TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE,
    revoked BOOLEAN DEFAULT false
);

-- 区块链网络表
CREATE TABLE blockchain_networks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    network_name TEXT UNIQUE NOT NULL,
    chain_id TEXT NOT NULL,
    network_type TEXT CHECK (network_type IN ('EVM', 'SVM', 'Polkadot')),
    rpc_endpoint TEXT,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'maintenance')),
    block_height BIGINT,
    latency_ms INTEGER,
    last_checked TIMESTAMP WITH TIME ZONE,
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 审计日志表
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID,
    action_type TEXT NOT NULL,
    resource_type TEXT,
    resource_id UUID,
    changes JSONB,
    ip_address TEXT,
    user_agent TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 系统指标表
CREATE TABLE system_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    metric_type TEXT NOT NULL,
    metric_value DECIMAL,
    metadata JSONB,
    recorded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 备份元数据表
CREATE TABLE backup_metadata (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    backup_type TEXT NOT NULL CHECK (backup_type IN ('full', 'incremental', 'differential')),
    backup_location TEXT NOT NULL,
    backup_size BIGINT,
    table_count INTEGER,
    record_count BIGINT,
    checksum TEXT,
    status TEXT DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'failed')),
    started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE,
    error_message TEXT,
    metadata JSONB
);

-- 恢复日志表
CREATE TABLE recovery_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    backup_id UUID REFERENCES backup_metadata(id),
    recovery_type TEXT NOT NULL CHECK (recovery_type IN ('full', 'partial', 'table')),
    target_tables TEXT[],
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'failed')),
    started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE,
    records_restored BIGINT,
    error_message TEXT,
    operator_id UUID REFERENCES auth.users(id)
);
```

## 索引优化

### 性能优化索引
```sql
-- 交易表索引
CREATE INDEX idx_transactions_user_id ON transactions(user_id);
CREATE INDEX idx_transactions_status ON transactions(status);
CREATE INDEX idx_transactions_created_at ON transactions(created_at DESC);
CREATE INDEX idx_transactions_user_status ON transactions(user_id, status);
CREATE INDEX idx_transactions_network ON transactions(network);
CREATE INDEX idx_transactions_blockchain_hash ON transactions(blockchain_hash);
CREATE INDEX idx_transactions_payment_payload ON transactions USING GIN (payment_payload);

-- 用户资料表索引
CREATE INDEX idx_profiles_role ON profiles(role);
CREATE INDEX idx_profiles_created_at ON profiles(created_at DESC);
CREATE INDEX idx_profiles_organization ON profiles(organization);

-- API密钥表索引
CREATE INDEX idx_api_keys_user_id ON api_keys(user_id);
CREATE INDEX idx_api_keys_expires_at ON api_keys(expires_at);
CREATE INDEX idx_api_keys_revoked ON api_keys(revoked);
CREATE INDEX idx_api_keys_last_used ON api_keys(last_used);

-- 审计日志表索引
CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_action_type ON audit_logs(action_type);
CREATE INDEX idx_audit_logs_changes ON audit_logs USING GIN (changes);

-- 区块链网络表索引
CREATE INDEX idx_blockchain_networks_network_name ON blockchain_networks(network_name);
CREATE INDEX idx_blockchain_networks_chain_id ON blockchain_networks(chain_id);
CREATE INDEX idx_blockchain_networks_status ON blockchain_networks(status);
CREATE INDEX idx_blockchain_networks_metadata ON blockchain_networks USING GIN (metadata);

-- 系统指标表索引
CREATE INDEX idx_system_metrics_metric_type ON system_metrics(metric_type);
CREATE INDEX idx_system_metrics_recorded_at ON system_metrics(recorded_at DESC);

-- 部分索引
CREATE INDEX idx_transactions_active ON transactions(user_id, created_at DESC) 
WHERE status IN ('pending', 'processing');
CREATE INDEX idx_blockchain_networks_active ON blockchain_networks(network_name, status) 
WHERE status = 'active';
CREATE INDEX idx_api_keys_active ON api_keys(user_id, created_at DESC) 
WHERE revoked = false;
```

### 复合索引
```sql
-- 复合索引优化
CREATE INDEX idx_transactions_user_created ON transactions(user_id, created_at DESC);
CREATE INDEX idx_audit_logs_user_action ON audit_logs(user_id, action_type, created_at DESC);
CREATE INDEX idx_api_keys_user_active ON api_keys(user_id, revoked, expires_at);
```

## 安全策略

### 行级安全策略 (RLS)
```sql
-- 启用RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE monitoring_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE blockchain_networks ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE backup_metadata ENABLE ROW LEVEL SECURITY;
ALTER TABLE recovery_log ENABLE ROW LEVEL SECURITY;

-- 用户资料策略
CREATE POLICY "用户可查看自己的资料" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "用户可更新自己的资料" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "用户可插入自己的资料" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "管理员可查看所有资料" ON profiles FOR SELECT USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'auditor'))
);

-- 交易策略
CREATE POLICY "用户可查看自己的交易" ON transactions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "用户可创建交易" ON transactions FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "管理员可查看所有交易" ON transactions FOR SELECT USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'auditor'))
);

-- API密钥策略
CREATE POLICY "用户可查看自己的API密钥" ON api_keys FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "用户可管理自己的API密钥" ON api_keys FOR ALL USING (auth.uid() = user_id);

-- 审计日志策略
CREATE POLICY "用户可查看自己的审计日志" ON audit_logs FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "管理员可查看所有审计日志" ON audit_logs FOR SELECT USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'auditor'))
);
```

### 数据加密
```sql
-- 启用加密扩展
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 加密函数
CREATE OR REPLACE FUNCTION encrypt_sensitive_data(data TEXT)
RETURNS TEXT AS $$
BEGIN
  RETURN encode(encrypt(data::bytea, 'encryption_key', 'aes'), 'base64');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 解密函数
CREATE OR REPLACE FUNCTION decrypt_sensitive_data(encrypted_data TEXT)
RETURNS TEXT AS $$
BEGIN
  RETURN convert_from(decrypt(decode(encrypted_data, 'base64'), 'encryption_key', 'aes'), 'UTF8');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 数据脱敏函数
CREATE OR REPLACE FUNCTION mask_sensitive_data(data TEXT, mask_char TEXT DEFAULT '*')
RETURNS TEXT AS $$
BEGIN
  CASE
    WHEN data ~ '^[0-9]{4}-[0-9]{4}-[0-9]{4}-[0-9]{4}$' THEN
      RETURN '****-****-****-' || right(data, 4);
    WHEN data ~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$' THEN
      RETURN substr(data, 1, 2) || repeat(mask_char, length(data) - 6) || substr(data, -4);
    ELSE
      RETURN repeat(mask_char, 4) || right(data, 4);
  END CASE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

### 安全视图
```sql
-- 脱敏用户资料视图
CREATE OR REPLACE VIEW profiles_secure AS
SELECT 
  id,
  full_name,
  role,
  mask_sensitive_data(organization) as organization_masked,
  avatar_url,
  created_at,
  updated_at
FROM profiles;

-- 脱敏API密钥视图
CREATE OR REPLACE VIEW api_keys_secure AS
SELECT 
  id,
  user_id,
  key_name,
  mask_sensitive_data(api_key) as api_key_masked,
  permissions,
  last_used,
  CASE 
    WHEN expires_at IS NOT NULL AND expires_at < NOW() THEN true
    ELSE false
  END as expired,
  revoked,
  created_at
FROM api_keys;
```

### 审计日志
```sql
-- 审计日志触发器
CREATE OR REPLACE FUNCTION log_data_changes()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    INSERT INTO audit_logs (user_id, action_type, resource_type, resource_id, changes, created_at)
    VALUES (COALESCE(current_setting('app.current_user_id', true), auth.uid()), 
            'DELETE', 
            TG_TABLE_NAME, 
            OLD.id,
            jsonb_build_object('old_data', to_jsonb(OLD)),
            NOW());
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' THEN
    INSERT INTO audit_logs (user_id, action_type, resource_type, resource_id, changes, created_at)
    VALUES (COALESCE(current_setting('app.current_user_id', true), auth.uid()), 
            'UPDATE', 
            TG_TABLE_NAME, 
            NEW.id,
            jsonb_build_object('old_data', to_jsonb(OLD), 'new_data', to_jsonb(NEW)),
            NOW());
    RETURN NEW;
  ELSIF TG_OP = 'INSERT' THEN
    INSERT INTO audit_logs (user_id, action_type, resource_type, resource_id, changes, created_at)
    VALUES (COALESCE(current_setting('app.current_user_id', true), auth.uid()), 
            'INSERT', 
            TG_TABLE_NAME, 
            NEW.id,
            jsonb_build_object('new_data', to_jsonb(NEW)),
            NOW());
    RETURN NEW;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 创建触发器
DROP TRIGGER IF EXISTS audit_transactions_changes ON transactions;
CREATE TRIGGER audit_transactions_changes
  AFTER INSERT OR UPDATE OR DELETE ON transactions
  FOR EACH ROW EXECUTE FUNCTION log_data_changes();

DROP TRIGGER IF EXISTS audit_profiles_changes ON profiles;
CREATE TRIGGER audit_profiles_changes
  AFTER INSERT OR UPDATE OR DELETE ON profiles
  FOR EACH ROW EXECUTE FUNCTION log_data_changes();

DROP TRIGGER IF EXISTS audit_api_keys_changes ON api_keys;
CREATE TRIGGER audit_api_keys_changes
  AFTER INSERT OR UPDATE OR DELETE ON api_keys
  FOR EACH ROW EXECUTE FUNCTION log_data_changes();
```

## 备份策略

### 备份类型
1. **完整备份**: 包含所有表数据和结构
2. **增量备份**: 仅备份变更的数据
3. **差异备份**: 备份自上次完整备份以来的变更

### 备份频率
- **日常备份**: 每天凌晨2点执行
- **完整备份**: 每周日凌晨3点执行
- **保留期限**: 30天
- **云存储**: 支持AWS S3、阿里云OSS

### 备份脚本
```bash
#!/bin/bash
# 位置: deployment/scripts/backup-db.sh

# 执行备份
./backup-db.sh --full

# 上传到云存储
./backup-db.sh --full --upload

# 清理旧备份
./backup-db.sh --cleanup
```

### 备份验证
```sql
-- 备份完整性检查
CREATE OR REPLACE FUNCTION perform_backup_integrity_check()
RETURNS TABLE(
    backup_id UUID,
    table_name TEXT,
    expected_records BIGINT,
    actual_records BIGINT,
    integrity_status TEXT
) AS $$
DECLARE
    backup_record RECORD;
    table_record RECORD;
    table_counts JSONB;
    expected_count BIGINT;
    actual_count BIGINT;
BEGIN
    -- 检查最近的备份
    FOR backup_record IN 
        SELECT * FROM backup_metadata 
        WHERE status = 'completed' 
          AND started_at >= NOW() - INTERVAL '24 hours'
        ORDER BY started_at DESC
        LIMIT 10
    LOOP
        table_counts := backup_record.metadata->>'table_counts';
        
        -- 遍历所有表进行验证
        FOR table_record IN 
            SELECT table_name 
            FROM information_schema.tables 
            WHERE table_schema = 'public' 
              AND table_type = 'BASE TABLE'
        LOOP
            -- 获取实际记录数
            EXECUTE format('SELECT COUNT(*) FROM %I', table_record.table_name) INTO actual_count;
            
            -- 获取期望记录数（从备份元数据）
            expected_count := (table_counts->>table_record.table_name)::BIGINT;
            
            -- 判断完整性状态
            IF expected_count = actual_count THEN
                integrity_status := 'PASS';
            ELSE
                integrity_status := 'FAIL';
            END IF;
            
            backup_id := backup_record.id;
            table_name := table_record.table_name;
            expected_records := COALESCE(expected_count, 0);
            actual_records := actual_count;
            
            RETURN NEXT;
        END LOOP;
    END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

### 定时任务设置
```bash
# 设置crontab
./schedule-backup.sh --setup

# 验证设置
./schedule-backup.sh --verify

# 清理旧日志
./schedule-backup.sh --cleanup
```

## 恢复流程

### 恢复类型
1. **完整恢复**: 恢复所有数据和结构
2. **部分恢复**: 恢复指定表的数据
3. **时间点恢复**: 恢复到指定时间点

### 恢复步骤
```bash
# 验证备份文件
./restore-db.sh backup.tar.gz --verify

# 完整恢复
./restore-db.sh backup.tar.gz --full

# 部分恢复（指定表）
./restore-db.sh backup.sql --tables profiles,transactions

# 仅恢复数据
./restore-db.sh backup.tar.gz --data-only
```

### 恢复验证
```sql
-- 恢复验证查询
SELECT 
    schemaname,
    tablename,
    n_tup_ins as inserts,
    n_tup_upd as updates,
    n_tup_del as deletes
FROM pg_stat_user_tables 
WHERE schemaname = 'public'
ORDER BY tablename;
```

### 恢复统计视图
```sql
CREATE OR REPLACE VIEW recovery_statistics AS
SELECT 
    DATE(started_at) as recovery_date,
    recovery_type,
    COUNT(*) as recovery_count,
    SUM(records_restored) as total_records_restored,
    AVG(EXTRACT(EPOCH FROM (completed_at - started_at))) as avg_duration_seconds,
    COUNT(CASE WHEN status = 'completed' THEN 1 END) as successful_recoveries,
    COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed_recoveries
FROM recovery_log
WHERE started_at >= NOW() - INTERVAL '30 days'
GROUP BY DATE(started_at), recovery_type
ORDER BY recovery_date DESC, recovery_type;
```

## 性能监控

### 关键指标
```sql
-- 慢查询监控
SELECT 
    query,
    calls,
    total_time,
    mean_time,
    rows
FROM pg_stat_statements 
ORDER BY mean_time DESC 
LIMIT 10;

-- 索引使用情况
SELECT 
    schemaname,
    tablename,
    indexname,
    idx_tup_read,
    idx_tup_fetch
FROM pg_stat_user_indexes 
ORDER BY idx_tup_read DESC;

-- 表大小统计
SELECT 
    schemaname,
    tablename,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size
FROM pg_tables 
WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;

-- 连接数监控
SELECT 
    count(*) as total_connections,
    count(*) FILTER (WHERE state = 'active') as active_connections,
    count(*) FILTER (WHERE state = 'idle') as idle_connections
FROM pg_stat_activity;
```

### 监控视图
```sql
-- 备份统计视图
CREATE OR REPLACE VIEW backup_statistics AS
SELECT 
    DATE(started_at) as backup_date,
    backup_type,
    COUNT(*) as backup_count,
    AVG(backup_size) as avg_backup_size,
    SUM(backup_size) as total_backup_size,
    AVG(EXTRACT(EPOCH FROM (completed_at - started_at))) as avg_duration_seconds,
    COUNT(CASE WHEN status = 'completed' THEN 1 END) as successful_backups,
    COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed_backups
FROM backup_metadata
WHERE started_at >= NOW() - INTERVAL '30 days'
GROUP BY DATE(started_at), backup_type
ORDER BY backup_date DESC, backup_type;
```

### 性能优化建议
1. **定期分析表统计信息**
   ```sql
   ANALYZE;
   ```

2. **重建索引**
   ```sql
   REINDEX INDEX index_name;
   ```

3. **清理过期数据**
   ```sql
   SELECT cleanup_old_data();
   ```

4. **监控连接池使用**
   ```sql
   SELECT * FROM pg_stat_activity WHERE state = 'active';
   ```

## 维护指南

### 日常维护任务
1. **每日检查**
   - 备份状态
   - 错误日志
   - 连接数
   - 磁盘空间

2. **每周维护**
   - 索引重建
   - 统计信息更新
   - 性能分析
   - 安全审计

3. **每月维护**
   - 完整备份测试
   - 灾难恢复演练
   - 容量规划
   - 性能调优

### 数据保留策略
```sql
-- 数据清理函数
CREATE OR REPLACE FUNCTION cleanup_old_data()
RETURNS void AS $$
BEGIN
  -- 删除90天前的审计日志
  DELETE FROM audit_logs WHERE created_at < NOW() - INTERVAL '90 days';
  
  -- 删除过期的API密钥
  DELETE FROM api_keys WHERE expires_at < NOW() - INTERVAL '30 days';
  
  -- 删除已完成的旧交易记录（保留2年）
  DELETE FROM transactions 
  WHERE status IN ('completed', 'failed', 'refunded') 
    AND created_at < NOW() - INTERVAL '2 years';
  
  -- 删除90天前的系统指标
  DELETE FROM system_metrics WHERE recorded_at < NOW() - INTERVAL '90 days';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

### 自动清理任务
```sql
-- 设置定时清理（每周执行）
SELECT cron.schedule('cleanup-old-data', '0 2 * * 0', 'SELECT cleanup_old_data();');
```

## 故障排除

### 常见问题

#### 1. 备份失败
**症状**: 备份脚本返回错误
**解决方案**:
```bash
# 检查磁盘空间
df -h

# 检查数据库连接
pg_isready -h localhost -p 5432

# 手动执行备份
./backup-db.sh --full --verify
```

#### 2. 恢复失败
**症状**: 恢复过程中出现错误
**解决方案**:
```bash
# 验证备份文件
./restore-db.sh backup.tar.gz --verify

# 检查恢复日志
tail -f /var/log/x402-restore.log

# 分步恢复
./restore-db.sh backup.sql --data-only --tables profiles
```

#### 3. 性能问题
**症状**: 查询响应缓慢
**解决方案**:
```sql
-- 更新统计信息
ANALYZE;

-- 检查索引使用
SELECT * FROM pg_stat_user_indexes WHERE idx_tup_read > 0;

-- 重建索引
REINDEX DATABASE bridge_mainnet;
```

#### 4. 连接数过多
**症状**: 无法建立新连接
**解决方案**:
```sql
-- 查看活动连接
SELECT count(*) FROM pg_stat_activity WHERE state = 'active';

-- 终止长时间运行的查询
SELECT pg_terminate_backend(pid) 
FROM pg_stat_activity 
WHERE state = 'active' 
  AND query_start < NOW() - INTERVAL '1 hour';
```

### 紧急联系
- **数据库管理员**: dba@x402.com
- **技术支持**: support@x402.com
- **值班电话**: +86-xxx-xxxx-xxxx

### 灾难恢复计划
1. **立即响应** (0-15分钟)
   - 确认故障范围
   - 通知相关人员
   - 启动应急流程

2. **短期恢复** (15分钟-2小时)
   - 评估数据损失
   - 执行恢复操作
   - 验证系统功能

3. **长期恢复** (2-24小时)
   - 根因分析
   - 系统优化
   - 流程改进

## 附录

### A. 配置文件
- Docker Compose: `deployment/production/docker-compose.yml`
- 备份脚本: `deployment/scripts/backup-db.sh`
- 恢复脚本: `deployment/scripts/restore-db.sh`
- 定时任务: `deployment/scripts/schedule-backup.sh`

### B. 环境变量
```bash
# 数据库配置
DB_HOST=localhost
DB_PORT=5432
DB_NAME=bridge_mainnet
DB_USER=bridge
DB_PASSWORD=***

# Supabase配置
SUPABASE_URL=https://fwskzhfgmjwuentoytah.supabase.co
SUPABASE_SERVICE_KEY=***

# 备份配置
BACKUP_DIR=/backup/x402/database
RETENTION_DAYS=30
```

### C. 监控指标
- CPU使用率: < 80%
- 内存使用率: < 85%
- 磁盘使用率: < 90%
- 连接数: < 100
- 查询响应时间: < 1秒

### D. 变更日志
| 版本 | 日期 | 变更内容 | 作者 |
|------|------|----------|------|
| v1.0 | 2025-10-28 | 初始版本 | 数据库团队 |

---

**文档结束**

*本文档将根据系统发展和需求变化持续更新。如有疑问或建议，请联系数据库管理团队。*