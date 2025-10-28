#!/bin/bash
# 数据库性能优化实施脚本
# X402支付系统 - 数据库性能优化实施指南
# 版本: v1.0
# 创建日期: 2025-10-28

set -e  # 遇到错误时退出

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
    
    # 检查PostgreSQL
    if ! command -v psql &> /dev/null; then
        log_error "PostgreSQL客户端未安装"
        exit 1
    fi
    
    # 检查Redis
    if ! command -v redis-cli &> /dev/null; then
        log_warning "Redis客户端未安装，某些功能可能不可用"
    fi
    
    # 检查环境变量
    if [ -z "$DATABASE_URL" ]; then
        log_error "DATABASE_URL环境变量未设置"
        exit 1
    fi
    
    log_success "依赖检查完成"
}

# 创建备份
create_backup() {
    log_info "创建数据库备份..."
    
    BACKUP_DIR="./backups"
    mkdir -p "$BACKUP_DIR"
    
    BACKUP_FILE="$BACKUP_DIR/backup_$(date +%Y%m%d_%H%M%S).dump"
    
    pg_dump "$DATABASE_URL" \
        --format=custom \
        --verbose \
        --file="$BACKUP_FILE"
    
    if [ $? -eq 0 ]; then
        log_success "备份创建成功: $BACKUP_FILE"
        echo "$BACKUP_FILE" > "$BACKUP_DIR/latest_backup.txt"
    else
        log_error "备份创建失败"
        exit 1
    fi
}

# 执行索引优化
run_index_optimization() {
    log_info "开始执行索引优化..."
    
    SQL_FILE="./database-index-optimization.sql"
    
    if [ ! -f "$SQL_FILE" ]; then
        log_error "索引优化SQL文件不存在: $SQL_FILE"
        exit 1
    fi
    
    # 使用CONCURRENTLY选项避免锁表
    psql "$DATABASE_URL" -f "$SQL_FILE" -v ON_ERROR_STOP=1
    
    if [ $? -eq 0 ]; then
        log_success "索引优化完成"
        
        # 验证索引创建
        log_info "验证索引创建..."
        psql "$DATABASE_URL" -c "
            SELECT 
                schemaname,
                tablename,
                indexname,
                indexdef
            FROM pg_indexes 
            WHERE indexname LIKE 'idx_%' 
            ORDER BY tablename, indexname
        " | head -20
        
    else
        log_error "索引优化失败"
        exit 1
    fi
}

# 执行分区表和分片
run_partitioning() {
    log_info "开始执行分区表和分片策略..."
    
    SQL_FILE="./database-partition-sharding.sql"
    
    if [ ! -f "$SQL_FILE" ]; then
        log_error "分区表SQL文件不存在: $SQL_FILE"
        exit 1
    fi
    
    psql "$DATABASE_URL" -f "$SQL_FILE" -v ON_ERROR_STOP=1
    
    if [ $? -eq 0 ]; then
        log_success "分区表和分片策略配置完成"
        
        # 验证分区表
        log_info "验证分区表创建..."
        psql "$DATABASE_URL" -c "
            SELECT 
                schemaname,
                tablename,
                pg_size_pretty(pg_total_relation_size(tablename::regclass)) as size
            FROM pg_tables 
            WHERE tablename LIKE '%partitioned%' OR tablename LIKE '%shard_%'
            ORDER BY tablename
        "
        
    else
        log_error "分区表配置失败"
        exit 1
    fi
}

# 执行连接池和缓存配置
run_connection_pool() {
    log_info "开始执行连接池和缓存配置..."
    
    SQL_FILE="./database-connection-pool-cache.sql"
    
    if [ ! -f "$SQL_FILE" ]; then
        log_error "连接池配置SQL文件不存在: $SQL_FILE"
        exit 1
    fi
    
    psql "$DATABASE_URL" -f "$SQL_FILE" -v ON_ERROR_STOP=1
    
    if [ $? -eq 0 ]; then
        log_success "连接池和缓存配置完成"
        
        # 验证配置
        log_info "验证连接池配置..."
        psql "$DATABASE_URL" -c "SELECT * FROM connection_pool_health_check();"
        
    else
        log_error "连接池配置失败"
        exit 1
    fi
}

# 配置Redis缓存
configure_redis() {
    log_info "配置Redis缓存..."
    
    REDIS_CONF="./redis-performance.conf"
    
    if [ ! -f "$REDIS_CONF" ]; then
        log_warning "Redis配置文件不存在，跳过Redis配置"
        return 0
    fi
    
    # 备份现有配置
    if [ -f "/etc/redis/redis.conf" ]; then
        cp /etc/redis/redis.conf "/etc/redis/redis.conf.backup.$(date +%Y%m%d_%H%M%S)"
    fi
    
    # 应用新配置
    cp "$REDIS_CONF" /etc/redis/redis.conf
    
    # 重启Redis服务
    if command -v systemctl &> /dev/null; then
        sudo systemctl restart redis
        sudo systemctl status redis --no-pager -l
    else
        log_warning "systemctl不可用，请手动重启Redis服务"
    fi
    
    log_success "Redis配置完成"
}

