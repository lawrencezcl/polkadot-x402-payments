#!/bin/bash

# 智能合约升级管理器
# 用于管理合约的版本升级和迁移

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# 配置
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONTRACTS_DIR="$SCRIPT_DIR/../contracts"
BACKUP_DIR="$SCRIPT_DIR/../backups"
MIGRATION_DIR="$SCRIPT_DIR/../migrations"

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

# 创建备份
create_backup() {
    local contract_name=$1
    local version=$2
    local backup_file="$BACKUP_DIR/${contract_name}_v${version}_$(date +%Y%m%d_%H%M%S).tar.gz"
    
    log_info "创建备份: $backup_file"
    
    mkdir -p "$BACKUP_DIR"
    
    # 备份合约文件
    if [ -d "$CONTRACTS_DIR/$contract_name" ]; then
        tar -czf "$backup_file" -C "$CONTRACTS_DIR" "$contract_name"
        log_success "备份创建成功: $backup_file"
        echo "$backup_file"
    else
        log_error "合约目录不存在: $CONTRACTS_DIR/$contract_name"
        exit 1
    fi
}

# 验证备份
verify_backup() {
    local backup_file=$1
    
    log_info "验证备份: $backup_file"
    
    if [ ! -f "$backup_file" ]; then
        log_error "备份文件不存在: $backup_file"
        exit 1
    fi
    
    if tar -tzf "$backup_file" >/dev/null 2>&1; then
        log_success "备份文件验证成功"
    else
        log_error "备份文件损坏或格式错误"
        exit 1
    fi
}

# 恢复备份
restore_backup() {
    local backup_file=$1
    local target_dir=$2
    
    log_info "恢复备份: $backup_file"
    
    verify_backup "$backup_file"
    
    mkdir -p "$target_dir"
    tar -xzf "$backup_file" -C "$target_dir"
    
    log_success "备份恢复成功"
}

# 检查合约兼容性
check_compatibility() {
    local old_version=$1
    local new_version=$2
    
    log_info "检查版本兼容性: $old_version -> $new_version"
    
    # 这里可以添加兼容性检查逻辑
    # 例如：检查存储结构变化、API变化等
    
    # 示例：检查存储布局变化
    if [ -f "$CONTRACTS_DIR/x402-payment-v2/src/lib.rs" ] && [ -f "$CONTRACTS_DIR/x402-payment/src/lib.rs" ]; then
        log_info "检查存储布局兼容性..."
        
        # 简单的存储布局检查
        local old_storage=$(grep -c "ink(storage)" "$CONTRACTS_DIR/x402-payment/src/lib.rs" || echo "0")
        local new_storage=$(grep -c "ink(storage)" "$CONTRACTS_DIR/x402-payment-v2/src/lib.rs" || echo "0")
        
        if [ "$old_storage" -ne "$new_storage" ]; then
            log_warning "存储布局可能发生变化，需要迁移脚本"
        fi
    fi
    
    log_success "兼容性检查完成"
}

