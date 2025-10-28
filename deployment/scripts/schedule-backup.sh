#!/bin/bash
# 定时备份调度脚本
# 位置: deployment/scripts/schedule-backup.sh
# 用途: 设置自动化备份任务

# 设置备份执行时间
BACKUP_SCHEDULE="0 2 * * *"  # 每天凌晨2点执行
FULL_BACKUP_SCHEDULE="0 3 * * 0"  # 每周日凌晨3点执行完整备份

# 添加到crontab
add_to_crontab() {
    echo "设置定时备份任务..."
    
    # 创建临时crontab文件
    TEMP_CRON="/tmp/x402_cron_backup"
    
    # 导出当前crontab
    crontab -l > "$TEMP_CRON" 2>/dev/null || true
    
    # 添加备份任务
    echo "# X402支付系统定时备份任务" >> "$TEMP_CRON"
    echo "$BACKUP_SCHEDULE $PWD/backup-db.sh --full >> /var/log/x402-backup.log 2>&1" >> "$TEMP_CRON"
    echo "$FULL_BACKUP_SCHEDULE $PWD/backup-db.sh --full --upload >> /var/log/x402-backup-full.log 2>&1" >> "$TEMP_CRON"
    
    # 安装新的crontab
    crontab "$TEMP_CRON"
    
    # 清理临时文件
    rm -f "$TEMP_CRON"
    
    echo "定时备份任务设置完成"
}

# 验证crontab设置
verify_crontab() {
    echo "验证crontab设置..."
    crontab -l | grep x402-backup
}

# 清理旧日志
cleanup_logs() {
    echo "清理旧日志文件..."
    find /var/log -name "x402-backup*.log" -mtime +30 -delete
    echo "日志清理完成"
}

# 主函数
case "${1:-}" in
    --setup)
        add_to_crontab
        verify_crontab
        ;;
    --verify)
        verify_crontab
        ;;
    --cleanup)
        cleanup_logs
        ;;
    --help)
        echo "定时备份调度脚本"
        echo "用法: $0 [选项]"
        echo "选项:"
        echo "  --setup     设置定时备份任务"
        echo "  --verify    验证crontab设置"
        echo "  --cleanup   清理旧日志"
        echo "  --help      显示帮助"
        ;;
    *)
        echo "请使用 --help 查看用法"
        ;;
esac