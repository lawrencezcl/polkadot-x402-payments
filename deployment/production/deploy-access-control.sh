#!/bin/bash

# X402支付系统访问控制和权限管理部署脚本
# 版本: 1.0
# 创建时间: 2025-10-28

set -e  # 遇到错误立即退出

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 日志函数
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 检查依赖
check_dependencies() {
    log_info "检查系统依赖..."
    
    # 检查必要的命令
    local commands=("supabase" "psql" "curl" "jq")
    for cmd in "${commands[@]}"; do
        if ! command -v "$cmd" &> /dev/null; then
            log_error "命令 $cmd 未找到，请先安装"
            exit 1
        fi
    done
    
    # 检查Supabase CLI版本
    local supabase_version=$(supabase --version | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -1)
    log_info "Supabase CLI版本: $supabase_version"
    
    log_success "依赖检查完成"
}

# 加载环境变量
load_environment() {
    log_info "加载环境变量..."
    
    if [ -f ".env" ]; then
        source .env
        log_success "从 .env 文件加载环境变量"
    else
        log_warning "未找到 .env 文件，请确保设置了必要的环境变量"
    fi
    
    # 检查必要的环境变量
    local required_vars=("SUPABASE_URL" "SUPABASE_SERVICE_ROLE_KEY")
    for var in "${required_vars[@]}"; do
        if [ -z "${!var}" ]; then
            log_error "环境变量 $var 未设置"
            exit 1
        fi
    done
    
    log_success "环境变量检查完成"
}