# 创建迁移脚本
create_migration_script() {
    local from_version=$1
    local to_version=$2
    local migration_file="$MIGRATION_DIR/migration_${from_version}_to_${to_version}.rs"
    
    log_info "创建迁移脚本: $migration_file"
    
    mkdir -p "$MIGRATION_DIR"
    
    cat > "$migration_file" << 'EOF'
use ink::prelude::*;
use ink::storage::Mapping;

/// 迁移辅助函数
pub struct MigrationHelper;

impl MigrationHelper {
    /// 从旧版本迁移存储数据
    pub fn migrate_from_v1_to_v2(
        old_payments: &Mapping<Hash, OldPayment>,
        new_payments: &mut Mapping<Hash, NewPayment>,
        old_balances: &Mapping<AccountId, Balance>,
        new_balances: &mut Mapping<AccountId, Balance>,
    ) -> Result<(), MigrationError> {
        // 迁移支付数据
        // 这里需要根据具体的存储结构来实现
        
        // 示例迁移逻辑
        // for (payment_id, old_payment) in old_payments.iter() {
        //     let new_payment = NewPayment {
        //         payment_id: old_payment.payment_id,
        //         payer: old_payment.payer,
        //         recipient: old_payment.recipient,
        //         amount: old_payment.amount,
        //         paid_amount: old_payment.amount, // 默认全额支付
        //         timestamp: old_payment.timestamp,
        //         status: map_old_status_to_new(old_payment.status),
        //         expiry: old_payment.expiry,
        //         description: old_payment.description,
        //         payment_type: PaymentType::Regular, // 默认类型
        //         metadata: String::new(), // 新字段
        //         fee: calculate_new_fee(old_payment.amount), // 新字段
        //     };
        //     new_payments.insert(payment_id, &new_payment);
        // }
        
        // 迁移余额数据
        // for (account, balance) in old_balances.iter() {
        //     new_balances.insert(account, balance);
        // }
        
        Ok(())
    }
    
    /// 映射旧状态到新状态
    fn map_old_status_to_new(old_status: OldPaymentStatus) -> NewPaymentStatus {
        match old_status {
            OldPaymentStatus::Pending => NewPaymentStatus::Pending,
            OldPaymentStatus::Completed => NewPaymentStatus::Completed,
            OldPaymentStatus::Cancelled => NewPaymentStatus::Cancelled,
            OldPaymentStatus::Expired => NewPaymentStatus::Expired,
        }
    }
    
    /// 计算新版本的手续费
    fn calculate_new_fee(amount: Balance) -> Balance {
        // 根据新版本的费率计算手续费
        (amount * 100) / 10000 // 1% 费率
    }
}

#[derive(Debug, PartialEq, Eq, scale::Encode, scale::Decode)]
#[cfg_attr(feature = "std", derive(scale_info::TypeInfo))]
pub enum MigrationError {
    InvalidData,
    MigrationFailed,
}
EOF
    
    log_success "迁移脚本创建成功: $migration_file"
}

# 执行升级
execute_upgrade() {
    local contract_address=$1
    local new_version=$2
    local admin_address=$3
    local rpc_endpoint=${4:-"wss://rococo-rpc.polkadot.io"}
    local gas_limit=${5:-"1000000000"}
    
    log_info "执行合约升级..."
    log_info "合约地址: $contract_address"
    log_info "新版本: $new_version"
    
    # 构建升级调用
    local upgrade_call="--constructor upgrade_contract --args $new_version"
    
    # 执行升级
    if cargo contract call \
        --url "$rpc_endpoint" \
        --suri "$admin_address" \
        --contract "$contract_address" \
        $upgrade_call \
        --gas "$gas_limit" \
        > upgrade_execution.log 2>&1; then
        
        log_success "合约升级执行成功"
        
        # 验证升级结果
        if verify_upgrade "$contract_address" "$new_version" "$rpc_endpoint"; then
            log_success "升级验证成功"
        else
            log_error "升级验证失败"
            exit 1
        fi
        
    else
        log_error "合约升级执行失败"
        cat upgrade_execution.log
        exit 1
    fi
    
    # 清理临时文件
    rm -f upgrade_execution.log
}

# 验证升级
verify_upgrade() {
    local contract_address=$1
    local expected_version=$2
    local rpc_endpoint=${3:-"wss://rococo-rpc.polkadot.io"}
    
    log_info "验证升级结果..."
    
    # 获取合约版本
    local version_output
    if version_output=$(cargo contract query \
        --url "$rpc_endpoint" \
        --contract "$contract_address" \
        --message get_contract_info \
        2>/dev/null); then
        
        # 解析版本信息（这里需要根据实际输出格式调整）
        local actual_version=$(echo "$version_output" | grep -oP 'version: \K\d+' || echo "0")
        
        if [ "$actual_version" = "$expected_version" ]; then
            log_success "版本验证成功: $actual_version"
            return 0
        else
            log_error "版本验证失败: 期望 $expected_version, 实际 $actual_version"
            return 1
        fi
    else
        log_error "无法获取合约版本信息"
        return 1
    fi
}

# 批量升级
batch_upgrade() {
    local upgrade_file=$1
    
    if [ ! -f "$upgrade_file" ]; then
        log_error "升级配置文件不存在: $upgrade_file"
        exit 1
    fi
    
    log_info "开始批量升级..."
    
    # 解析升级配置
    local contract_count=$(jq '.contracts | length' "$upgrade_file")
    
    for i in $(seq 0 $((contract_count - 1))); do
        local contract_config=$(jq ".contracts[$i]" "$upgrade_file")
        local contract_address=$(echo "$contract_config" | jq -r '.address')
        local new_version=$(echo "$contract_config" | jq -r '.new_version')
        local admin_address=$(echo "$contract_config" | jq -r '.admin_address')
        local rpc_endpoint=$(echo "$contract_config" | jq -r '.rpc_endpoint // "wss://rococo-rpc.polkadot.io"')
        
        log_info "升级合约 $((i + 1))/$contract_count: $contract_address"
        
        execute_upgrade "$contract_address" "$new_version" "$admin_address" "$rpc_endpoint"
        
        # 等待一段时间再进行下一个升级
        sleep 5
    done
    
    log_success "批量升级完成"
}

