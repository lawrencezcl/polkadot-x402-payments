# X402支付系统备份和恢复流程

## 目录
1. [备份概述](#备份概述)
2. [备份策略](#备份策略)
3. [数据库备份](#数据库备份)
4. [应用备份](#应用备份)
5. [配置文件备份](#配置文件备份)
6. [云存储备份](#云存储备份)
7. [恢复流程](#恢复流程)
8. [灾难恢复](#灾难恢复)
9. [备份监控](#备份监控)
10. [测试和验证](#测试和验证)
11. [自动化脚本](#自动化脚本)
12. [故障排除](#故障排除)
13. [最佳实践](#最佳实践)

## 备份概述

### 备份目标
X402支付系统备份和恢复流程旨在：
- 确保数据安全和完整性
- 最小化数据丢失风险
- 快速恢复系统运行
- 满足合规要求
- 提供业务连续性保障

### 备份范围
- **数据库**: PostgreSQL (Supabase)
- **应用数据**: 用户数据、交易记录、配置信息
- **配置文件**: 系统配置、应用配置、安全配置
- **代码仓库**: 应用程序代码、部署脚本
- **监控数据**: 日志文件、指标数据、告警记录
- **证书和密钥**: SSL证书、API密钥、加密密钥

### 备份原则
1. **3-2-1备份策略**: 3份副本，2种不同介质，1份异地存储
2. **自动化备份**: 减少人工干预，提高可靠性
3. **增量备份**: 优化存储空间和备份时间
4. **定期验证**: 确保备份数据的可用性
5. **版本管理**: 保留多个历史版本
6. **加密保护**: 敏感数据加密存储
7. **快速恢复**: 最小化恢复时间目标 (RTO)

## 备份策略

### 备份类型分类

#### 1. 按备份范围分类
```yaml
# 完整备份 (Full Backup)
full_backup:
  frequency: "每周一次 (周日凌晨2点)"
  scope: "所有数据、配置、应用程序"
  retention: "4周"
  duration: "2-4小时"
  compression: "gzip (压缩比 70%)"
  
# 增量备份 (Incremental Backup)
incremental_backup:
  frequency: "每日一次 (凌晨1点)"
  scope: "自上次备份以来的变更数据"
  retention: "30天"
  duration: "30-60分钟"
  compression: "gzip (压缩比 60%)"
  
# 差异备份 (Differential Backup)
differential_backup:
  frequency: "每6小时一次"
  scope: "自上次完整备份以来的所有变更"
  retention: "7天"
  duration: "15-30分钟"
  compression: "gzip (压缩比 65%)"
```

#### 2. 按数据类型分类
```yaml
# 关键业务数据
critical_data:
  backup_frequency: "实时复制 + 每小时增量"
  retention_period: "7年"
  encryption: "AES-256"
  verification: "每24小时"
  
# 重要系统数据
important_data:
  backup_frequency: "每日增量 + 每周完整"
  retention_period: "2年"
  encryption: "AES-256"
  verification: "每周"
  
# 一般应用数据
general_data:
  backup_frequency: "每周完整"
  retention_period: "90天"
  encryption: "AES-128"
  verification: "每月"
```

### 多层备份架构

#### 第一层：本地备份 (Hot Backup)
```yaml
local_backup:
  location: "本地存储阵列"
  access_speed: "最快 (< 1分钟)"
  capacity: "10TB"
  purpose: "快速恢复日常故障"
  redundancy: "RAID 6"
  
  features:
    - "即时访问"
    - "快速恢复"
    - "版本管理"
    - "增量备份"
    
  limitations:
    - "单点故障风险"
    - "自然灾害风险"
    - "本地存储限制"
```

#### 第二层：云端备份 (Warm Backup)
```yaml
cloud_backup:
  providers:
    - "AWS S3"
    - "阿里云OSS"
    - "腾讯云COS"
    
  access_speed: "中等 (5-15分钟)"
  capacity: "无限制"
  purpose: "异地容灾"
  redundancy: "跨区域多副本"
  
  features:
    - "地理分布式"
    - "高可用性"
    - "自动扩展"
    - "生命周期管理"
    
  costs:
    - "存储费用: $0.023/GB/月"
    - "传输费用: $0.09/GB"
    - "请求费用: $0.0004/1K请求"
```

#### 第三层：离线备份 (Cold Backup)
```yaml
offline_backup:
  media: "LTO磁带"
  location: "异地保险库"
  access_speed: "慢 (数小时)"
  capacity: "单盘18TB"
  purpose: "长期归档"
  
  features:
    - "物理隔离"
    - "长期稳定"
    - "低成本存储"
    - "法规合规"
    
  retention:
    standard: "7年"
    financial: "10年"
    legal: "永久"
```

### 数据分类和优先级

#### Tier 1: 关键数据
```yaml
tier1_critical_data:
  data_types:
    - "用户账户信息"
    - "交易记录"
    - "支付配置"
    - "安全策略"
    - "审计日志"
    
  backup_strategy:
    - "实时数据复制"
    - "每小时增量备份"
    - "每日差异备份"
    - "每周完整备份"
    
  recovery_objectives:
    rto: "< 15分钟"
    rpo: "< 5分钟"
    
  storage_locations:
    - "本地存储 (3副本)"
    - "云存储 (2副本)"
    - "离线介质 (1副本)"
```

#### Tier 2: 重要数据
```yaml
tier2_important_data:
  data_types:
    - "系统配置"
    - "应用程序"
    - "监控数据"
    - "日志文件"
    - "文档资料"
    
  backup_strategy:
    - "每日增量备份"
    - "每周完整备份"
    - "每月归档"
    
  recovery_objectives:
    rto: "< 1小时"
    rpo: "< 1小时"
    
  storage_locations:
    - "本地存储 (2副本)"
    - "云存储 (1副本)"
```

#### Tier 3: 一般数据
```yaml
tier3_general_data:
  data_types:
    - "临时文件"
    - "缓存数据"
    - "调试日志"
    - "开发资料"
    
  backup_strategy:
    - "每周完整备份"
    - "每月归档"
    
  recovery_objectives:
    rto: "< 4小时"
    rpo: "< 24小时"
    
  storage_locations:
    - "云存储 (1副本)"
    - "离线介质 (可选)"
```

### 备份窗口规划

#### 高峰期避免
```yaml
backup_windows:
  primary_window:
    start_time: "01:00"
    end_time: "06:00"
    frequency: "每日"
    
  secondary_window:
    start_time: "13:00"
    end_time: "14:00"
    frequency: "工作日"
    
  emergency_window:
    start_time: "随时"
    end_time: "随时"
    frequency: "按需"
    
  blackout_periods:
    - "交易高峰期: 09:00-11:00, 14:00-16:00, 20:00-22:00"
    - "系统维护窗口: 周六 02:00-06:00"
    - "月末结算: 每月最后一天 23:00-次日01:00"
```

### 备份验证策略

#### 自动验证
```yaml
automated_verification:
  frequency: "每次备份后"
  checks:
    - "备份文件完整性"
    - "压缩文件有效性"
    - "加密数据解密"
    - "校验和验证"
    
  alerts:
    - "验证失败告警"
    - "备份异常通知"
    - "恢复测试提醒"
```

#### 定期测试
```yaml
regular_testing:
  frequency: "每月"
  scope: "随机选择备份进行恢复测试"
  
  test_scenarios:
    - "完整系统恢复"
    - "数据库点恢复"
    - "配置文件恢复"
    - "增量恢复"
    
  success_criteria:
    - "恢复成功率 > 99%"
    - "数据完整性 100%"
    - "恢复时间符合RTO"
```

## 数据库自动备份

### Supabase数据库备份策略

#### 备份范围
```sql
-- 主要数据表
- profiles (用户档案)
- transactions (交易记录)
- api_keys (API密钥)
- blockchain_networks (区块链网络)
- audit_logs (审计日志)
- monitoring_alerts (监控告警)
- payment_settings (支付设置)
- system_metrics (系统指标)
- devices (设备信息)
- webhooks (Webhook配置)

-- 系统表
- backup_metadata (备份元数据)
- recovery_log (恢复日志)
```

#### 备份脚本配置
```bash
# 位置: deployment/scripts/backup-db.sh
# 主要功能:
# 1. 数据库结构备份
# 2. 数据内容备份
# 3. Edge Functions备份
# 4. RLS策略备份
# 5. 备份验证
# 6. 压缩和加密
```

#### 自动备份调度
```bash
# Crontab配置
# 日常增量备份: 每天凌晨2点
0 2 * * * /workspace/deployment/scripts/backup-db.sh --database-only

# 完整备份: 每周日凌晨3点
0 3 * * 0 /workspace/deployment/scripts/backup-db.sh --full

# 完整备份并上传云端: 每周日凌晨4点
0 4 * * 0 /workspace/deployment/scripts/backup-db.sh --full --upload
```

#### 备份验证机制
```sql
-- 备份完整性检查函数
CREATE OR REPLACE FUNCTION perform_backup_integrity_check()
RETURNS TABLE(
    backup_id UUID,
    table_name TEXT,
    expected_records BIGINT,
    actual_records BIGINT,
    integrity_status TEXT
);

-- 备份统计视图
CREATE OR REPLACE VIEW backup_statistics AS
SELECT 
    DATE(started_at) as backup_date,
    backup_type,
    COUNT(*) as backup_count,
    AVG(backup_size) as avg_backup_size,
    status,
    EXTRACT(EPOCH FROM (completed_at - started_at)) as duration_seconds
FROM backup_metadata
WHERE started_at >= NOW() - INTERVAL '30 days'
GROUP BY DATE(started_at), backup_type, status;
```

### 备份文件命名规范
```
格式: x402_backup_YYYYMMDD_HHMMSS_[type].tar.gz
示例: 
- x402_backup_20251028_020000_full.tar.gz (完整备份)
- x402_backup_20251028_020000_database.tar.gz (数据库备份)
- x402_backup_20251028_020000_incremental.tar.gz (增量备份)
```

### 备份压缩和加密
```bash
# 压缩算法: gzip
# 压缩级别: 6 (平衡速度和压缩比)
# 加密: GPG (可选)
tar -czf backup.tar.gz source_directory
gpg --symmetric --cipher-algo AES256 backup.tar.gz
```

## 配置文件备份

### 配置分类

#### 1. 部署配置
- Docker配置 (`deployment/docker/`)
- Nginx配置 (`deployment/production/nginx/`)
- Traefik配置 (`deployment/production/traefik/`)
- 监控配置 (`deployment/monitoring/`)
- 脚本文件 (`deployment/scripts/`)

#### 2. 应用配置
- Supabase配置 (`supabase/`)
  - 表结构 (`tables/`)
  - 迁移文件 (`migrations/`)
  - Edge Functions (`functions/`)
  - Cron Jobs (`cron_jobs/`)

#### 3. 安全配置
- 安全策略 (`security/config/`)
- 安全报告 (`security/reports/`)
- 扫描配置 (`security/scans/`)

#### 4. 前端配置
- React应用配置 (`x402-payment-system/`)
- 构建配置 (`vite.config.ts`, `tailwind.config.js`)
- 国际化配置 (`src/locales/`)

### 配置文件备份脚本
```bash
# 位置: deployment/scripts/backup-config.sh
# 主要功能:
# 1. 递归备份配置文件
# 2. 创建配置清单
# 3. 版本控制
# 4. 变更检测
```

### 配置变更跟踪
```bash
# 使用Git进行配置版本控制
git add .
git commit -m "Config backup $(date +%Y%m%d_%H%M%S)"
git tag "config-backup-$(date +%Y%m%d)"
```

### 配置备份调度
```bash
# 配置备份: 每天凌晨1点
0 1 * * * /workspace/deployment/scripts/backup-config.sh --full

# 部署配置备份: 每6小时
0 */6 * * * /workspace/deployment/scripts/backup-config.sh --deployment-only

# 安全配置备份: 每天凌晨1:30
30 1 * * * /workspace/deployment/scripts/backup-config.sh --security-only
```

## 云存储备份和同步

### 云存储提供商支持

#### AWS S3
```bash
# 环境变量配置
export CLOUD_PROVIDER=s3
export S3_BUCKET=x402-backups
export S3_REGION=us-east-1
export AWS_ACCESS_KEY_ID=your_access_key
export AWS_SECRET_ACCESS_KEY=your_secret_key

# 上传命令
aws s3 cp backup.tar.gz s3://x402-backups/database/
```

#### 阿里云OSS
```bash
# 环境变量配置
export CLOUD_PROVIDER=oss
export OSS_BUCKET=x402-backups
export OSS_REGION=oss-cn-hangzhou
export OSS_ACCESS_KEY_ID=your_access_key
export OSS_ACCESS_KEY_SECRET=your_secret_key

# 上传命令
ossutil cp backup.tar.gz oss://x402-backups/database/
```

#### 腾讯云COS
```bash
# 环境变量配置
export CLOUD_PROVIDER=cos
export COS_BUCKET=x402-backups
export COS_REGION=ap-beijing
export COS_SECRET_ID=your_secret_id
export COS_SECRET_KEY=your_secret_key

# 上传命令
coscli cp backup.tar.gz cos://x402-backups/database/
```

### 云存储备份策略

#### 1. 自动同步
```bash
# 脚本: deployment/scripts/backup-cloud-sync.sh
# 功能:
# 1. 自动检测新备份
# 2. 并行上传到云端
# 3. 上传进度监控
# 4. 失败重试机制
```

#### 2. 跨云冗余
```bash
# 主存储: AWS S3
# 备份存储: 阿里云OSS
# 归档存储: 腾讯云COS
```

#### 3. 智能分层
```bash
# 热数据: S3 Standard (频繁访问)
# 温数据: S3 IA (偶尔访问)
# 冷数据: S3 Glacier (长期归档)
```

### 云存储同步调度
```bash
# 实时同步: 备份完成后立即上传
0 */6 * * * /workspace/deployment/scripts/backup-cloud-sync.sh --sync

# 每日同步检查: 每天上午9点
0 9 * * * /workspace/deployment/scripts/backup-cloud-sync.sh --verify

# 每周清理: 每周日凌晨5点
0 5 * * 0 /workspace/deployment/scripts/backup-cloud-sync.sh --cleanup
```

### 云存储访问控制
```bash
# IAM策略示例
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Effect": "Allow",
            "Action": [
                "s3:GetObject",
                "s3:PutObject",
                "s3:DeleteObject"
            ],
            "Resource": "arn:aws:s3:::x402-backups/*"
        }
    ]
}
```

## 灾难恢复计划

### 灾难场景分类

#### 1. 一级灾难 (Critical)
- **场景**: 数据中心完全瘫痪
- **RTO**: 4小时
- **RPO**: 1小时
- **响应**: 立即启动异地恢复

#### 2. 二级灾难 (Major)
- **场景**: 数据库损坏
- **RTO**: 2小时
- **RPO**: 30分钟
- **响应**: 本地快速恢复

#### 3. 三级灾难 (Minor)
- **场景**: 单个服务故障
- **RTO**: 30分钟
- **RPO**: 15分钟
- **响应**: 服务重启或切换

### 恢复流程

#### 数据库恢复流程
```bash
# 1. 评估损失
./restore-db.sh --assess damage_assessment.tar.gz

# 2. 选择恢复点
./restore-db.sh --list-available-points

# 3. 执行恢复
./restore-db.sh recovery_point.tar.gz --full

# 4. 验证恢复
./restore-db.sh --verify-recovery

# 5. 功能测试
./deployment/scripts/health-check.sh
```

#### 配置文件恢复流程
```bash
# 1. 停止服务
docker-compose down

# 2. 恢复配置
./backup-config.sh --restore config_backup_20251028.tar.gz

# 3. 重新部署
./deployment/scripts/deploy.sh --production

# 4. 验证配置
./deployment/scripts/verify-config.sh
```

#### 应用恢复流程
```bash
# 1. 拉取最新代码
git pull origin main

# 2. 恢复应用配置
./backup-config.sh --restore frontend_backup.tar.gz

# 3. 重新构建
npm run build

# 4. 重新部署
docker-compose up -d

# 5. 健康检查
curl -f http://localhost/health
```

### 恢复时间目标 (RTO)

| 灾难级别 | 恢复时间 | 数据丢失 | 恢复步骤 |
|----------|----------|----------|----------|
| 一级 | 4小时 | ≤1小时 | 异地恢复 + 数据同步 |
| 二级 | 2小时 | ≤30分钟 | 本地恢复 + 增量同步 |
| 三级 | 30分钟 | ≤15分钟 | 服务重启 + 配置回滚 |

### 恢复点目标 (RPO)

| 数据类型 | RPO目标 | 备份频率 | 存储位置 |
|----------|---------|----------|----------|
| 交易数据 | 15分钟 | 实时复制 | 本地 + 云端 |
| 用户数据 | 30分钟 | 15分钟增量 | 本地 + 云端 |
| 配置数据 | 1小时 | 1小时增量 | 本地 + 云端 |
| 日志数据 | 4小时 | 4小时增量 | 云端 |

### 灾难恢复团队

#### 核心团队
- **灾难恢复经理**: 总体协调和决策
- **数据库管理员**: 数据库恢复专家
- **系统管理员**: 系统重建专家
- **网络安全专家**: 安全恢复专家
- **应用开发专家**: 应用恢复专家

#### 联系信息
```
灾难恢复经理: +86-xxx-xxxx-xxxx
数据库管理员: +86-xxx-xxxx-xxxx
系统管理员: +86-xxx-xxxx-xxxx
网络安全专家: +86-xxx-xxxx-xxxx
应用开发专家: +86-xxx-xxxx-xxxx
```

### 恢复演练计划

#### 演练频率
- **月度演练**: 单项恢复测试
- **季度演练**: 部分系统恢复
- **年度演练**: 完整灾难恢复

#### 演练内容
```bash
# 1. 数据库恢复演练
./deployment/scripts/disaster-recovery-drill.sh --database

# 2. 配置恢复演练
./deployment/scripts/disaster-recovery-drill.sh --config

# 3. 应用恢复演练
./deployment/scripts/disaster-recovery-drill.sh --application

# 4. 完整恢复演练
./deployment/scripts/disaster-recovery-drill.sh --full
```

## 监控和告警

### 备份监控指标

#### 1. 备份成功率
```yaml
指标: backup_success_rate
目标: > 99%
告警阈值: < 95%
监控频率: 每次备份后
```

#### 2. 备份完成时间
```yaml
指标: backup_duration
目标: < 2小时 (完整备份)
告警阈值: > 3小时
监控频率: 每次备份
```

#### 3. 备份文件大小
```yaml
指标: backup_size
目标: 稳定增长
告警阈值: 异常波动 > 50%
监控频率: 每次备份后
```

#### 4. 云端同步状态
```yaml
指标: cloud_sync_status
目标: 100%同步成功
告警阈值: 同步失败 > 3次
监控频率: 每小时
```

### 告警配置

#### Prometheus告警规则
```yaml
# deployment/monitoring/backup-alerts.yml
groups:
  - name: backup_alerts
    rules:
      - alert: BackupFailed
        expr: backup_status == 0
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "备份失败"
          description: "备份任务已失败超过5分钟"

      - alert: BackupDurationHigh
        expr: backup_duration > 7200
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "备份时间过长"
          description: "备份任务执行时间超过2小时"

      - alert: CloudSyncFailed
        expr: cloud_sync_status == 0
        for: 15m
        labels:
          severity: warning
        annotations:
          summary: "云端同步失败"
          description: "云端备份同步失败超过15分钟"
```

#### 告警通知渠道
```bash
# 邮件通知
SMTP_SERVER=smtp.example.com
SMTP_PORT=587
ALERT_EMAIL=ops@example.com

# Slack通知
SLACK_WEBHOOK_URL=https://hooks.slack.com/...

# 短信通知
SMS_API_KEY=your_api_key
SMS_PHONE=+86-xxx-xxxx-xxxx
```

### 监控仪表板

#### Grafana仪表板
```json
{
  "dashboard": {
    "title": "X402备份监控",
    "panels": [
      {
        "title": "备份成功率",
        "type": "stat",
        "targets": [{"expr": "backup_success_rate"}]
      },
      {
        "title": "备份时间趋势",
        "type": "graph",
        "targets": [{"expr": "backup_duration"}]
      },
      {
        "title": "备份大小趋势",
        "type": "graph",
        "targets": [{"expr": "backup_size"}]
      },
      {
        "title": "云端同步状态",
        "type": "stat",
        "targets": [{"expr": "cloud_sync_status"}]
      }
    ]
  }
}
```

## 测试和验证

### 备份测试

#### 1. 完整性测试
```bash
# 测试备份文件完整性
./backup-db.sh --verify backup.tar.gz

# 测试压缩文件
tar -tzf backup.tar.gz

# 测试文件大小
ls -lh backup.tar.gz
```

#### 2. 恢复测试
```bash
# 测试数据库恢复
./restore-db.sh test_backup.tar.gz --verify

# 测试配置恢复
./backup-config.sh --verify config_backup.tar.gz

# 测试应用恢复
./deployment/scripts/test-recovery.sh
```

#### 3. 性能测试
```bash
# 备份性能测试
time ./backup-db.sh --full

# 恢复性能测试
time ./restore-db.sh backup.tar.gz --full

# 网络传输测试
time ./backup-cloud-sync.sh --upload backup.tar.gz
```

### 验证检查清单

#### 备份验证
- [ ] 备份文件存在
- [ ] 文件大小正常
- [ ] 压缩文件完整
- [ ] 校验和正确
- [ ] 云端同步成功

#### 恢复验证
- [ ] 数据完整性
- [ ] 功能正常
- [ ] 性能正常
- [ ] 安全策略生效
- [ ] 监控数据正常

### 测试报告模板
```markdown
# 备份恢复测试报告

## 测试信息
- 测试日期: 2025-10-28
- 测试人员: 测试工程师
- 测试环境: 生产环境

## 测试结果
### 备份测试
- 完整备份: ✅ 通过
- 增量备份: ✅ 通过
- 配置备份: ✅ 通过

### 恢复测试
- 数据库恢复: ✅ 通过
- 配置恢复: ✅ 通过
- 应用恢复: ✅ 通过

### 性能测试
- 备份时间: 1.5小时 (目标: <2小时)
- 恢复时间: 45分钟 (目标: <1小时)
- 网络传输: 100Mbps (目标: >50Mbps)

## 问题和建议
1. 问题: 无
2. 建议: 继续定期测试

## 结论
备份恢复系统运行正常，建议继续执行现有策略。
```

## 维护和更新

### 日常维护任务

#### 每日检查
```bash
# 检查备份状态
./deployment/scripts/check-backup-status.sh

# 检查云端同步
./backup-cloud-sync.sh --verify

# 检查告警
./deployment/scripts/check-alerts.sh
```

#### 每周维护
```bash
# 清理旧备份
./backup-db.sh --cleanup
./backup-config.sh --cleanup

# 更新监控配置
./deployment/scripts/update-monitoring.sh

# 生成周报
./deployment/scripts/generate-weekly-report.sh
```

#### 每月维护
```bash
# 完整备份测试
./deployment/scripts/test-full-backup.sh

# 灾难恢复演练
./deployment/scripts/disaster-recovery-drill.sh --full

# 性能优化
./deployment/scripts/optimize-backup-performance.sh

# 容量规划
./deployment/scripts/capacity-planning.sh
```

### 策略更新流程

#### 1. 需求收集
- 收集业务需求变化
- 分析系统扩展需求
- 评估风险变化

#### 2. 策略制定
- 制定新的备份策略
- 更新恢复流程
- 修改监控配置

#### 3. 测试验证
- 在测试环境验证
- 执行演练测试
- 性能基准测试

#### 4. 部署实施
- 分阶段部署
- 监控关键指标
- 收集反馈信息

### 版本控制

#### 文档版本管理
```bash
# 备份策略版本
v1.0 - 初始版本 (2025-10-28)
v1.1 - 优化版本 (计划中)

# Git标签
git tag backup-strategy-v1.0
git push origin backup-strategy-v1.0
```

#### 变更日志
```markdown
# 备份策略变更日志

## v1.0 (2025-10-28)
- 初始版本发布
- 完整的备份策略文档
- 灾难恢复计划
- 监控告警配置

## v1.1 (计划中)
- [ ] 优化备份性能
- [ ] 增加新云存储支持
- [ ] 改进监控仪表板
- [ ] 完善自动化流程
```

## 附录

### A. 脚本列表

#### 备份脚本
- `deployment/scripts/backup-db.sh` - 数据库备份
- `deployment/scripts/backup-config.sh` - 配置备份
- `deployment/scripts/backup-cloud-sync.sh` - 云存储同步
- `deployment/scripts/schedule-backup.sh` - 定时备份调度

#### 恢复脚本
- `deployment/scripts/restore-db.sh` - 数据库恢复
- `deployment/scripts/restore-config.sh` - 配置恢复
- `deployment/scripts/restore-app.sh` - 应用恢复

#### 监控脚本
- `deployment/scripts/check-backup-status.sh` - 备份状态检查
- `deployment/scripts/check-cloud-sync.sh` - 云端同步检查
- `deployment/scripts/generate-report.sh` - 报告生成

#### 演练脚本
- `deployment/scripts/disaster-recovery-drill.sh` - 灾难恢复演练
- `deployment/scripts/backup-test.sh` - 备份测试
- `deployment/scripts/performance-test.sh` - 性能测试

### B. 配置文件

#### 环境变量
```bash
# 数据库配置
DB_HOST=localhost
DB_PORT=5432
DB_NAME=x402_production
DB_USER=x402_user
DB_PASSWORD=secure_password

# Supabase配置
SUPABASE_URL=https://fwskzhfgmjwuentoytah.supabase.co
SUPABASE_SERVICE_KEY=your_service_role_key

# 备份配置
BACKUP_DIR=/backup/x402
RETENTION_DAYS=30
COMPRESSION_LEVEL=6

# 云存储配置
CLOUD_PROVIDER=s3
S3_BUCKET=x402-backups
S3_REGION=us-east-1
```

#### Cron配置
```bash
# 完整备份: 每周日凌晨3点
0 3 * * 0 /workspace/deployment/scripts/backup-db.sh --full

# 增量备份: 每天凌晨2点
0 2 * * * /workspace/deployment/scripts/backup-db.sh --incremental

# 配置备份: 每天凌晨1点
0 1 * * * /workspace/deployment/scripts/backup-config.sh --full

# 云端同步: 每6小时
0 */6 * * * /workspace/deployment/scripts/backup-cloud-sync.sh --sync

# 状态检查: 每小时
0 * * * * /workspace/deployment/scripts/check-backup-status.sh
```

### C. 应急联系信息

#### 内部联系
```
技术总监: +86-xxx-xxxx-xxxx
运维经理: +86-xxx-xxxx-xxxx
数据库管理员: +86-xxx-xxxx-xxxx
系统管理员: +86-xxx-xxxx-xxxx
安全专家: +86-xxx-xxxx-xxxx
```

#### 外部联系
```
云服务提供商: support@cloud-provider.com
监控系统厂商: support@monitoring-vendor.com
备份软件厂商: support@backup-vendor.com
```

### D. 法规合规

#### 数据保护法规
- 《网络安全法》
- 《数据安全法》
- 《个人信息保护法》
- GDPR (欧盟)

#### 合规要求
- 数据加密存储
- 访问权限控制
- 操作日志记录
- 定期安全审计

### E. 性能基准

#### 备份性能指标
- 完整备份时间: < 2小时
- 增量备份时间: < 30分钟
- 配置备份时间: < 10分钟
- 云端上传速度: > 50Mbps

#### 恢复性能指标
- 数据库恢复时间: < 1小时
- 配置恢复时间: < 15分钟
- 应用恢复时间: < 30分钟
- 完整系统恢复: < 4小时

#### 存储容量指标
- 数据库备份大小: < 100GB
- 配置备份大小: < 1GB
- 应用备份大小: < 10GB
- 总存储需求: < 500GB

---

**文档结束**

*本文档将根据系统发展和法规要求持续更新。如有疑问或建议，请联系系统运维团队。*

**版本历史**
| 版本 | 日期 | 变更内容 | 作者 |
|------|------|----------|------|
| v1.0 | 2025-10-28 | 初始版本 | 运维团队 |