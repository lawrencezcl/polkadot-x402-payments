# X402支付系统访问控制和权限管理

## 概述

本文档详细描述了X402支付系统的访问控制和权限管理机制，包括基于角色的权限控制(RBAC)、API密钥管理、数据库RLS策略、管理员权限和审计功能。

## 目录

1. [基于角色的权限控制(RBAC)](#1-基于角色的权限控制rbac)
2. [API密钥管理和认证](#2-api密钥管理和认证)
3. [数据库RLS策略](#3-数据库rls策略)
4. [管理员权限和审计](#4-管理员权限和审计)
5. [安全最佳实践](#5-安全最佳实践)
6. [部署和配置](#6-部署和配置)
7. [监控和告警](#7-监控和告警)

---

## 1. 基于角色的权限控制(RBAC)

### 1.1 角色定义

系统定义了以下用户角色：

#### 1.1.1 管理员角色 (admin)
- **权限范围**：系统完全访问权限
- **功能权限**：
  - 查看和管理所有用户资料
  - 查看和管理所有交易记录
  - 管理API密钥
  - 查看审计日志
  - 配置系统参数
  - 管理区块链网络配置
  - 查看系统指标和监控数据
  - 管理其他管理员和审计员账户

#### 1.1.2 审计员角色 (auditor)
- **权限范围**：只读访问权限
- **功能权限**：
  - 查看所有交易记录
  - 查看所有审计日志
  - 查看系统指标
  - 查看用户资料（脱敏）
  - 导出报告

#### 1.1.3 操作员角色 (operator)
- **权限范围**：特定操作权限
- **功能权限**：
  - 查看交易记录
  - 管理监控告警
  - 查看系统指标
  - 执行维护操作

#### 1.1.4 认证用户角色 (authenticated)
- **权限范围**：个人数据访问权限
- **功能权限**：
  - 查看和管理自己的资料
  - 查看和管理自己的交易
  - 创建和管理API密钥
  - 配置个人支付设置
  - 管理设备

#### 1.1.5 匿名用户角色 (anonymous)
- **权限范围**：受限访问权限
- **功能权限**：
  - 查看公开的区块链网络信息
  - 访问公开文档

### 1.2 角色分配和管理

```sql
-- 创建角色管理函数
CREATE OR REPLACE FUNCTION assign_user_role(
    user_id UUID,
    new_role TEXT,
    assigned_by UUID
) RETURNS BOOLEAN AS $$
DECLARE
    current_user_role TEXT;
BEGIN
    -- 检查当前用户权限
    SELECT role INTO current_user_role 
    FROM profiles 
    WHERE id = assigned_by;
    
    -- 只有管理员可以分配角色
    IF current_user_role != 'admin' THEN
        RAISE EXCEPTION '只有管理员可以分配角色';
    END IF;
    
    -- 更新用户角色
    UPDATE profiles 
    SET role = new_role, updated_at = NOW()
    WHERE id = user_id;
    
    -- 记录审计日志
    INSERT INTO audit_logs (user_id, action_type, resource_type, resource_id, changes)
    VALUES (assigned_by, 'ROLE_CHANGED', 'profiles', user_id, 
            jsonb_build_object('old_role', current_user_role, 'new_role', new_role));
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

---

## 2. API密钥管理和认证

### 2.1 API密钥格式

```typescript
// API密钥格式：sk_[32位十六进制字符串]
const API_KEY_FORMAT = /^sk_[a-f0-9]{32}$/;
```

### 2.2 API密钥权限

每个API密钥可以配置以下权限：

```typescript
interface APIPermissions {
    read: boolean;        // 读取权限
    write: boolean;       // 写入权限
    admin: boolean;       // 管理权限
    audit: boolean;       // 审计权限
    endpoints: {          // 端点权限
        transactions: boolean;
        payments: boolean;
        blockchain: boolean;
        monitoring: boolean;
    };
}
```

### 2.3 API密钥生命周期

```sql
-- 创建API密钥管理函数
CREATE OR REPLACE FUNCTION create_api_key(
    p_user_id UUID,
    p_key_name TEXT,
    p_permissions JSONB DEFAULT '{"read": true, "write": false}',
    p_expires_days INTEGER DEFAULT 30
) RETURNS TABLE(key_id UUID, api_key TEXT, expires_at TIMESTAMP) AS $$
DECLARE
    v_key_id UUID;
    v_api_key TEXT;
    v_expires_at TIMESTAMP;
BEGIN
    -- 生成密钥ID和API密钥
    v_key_id := gen_random_uuid();
    v_api_key := 'sk_' || encode(gen_random_bytes(16), 'hex');
    v_expires_at := NOW() + (p_expires_days || 30) * INTERVAL '1 day';
    
    -- 插入数据库
    INSERT INTO api_keys (id, user_id, key_name, api_key, permissions, expires_at)
    VALUES (v_key_id, p_user_id, p_key_name, v_api_key, p_permissions, v_expires_at);
    
    -- 记录审计日志
    INSERT INTO audit_logs (user_id, action_type, resource_type, resource_id, changes)
    VALUES (p_user_id, 'API_KEY_CREATED', 'api_keys', v_key_id,
            jsonb_build_object('key_name', p_key_name, 'expires_at', v_expires_at));
    
    RETURN QUERY SELECT v_key_id, v_api_key, v_expires_at;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

### 2.4 API认证流程

```typescript
// API认证中间件
export async function authenticateAPIRequest(request: Request): Promise<AuthResult> {
    const apiKey = extractAPIKey(request.headers);
    
    if (!apiKey) {
        throw new AuthError('MISSING_API_KEY', 'API密钥缺失');
    }
    
    if (!API_KEY_FORMAT.test(apiKey)) {
        throw new AuthError('INVALID_API_KEY_FORMAT', 'API密钥格式无效');
    }
    
    // 验证API密钥
    const keyData = await verifyAPIKey(apiKey);
    
    if (!keyData) {
        throw new AuthError('INVALID_API_KEY', 'API密钥无效');
    }
    
    // 检查过期时间
    if (keyData.expires_at && new Date(keyData.expires_at) < new Date()) {
        throw new AuthError('EXPIRED_API_KEY', 'API密钥已过期');
    }
    
    // 检查是否被撤销
    if (keyData.revoked) {
        throw new AuthError('REVOKED_API_KEY', 'API密钥已被撤销');
    }
    
    // 更新最后使用时间
    await updateLastUsed(keyData.id);
    
    // 记录访问日志
    await logAPIAccess(keyData.user_id, request);
    
    return {
        authenticated: true,
        user_id: keyData.user_id,
        permissions: keyData.permissions,
        key_id: keyData.id
    };
}
```

### 2.5 速率限制

```typescript
interface RateLimitConfig {
    default: {
        requests_per_minute: 100;
        burst_limit: 200;
    };
    premium: {
        requests_per_minute: 1000;
        burst_limit: 2000;
    };
    admin: {
        requests_per_minute: 5000;
        burst_limit: 10000;
    };
}
```

---

## 3. 数据库RLS策略

### 3.1 RLS策略概述

系统为所有敏感表启用了行级安全(RLS)策略，确保用户只能访问授权的数据。

### 3.2 核心表RLS策略

#### 3.2.1 用户资料表 (profiles)

```sql
-- 用户只能查看和修改自己的资料
CREATE POLICY "用户可查看自己的资料" ON profiles
    FOR SELECT USING (auth.uid() = id);

CREATE POLICY "用户可更新自己的资料" ON profiles
    FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "用户可插入自己的资料" ON profiles
    FOR INSERT WITH CHECK (auth.uid() = id);

-- 管理员可以查看所有资料
CREATE POLICY "管理员可查看所有资料" ON profiles
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'auditor'))
    );

-- 管理员可以更新任何资料
CREATE POLICY "管理员可更新任何资料" ON profiles
    FOR UPDATE USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
    );
```

#### 3.2.2 交易表 (transactions)

```sql
-- 用户只能查看自己的交易
CREATE POLICY "用户可查看自己的交易" ON transactions
    FOR SELECT USING (auth.uid() = user_id);

-- 用户只能创建自己的交易
CREATE POLICY "用户可创建交易" ON transactions
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- 管理员和审计员可以查看所有交易
CREATE POLICY "管理员可查看所有交易" ON transactions
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'auditor'))
    );
```

#### 3.2.3 API密钥表 (api_keys)

```sql
-- 用户只能查看自己的API密钥
CREATE POLICY "用户可查看自己的API密钥" ON api_keys
    FOR SELECT USING (auth.uid() = user_id);

-- 用户只能管理自己的API密钥
CREATE POLICY "用户可管理自己的API密钥" ON api_keys
    FOR ALL USING (auth.uid() = user_id);
```

#### 3.2.4 审计日志表 (audit_logs)

```sql
-- 用户只能查看自己的审计日志
CREATE POLICY "用户可查看自己的审计日志" ON audit_logs
    FOR SELECT USING (auth.uid() = user_id);

-- 管理员和审计员可以查看所有审计日志
CREATE POLICY "管理员可查看所有审计日志" ON audit_logs
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'auditor'))
    );
```

### 3.3 高级RLS策略

#### 3.3.1 动态权限检查

```sql
-- 创建动态权限检查函数
CREATE OR REPLACE FUNCTION check_user_permission(
    p_user_id UUID,
    p_resource_type TEXT,
    p_action TEXT
) RETURNS BOOLEAN AS $$
DECLARE
    user_role TEXT;
BEGIN
    -- 获取用户角色
    SELECT role INTO user_role FROM profiles WHERE id = p_user_id;
    
    -- 管理员拥有所有权限
    IF user_role = 'admin' THEN
        RETURN TRUE;
    END IF;
    
    -- 审计员拥有只读权限
    IF user_role = 'auditor' AND p_action = 'SELECT' THEN
        RETURN TRUE;
    END IF;
    
    -- 操作员拥有特定权限
    IF user_role = 'operator' AND p_resource_type IN ('monitoring_alerts', 'system_metrics') THEN
        RETURN TRUE;
    END IF;
    
    -- 认证用户只能访问自己的资源
    IF user_role = 'authenticated' AND p_action = 'SELECT' THEN
        RETURN p_resource_type IN ('profiles', 'transactions', 'api_keys');
    END IF;
    
    RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

#### 3.3.2 数据脱敏策略

```sql
-- 创建数据脱敏视图
CREATE OR REPLACE VIEW profiles_secure AS
SELECT 
    id,
    full_name,
    role,
    -- 脱敏组织信息
    CASE 
        WHEN organization IS NOT NULL THEN 
            substr(organization, 1, 2) || repeat('*', length(organization) - 4) || 
            substr(organization, -2)
        ELSE NULL
    END as organization_masked,
    avatar_url,
    created_at,
    updated_at
FROM profiles;

-- 创建API密钥安全视图
CREATE OR REPLACE VIEW api_keys_secure AS
SELECT 
    id,
    user_id,
    key_name,
    -- 脱敏API密钥
    CASE 
        WHEN api_key IS NOT NULL THEN 
            substr(api_key, 1, 8) || repeat('*', length(api_key) - 12) || 
            substr(api_key, -4)
        ELSE NULL
    END as api_key_masked,
    permissions,
    last_used,
    expires_at,
    revoked,
    created_at
FROM api_keys;
```

---

## 4. 管理员权限和审计

### 4.1 管理员功能

#### 4.1.1 用户管理

```typescript
// 管理员用户管理接口
export interface AdminUserManagement {
    // 创建用户
    createUser(userData: CreateUserRequest): Promise<User>;
    
    // 更新用户角色
    updateUserRole(userId: string, newRole: UserRole): Promise<void>;
    
    // 禁用/启用用户
    toggleUserStatus(userId: string, enabled: boolean): Promise<void>;
    
    // 删除用户
    deleteUser(userId: string): Promise<void>;
    
    // 获取用户列表
    getUsers(filters: UserFilters): Promise<PaginatedUsers>;
}
```

#### 4.1.2 系统监控

```typescript
// 系统监控接口
export interface SystemMonitoring {
    // 获取系统指标
    getSystemMetrics(timeRange: TimeRange): Promise<SystemMetrics>;
    
    // 获取活跃用户数
    getActiveUsers(): Promise<number>;
    
    // 获取交易统计
    getTransactionStats(): Promise<TransactionStats>;
    
    // 获取错误日志
    getErrorLogs(filters: LogFilters): Promise<ErrorLog[]>;
}
```

### 4.2 审计功能

#### 4.2.1 审计日志记录

```sql
-- 创建审计日志记录函数
CREATE OR REPLACE FUNCTION log_audit_event(
    p_user_id UUID,
    p_action_type TEXT,
    p_resource_type TEXT,
    p_resource_id UUID,
    p_changes JSONB DEFAULT NULL,
    p_metadata JSONB DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
    log_id UUID;
BEGIN
    INSERT INTO audit_logs (
        user_id, action_type, resource_type, resource_id, 
        changes, metadata, created_at
    ) VALUES (
        p_user_id, p_action_type, p_resource_type, p_resource_id,
        p_changes, p_metadata, NOW()
    ) RETURNING id INTO log_id;
    
    RETURN log_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

#### 4.2.2 自动审计触发器

```sql
-- 为关键表创建审计触发器
CREATE OR REPLACE FUNCTION create_audit_trigger(table_name TEXT)
RETURNS void AS $$
BEGIN
    EXECUTE format('
        CREATE TRIGGER audit_%I_changes
        AFTER INSERT OR UPDATE OR DELETE ON %I
        FOR EACH ROW EXECUTE FUNCTION log_data_changes()
    ', table_name, table_name);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 应用到关键表
SELECT create_audit_trigger('profiles');
SELECT create_audit_trigger('transactions');
SELECT create_audit_trigger('api_keys');
SELECT create_audit_trigger('payment_settings');
```

#### 4.2.3 审计报告生成

```sql
-- 生成审计报告
CREATE OR REPLACE FUNCTION generate_audit_report(
    p_start_date TIMESTAMP,
    p_end_date TIMESTAMP,
    p_user_id UUID DEFAULT NULL
) RETURNS TABLE(
    action_type TEXT,
    resource_type TEXT,
    user_count BIGINT,
    action_count BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        al.action_type,
        al.resource_type,
        COUNT(DISTINCT al.user_id) as user_count,
        COUNT(*) as action_count
    FROM audit_logs al
    WHERE al.created_at BETWEEN p_start_date AND p_end_date
        AND (p_user_id IS NULL OR al.user_id = p_user_id)
    GROUP BY al.action_type, al.resource_type
    ORDER BY action_count DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

### 4.3 安全事件响应

#### 4.3.1 异常活动检测

```typescript
// 异常活动检测
export class SecurityMonitor {
    async detectAnomalousActivity(userId: string): Promise<SecurityAlert[]> {
        const alerts: SecurityAlert[] = [];
        
        // 检测频繁登录失败
        const failedLogins = await this.getFailedLogins(userId, '1 hour');
        if (failedLogins.length > 5) {
            alerts.push({
                type: 'EXCESSIVE_FAILED_LOGINS',
                severity: 'HIGH',
                message: `用户在1小时内有${failedLogins.length}次登录失败`
            });
        }
        
        // 检测异常IP访问
        const recentIPs = await this.getUserIPs(userId, '24 hours');
        if (recentIPs.length > 3) {
            alerts.push({
                type: 'MULTIPLE_IP_ACCESS',
                severity: 'MEDIUM',
                message: `用户从${recentIPs.length}个不同IP访问系统`
            });
        }
        
        // 检测权限提升尝试
        const privilegeEscalation = await this.getPrivilegeEscalationAttempts(userId);
        if (privilegeEscalation.length > 0) {
            alerts.push({
                type: 'PRIVILEGE_ESCALATION',
                severity: 'CRITICAL',
                message: '检测到权限提升尝试'
            });
        }
        
        return alerts;
    }
}
```

#### 4.3.2 自动响应机制

```sql
-- 创建安全响应函数
CREATE OR REPLACE FUNCTION security_response(
    p_user_id UUID,
    p_alert_type TEXT,
    p_severity TEXT
) RETURNS void AS $$
BEGIN
    CASE p_alert_type
        WHEN 'EXCESSIVE_FAILED_LOGINS' THEN
            -- 临时锁定账户30分钟
            UPDATE profiles 
            SET 
                updated_at = NOW(),
                metadata = COALESCE(metadata, '{}'::jsonb) || 
                          jsonb_build_object('locked_until', NOW() + INTERVAL '30 minutes')
            WHERE id = p_user_id;
            
        WHEN 'PRIVILEGE_ESCALATION' THEN
            -- 撤销所有API密钥
            UPDATE api_keys 
            SET revoked = true 
            WHERE user_id = p_user_id AND revoked = false;
            
        WHEN 'SUSPICIOUS_ACTIVITY' THEN
            -- 发送告警给管理员
            INSERT INTO monitoring_alerts (
                alert_type, severity, message, metadata, created_at
            ) VALUES (
                'SECURITY_ALERT', p_severity, 
                '检测到可疑活动: ' || p_alert_type,
                jsonb_build_object('user_id', p_user_id),
                NOW()
            );
    END CASE;
    
    -- 记录安全事件
    INSERT INTO audit_logs (user_id, action_type, resource_type, changes)
    VALUES (p_user_id, 'SECURITY_ALERT', 'security', 
            jsonb_build_object('alert_type', p_alert_type, 'severity', p_severity));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

---

## 5. 安全最佳实践

### 5.1 密码策略

```typescript
// 密码强度要求
export const PASSWORD_POLICY = {
    minLength: 12,
    requireUppercase: true,
    requireLowercase: true,
    requireNumbers: true,
    requireSpecialChars: true,
    preventCommonPasswords: true,
    preventReuse: 5, // 不允许重复使用最近5个密码
    maxAge: 90 // 90天后强制修改密码
};

// 密码验证函数
export function validatePassword(password: string): PasswordValidationResult {
    const errors: string[] = [];
    
    if (password.length < PASSWORD_POLICY.minLength) {
        errors.push(`密码长度至少需要${PASSWORD_POLICY.minLength}位`);
    }
    
    if (PASSWORD_POLICY.requireUppercase && !/[A-Z]/.test(password)) {
        errors.push('密码必须包含大写字母');
    }
    
    if (PASSWORD_POLICY.requireLowercase && !/[a-z]/.test(password)) {
        errors.push('密码必须包含小写字母');
    }
    
    if (PASSWORD_POLICY.requireNumbers && !/\d/.test(password)) {
        errors.push('密码必须包含数字');
    }
    
    if (PASSWORD_POLICY.requireSpecialChars && !/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
        errors.push('密码必须包含特殊字符');
    }
    
    return {
        isValid: errors.length === 0,
        errors
    };
}
```

### 5.2 会话管理

```typescript
// 会话管理配置
export const SESSION_CONFIG = {
    maxDuration: 24 * 60 * 60 * 1000, // 24小时
    idleTimeout: 30 * 60 * 1000,      // 30分钟无操作超时
    maxConcurrentSessions: 3,          // 最大并发会话数
    refreshThreshold: 10 * 60 * 1000, // 10分钟前刷新会话
};

// 会话验证中间件
export async function validateSession(request: Request): Promise<SessionData> {
    const sessionToken = extractSessionToken(request.headers);
    
    if (!sessionToken) {
        throw new AuthError('MISSING_SESSION', '会话令牌缺失');
    }
    
    const session = await getSession(sessionToken);
    
    if (!session) {
        throw new AuthError('INVALID_SESSION', '会话无效');
    }
    
    // 检查会话是否过期
    if (new Date(session.expires_at) < new Date()) {
        await deleteSession(sessionToken);
        throw new AuthError('SESSION_EXPIRED', '会话已过期');
    }
    
    // 检查空闲超时
    if (new Date(session.last_activity) < new Date(Date.now() - SESSION_CONFIG.idleTimeout)) {
        await deleteSession(sessionToken);
        throw new AuthError('SESSION_IDLE_TIMEOUT', '会话空闲超时');
    }
    
    // 更新最后活动时间
    await updateSessionActivity(sessionToken);
    
    return session;
}
```

### 5.3 数据加密

```sql
-- 数据加密配置
-- 启用pgcrypto扩展
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 创建加密函数
CREATE OR REPLACE FUNCTION encrypt_sensitive_data(data TEXT)
RETURNS TEXT AS $$
BEGIN
    RETURN encode(encrypt(data::bytea, current_setting('app.encryption_key'), 'aes'), 'base64');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 创建解密函数
CREATE OR REPLACE FUNCTION decrypt_sensitive_data(encrypted_data TEXT)
RETURNS TEXT AS $$
BEGIN
    RETURN convert_from(decrypt(decode(encrypted_data, 'base64'), current_setting('app.encryption_key'), 'aes'), 'UTF8');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

### 5.4 网络安全

```yaml
# Nginx安全配置
server {
    listen 443 ssl http2;
    server_name api.x402.com;
    
    # SSL配置
    ssl_certificate /etc/ssl/certs/x402.crt;
    ssl_certificate_key /etc/ssl/private/x402.key;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512;
    
    # 安全头
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Content-Type-Options nosniff always;
    add_header X-Frame-Options DENY always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';" always;
    
    # 限制请求大小
    client_max_body_size 10M;
    
    # 限制请求速率
    limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
    limit_req zone=api burst=20 nodelay;
    
    # API路由
    location /api/ {
        # 验证API密钥
        auth_request /auth;
        
        # 代理到后端
        proxy_pass http://backend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

---

## 6. 部署和配置

### 6.1 环境变量配置

```bash
# 数据库配置
DATABASE_URL=postgresql://user:password@localhost:5432/x402_db
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# 加密配置
ENCRYPTION_KEY=your-32-character-encryption-key
JWT_SECRET=your-jwt-secret-key

# API配置
API_RATE_LIMIT_DEFAULT=100
API_RATE_LIMIT_PREMIUM=1000
API_RATE_LIMIT_ADMIN=5000

# 审计配置
AUDIT_LOG_RETENTION_DAYS=90
AUDIT_LOG_LEVEL=info

# 安全配置
PASSWORD_MIN_LENGTH=12
SESSION_TIMEOUT=1800
MAX_LOGIN_ATTEMPTS=5
LOCKOUT_DURATION=1800
```

### 6.2 数据库迁移

```bash
# 运行数据库迁移
supabase db push

# 验证RLS策略
supabase db check --check-rls

# 生成TypeScript类型
supabase gen types typescript --local > supabase/types.ts
```

### 6.3 Edge函数部署

```bash
# 部署所有Edge函数
supabase functions deploy api-auth
supabase functions deploy api-key-manager
supabase functions deploy create-admin-user
supabase functions deploy logger
supabase functions deploy payment-processor
supabase functions deploy system-monitor

# 设置环境变量
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
supabase secrets set ENCRYPTION_KEY=your-encryption-key
```

---

## 7. 监控和告警

### 7.1 安全指标监控

```typescript
// 安全指标配置
export const SECURITY_METRICS = {
    // 认证失败率
    authenticationFailureRate: {
        threshold: 0.05, // 5%
        window: '5m'
    },
    
    // API调用异常率
    apiErrorRate: {
        threshold: 0.02, // 2%
        window: '1m'
    },
    
    // 权限提升尝试
    privilegeEscalationAttempts: {
        threshold: 1,
        window: '1h'
    },
    
    // 可疑IP访问
    suspiciousIPAccess: {
        threshold: 10,
        window: '1h'
    }
};

// 安全监控服务
export class SecurityMetricsService {
    async collectSecurityMetrics(): Promise<SecurityMetrics> {
        return {
            authenticationFailures: await this.getAuthenticationFailures(),
            apiErrors: await this.getApiErrors(),
            privilegeEscalation: await this.getPrivilegeEscalationAttempts(),
            suspiciousIPs: await this.getSuspiciousIPAccess(),
            activeSessions: await this.getActiveSessions(),
            failedLogins: await this.getFailedLogins()
        };
    }
}
```

### 7.2 告警规则

```yaml
# Prometheus告警规则
groups:
  - name: security
    rules:
      # 高认证失败率
      - alert: HighAuthenticationFailureRate
        expr: rate(authentication_failures_total[5m]) / rate(authentication_attempts_total[5m]) > 0.05
        for: 2m
        labels:
          severity: warning
        annotations:
          summary: "认证失败率过高"
          description: "认证失败率为 {{ $value | humanizePercentage }}"
      
      # 可疑活动
      - alert: SuspiciousActivityDetected
        expr: increase(suspicious_activities_total[1h]) > 10
        for: 0m
        labels:
          severity: critical
        annotations:
          summary: "检测到可疑活动"
          description: "1小时内检测到 {{ $value }} 次可疑活动"
      
      # 权限提升尝试
      - alert: PrivilegeEscalationAttempt
        expr: increase(privilege_escalation_attempts_total[1h]) > 0
        for: 0m
        labels:
          severity: critical
        annotations:
          summary: "检测到权限提升尝试"
          description: "检测到权限提升尝试，需要立即调查"
```

### 7.3 日志聚合

```yaml
# Loki配置
server:
  http_listen_port: 3100

common:
  path_prefix: /loki
  storage:
    filesystem:
      chunks_directory: /loki/chunks
      rules_directory: /loki/rules
  replication_factor: 1
  ring:
    instance_addr: 127.0.0.1
    kvstore:
      store: inmemory

schema_config:
  configs:
    - from: 2020-10-24
      store: boltdb-shipper
      object_store: filesystem
      schema: v11
      index:
        prefix: index_
        period: 24h

ruler:
  alertmanager_url: http://localhost:9093

# 日志查询示例
# 查询认证失败日志
{app="x402-payment"} |= "authentication_failed"

# 查询API错误日志
{app="x402-payment"} |= "api_error" | json | level="error"

# 查询安全相关日志
{app="x402-payment"} |= "security" | json | alert_type="security_alert"
```

---

## 总结

本访问控制和权限管理方案提供了：

1. **完整的RBAC系统**：支持多种用户角色和精细权限控制
2. **安全的API密钥管理**：包含生成、验证、过期和撤销机制
3. **强大的数据库RLS策略**：确保数据安全和隔离
4. **全面的审计功能**：记录所有关键操作和安全事件
5. **实时安全监控**：检测和响应安全威胁
6. **最佳实践指导**：密码策略、会话管理、数据加密等

该方案确保了X402支付系统的安全性、可靠性和合规性，为用户提供安全可靠的支付服务。

---

**文档版本**: 1.0  
**最后更新**: 2025-10-28  
**维护者**: X402安全团队  
**审核状态**: 已审核