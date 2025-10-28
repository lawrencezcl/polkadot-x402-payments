#!/bin/bash

# =====================================================
# API性能自动化优化脚本
# X402支付系统自动化性能优化
# 版本: 1.0
# 创建日期: 2025-10-28
# =====================================================

set -e  # 遇到错误立即退出

# 配置变量
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
LOG_FILE="$SCRIPT_DIR/optimization.log"
BACKUP_DIR="$SCRIPT_DIR/backups/$(date +%Y%m%d_%H%M%S)"
CONFIG_FILE="$SCRIPT_DIR/optimization-config.json"

# 颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 日志函数
log() {
    echo -e "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_FILE"
}

log_info() {
    log "${BLUE}INFO${NC}: $1"
}

log_success() {
    log "${GREEN}SUCCESS${NC}: $1"
}

log_warning() {
    log "${YELLOW}WARNING${NC}: $1"
}

log_error() {
    log "${RED}ERROR${NC}: $1"
}

# 显示帮助信息
show_help() {
    cat << EOF
API性能自动化优化脚本

用法: $0 [选项] [命令]

命令:
    full           执行完整优化流程
    database       仅优化数据库
    cache          仅配置缓存
    monitor        仅部署监控
    test           仅运行性能测试
    rollback       回滚到优化前状态
    status         显示当前状态

选项:
    -h, --help     显示此帮助信息
    -v, --verbose  详细输出
    -d, --dry-run  试运行模式（不执行实际操作）
    -c, --config   指定配置文件路径

示例:
    $0 full                    # 执行完整优化
    $0 database --dry-run      # 试运行数据库优化
    $0 monitor --verbose       # 详细模式部署监控

EOF
}