# 创建升级配置模板
create_upgrade_config() {
    local config_file=$1
    
    cat > "$config_file" << 'EOF'
{
  "description": "X402支付合约批量升级配置",
  "version": "1.0.0",
  "contracts": [
    {
      "address": "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY",
      "new_version": 2,
      "admin_address": "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY",
      "rpc_endpoint": "wss://rococo-rpc.polkadot.io",
      "backup_required": true,
      "migration_script": "migration_v1_to_v2.rs"
    }
  ],
  "upgrade_strategy": {
    "pause_before_upgrade": true,
    "verify_after_each": true,
    "rollback_on_failure": true,
    "delay_between_upgrades": 5
  }
}
EOF
    
    log_success "升级配置模板创建成功: $config_file"
}

# 显示帮助信息
show_help() {
    echo "智能合约升级管理器"
    echo
    echo "用法: $0 [命令] [选项]"
    echo
    echo "命令:"
    echo "  backup <合约名> [版本]     创建合约备份"
    echo "  restore <备份文件> [目标目录] 恢复备份"
    echo "  check-compat <旧版本> <新版本> 检查版本兼容性"
    echo "  create-migration <旧版本> <新版本> 创建迁移脚本"
    echo "  upgrade <地址> <新版本> <管理员地址> [RPC端点] [Gas限制] 执行升级"
    echo "  verify <地址> <期望版本> [RPC端点] 验证升级结果"
    echo "  batch-upgrade <配置文件> 批量升级合约"
    echo "  create-config <配置文件> 创建升级配置模板"
    echo "  help                    显示此帮助信息"
    echo
    echo "示例:"
    echo "  $0 backup x402-payment 1.0.0"
    echo "  $0 restore backups/x402-payment_v1.0.0_20231201_120000.tar.gz contracts/"
    echo "  $0 check-compat 1.0.0 2.0.0"
    echo "  $0 create-migration 1.0.0 2.0.0"
    echo "  $0 upgrade 5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY 2 5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY"
    echo "  $0 verify 5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY 2"
    echo "  $0 batch-upgrade upgrade-config.json"
    echo "  $0 create-config upgrade-config.json"
}

# 主函数
main() {
    case "${1:-help}" in
        "backup")
            if [ -z "$2" ]; then
                log_error "请提供合约名称"
                exit 1
            fi
            create_backup "$2" "${3:-latest}"
            ;;
        "restore")
            if [ -z "$2" ]; then
                log_error "请提供备份文件路径"
                exit 1
            fi
            restore_backup "$2" "${3:-./}"
            ;;
        "check-compat")
            if [ $# -lt 3 ]; then
                log_error "请提供旧版本和新版本"
                exit 1
            fi
            check_compatibility "$2" "$3"
            ;;
        "create-migration")
            if [ $# -lt 3 ]; then
                log_error "请提供旧版本和新版本"
                exit 1
            fi
            create_migration_script "$2" "$3"
            ;;
        "upgrade")
            if [ $# -lt 4 ]; then
                log_error "升级命令需要合约地址、新版本和管理员地址"
                exit 1
            fi
            execute_upgrade "$2" "$3" "$4" "${5:-wss://rococo-rpc.polkadot.io}" "${6:-1000000000}"
            ;;
        "verify")
            if [ $# -lt 3 ]; then
                log_error "验证命令需要合约地址和期望版本"
                exit 1
            fi
            verify_upgrade "$2" "$3" "${4:-wss://rococo-rpc.polkadot.io}"
            ;;
        "batch-upgrade")
            if [ -z "$2" ]; then
                log_error "请提供升级配置文件"
                exit 1
            fi
            batch_upgrade "$2"
            ;;
        "create-config")
            if [ -z "$2" ]; then
                log_error "请提供配置文件路径"
                exit 1
            fi
            create_upgrade_config "$2"
            ;;
        "help"|"-h"|"--help")
            show_help
            ;;
        *)
            log_error "未知命令: $1"
            show_help
            exit 1
            ;;
    esac
}

# 运行主函数
main "$@"
