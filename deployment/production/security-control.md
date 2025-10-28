# 资产管理合约权限管理和安全控制配置

## 权限级别定义

### 1. 用户角色 (User)
- **权限范围**: 
  - 查看资产余额
  - 执行资产转移
  - 发起跨链转移
  - 查询转移状态
- **限制**:
  - 单次转移限额: 1,000 DOT
  - 每日转移限额: 10,000 DOT
  - 需要通过 KYC 验证

### 2. 管理员 (Admin)
- **权限范围**:
  - 所有用户权限
  - 冻结/解冻资产
  - 设置转移限额
  - 暂停/恢复合约
  - 配置跨链参数
- **限制**:
  - 需要多签验证
  - 操作需要时间锁
  - 关键操作需要超级管理员批准

### 3. 超级管理员 (SuperAdmin)
- **权限范围**:
  - 所有管理员权限
  - 注册新资产
  - 设置用户角色
  - 更新合约配置
  - 紧急停止系统
- **限制**:
  - 需要硬件安全模块
  - 操作需要多重签名
  - 所有操作都有审计日志

## 安全控制机制

### 1. 访问控制
```rust
// 权限检查实现
fn ensure_admin(&self) -> Result<(), Error> {
    let caller = self.env().caller();
    let role = self.roles.get(caller).unwrap_or(Role::User);
    
    if role == Role::Admin || role == Role::SuperAdmin || caller == self.admin {
        Ok(())
    } else {
        Err(Error::Unauthorized)
    }
}
```

### 2. 速率限制
```rust
// 转移频率限制
struct RateLimit {
    user: AccountId,
    last_transfer: u64,
    daily_count: u64,
    daily_amount: Balance,
}

const MAX_TRANSFERS_PER_DAY: u64 = 100;
const MAX_DAILY_AMOUNT: Balance = 10_000_000_000_000; // 10K DOT
const RATE_LIMIT_WINDOW: u64 = 86_400; // 24小时
```

### 3. 金额限制
```rust
// 转移金额检查
fn validate_transfer_amount(&self, amount: Balance) -> Result<(), Error> {
    if amount < self.config.min_transfer_amount {
        return Err(Error::AmountExceedsLimit);
    }
    
    if amount > self.config.max_transfer_amount {
        return Err(Error::AmountExceedsLimit);
    }
    
    Ok(())
}
```

### 4. 资产冻结机制
```rust
// 资产冻结检查
fn check_asset_frozen(&self, asset_id: Hash) -> Result<(), Error> {
    let asset = self.assets.get(asset_id).unwrap();
    if asset.frozen {
        return Err(Error::AssetFrozen);
    }
    Ok(())
}
```

## 多重签名配置

### 1. 管理员操作多签
- **操作类型**: 冻结资产、暂停合约、设置限额
- **签名要求**: 3/5 多重签名
- **时间锁**: 24小时延迟执行
- **参与者**: 
  - 超级管理员 (1)
  - 核心管理员 (2)
  - 安全管理员 (1)
  - 运营管理员 (1)

### 2. 超级管理员操作多签
- **操作类型**: 注册资产、更新配置、紧急停止
- **签名要求**: 4/7 多重签名
- **时间锁**: 48小时延迟执行
- **参与者**:
  - 超级管理员 (1)
  - 技术负责人 (2)
  - 安全负责人 (2)
  - 运营负责人 (2)

## 审计和监控

### 1. 操作审计日志
```rust
#[ink(event)]
pub struct AdminAction {
    #[ink(topic)]
    pub admin: AccountId,
    pub action: String,
    pub target: Hash,
    pub timestamp: u64,
    pub tx_hash: Hash,
}
```

### 2. 异常检测
- **大额转移监控**: 单笔 > 100,000 DOT
- **频繁转移监控**: 1小时内 > 50笔
- **异常地址监控**: 黑名单/高风险地址
- **系统异常监控**: 合约错误率 > 5%

### 3. 实时告警
- **安全事件**: 权限变更、合约暂停
- **大额转移**: 超过阈值的所有转移
- **系统异常**: 错误率、响应时间异常
- **跨链异常**: 转移超时、失败率过高

## 风控规则

### 1. 地址风险评估
```rust
enum RiskLevel {
    Low,      // 低风险 - 白名单地址
    Medium,   // 中风险 - 普通地址
    High,     // 高风险 - 新地址、大额交易
    Critical, // 极高风险 - 黑名单、制裁地址
}
```

### 2. 交易风控
- **新地址限制**: 首次交易限额 1,000 DOT
- **大额交易**: > 50,000 DOT 需要额外验证
- **频繁交易**: 1小时内 > 20笔需要人工审核
- **跨链交易**: 所有跨链交易都需要风险评估

### 3. 合规检查
- **KYC 要求**: 所有用户都需要完成 KYC
- **制裁检查**: 与 OFAC 名单对比
- **地域限制**: 禁止特定地区用户使用
- **税务报告**: 自动生成税务报告

## 应急响应

### 1. 紧急停止机制
```rust
#[ink(message)]
pub fn emergency_stop(&mut self) -> Result<(), Error> {
    self.ensure_super_admin()?;
    self.paused = true;
    
    // 通知所有相关方
    self.env().emit_event(ContractPaused {
        reason: "Emergency stop activated".to_string(),
        timestamp: self.env().block_timestamp(),
    });
    
    Ok(())
}
```

### 2. 资金冻结
- **自动冻结**: 检测到异常交易时自动冻结
- **手动冻结**: 管理员可以手动冻结特定地址
- **批量冻结**: 支持批量冻结多个地址

### 3. 恢复程序
- **风险评估**: 全面评估风险
- **逐步恢复**: 分阶段恢复功能
- **监控加强**: 恢复期间加强监控
- **事后分析**: 详细分析事件原因

## 安全配置参数

### 1. 转移限额
```json
{
  "transfer_limits": {
    "user_daily_limit": "10000",
    "user_single_limit": "1000",
    "admin_daily_limit": "1000000",
    "admin_single_limit": "100000",
    "superadmin_daily_limit": "10000000",
    "superadmin_single_limit": "1000000"
  }
}
```

### 2. 时间锁配置
```json
{
  "timelocks": {
    "admin_actions": 86400,
    "superadmin_actions": 172800,
    "emergency_actions": 0,
    "asset_registration": 259200
  }
}
```

### 3. 监控阈值
```json
{
  "monitoring_thresholds": {
    "large_transfer": "50000",
    "high_frequency": 20,
    "error_rate": 0.05,
    "response_time": 5000
  }
}
```

## 权限管理流程

### 1. 用户注册
1. 提交 KYC 资料
2. 通过风险评估
3. 设置双重认证
4. 分配用户权限

### 2. 权限升级
1. 提交升级申请
2. 多重验证
3. 风险评估
4. 超级管理员批准
5. 权限生效

### 3. 权限撤销
1. 检测到安全威胁
2. 自动或手动撤销
3. 通知相关方
4. 审计日志记录
5. 恢复评估

## 安全最佳实践

### 1. 私钥管理
- 使用硬件安全模块 (HSM)
- 定期轮换密钥
- 多重备份
- 最小权限原则

### 2. 代码安全
- 完整的代码审计
- 自动化安全扫描
- 定期安全测试
- 及时修复漏洞

### 3. 运维安全
- 安全的部署流程
- 定期安全检查
- 访问日志审计
- 应急响应计划

### 4. 监控告警
- 7x24 小时监控
- 多渠道告警
- 实时响应
- 事后分析

这个权限管理和安全控制配置确保了资产管理合约在主网环境下的安全性和可靠性。