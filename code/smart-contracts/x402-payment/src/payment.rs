use ink::prelude::*;
use scale::{Decode, Encode};

/// 支付状态枚举
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub enum PaymentStatus {
    /// 支付已创建，等待确认
    Pending,
    /// 支付已确认
    Confirmed,
    /// 跨链支付中
    InTransit,
    /// 支付完成
    Completed,
    /// 支付失败
    Failed,
    /// 已退款
    Refunded,
    /// 已取消
    Cancelled,
}

/// 支付请求结构
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub struct PaymentRequest {
    /// 支付ID
    pub payment_id: Hash,
    /// 支付方
    pub payer: AccountId,
    /// 接收方
    pub recipient: AccountId,
    /// 支付金额
    pub amount: Balance,
    /// 支付状态
    pub status: PaymentStatus,
    /// 创建时间戳
    pub created_at: u64,
    /// 超时区块数
    pub timeout_blocks: u32,
    /// 备注信息
    pub metadata: Option<Vec<u8>>,
}

impl PaymentRequest {
    /// 创建新的支付请求
    pub fn new(
        payment_id: Hash,
        payer: AccountId,
        recipient: AccountId,
        amount: Balance,
        timeout_blocks: u32,
    ) -> Result<Self, super::errors::PaymentError> {
        if amount == 0 {
            return Err(super::errors::PaymentError::InvalidAmount);
        }

        if timeout_blocks == 0 {
            return Err(super::errors::PaymentError::InvalidTimeout);
        }

        let created_at = ink::env::block_number::<ink::env::DefaultEnvironment>();

        Ok(Self {
            payment_id,
            payer,
            recipient,
            amount,
            status: PaymentStatus::Pending,
            created_at,
            timeout_blocks,
            metadata: None,
        })
    }

    /// 检查支付是否超时
    pub fn is_expired(&self, current_block: u64) -> bool {
        current_block >= self.created_at + self.timeout_blocks as u64
    }

    /// 更新支付状态
    pub fn update_status(&mut self, new_status: PaymentStatus) {
        self.status = new_status;
    }

    /// 设置元数据
    pub fn set_metadata(&mut self, metadata: Vec<u8>) {
        self.metadata = Some(metadata);
    }
}

/// 支付信息结构（用于查询）
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub struct PaymentInfo {
    /// 支付ID
    pub payment_id: Hash,
    /// 支付方
    pub payer: AccountId,
    /// 接收方
    pub recipient: AccountId,
    /// 支付金额
    pub amount: Balance,
    /// 支付状态
    pub status: PaymentStatus,
    /// 创建时间戳
    pub created_at: u64,
    /// 超时区块数
    pub timeout_blocks: u32,
}

/// 支付管理器
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub struct PaymentManager {
    /// 支付存储映射
    payments: ink::storage::Mapping<Hash, PaymentRequest>,
    /// 支付方到支付ID的映射
    payer_payments: ink::storage::Mapping<AccountId, Vec<Hash>>,
    /// 接收方到支付ID的映射
    recipient_payments: ink::storage::Mapping<AccountId, Vec<Hash>>,
}

impl PaymentManager {
    /// 创建新的支付管理器
    pub fn new() -> Self {
        Self {
            payments: ink::storage::Mapping::new(),
            payer_payments: ink::storage::Mapping::new(),
            recipient_payments: ink::storage::Mapping::new(),
        }
    }

    /// 创建支付请求
    pub fn create_payment(&mut self, payment: PaymentRequest) -> Result<(), super::errors::PaymentError> {
        let payment_id = payment.payment_id;

        // 检查支付是否已存在
        if self.payments.contains(&payment_id) {
            return Err(super::errors::PaymentError::PaymentAlreadyExists);
        }

        // 存储支付
        self.payments.insert(&payment_id, &payment);

        // 更新支付方索引
        let mut payer_payments = self.payer_payments.get(&payment.payer).unwrap_or_default();
        payer_payments.push(payment_id);
        self.payer_payments.insert(&payment.payer, &payer_payments);

        // 更新接收方索引
        let mut recipient_payments = self.recipient_payments.get(&payment.recipient).unwrap_or_default();
        recipient_payments.push(payment_id);
        self.recipient_payments.insert(&payment.recipient, &recipient_payments);

        Ok(())
    }

    /// 获取支付请求
    pub fn get_payment(&self, payment_id: Hash) -> Result<Option<PaymentRequest>, super::errors::PaymentError> {
        let payment = self.payments.get(&payment_id);
        Ok(payment)
    }

    /// 更新支付请求
    pub fn update_payment(&mut self, payment: PaymentRequest) -> Result<(), super::errors::PaymentError> {
        let payment_id = payment.payment_id;

        if !self.payments.contains(&payment_id) {
            return Err(super::errors::PaymentError::PaymentNotFound);
        }

        self.payments.insert(&payment_id, &payment);
        Ok(())
    }

