use ink::prelude::*;
use scale::{Decode, Encode};

/// 超时配置
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub struct TimeoutConfig {
    /// 超时区块数
    pub timeout_blocks: u32,
    /// 创建时间戳
    pub created_at: u64,
    /// 是否启用自动退款
    pub auto_refund_enabled: bool,
    /// 退款延迟区块数（可选）
    pub refund_delay_blocks: Option<u32>,
}

impl TimeoutConfig {
    /// 创建新的超时配置
    pub fn new(timeout_blocks: u32) -> Self {
        let created_at = ink::env::block_number::<ink::env::DefaultEnvironment>();

        Self {
            timeout_blocks,
            created_at,
            auto_refund_enabled: true,
            refund_delay_blocks: None,
        }
    }

    /// 创建带延迟退款配置
    pub fn with_refund_delay(timeout_blocks: u32, refund_delay_blocks: u32) -> Self {
        let created_at = ink::env::block_number::<ink::env::DefaultEnvironment>();

        Self {
            timeout_blocks,
            created_at,
            auto_refund_enabled: true,
            refund_delay_blocks: Some(refund_delay_blocks),
        }
    }

    /// 创建禁用自动退款的配置
    pub fn with_manual_refund(timeout_blocks: u32) -> Self {
        let created_at = ink::env::block_number::<ink::env::DefaultEnvironment>();

        Self {
            timeout_blocks,
            created_at,
            auto_refund_enabled: false,
            refund_delay_blocks: None,
        }
    }

    /// 检查是否已过期
    pub fn is_expired(&self) -> bool {
        let current_block = ink::env::block_number::<ink::env::DefaultEnvironment>();
        current_block >= self.created_at + self.timeout_blocks as u64
    }

    /// 获取剩余区块数
    pub fn get_remaining_blocks(&self) -> i64 {
        let current_block = ink::env::block_number::<ink::env::DefaultEnvironment>();
        let expiration_block = self.created_at + self.timeout_blocks as u64;
        
        if current_block >= expiration_block {
            0
        } else {
            (expiration_block - current_block) as i64
        }
    }

    /// 获取退款时间
    pub fn get_refund_time(&self) -> u64 {
        if let Some(delay) = self.refund_delay_blocks {
            self.created_at + self.timeout_blocks as u64 + delay as u64
        } else {
            self.created_at + self.timeout_blocks as u64
        }
    }
}

/// 超时记录
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub struct TimeoutRecord {
    /// 支付ID
    pub payment_id: Hash,
    /// 超时配置
    pub config: TimeoutConfig,
    /// 退款状态
    pub refund_status: RefundStatus,
    /// 处理时间戳
    pub processed_at: Option<u64>,
    /// 退款原因
    pub refund_reason: Option<String>,
}

impl TimeoutRecord {
    /// 创建新的超时记录
    pub fn new(payment_id: Hash, config: TimeoutConfig) -> Self {
        Self {
            payment_id,
            config,
            refund_status: RefundStatus::Pending,
            processed_at: None,
            refund_reason: None,
        }
    }

    /// 检查是否可以退款
    pub fn can_refund(&self) -> bool {
        match self.refund_status {
            RefundStatus::Pending => self.config.is_expired(),
            RefundStatus::Delayed => {
                let current_block = ink::env::block_number::<ink::env::DefaultEnvironment>();
                current_block >= self.config.get_refund_time()
            }
            _ => false,
        }
    }

    /// 执行退款
    pub fn execute_refund(&mut self, reason: String) {
        self.refund_status = RefundStatus::Completed;
        self.processed_at = Some(ink::env::block_number::<ink::env::DefaultEnvironment>());
        self.refund_reason = Some(reason);
    }

    /// 延迟退款
    pub fn delay_refund(&mut self) {
        self.refund_status = RefundStatus::Delayed;
    }

    /// 取消退款
    pub fn cancel_refund(&mut self) {
        self.refund_status = RefundStatus::Cancelled;
    }
}

/// 退款状态
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub enum RefundStatus {
    /// 等待退款
    Pending,
    /// 延迟退款
    Delayed,
    /// 已退款
    Completed,
    /// 已取消
    Cancelled,
    /// 退款失败
    Failed,
}

/// 超时管理器
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub struct TimeoutManager {
    /// 超时记录存储映射
    timeout_records: ink::storage::Mapping<Hash, TimeoutRecord>,
    /// 待处理的超时支付
    pending_timeouts: ink::storage::Mapping<u64, Vec<Hash>>,
    /// 超时统计
    timeout_stats: ink::storage::Mapping<AccountId, TimeoutStats>,
}

impl TimeoutManager {
    /// 创建新的超时管理器
    pub fn new() -> Self {
        Self {
            timeout_records: ink::storage::Mapping::new(),
            pending_timeouts: ink::storage::Mapping::new(),
            timeout_stats: ink::storage::Mapping::new(),
        }
    }