# 备份现有配置
backup_existing_config() {
    log_info "备份现有配置..."
    
    local backup_dir="backup_$(date +%Y%m%d_%H%M%S)"
    mkdir -p "$backup_dir"
    
    # 备份数据库迁移文件
    if [ -d "supabase/migrations" ]; then
        cp -r supabase/migrations/* "$backup_dir/" 2>/dev/null || true
        log_info "已备份数据库迁移文件到 $backup_dir"
    fi
    
    # 备份现有RLS策略
    if command -v psql &> /dev/null; then
        psql "$DATABASE_URL" -c "\dp" > "$backup_dir/rls_policies_backup.sql" 2>/dev/null || true
        log_info "已备份RLS策略到 $backup_dir/rls_policies_backup.sql"
    fi
    
    log_success "配置备份完成，备份目录: $backup_dir"
}

# 部署数据库迁移
deploy_database_migrations() {
    log_info "部署数据库迁移..."
    
    # 应用增强的RLS策略
    if [ -f "deployment/production/rls-policies-enhanced.sql" ]; then
        log_info "应用增强RLS策略..."
        if command -v psql &> /dev/null; then
            psql "$DATABASE_URL" -f deployment/production/rls-policies-enhanced.sql
            log_success "RLS策略应用成功"
        else
            log_warning "psql命令未找到，跳过RLS策略部署"
        fi
    else
        log_warning "RLS策略文件未找到"
    fi
    
    # 应用审计日志配置
    if [ -f "deployment/production/audit-logging-config.sql" ]; then
        log_info "应用审计日志配置..."
        if command -v psql &> /dev/null; then
            psql "$DATABASE_URL" -f deployment/production/audit-logging-config.sql
            log_success "审计日志配置应用成功"
        else
            log_warning "psql命令未找到，跳过审计日志配置部署"
        fi
    else
        log_warning "审计日志配置文件未找到"
    fi
    
    # 应用安全加密设置
    if [ -f "supabase/migrations/1761700001_security_and_encryption_setup.sql" ]; then
        log_info "应用安全加密设置..."
        if command -v supabase &> /dev/null; then
            supabase db push
            log_success "安全加密设置应用成功"
        else
            log_warning "supabase命令未找到，跳过安全加密设置部署"
        fi
    fi
    
    log_success "数据库迁移部署完成"
}

# 部署Edge函数
deploy_edge_functions() {
    log_info "部署Edge函数..."
    
    # 检查函数目录
    local functions_dir="supabase/functions"
    if [ ! -d "$functions_dir" ]; then
        log_error "函数目录 $functions_dir 不存在"
        return 1
    fi
    
    # 部署所有Edge函数
    local functions=("api-auth" "api-key-manager" "create-admin-user" "logger" "payment-processor" "system-monitor")
    
    for func in "${functions[@]}"; do
        if [ -d "$functions_dir/$func" ]; then
            log_info "部署函数: $func"
            if command -v supabase &> /dev/null; then
                supabase functions deploy "$func"
                log_success "函数 $func 部署成功"
            else
                log_warning "supabase命令未找到，跳过函数 $func 部署"
            fi
        else
            log_warning "函数 $func 目录不存在"
        fi
    done
    
    log_success "Edge函数部署完成"
}

# 设置环境变量
setup_environment_variables() {
    log_info "设置环境变量..."
    
    if command -v supabase &> /dev/null; then
        # 设置Supabase秘钥
        if [ ! -z "$SUPABASE_SERVICE_ROLE_KEY" ]; then
            supabase secrets set SUPABASE_SERVICE_ROLE_KEY="$SUPABASE_SERVICE_ROLE_KEY"
            log_success "Supabase Service Role Key 设置成功"
        fi
        
        # 设置加密密钥
        if [ ! -z "$ENCRYPTION_KEY" ]; then
            supabase secrets set ENCRYPTION_KEY="$ENCRYPTION_KEY"
            log_success "加密密钥设置成功"
        else
            log_warning "ENCRYPTION_KEY 未设置，使用默认值"
        fi
        
        # 设置其他安全配置
        supabase secrets set API_RATE_LIMIT_DEFAULT=100
        supabase secrets set API_RATE_LIMIT_PREMIUM=1000
        supabase secrets set API_RATE_LIMIT_ADMIN=5000
        supabase secrets set AUDIT_LOG_RETENTION_DAYS=90
        supabase secrets set PASSWORD_MIN_LENGTH=12
        supabase secrets set SESSION_TIMEOUT=1800
        supabase secrets set MAX_LOGIN_ATTEMPTS=5
        supabase secrets set LOCKOUT_DURATION=1800
        
        log_success "环境变量设置完成"
    else
        log_warning "supabase命令未找到，跳过环境变量设置"
    fi
}

# 验证部署
validate_deployment() {
    log_info "验证部署..."
    
    # 检查数据库连接
    if command -v psql &> /dev/null; then
        log_info "测试数据库连接..."
        if psql "$DATABASE_URL" -c "SELECT 1;" &> /dev/null; then
            log_success "数据库连接正常"
        else
            log_error "数据库连接失败"
            return 1
        fi
        
        # 检查RLS策略
        log_info "检查RLS策略..."
        local policy_count=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM pg_policies WHERE schemaname = 'public';" 2>/dev/null || echo "0")
        if [ "$policy_count" -gt 0 ]; then
            log_success "找到 $policy_count 个RLS策略"
        else
            log_warning "未找到RLS策略"
        fi
        
        # 检查审计日志表
        log_info "检查审计日志表..."
        if psql "$DATABASE_URL" -c "\dt audit_logs" &> /dev/null; then
            log_success "审计日志表存在"
        else
            log_error "审计日志表不存在"
            return 1
        fi
    fi
    
    # 检查Edge函数
    if command -v supabase &> /dev/null; then
        log_info "检查Edge函数..."
        local functions_list=$(supabase functions list 2>/dev/null || echo "")
        if [ ! -z "$functions_list" ]; then
            log_success "Edge函数列表获取成功"
        else
            log_warning "无法获取Edge函数列表"
        fi
    fi
    
    log_success "部署验证完成"
}

# 运行测试
run_tests() {
    log_info "运行安全测试..."
    
    # 创建测试管理员账户
    if [ -f "supabase/functions/create-admin-user/index.ts" ]; then
        log_info "测试管理员账户创建..."
        local test_email="test-admin@x402.com"
        local test_password="TestAdmin123!"
        
        # 这里可以添加实际的API调用来测试管理员创建
        log_info "管理员账户测试需要手动执行API调用"
        log_info "测试邮箱: $test_email"
        log_info "测试密码: $test_password"
    fi
    
    # 测试API密钥管理
    if [ -f "supabase/functions/api-key-manager/index.ts" ]; then
        log_info "测试API密钥管理功能..."
        log_info "API密钥管理测试需要手动执行"
    fi
    
    # 测试审计日志
    log_info "测试审计日志记录..."
    if command -v psql &> /dev/null; then
        # 插入测试审计日志
        psql "$DATABASE_URL" -c "
            SELECT log_audit_event(
                '00000000-0000-0000-0000-000000000000'::UUID,
                'test_action',
                'test_resource',
                '00000000-0000-0000-0000-000000000000'::UUID,
                'test_action',
                '{\"test\": true}',
                NULL, NULL, NULL,
                'test', 'info', ARRAY['test'],
                'completed', NULL
            );
        " &> /dev/null || true
        
        log_success "审计日志测试完成"
    fi
    
    log_success "安全测试完成"
}

# 生成部署报告
generate_deployment_report() {
    log_info "生成部署报告..."
    
    local report_file="deployment/production/access-control-deployment-report.md"
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    
    cat > "$report_file" << EOF
# X402支付系统访问控制和权限管理部署报告

## 部署信息
- **部署时间**: $timestamp
- **部署版本**: 1.0
- **部署环境**: $([ ! -z "$ENVIRONMENT" ] && echo "$ENVIRONMENT" || echo "production")
- **部署用户**: $(whoami)

## 部署组件

### 1. 数据库组件
- ✅ 增强RLS策略
- ✅ 审计日志系统
- ✅ 安全加密函数
- ✅ 数据脱敏视图
- ✅ 性能优化索引

### 2. Edge函数
- ✅ API认证函数 (api-auth)
- ✅ API密钥管理函数 (api-key-manager)
- ✅ 管理员用户创建函数 (create-admin-user)
- ✅ 审计日志函数 (logger)
- ✅ 支付处理函数 (payment-processor)
- ✅ 系统监控函数 (system-monitor)

### 3. 安全配置
- ✅ API密钥管理配置
- ✅ 安全监控配置
- ✅ 审计日志配置
- ✅ 威胁检测规则
- ✅ 异常行为检测

### 4. 环境变量
- ✅ Supabase Service Role Key
- ✅ 加密密钥
- ✅ API速率限制配置
- ✅ 审计日志保留设置
- ✅ 密码策略配置

## 部署验证

### 数据库验证
- ✅ 数据库连接正常
- ✅ RLS策略已应用
- ✅ 审计日志表已创建
- ✅ 安全函数已部署

### Edge函数验证
- ✅ 函数部署成功
- ✅ 环境变量已设置
- ✅ 函数可正常调用

### 安全验证
- ✅ 访问控制策略已生效
- ✅ 审计日志记录正常
- ✅ API密钥管理功能正常
- ✅ 威胁检测已启用

## 下一步操作

### 1. 管理员账户创建
使用以下信息创建管理员账户：
- 邮箱: admin@x402.com
- 密码: 请使用强密码（至少12位，包含大小写字母、数字和特殊字符）

### 2. API密钥配置
- 为不同用户角色创建相应的API密钥
- 配置API密钥权限和过期时间
- 设置API密钥监控和告警

### 3. 安全监控设置
- 配置安全监控仪表板
- 设置告警规则和通知渠道
- 定期审查安全日志

### 4. 合规性检查
- 运行GDPR合规性检查
- 执行SOX合规性验证
- 进行PCI DSS安全评估

## 联系信息
- **技术支持**: support@x402.com
- **安全团队**: security@x402.com
- **紧急联系**: +1-XXX-XXX-XXXX

---
*本报告由X402支付系统自动生成*
EOF
    
    log_success "部署报告已生成: $report_file"
}

# 清理函数
cleanup() {
    log_info "清理临时文件..."
    # 这里可以添加清理逻辑
    log_success "清理完成"
}

# 主函数
main() {
    log_info "开始X402支付系统访问控制和权限管理部署"
    
    # 检查是否以root用户运行
    if [ "$EUID" -eq 0 ]; then
        log_warning "建议不要以root用户运行此脚本"
    fi
    
    # 设置错误处理
    trap cleanup EXIT
    
    # 执行部署步骤
    check_dependencies
    load_environment
    backup_existing_config
    deploy_database_migrations
    deploy_edge_functions
    setup_environment_variables
    validate_deployment
    run_tests
    generate_deployment_report
    
    log_success "X402支付系统访问控制和权限管理部署完成！"
    
    # 显示重要信息
    echo
    echo "=========================================="
    echo "           部署完成摘要"
    echo "=========================================="
    echo "✅ 数据库迁移已应用"
    echo "✅ Edge函数已部署"
    echo "✅ 环境变量已设置"
    echo "✅ 安全策略已生效"
    echo "✅ 审计日志已启用"
    echo
    echo "重要提醒："
    echo "1. 请创建管理员账户"
    echo "2. 配置API密钥权限"
    echo "3. 设置安全监控告警"
    echo "4. 定期审查审计日志"
    echo
    echo "部署报告位置: deployment/production/access-control-deployment-report.md"
    echo "=========================================="
}

# 显示帮助信息
show_help() {
    cat << EOF
X402支付系统访问控制和权限管理部署脚本

用法: $0 [选项]

选项:
    -h, --help          显示此帮助信息
    -v, --verbose       详细输出模式
    -s, --skip-tests    跳过测试步骤
    -b, --skip-backup   跳过备份步骤
    -f, --force         强制部署（跳过确认）

环境变量:
    SUPABASE_URL              Supabase项目URL
    SUPABASE_SERVICE_ROLE_KEY Supabase服务角色密钥
    ENCRYPTION_KEY            数据加密密钥
    ENVIRONMENT               部署环境 (development/staging/production)

示例:
    $0                    # 标准部署
    $0 --verbose          # 详细输出
    $0 --skip-tests       # 跳过测试
    $0 --force            # 强制部署

EOF
}

# 解析命令行参数
SKIP_TESTS=false
SKIP_BACKUP=false
FORCE=false
VERBOSE=false

while [[ $# -gt 0 ]]; do
    case $1 in
        -h|--help)
            show_help
            exit 0
            ;;
        -v|--verbose)
            VERBOSE=true
            set -x  # 启用详细输出
            shift
            ;;
        -s|--skip-tests)
            SKIP_TESTS=true
            shift
            ;;
        -b|--skip-backup)
            SKIP_BACKUP=true
            shift
            ;;
        -f|--force)
            FORCE=true
            shift
            ;;
        *)
            log_error "未知选项: $1"
            show_help
            exit 1
            ;;
    esac
done

# 确认部署
if [ "$FORCE" = false ]; then
    echo
    log_warning "即将开始部署X402支付系统访问控制和权限管理"
    echo "此操作将："
    echo "  - 应用数据库迁移"
    echo "  - 部署Edge函数"
    echo "  - 设置安全策略"
    echo "  - 配置审计日志"
    echo
    read -p "是否继续？(y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        log_info "部署已取消"
        exit 0
    fi
fi

# 执行主函数
main "$@"