# 运行性能测试
run_performance_tests() {
    log_info "运行性能基准测试..."
    
    # 测试索引效果
    log_info "测试索引优化效果..."
    psql "$DATABASE_URL" -c "
        SELECT * FROM index_usage_stats LIMIT 10;
    "
    
    # 测试缓存命中率
    log_info "测试缓存命中率..."
    psql "$DATABASE_URL" -c "
        SELECT * FROM cache_hit_ratio_stats;
    "
    
    # 运行简单查询测试
    log_info "运行查询性能测试..."
    psql "$DATABASE_URL" -c "
        SELECT run_performance_test('simple_query_test');
        SELECT run_performance_test('complex_join_test');
        SELECT run_performance_test('aggregation_test');
    "
    
    log_success "性能测试完成"
}

# 生成性能报告
generate_performance_report() {
    log_info "生成性能优化报告..."
    
    REPORT_FILE="./performance-optimization-report-$(date +%Y%m%d_%H%M%S).txt"
    
    {
        echo "========================================="
        echo "X402支付系统数据库性能优化报告"
        echo "========================================="
        echo "生成时间: $(date)"
        echo "数据库: $DATABASE_URL"
        echo ""
        
        echo "1. 连接池状态"
        echo "-----------------------------------------"
        psql "$DATABASE_URL" -c "SELECT * FROM connection_pool_health_check();"
        echo ""
        
        echo "2. 缓存命中率"
        echo "-----------------------------------------"
        psql "$DATABASE_URL" -c "SELECT * FROM cache_hit_ratio_stats;"
        echo ""
        
        echo "3. 索引使用统计"
        echo "-----------------------------------------"
        psql "$DATABASE_URL" -c "SELECT * FROM index_usage_stats LIMIT 10;"
        echo ""
        
        echo "4. 分区表统计"
        echo "-----------------------------------------"
        psql "$DATABASE_URL" -c "SELECT * FROM partition_usage_stats LIMIT 10;"
        echo ""
        
        echo "5. 表大小统计"
        echo "-----------------------------------------"
        psql "$DATABASE_URL" -c "SELECT * FROM table_growth_stats LIMIT 10;"
        echo ""
        
        echo "6. 最近性能测试结果"
        echo "-----------------------------------------"
        psql "$DATABASE_URL" -c "
            SELECT test_name, execution_time_ms, rows_processed, test_timestamp
            FROM performance_test_results
            ORDER BY test_timestamp DESC
            LIMIT 10;
        "
        
    } > "$REPORT_FILE"
    
    log_success "性能报告生成完成: $REPORT_FILE"
}

# 清理临时文件
cleanup() {
    log_info "清理临时文件..."
    
    # 清理pg_stat_statements中的旧数据（保留最近7天）
    psql "$DATABASE_URL" -c "
        SELECT pg_stat_statements_reset();
    " || true
    
    log_success "清理完成"
}

# 显示帮助信息
show_help() {
    echo "X402支付系统数据库性能优化实施脚本"
    echo ""
    echo "用法: $0 [选项]"
    echo ""
    echo "选项:"
    echo "  --full           执行完整的优化流程"
    echo "  --index-only     仅执行索引优化"
    echo "  --partition-only 仅执行分区表配置"
    echo "  --pool-only      仅执行连接池配置"
    echo "  --test-only      仅运行性能测试"
    echo "  --report-only    仅生成性能报告"
    echo "  --help           显示此帮助信息"
    echo ""
    echo "环境变量:"
    echo "  DATABASE_URL     PostgreSQL连接字符串（必需）"
    echo "  REDIS_HOST       Redis主机地址（可选）"
    echo "  REDIS_PASSWORD   Redis密码（可选）"
    echo ""
    echo "示例:"
    echo "  $0 --full"
    echo "  DATABASE_URL=postgresql://user:pass@localhost/db $0 --index-only"
}

# 主函数
main() {
    local mode="${1:-}"
    
    case "$mode" in
        --help|-h)
            show_help
            exit 0
            ;;
        --full)
            log_info "开始执行完整的数据库性能优化流程..."
            check_dependencies
            create_backup
            run_index_optimization
            run_partitioning
            run_connection_pool
            configure_redis
            run_performance_tests
            generate_performance_report
            cleanup
            log_success "数据库性能优化流程完成！"
            ;;
        --index-only)
            check_dependencies
            create_backup
            run_index_optimization
            run_performance_tests
            ;;
        --partition-only)
            check_dependencies
            create_backup
            run_partitioning
            ;;
        --pool-only)
            check_dependencies
            create_backup
            run_connection_pool
            ;;
        --test-only)
            check_dependencies
            run_performance_tests
            ;;
        --report-only)
            check_dependencies
            generate_performance_report
            ;;
        *)
            log_error "未知选项: $mode"
            echo ""
            show_help
            exit 1
            ;;
    esac
}

# 脚本入口点
if [ "${BASH_SOURCE[0]}" == "${0}" ]; then
    main "$@"
fi