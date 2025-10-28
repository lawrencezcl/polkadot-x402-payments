# Supabase 生产环境配置文档

## 概述

本文档记录了 X402 支付系统的 Supabase 生产环境配置，包括数据库结构、RLS 策略、Edge Functions、API 密钥和认证配置。

## 项目信息

- **项目 ID**: `fwskzhfgmjwuentoytah`
- **项目 URL**: `https://fwskzhfgmjwuentoytah.supabase.co`
- **配置日期**: 2025-10-28 19:02:42
- **环境**: 生产环境

## 数据库结构

### 核心表

#### 1. profiles (用户资料表)
```sql
CREATE TABLE profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id),
    full_name TEXT,
    role TEXT DEFAULT 'developer' CHECK (role IN ('admin', 'developer', 'operator', 'auditor')),
    avatar_url TEXT,
    organization TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

#### 2. transactions (交易记录表)
```sql
CREATE TABLE transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id TEXT UNIQUE NOT NULL,
    user_id UUID NOT NULL,
    amount DECIMAL(20,6) NOT NULL,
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
```

#### 3. api_keys (API密钥管理表)
```sql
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
```

#### 4. blockchain_networks (区块链网络配置表)
```sql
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
```

#### 5. audit_logs (审计日志表)
```sql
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
```

#### 6. devices (设备管理表)
```sql
CREATE TABLE devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    device_name TEXT NOT NULL,
    device_type TEXT,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'maintenance')),
    last_active TIMESTAMP WITH TIME ZONE,
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

#### 7. payment_settings (支付配置表)
```sql
CREATE TABLE payment_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    chain_id TEXT NOT NULL,
    usdc_address TEXT,
    rpc_endpoint TEXT,
    authorization_mode TEXT DEFAULT 'TransferWithAuthorization' CHECK (authorization_mode IN ('TransferWithAuthorization', 'permit')),
    payment_timeout INTEGER DEFAULT 30,
    gas_limit BIGINT,
    facilitator_endpoint TEXT,
    facilitator_api_key TEXT,
    nonce_management BOOLEAN DEFAULT true,
    valid_after INTEGER,
    valid_before INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

#### 8. monitoring_alerts (监控告警表)
```sql
CREATE TABLE monitoring_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    alert_type TEXT NOT NULL,
    severity TEXT DEFAULT 'info' CHECK (severity IN ('critical', 'warning', 'info')),
    message TEXT NOT NULL,
    triggered_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    acknowledged BOOLEAN DEFAULT false,
    acknowledged_by UUID,
    acknowledged_at TIMESTAMP WITH TIME ZONE,
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

#### 9. webhooks (Webhook配置表)
```sql
CREATE TABLE webhooks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    webhook_url TEXT NOT NULL,
    event_types TEXT[] NOT NULL,
    secret TEXT,
    is_active BOOLEAN DEFAULT true,
    last_triggered TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

#### 10. system_metrics (系统指标表)
```sql
CREATE TABLE system_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    metric_type TEXT NOT NULL,
    metric_value DECIMAL,
    metadata JSONB,
    recorded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

## RLS 策略配置

### 已启用的表
- profiles
- transactions
- devices
- payment_settings
- monitoring_alerts
- api_keys
- webhooks
- audit_logs
- blockchain_networks
- system_metrics

### 核心策略

#### Profiles 策略
- 用户可查看、插入、更新自己的资料
- 认证用户可查看基本资料信息（用于角色检查）

#### Transactions 策略
- 用户可查看、创建自己的交易
- 管理员和审计员可查看所有交易

#### API Keys 策略
- 用户可管理自己的API密钥

#### Blockchain Networks 策略
- 所有用户可查看网络配置
- 管理员可管理网络配置

#### System Metrics 策略
- 认证用户可查看系统指标
- 系统可插入指标数据

## Edge Functions

### 已部署的函数

#### 1. create-payment
- **URL**: `https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/create-payment`
- **功能**: X402支付创建功能，处理支付请求和402响应生成
- **状态**: ACTIVE
- **版本**: 3