    /// 设置超时配置
    pub fn set_timeout(
        &mut self,
        payment_id: Hash,
        config: TimeoutConfig,
    ) -> Result<(), super::errors::TimeoutError> {
        // 检查是否已存在
        if self.timeout_records.contains(&payment_id) {
            return Err(super::errors::TimeoutError::TimeoutAlreadySet);
        }

        let record = TimeoutRecord::new(payment_id, config.clone());
        
        // 存储记录
        self.timeout_records.insert(&payment_id, &record);

        // 添加到待处理列表
        let expiration_block = config.created_at + config.timeout_blocks as u64;
        let mut pending_list = self.pending_timeouts.get(&expiration_block).unwrap_or_default();
        pending_list.push(payment_id);
        self.pending_timeouts.insert(&expiration_block, &pending_list);

        Ok(())
    }

    /// 更新超时配置
    pub fn update_timeout(
        &mut self,
        payment_id: Hash,
        new_config: TimeoutConfig,
    ) -> Result<(), super::errors::TimeoutError> {
        let mut record = self.timeout_records.get(&payment_id)
            .ok_or(super::errors::TimeoutError::TimeoutNotFound)?;

        // 检查是否可以更新
        if record.refund_status != RefundStatus::Pending {
            return Err(super::errors::TimeoutError::CannotUpdate);
        }

        record.config = new_config;
        self.timeout_records.insert(&payment_id, &record);

        Ok(())
    }

    /// 检查是否已过期
    pub fn is_expired(&self, payment_id: Hash) -> Result<bool, super::errors::TimeoutError> {
        let record = self.timeout_records.get(&payment_id)
            .ok_or(super::errors::TimeoutError::TimeoutNotFound)?;
        
        Ok(record.config.is_expired())
    }

    /// 获取超时记录
    pub fn get_timeout_record(&self, payment_id: Hash) -> Result<TimeoutRecord, super::errors::TimeoutError> {
        self.timeout_records.get(&payment_id)
            .ok_or(super::errors::TimeoutError::TimeoutNotFound)
    }

    /// 获取剩余区块数
    pub fn get_remaining_blocks(&self, payment_id: Hash) -> Result<i64, super::errors::TimeoutError> {
        let record = self.timeout_records.get(&payment_id)
            .ok_or(super::errors::TimeoutError::TimeoutNotFound)?;
        
        Ok(record.config.get_remaining_blocks())
    }

    /// 执行退款
    pub fn execute_refund(
        &mut self,
        payment_id: Hash,
        reason: String,
    ) -> Result<(), super::errors::TimeoutError> {
        let mut record = self.timeout_records.get(&payment_id)
            .ok_or(super::errors::TimeoutError::TimeoutNotFound)?;

        // 检查是否可以退款
        if !record.can_refund() {
            return Err(super::errors::TimeoutError::CannotRefund);
        }

        // 执行退款
        record.execute_refund(reason.clone());
        self.timeout_records.insert(&payment_id, &record);

        // 从待处理列表中移除
        let expiration_block = record.config.created_at + record.config.timeout_blocks as u64;
        let mut pending_list = self.pending_timeouts.get(&expiration_block).unwrap_or_default();
        pending_list.retain(|&id| id != payment_id);
        self.pending_timeouts.insert(&expiration_block, &pending_list);

        Ok(())
    }

    /// 延迟退款
    pub fn delay_refund(&mut self, payment_id: Hash) -> Result<(), super::errors::TimeoutError> {
        let mut record = self.timeout_records.get(&payment_id)
            .ok_or(super::errors::TimeoutError::TimeoutNotFound)?;

        if record.config.refund_delay_blocks.is_none() {
            return Err(super::errors::TimeoutError::NoDelayConfigured);
        }

        record.delay_refund();
        self.timeout_records.insert(&payment_id, &record);

        Ok(())
    }

    /// 取消退款
    pub fn cancel_refund(&mut self, payment_id: Hash) -> Result<(), super::errors::TimeoutError> {
        let mut record = self.timeout_records.get(&payment_id)
            .ok_or(super::errors::TimeoutError::TimeoutNotFound)?;

        record.cancel_refund();
        self.timeout_records.insert(&payment_id, &record);

        Ok(())
    }

    /// 批量处理超时支付
    pub fn process_expired_payments(&mut self) -> Vec<Hash> {
        let current_block = ink::env::block_number::<ink::env::DefaultEnvironment>();
        let mut processed_payments = Vec::new();

        // 获取当前区块的待处理超时
        if let Some(pending_list) = self.pending_timeouts.get(&current_block) {
            for payment_id in pending_list.clone() {
                if let Some(mut record) = self.timeout_records.get(&payment_id) {
                    if record.config.is_expired() && record.config.auto_refund_enabled {
                        // 自动退款
                        record.execute_refund("Automatic timeout refund".to_string());
                        self.timeout_records.insert(&payment_id, &record);
                        processed_payments.push(payment_id);
                    }
                }
            }

            // 清空待处理列表
            self.pending_timeouts.insert(&current_block, &Vec::new());
        }

        processed_payments
    }