    /// 删除支付请求
    pub fn delete_payment(&mut self, payment_id: Hash) -> Result<(), super::errors::PaymentError> {
        if !self.payments.contains(&payment_id) {
            return Err(super::errors::PaymentError::PaymentNotFound);
        }

        // 获取支付信息以清理索引
        if let Some(payment) = self.payments.get(&payment_id) {
            // 从支付方索引中移除
            let mut payer_payments = self.payer_payments.get(&payment.payer).unwrap_or_default();
            payer_payments.retain(|&id| id != payment_id);
            self.payer_payments.insert(&payment.payer, &payer_payments);

            // 从接收方索引中移除
            let mut recipient_payments = self.recipient_payments.get(&payment.recipient).unwrap_or_default();
            recipient_payments.retain(|&id| id != payment_id);
            self.recipient_payments.insert(&payment.recipient, &recipient_payments);
        }

        // 删除支付记录
        self.payments.remove(&payment_id);
        Ok(())
    }

    /// 获取支付方的所有支付
    pub fn get_payer_payments(&self, payer: AccountId) -> Vec<Hash> {
        self.payer_payments.get(&payer).unwrap_or_default()
    }

    /// 获取接收方的所有支付
    pub fn get_recipient_payments(&self, recipient: AccountId) -> Vec<Hash> {
        self.recipient_payments.get(&recipient).unwrap_or_default()
    }

    /// 获取支付统计信息
    pub fn get_payment_stats(&self, account: AccountId) -> PaymentStats {
        let payer_payments = self.get_payer_payments(account);
        let recipient_payments = self.get_recipient_payments(account);

        let mut total_sent = 0;
        let mut total_received = 0;
        let mut pending_count = 0;
        let mut completed_count = 0;

        // 计算支付方统计
        for payment_id in &payer_payments {
            if let Some(payment) = self.payments.get(payment_id) {
                match payment.status {
                    PaymentStatus::Pending => pending_count += 1,
                    PaymentStatus::Completed => completed_count += 1,
                    _ => {}
                }
            }
        }

        // 计算接收方统计
        for payment_id in &recipient_payments {
            if let Some(payment) = self.payments.get(payment_id) {
                total_received += payment.amount;
            }
        }

        PaymentStats {
            total_payments: payer_payments.len() + recipient_payments.len(),
            payments_sent: payer_payments.len(),
            payments_received: recipient_payments.len(),
            total_sent,
            total_received,
            pending_count,
            completed_count,
        }
    }
}

/// 支付统计信息
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub struct PaymentStats {
    /// 总支付数量
    pub total_payments: usize,
    /// 发送支付数量
    pub payments_sent: usize,
    /// 接收支付数量
    pub payments_received: usize,
    /// 总发送金额
    pub total_sent: Balance,
    /// 总接收金额
    pub total_received: Balance,
    /// 待处理支付数量
    pub pending_count: u32,
    /// 已完成支付数量
    pub completed_count: u32,
}

#[cfg(test)]
mod tests {
    use super::*;
    use ink::env::test;

    #[test]
    fn test_payment_request_creation() {
        let payment_id = Hash::from([0x01; 32]);
        let payer = AccountId::from([0x02; 32]);
        let recipient = AccountId::from([0x03; 32]);
        let amount = 1000;
        let timeout_blocks = 100;

        let payment = PaymentRequest::new(
            payment_id,
            payer,
            recipient,
            amount,
            timeout_blocks,
        ).unwrap();

        assert_eq!(payment.amount, amount);
        assert_eq!(payment.status, PaymentStatus::Pending);
        assert_eq!(payment.timeout_blocks, timeout_blocks);
    }

    #[test]
    fn test_payment_manager() {
        let mut manager = PaymentManager::new();
        
        let payment_id = Hash::from([0x01; 32]);
        let payer = AccountId::from([0x02; 32]);
        let recipient = AccountId::from([0x03; 32]);
        let amount = 1000;
        let timeout_blocks = 100;

        let payment = PaymentRequest::new(
            payment_id,
            payer,
            recipient,
            amount,
            timeout_blocks,
        ).unwrap();

        // 创建支付
        assert!(manager.create_payment(payment).is_ok());

        // 获取支付
        let retrieved = manager.get_payment(payment_id).unwrap();
        assert!(retrieved.is_some());

        let retrieved_payment = retrieved.unwrap();
        assert_eq!(retrieved_payment.amount, amount);
        assert_eq!(retrieved_payment.status, PaymentStatus::Pending);
    }

    #[test]
    fn test_invalid_payment_creation() {
        let payment_id = Hash::from([0x01; 32]);
        let payer = AccountId::from([0x02; 32]);
        let recipient = AccountId::from([0x03; 32]);
        let amount = 0;
        let timeout_blocks = 100;

        let result = PaymentRequest::new(
            payment_id,
            payer,
            recipient,
            amount,
            timeout_blocks,
        );

        assert!(result.is_err());
    }
}