#### 2. process-payment
- **URL**: `https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/process-payment`
- **功能**: X402支付处理功能，模拟链上结算和状态更新
- **状态**: ACTIVE
- **版本**: 2

#### 3. verify-payment
- **URL**: `https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/verify-payment`
- **功能**: X402支付验证功能，验证TransferWithAuthorization签名
- **状态**: ACTIVE
- **版本**: 2

#### 4. update-metrics
- **URL**: `https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/update-metrics`
- **功能**: 系统指标更新定时任务，定期更新TPS、成功率等指标
- **状态**: ACTIVE
- **版本**: 2
- **定时任务**: 每5分钟执行一次 (`*/5 * * * *`)

#### 5. create-admin-user
- **URL**: `https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/create-admin-user`
- **功能**: 管理员用户创建功能，用于创建系统管理员账户
- **状态**: ACTIVE
- **版本**: 12

## 定时任务

### Cron Job 配置
- **任务ID**: 1
- **函数名**: update-metrics
- **Cron表达式**: `*/5 * * * *` (每5分钟)
- **任务名称**: update-metrics_invoke

## API 密钥配置

### 环境变量
```bash
SUPABASE_URL=https://fwskzhfgmjwuentoytah.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ3c2t6aGZnbWp3dWVudG95dGFoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjE2MDcyMDMsImV4cCI6MjA3NzE4MzIwM30.Xu6BVfU9lzH7D3Zg6I0J_CQ-nQKE9-R8ftaR7xeFEyI
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ3c2t6aGZnbWp3dWVudG95dGFoIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2MTYwNzIwMywiZXhwIjoyMDc3MTgzMjAzfQ.N-9dveMUMl5nrP01IJW4vXRLK0zySBGZESsl6J3TtP0
SUPABASE_ACCESS_TOKEN=sbp_oauth_f16a95ca5f9e17d3bb7365fcf77af545fecfeb18
```

### 使用说明
- **SUPABASE_ANON_KEY**: 用于客户端访问，权限有限
- **SUPABASE_SERVICE_ROLE_KEY**: 用于服务端访问，拥有完整权限
- **SUPABASE_ACCESS_TOKEN**: 用于管理API访问

## 数据库触发器

### 用户注册触发器
```sql
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
DECLARE
  user_role text;
BEGIN
  -- 从用户元数据获取角色，如果不存在则使用 'developer'
  user_role := COALESCE(NEW.raw_user_meta_data->>'role', 'developer');
  
  -- 确保角色是有效值之一
  IF user_role NOT IN ('admin', 'developer', 'operator', 'auditor') THEN
    user_role := 'developer';
  END IF;
  
  INSERT INTO public.profiles (id, full_name, role, created_at, updated_at)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    user_role,
    NOW(),
    NOW()
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

## 安全配置

### RLS 策略
- 所有表均已启用行级安全策略
- 用户只能访问自己的数据
- 管理员拥有额外权限
- 匿名用户可访问有限的公开数据

### 角色权限
- **admin**: 完全权限，可管理所有资源
- **developer**: 开发者权限，可管理自己的资源
- **operator**: 操作员权限，可管理监控和告警
- **auditor**: 审计员权限，可查看所有审计相关数据

## 监控和告警

### 系统指标
- TPS (每秒交易数)
- 成功率
- 平均延迟
- 活跃设备数
- 今日交易量
- 队列长度

### 监控告警
- 严重 (critical)
- 警告 (warning)
- 信息 (info)

## 备份和恢复

### 建议
- 定期备份数据库
- 监控Edge Functions执行状态
- 设置告警机制
- 定期更新API密钥

## 维护说明

### 定期任务
- 每周检查系统指标
- 每月更新区块链网络配置
- 每季度审查用户权限
- 每年更新安全策略

### 故障排除
1. 检查Edge Functions日志
2. 验证RLS策略配置
3. 确认API密钥有效性
4. 检查数据库连接状态

## 联系信息

如需技术支持或配置变更，请联系系统管理员。

---

**文档版本**: 1.0  
**最后更新**: 2025-10-28 19:02:42  
**维护者**: 系统管理员