    /// 获取当前区块的超时支付
    pub fn get_current_block_timeouts(&self) -> Vec<Hash> {
        let current_block = ink::env::block_number::<ink::env::DefaultEnvironment>();
        self.pending_timeouts.get(&current_block).unwrap_or_default()
    }

    /// 清理过期的待处理记录
    pub fn cleanup_expired_records(&mut self) {
        let current_block = ink::env::block_number::<ink::env::DefaultEnvironment>();
        
        // 这里可以添加清理逻辑，删除过期的待处理记录
        // 简化实现，实际应用中需要更复杂的逻辑
        let _ = current_block; // 避免未使用警告
    }

    /// 获取超时统计
    pub fn get_timeout_stats(&self, account: AccountId) -> TimeoutStats {
        self.timeout_stats.get(&account).unwrap_or_default()
    }

    /// 更新超时统计
    pub fn update_timeout_stats(&mut self, account: AccountId, stats: TimeoutStats) {
        self.timeout_stats.insert(&account, &stats);
    }

    /// 删除超时记录
    pub fn delete_timeout_record(&mut self, payment_id: Hash) -> Result<(), super::errors::TimeoutError> {
        if !self.timeout_records.contains(&payment_id) {
            return Err(super::errors::TimeoutError::TimeoutNotFound);
        }

        let record = self.timeout_records.get(&payment_id).unwrap();
        let expiration_block = record.config.created_at + record.config.timeout_blocks as u64;

        // 从待处理列表中移除
        let mut pending_list = self.pending_timeouts.get(&expiration_block).unwrap_or_default();
        pending_list.retain(|&id| id != payment_id);
        self.pending_timeouts.insert(&expiration_block, &pending_list);

        // 删除记录
        self.timeout_records.remove(&payment_id);

        Ok(())
    }
}

/// 超时统计信息
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode, Default)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub struct TimeoutStats {
    /// 总超时支付数量
    pub total_timeouts: u32,
    /// 自动退款数量
    pub auto_refunds: u32,
    /// 手动退款数量
    pub manual_refunds: u32,
    /// 取消退款数量
    pub cancelled_refunds: u32,
    /// 退款失败数量
    pub failed_refunds: u32,
}

impl TimeoutStats {
    /// 创建新的统计
    pub fn new() -> Self {
        Self::default()
    }

    /// 记录自动退款
    pub fn record_auto_refund(&mut self) {
        self.total_timeouts += 1;
        self.auto_refunds += 1;
    }

    /// 记录手动退款
    pub fn record_manual_refund(&mut self) {
        self.total_timeouts += 1;
        self.manual_refunds += 1;
    }

    /// 记录取消退款
    pub fn record_cancelled_refund(&mut self) {
        self.cancelled_refunds += 1;
    }

    /// 记录退款失败
    pub fn record_failed_refund(&mut self) {
        self.failed_refunds += 1;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_timeout_config() {
        let timeout_blocks = 100;
        let config = TimeoutConfig::new(timeout_blocks);

        assert_eq!(config.timeout_blocks, timeout_blocks);
        assert!(config.auto_refund_enabled);
        assert!(config.refund_delay_blocks.is_none());
        
        // 初始状态不应过期
        assert!(!config.is_expired());
    }

    #[test]
    fn test_timeout_config_with_delay() {
        let timeout_blocks = 100;
        let refund_delay = 50;
        let config = TimeoutConfig::with_refund_delay(timeout_blocks, refund_delay);

        assert_eq!(config.timeout_blocks, timeout_blocks);
        assert_eq!(config.refund_delay_blocks, Some(refund_delay));
    }

    #[test]
    fn test_timeout_record() {
        let payment_id = Hash::from([0x01; 32]);
        let config = TimeoutConfig::new(100);
        let mut record = TimeoutRecord::new(payment_id, config);

        assert_eq!(record.refund_status, RefundStatus::Pending);
        assert!(!record.can_refund());

        // 模拟过期
        // 注意：在实际测试中需要模拟区块时间
        record.config.timeout_blocks = 0;
        assert!(record.can_refund());

        record.execute_refund("Test refund".to_string());
        assert_eq!(record.refund_status, RefundStatus::Completed);
    }

    #[test]
    fn test_timeout_manager() {
        let mut manager = TimeoutManager::new();
        
        let payment_id = Hash::from([0x01; 32]);
        let config = TimeoutConfig::new(100);

        // 设置超时
        assert!(manager.set_timeout(payment_id, config).is_ok());

        // 获取记录
        let record = manager.get_timeout_record(payment_id).unwrap();
        assert_eq!(record.payment_id, payment_id);

        // 检查是否过期（应该为false）
        assert!(!manager.is_expired(payment_id).unwrap());
    }

    #[test]
    fn test_duplicate_timeout() {
        let mut manager = TimeoutManager::new();
        
        let payment_id = Hash::from([0x01; 32]);
        let config = TimeoutConfig::new(100);

        // 第一次设置
        assert!(manager.set_timeout(payment_id, config.clone()).is_ok());
        
        // 重复设置应该失败
        assert!(manager.set_timeout(payment_id, config).is_err());
    }
}