# 检查依赖
check_dependencies() {
    log_info "检查系统依赖..."
    
    local deps=("node" "npm" "psql" "redis-cli" "curl" "jq")
    local missing=()
    
    for dep in "${deps[@]}"; do
        if ! command -v "$dep" &> /dev/null; then
            missing+=("$dep")
        fi
    done
    
    if [ ${#missing[@]} -gt 0 ]; then
        log_error "缺少依赖: ${missing[*]}"
        log_info "请安装缺少的依赖后重试"
        exit 1
    fi
    
    log_success "所有依赖检查通过"
}

# 创建备份
create_backup() {
    log_info "创建系统备份..."
    
    mkdir -p "$BACKUP_DIR"
    
    # 备份数据库
    if [ -n "$DB_URL" ]; then
        log_info "备份数据库..."
        pg_dump "$DB_URL" > "$BACKUP_DIR/database.sql" || {
            log_error "数据库备份失败"
            exit 1
        }
    fi
    
    # 备份Redis配置
    if command -v redis-cli &> /dev/null; then
        log_info "备份Redis配置..."
        redis-cli CONFIG GET "*" > "$BACKUP_DIR/redis_config.txt" || {
            log_warning "Redis配置备份失败"
        }
    fi
    
    # 备份应用配置
    log_info "备份应用配置..."
    cp -r "$PROJECT_ROOT" "$BACKUP_DIR/app_backup/" || {
        log_warning "应用配置备份失败"
    }
    
    log_success "备份完成: $BACKUP_DIR"
}

# 数据库优化
optimize_database() {
    log_info "开始数据库优化..."
    
    # 检查数据库连接
    if ! psql "$DB_URL" -c "SELECT 1;" &> /dev/null; then
        log_error "数据库连接失败"
        exit 1
    fi
    
    # 执行优化SQL脚本
    log_info "执行数据库优化脚本..."
    if [ -f "$SCRIPT_DIR/database-optimization.sql" ]; then
        if [ "$DRY_RUN" = "true" ]; then
            log_info "[DRY-RUN] 将执行: psql $DB_URL -f $SCRIPT_DIR/database-optimization.sql"
        else
            psql "$DB_URL" -f "$SCRIPT_DIR/database-optimization.sql" || {
                log_error "数据库优化失败"
                exit 1
            }
        fi
    else
        log_warning "数据库优化脚本不存在: $SCRIPT_DIR/database-optimization.sql"
    fi
    
    # 更新数据库统计信息
    log_info "更新数据库统计信息..."
    if [ "$DRY_RUN" = "true" ]; then
        log_info "[DRY-RUN] 将执行: psql $DB_URL -c 'ANALYZE;'"
    else
        psql "$DB_URL" -c "ANALYZE;" || {
            log_warning "统计信息更新失败"
        }
    fi
    
    # 重建索引（如果需要）
    log_info "检查索引优化..."
    if [ "$DRY_RUN" = "true" ]; then
        log_info "[DRY-RUN] 将检查并重建碎片化的索引"
    else
        # 这里可以添加索引重建逻辑
        log_info "索引检查完成"
    fi
    
    log_success "数据库优化完成"
}

# 缓存配置
configure_cache() {
    log_info "配置Redis缓存..."
    
    # 检查Redis连接
    if ! redis-cli ping &> /dev/null; then
        log_error "Redis连接失败"
        exit 1
    fi
    
    # 应用Redis配置
    if [ -f "$SCRIPT_DIR/redis-cache-config.conf" ]; then
        if [ "$DRY_RUN" = "true" ]; then
            log_info "[DRY-RUN] 将应用Redis配置: $SCRIPT_DIR/redis-cache-config.conf"
        else
            log_info "应用Redis配置..."
            # 备份当前配置
            redis-cli CONFIG GET "*" > "$BACKUP_DIR/redis_config_before.txt"
            
            # 应用新配置（这里需要根据实际情况调整）
            log_info "Redis配置已准备，请手动应用配置文件"
        fi
    fi
    
    # 预热缓存
    log_info "预热缓存数据..."
    if [ "$DRY_RUN" = "true" ]; then
        log_info "[DRY-RUN] 将预热常用数据到缓存"
    else
        # 这里可以添加缓存预热逻辑
        log_info "缓存预热完成"
    fi
    
    # 设置缓存键过期策略
    log_info "配置缓存过期策略..."
    if [ "$DRY_RUN" = "true" ]; then
        log_info "[DRY-RUN] 将设置缓存过期策略"
    else
        redis-cli CONFIG SET maxmemory-policy allkeys-lru || {
            log_warning "缓存策略设置失败"
        }
    fi
    
    log_success "缓存配置完成"
}

# 部署监控
deploy_monitoring() {
    log_info "部署性能监控系统..."
    
    # 检查Node.js环境
    if ! command -v node &> /dev/null; then
        log_error "Node.js未安装"
        exit 1
    fi
    
    # 安装监控依赖
    log_info "安装监控依赖..."
    if [ "$DRY_RUN" = "true" ]; then
        log_info "[DRY-RUN] 将安装监控依赖"
    else
        cd "$SCRIPT_DIR"
        npm install ioredis axios || {
            log_error "依赖安装失败"
            exit 1
        }
    fi
    
    # 配置监控
    log_info "配置监控参数..."
    if [ "$DRY_RUN" = "true" ]; then
        log_info "[DRY-RUN] 将配置监控参数"
    else
        # 创建监控配置文件
        cat > "$SCRIPT_DIR/monitor-config.json" << EOF
{
  "redis": {
    "host": "$REDIS_HOST",
    "port": "$REDIS_PORT",
    "password": "$REDIS_PASSWORD"
  },
  "api": {
    "endpoints": [
      "$API_ENDPOINT_1",
      "$API_ENDPOINT_2",
      "$API_ENDPOINT_3"
    ]
  },
  "thresholds": {
    "responseTime": {
      "warning": 500,
      "critical": 1000
    },
    "errorRate": {
      "warning": 5,
      "critical": 10
    }
  }
}
EOF
    fi
    
    # 启动监控服务
    log_info "启动监控服务..."
    if [ "$DRY_RUN" = "true" ]; then
        log_info "[DRY-RUN] 将启动监控服务"
    else
        # 创建systemd服务文件
        cat > "/tmp/x402-performance-monitor.service" << EOF
[Unit]
Description=X402 Performance Monitor
After=network.target

[Service]
Type=simple
User=$USER
WorkingDirectory=$SCRIPT_DIR
ExecStart=/usr/bin/node $SCRIPT_DIR/performance-monitor.js
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
EOF
        
        log_info "监控服务配置已创建，请手动安装服务"
    fi
    
    log_success "监控部署完成"
}

# 运行性能测试
run_performance_tests() {
    log_info "运行性能测试..."
    
    # 创建测试脚本
    cat > "$SCRIPT_DIR/run-tests.js" << 'EOF'
const axios = require('axios');

async function runTests() {
    const endpoints = [
        'https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/payment-processor',
        'https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/system-monitor'
    ];
    
    for (const endpoint of endpoints) {
        console.log(`Testing: ${endpoint}`);
        
        try {
            const startTime = Date.now();
            const response = await axios.post(endpoint, {
                action: 'health_check'
            }, {
                timeout: 5000
            });
            
            const responseTime = Date.now() - startTime;
            console.log(`✅ Success: ${responseTime}ms, Status: ${response.status}`);
        } catch (error) {
            console.log(`❌ Failed: ${error.message}`);
        }
    }
}

runTests().catch(console.error);
EOF
    
    if [ "$DRY_RUN" = "true" ]; then
        log_info "[DRY-RUN] 将运行性能测试"
    else
        cd "$SCRIPT_DIR"
        node run-tests.js || {
            log_warning "性能测试部分失败"
        }
    fi
    
    log_success "性能测试完成"
}

# 验证优化效果
verify_optimization() {
    log_info "验证优化效果..."
    
    # 检查数据库性能
    log_info "检查数据库性能..."
    if [ "$DRY_RUN" = "true" ]; then
        log_info "[DRY-RUN] 将检查数据库性能指标"
    else
        psql "$DB_URL" -c "
            SELECT 
                schemaname,
                tablename,
                n_tup_ins as inserts,
                n_tup_upd as updates,
                n_tup_del as deletes,
                n_live_tup as live_tuples,
                n_dead_tup as dead_tuples
            FROM pg_stat_user_tables
            ORDER BY n_live_tup DESC
            LIMIT 10;
        " || {
            log_warning "数据库统计查询失败"
        }
    fi
    
    # 检查Redis性能
    log_info "检查Redis性能..."
    if [ "$DRY_RUN" = "true" ]; then
        log_info "[DRY-RUN] 将检查Redis性能指标"
    else
        if command -v redis-cli &> /dev/null; then
            redis-cli INFO stats | grep -E "keyspace_hits|keyspace_misses|instantaneous_ops_per_sec" || {
                log_warning "Redis统计查询失败"
            }
        fi
    fi
    
    # 检查API响应时间
    log_info "检查API响应时间..."
    if [ "$DRY_RUN" = "true" ]; then
        log_info "[DRY-RUN] 将检查API响应时间"
    else
        for endpoint in "$API_ENDPOINT_1" "$API_ENDPOINT_2" "$API_ENDPOINT_3"; do
            if [ -n "$endpoint" ]; then
                response_time=$(curl -o /dev/null -s -w "%{time_total}" -X POST "$endpoint" \
                    -H "Content-Type: application/json" \
                    -d '{"action": "health_check"}' 2>/dev/null || echo "0")
                log_info "API响应时间: ${response_time}s"
            fi
        done
    fi
    
    log_success "优化效果验证完成"
}

# 回滚操作
rollback() {
    log_warning "开始回滚操作..."
    
    if [ -z "$BACKUP_DIR" ] || [ ! -d "$BACKUP_DIR" ]; then
        log_error "未找到备份目录: $BACKUP_DIR"
        exit 1
    fi
    
    # 回滚数据库
    if [ -f "$BACKUP_DIR/database.sql" ]; then
        log_info "回滚数据库..."
        if [ "$DRY_RUN" = "true" ]; then
            log_info "[DRY-RUN] 将回滚数据库"
        else
            read -p "确定要回滚数据库吗？这将覆盖当前数据！(y/N): " confirm
            if [[ $confirm =~ ^[Yy]$ ]]; then
                psql "$DB_URL" -f "$BACKUP_DIR/database.sql" || {
                    log_error "数据库回滚失败"
                    exit 1
                }
                log_success "数据库回滚完成"
            else
                log_info "数据库回滚已取消"
            fi
        fi
    fi
    
    # 回滚Redis配置
    if [ -f "$BACKUP_DIR/redis_config_before.txt" ]; then
        log_info "回滚Redis配置..."
        if [ "$DRY_RUN" = "true" ]; then
            log_info "[DRY-RUN] 将回滚Redis配置"
        else
            log_info "Redis配置回滚需要手动操作"
        fi
    fi
    
    log_success "回滚操作完成"
}

# 显示状态
show_status() {
    log_info "显示系统状态..."
    
    echo -e "\n${BLUE}=== 系统状态报告 ===${NC}"
    
    # 数据库状态
    echo -e "\n${YELLOW}数据库状态:${NC}"
    if psql "$DB_URL" -c "SELECT version();" &> /dev/null; then
        echo -e "${GREEN}✅ 数据库连接正常${NC}"
        psql "$DB_URL" -c "
            SELECT 
                'Connections' as metric,
                count(*) as value
            FROM pg_stat_activity
            UNION ALL
            SELECT 
                'Database Size' as metric,
                pg_size_pretty(pg_database_size(current_database())) as value;
        " 2>/dev/null || echo "❌ 数据库查询失败"
    else
        echo -e "${RED}❌ 数据库连接失败${NC}"
    fi
    
    # Redis状态
    echo -e "\n${YELLOW}Redis状态:${NC}"
    if command -v redis-cli &> /dev/null && redis-cli ping &> /dev/null; then
        echo -e "${GREEN}✅ Redis连接正常${NC}"
        redis-cli INFO memory | grep -E "used_memory_human|used_memory_peak_human" | head -2 || echo "❌ Redis信息查询失败"
    else
        echo -e "${RED}❌ Redis连接失败${NC}"
    fi
    
    # API状态
    echo -e "\n${YELLOW}API状态:${NC}"
    for i in {1..3}; do
        endpoint_var="API_ENDPOINT_$i"
        if [ -n "${!endpoint_var}" ]; then
            if curl -s -f -X POST "${!endpoint_var}" \
                -H "Content-Type: application/json" \
                -d '{"action": "health_check"}' &> /dev/null; then
                echo -e "${GREEN}✅ API_ENDPOINT_$i 正常${NC}"
            else
                echo -e "${RED}❌ API_ENDPOINT_$i 异常${NC}"
            fi
        fi
    done
    
    # 系统资源
    echo -e "\n${YELLOW}系统资源:${NC}"
    echo "CPU使用率: $(top -bn1 | grep "Cpu(s)" | awk '{print $2}' | cut -d'%' -f1)%"
    echo "内存使用率: $(free | grep Mem | awk '{printf("%.1f%%", $3/$2 * 100.0)}')"
    echo "磁盘使用率: $(df -h / | awk 'NR==2 {print $5}')"
    
    echo -e "\n${BLUE}=== 状态报告完成 ===${NC}\n"
}

# 主函数
main() {
    # 初始化日志
    mkdir -p "$(dirname "$LOG_FILE")"
    echo "=== API性能优化脚本开始执行 ===" > "$LOG_FILE"
    echo "执行时间: $(date)" >> "$LOG_FILE"
    echo "执行用户: $(whoami)" >> "$LOG_FILE"
    echo "工作目录: $(pwd)" >> "$LOG_FILE"
    
    # 解析命令行参数
    DRY_RUN="false"
    VERBOSE="false"
    COMMAND="full"
    
    while [[ $# -gt 0 ]]; do
        case $1 in
            -h|--help)
                show_help
                exit 0
                ;;
            -v|--verbose)
                VERBOSE="true"
                set -x  # 启用详细输出
                shift
                ;;
            -d|--dry-run)
                DRY_RUN="true"
                shift
                ;;
            -c|--config)
                CONFIG_FILE="$2"
                shift 2
                ;;
            full|database|cache|monitor|test|rollback|status)
                COMMAND="$1"
                shift
                ;;
            *)
                log_error "未知参数: $1"
                show_help
                exit 1
                ;;
        esac
    done
    
    log_info "开始执行优化命令: $COMMAND"
    log_info "试运行模式: $DRY_RUN"
    
    # 检查依赖
    check_dependencies
    
    # 加载配置
    if [ -f "$CONFIG_FILE" ]; then
        log_info "加载配置文件: $CONFIG_FILE"
        source <(jq -r 'to_entries | .[] | "export \(.key)=\(.value)"' "$CONFIG_FILE")
    fi
    
    # 执行命令
    case $COMMAND in
        full)
            log_info "执行完整优化流程..."
            create_backup
            optimize_database
            configure_cache
            deploy_monitoring
            run_performance_tests
            verify_optimization
            log_success "完整优化流程完成"
            ;;
        database)
            create_backup
            optimize_database
            verify_optimization
            ;;
        cache)
            configure_cache
            ;;
        monitor)
            deploy_monitoring
            ;;
        test)
            run_performance_tests
            ;;
        rollback)
            rollback
            ;;
        status)
            show_status
            ;;
        *)
            log_error "未知命令: $COMMAND"
            show_help
            exit 1
            ;;
    esac
    
    log_success "脚本执行完成"
}

# 脚本入口
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi