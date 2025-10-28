use ink::prelude::*;
use scale::{Decode, Encode};

/// 跨链支付状态
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub enum CrossChainPaymentStatus {
    /// 准备中
    Preparing,
    /// 已发送
    Sent,
    /// 跨链传输中
    InTransit,
    /// 已接收
    Received,
    /// 已完成
    Completed,
    /// 失败
    Failed,
    /// 已取消
    Cancelled,
}

/// 跨链支付
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub struct CrossChainPayment {
    /// 支付ID
    pub payment_id: Hash,
    /// 源链接收方
    pub source_recipient: AccountId,
    /// 目标链接收方
    pub dest_recipient: Vec<u8>,
    /// 支付金额
    pub amount: Balance,
    /// 目标链ID
    pub dest_chain: u32,
    /// 创建时间戳
    pub created_at: u64,
    /// 跨链支付状态
    pub status: CrossChainPaymentStatus,
    /// 交易哈希
    pub transaction_hash: Option<Hash>,
    /// 跨链消息ID
    pub xcm_message_id: Option<Vec<u8>>,
    /// 费用信息
    pub fee_info: Option<FeeInfo>,
    /// 重试次数
    pub retry_count: u8,
    /// 最大重试次数
    pub max_retries: u8,
}

impl CrossChainPayment {
    /// 创建新的跨链支付
    pub fn new(
        payment_id: Hash,
        source_recipient: AccountId,
        amount: Balance,
        dest_chain: u32,
        dest_recipient: Vec<u8>,
    ) -> Self {
        let created_at = ink::env::block_number::<ink::env::DefaultEnvironment>();

        Self {
            payment_id,
            source_recipient,
            dest_recipient,
            amount,
            dest_chain,
            created_at,
            status: CrossChainPaymentStatus::Preparing,
            transaction_hash: None,
            xcm_message_id: None,
            fee_info: None,
            retry_count: 0,
            max_retries: 3,
        }
    }

    /// 开始跨链支付
    pub fn initiate(&mut self) -> Result<(), super::errors::XCMError> {
        if self.status != CrossChainPaymentStatus::Preparing {
            return Err(super::errors::XCMError::InvalidStatus);
        }

        self.status = CrossChainPaymentStatus::Sent;
        Ok(())
    }

    /// 设置交易哈希
    pub fn set_transaction_hash(&mut self, tx_hash: Hash) {
        self.transaction_hash = Some(tx_hash);
        self.status = CrossChainPaymentStatus::InTransit;
    }

    /// 设置XCM消息ID
    pub fn set_xcm_message_id(&mut self, message_id: Vec<u8>) {
        self.xcm_message_id = Some(message_id);
    }

    /// 设置费用信息
    pub fn set_fee_info(&mut self, fee_info: FeeInfo) {
        self.fee_info = Some(fee_info);
    }

    /// 标记为已接收
    pub fn mark_as_received(&mut self) {
        self.status = CrossChainPaymentStatus::Received;
    }

    /// 标记为已完成
    pub fn mark_as_completed(&mut self) {
        self.status = CrossChainPaymentStatus::Completed;
    }

    /// 标记为失败
    pub fn mark_as_failed(&mut self, reason: String) {
        self.status = CrossChainPaymentStatus::Failed;
        // 这里可以添加失败原因存储逻辑
        let _ = reason; // 避免未使用警告
    }

    /// 取消支付
    pub fn cancel(&mut self) -> Result<(), super::errors::XCMError> {
        match self.status {
            CrossChainPaymentStatus::Preparing | CrossChainPaymentStatus::Sent => {
                self.status = CrossChainPaymentStatus::Cancelled;
                Ok(())
            }
            _ => Err(super::errors::XCMError::CannotCancel),
        }
    }

    /// 检查是否可以重试
    pub fn can_retry(&self) -> bool {
        self.retry_count < self.max_retries && 
        matches!(self.status, CrossChainPaymentStatus::Failed)
    }

    /// 增加重试次数
    pub fn increment_retry(&mut self) {
        self.retry_count += 1;
    }

    /// 检查是否已完成
    pub fn is_completed(&self) -> bool {
        matches!(self.status, CrossChainPaymentStatus::Completed)
    }

    /// 检查是否失败
    pub fn is_failed(&self) -> bool {
        matches!(self.status, CrossChainPaymentStatus::Failed)
    }

    /// 检查是否可取消
    pub fn is_cancellable(&self) -> bool {
        matches!(
            self.status,
            CrossChainPaymentStatus::Preparing | CrossChainPaymentStatus::Sent
        )
    }
}

/// 费用信息
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub struct FeeInfo {
    /// 源链费用
    pub source_fee: Balance,
    /// 目标链费用
    pub dest_fee: Balance,
    /// 跨链桥费用
    pub bridge_fee: Balance,
    /// 总费用
    pub total_fee: Balance,
    /// 费用币种
    pub fee_currency: Vec<u8>,
}

impl FeeInfo {
    /// 创建新的费用信息
    pub fn new(
        source_fee: Balance,
        dest_fee: Balance,
        bridge_fee: Balance,
        fee_currency: Vec<u8>,
    ) -> Self {
        let total_fee = source_fee + dest_fee + bridge_fee;
        
        Self {
            source_fee,
            dest_fee,
            bridge_fee,
            total_fee,
            fee_currency,
        }
    }

    /// 计算净收入（扣除费用后）
    pub fn get_net_amount(&self, gross_amount: Balance) -> Balance {
        if gross_amount >= self.total_fee {
            gross_amount - self.total_fee
        } else {
            0
        }
    }
}

/// XCM消息
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub struct XCMMessage {
    /// 消息ID
    pub message_id: Vec<u8>,
    /// 源链
    pub source_chain: u32,
    /// 目标链
    pub dest_chain: u32,
    /// 发送方
    pub sender: Vec<u8>,
    /// 接收方
    pub recipient: Vec<u8>,
    /// 金额
    pub amount: Balance,
    /// 消息类型
    pub message_type: XCMMessageType,
    /// 创建时间
    pub created_at: u64,
    /// 状态
    pub status: XCMMessageStatus,
}

impl XCMMessage {
    /// 创建新的XCM消息
    pub fn new(
        message_id: Vec<u8>,
        source_chain: u32,
        dest_chain: u32,
        sender: Vec<u8>,
        recipient: Vec<u8>,
        amount: Balance,
        message_type: XCMMessageType,
    ) -> Self {
        let created_at = ink::env::block_number::<ink::env::DefaultEnvironment>();

        Self {
            message_id,
            source_chain,
            dest_chain,
            sender,
            recipient,
            amount,
            message_type,
            created_at,
            status: XCMMessageStatus::Pending,
        }
    }

    /// 标记为已发送
    pub fn mark_as_sent(&mut self) {
        self.status = XCMMessageStatus::Sent;
    }

    /// 标记为已确认
    pub fn mark_as_confirmed(&mut self) {
        self.status = XCMMessageStatus::Confirmed;
    }

    /// 标记为已执行
    pub fn mark_as_executed(&mut self) {
        self.status = XCMMessageStatus::Executed;
    }

    /// 标记为失败
    pub fn mark_as_failed(&mut self) {
        self.status = XCMMessageStatus::Failed;
    }
}

/// XCM消息类型
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub enum XCMMessageType {
    /// 资产转移
    AssetTransfer,
    /// 支付指令
    PaymentInstruction,
    /// 状态更新
    StatusUpdate,
    /// 确认消息
    Confirmation,
}

/// XCM消息状态
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub enum XCMMessageStatus {
    /// 待处理
    Pending,
    /// 已发送
    Sent,
    /// 已确认
    Confirmed,
    /// 已执行
    Executed,
    /// 失败
    Failed,
}

/// XCM管理器
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub struct XCMManager {
    /// 跨链支付存储映射
    cross_chain_payments: ink::storage::Mapping<Hash, CrossChainPayment>,
    /// XCM消息存储映射
    xcm_messages: ink::storage::Mapping<Vec<u8>, XCMMessage>,
    /// 支付ID到消息ID的映射
    payment_to_message: ink::storage::Mapping<Hash, Vec<u8>>,
    /// 支持的链列表
    supported_chains: ink::storage::Mapping<u32, ChainInfo>,
    /// XCM配置
    xcm_config: XCMConfig,
}

impl XCMManager {
    /// 创建新的XCM管理器
    pub fn new() -> Self {
        let mut manager = Self {
            cross_chain_payments: ink::storage::Mapping::new(),
            xcm_messages: ink::storage::Mapping::new(),
            payment_to_message: ink::storage::Mapping::new(),
            supported_chains: ink::storage::Mapping::new(),
            xcm_config: XCMConfig::default(),
        };

        // 初始化支持的链
        manager.initialize_supported_chains();
        manager
    }

    /// 初始化支持的链
    fn initialize_supported_chains(&mut self) {
        // 这里应该根据实际部署情况配置支持的链
        // 简化实现，添加一些示例链
        let chains = [
            (1, "Polkadot".to_string(), "DOT".to_string()),
            (2, "Kusama".to_string(), "KSM".to_string()),
            (3, "Statemint".to_string(), "DOT".to_string()),
        ];

        for (chain_id, name, native_token) in chains {
            let chain_info = ChainInfo::new(chain_id, name, native_token);
            self.supported_chains.insert(&chain_id, &chain_info);
        }
    }

    /// 发起跨链支付
    pub fn initiate_payment(
        &mut self,
        payment: CrossChainPayment,
    ) -> Result<(), super::errors::XCMError> {
        let payment_id = payment.payment_id;

        // 检查支付是否已存在
        if self.cross_chain_payments.contains(&payment_id) {
            return Err(super::errors::XCMError::PaymentAlreadyExists);
        }

        // 检查目标链是否支持
        if !self.supported_chains.contains(&payment.dest_chain) {
            return Err(super::errors::XCMError::UnsupportedChain);
        }

        // 检查费用配置
        if let Some(fee_info) = &payment.fee_info {
            if payment.amount <= fee_info.total_fee {
                return Err(super::errors::XCMError::InsufficientAmount);
            }
        }

        // 存储支付
        self.cross_chain_payments.insert(&payment_id, &payment);

        Ok(())
    }

    /// 获取跨链支付
    pub fn get_cross_chain_payment(&self, payment_id: Hash) -> Option<CrossChainPayment> {
        self.cross_chain_payments.get(&payment_id)
    }

    /// 更新跨链支付状态
    pub fn update_payment_status(
        &mut self,
        payment_id: Hash,
        status: CrossChainPaymentStatus,
    ) -> Result<(), super::errors::XCMError> {
        let mut payment = self.cross_chain_payments.get(&payment_id)
            .ok_or(super::errors::XCMError::PaymentNotFound)?;

        payment.status = status;
        self.cross_chain_payments.insert(&payment_id, &payment);

        Ok(())
    }

    /// 发送XCM消息
    pub fn send_xcm_message(
        &mut self,
        payment_id: Hash,
        message_type: XCMMessageType,
    ) -> Result<Vec<u8>, super::errors::XCMError> {
        let mut payment = self.cross_chain_payments.get(&payment_id)
            .ok_or(super::errors::XCMError::PaymentNotFound)?;

        // 生成消息ID
        let message_id = self.generate_message_id();
        
        // 创建XCM消息
        let xcm_message = XCMMessage::new(
            message_id.clone(),
            0, // 源链ID，实际应用中应该从环境获取
            payment.dest_chain,
            payment.source_recipient.encode(),
            payment.dest_recipient.clone(),
            payment.amount,
            message_type,
        );

        // 存储消息
        self.xcm_messages.insert(&message_id, &xcm_message);

        // 更新支付状态
        payment.set_xcm_message_id(message_id.clone());
        payment.mark_as_received(); // 标记为已接收，准备发送到目标链
        self.cross_chain_payments.insert(&payment_id, &payment);

        // 建立支付与消息的关联
        let mut payment_messages = self.payment_to_message.get(&payment_id).unwrap_or_default();
        payment_messages.push(message_id.clone());
        self.payment_to_message.insert(&payment_id, &payment_messages);

        Ok(message_id)
    }

    /// 处理XCM消息状态更新
    pub fn update_message_status(
        &mut self,
        message_id: Vec<u8>,
        status: XCMMessageStatus,
    ) -> Result<(), super::errors::XCMError> {
        let mut message = self.xcm_messages.get(&message_id)
            .ok_or(super::errors::XCMError::MessageNotFound)?;

        match status {
            XCMMessageStatus::Sent => message.mark_as_sent(),
            XCMMessageStatus::Confirmed => message.mark_as_confirmed(),
            XCMMessageStatus::Executed => message.mark_as_executed(),
            XCMMessageStatus::Failed => message.mark_as_failed(),
            _ => return Err(super::errors::XCMError::InvalidStatus),
        }

        self.xcm_messages.insert(&message_id, &message);

        // 如果消息执行成功，更新相关支付状态
        if status == XCMMessageStatus::Executed {
            self.handle_message_execution(&message_id)?;
        }

        Ok(())
    }

    /// 处理消息执行
    fn handle_message_execution(&mut self, message_id: &Vec<u8>) -> Result<(), super::errors::XCMError> {
        // 查找关联的支付
        // 这里简化实现，实际应用中需要更复杂的查找逻辑
        let _ = message_id; // 避免未使用警告
        Ok(())
    }

    /// 取消跨链支付
    pub fn cancel_payment(&mut self, payment_id: Hash) -> Result<(), super::errors::XCMError> {
        let mut payment = self.cross_chain_payments.get(&payment_id)
            .ok_or(super::errors::XCMError::PaymentNotFound)?;

        if !payment.is_cancellable() {
            return Err(super::errors::XCMError::CannotCancel);
        }

        payment.cancel()?;
        self.cross_chain_payments.insert(&payment_id, &payment);

        Ok(())
    }

    /// 重试失败的支付
    pub fn retry_payment(&mut self, payment_id: Hash) -> Result<(), super::errors::XCMError> {
        let mut payment = self.cross_chain_payments.get(&payment_id)
            .ok_or(super::errors::XCMError::PaymentNotFound)?;

        if !payment.can_retry() {
            return Err(super::errors::XCMError::CannotRetry);
        }

        payment.increment_retry();
        payment.status = CrossChainPaymentStatus::Preparing;
        self.cross_chain_payments.insert(&payment_id, &payment);

        Ok(())
    }

    /// 获取链信息
    pub fn get_chain_info(&self, chain_id: u32) -> Option<ChainInfo> {
        self.supported_chains.get(&chain_id)
    }

    /// 添加支持的链
    pub fn add_supported_chain(&mut self, chain_info: ChainInfo) {
        self.supported_chains.insert(&chain_info.chain_id, &chain_info);
    }

    /// 获取支付的所有消息
    pub fn get_payment_messages(&self, payment_id: Hash) -> Vec<XCMMessage> {
        let message_ids = self.payment_to_message.get(&payment_id).unwrap_or_default();
        let mut messages = Vec::new();

        for message_id in message_ids {
            if let Some(message) = self.xcm_messages.get(&message_id) {
                messages.push(message);
            }
        }

        messages
    }

    /// 获取XCM统计信息
    pub fn get_xcm_stats(&self) -> XCMStats {
        let mut total_payments = 0;
        let mut completed_payments = 0;
        let mut failed_payments = 0;
        let mut in_transit_payments = 0;

        // 这里简化实现，实际应用中需要遍历所有支付
        // 由于存储映射的限制，这里返回模拟数据
        XCMStats {
            total_payments,
            completed_payments,
            failed_payments,
            in_transit_payments,
            supported_chains_count: 3, // 模拟值
        }
    }

    /// 生成消息ID
    fn generate_message_id(&self) -> Vec<u8> {
        // 简化实现，实际应用中应该使用更安全的方法
        let timestamp = ink::env::block_number::<ink::env::DefaultEnvironment>();
        let mut id = Vec::new();
        id.extend_from_slice(&timestamp.to_be_bytes());
        id.extend_from_slice(b"_xcm_msg");
        id
    }
}

/// 链信息
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub struct ChainInfo {
    /// 链ID
    pub chain_id: u32,
    /// 链名称
    pub name: String,
    /// 原生代币
    pub native_token: String,
    /// 是否启用
    pub enabled: bool,
}

impl ChainInfo {
    /// 创建新的链信息
    pub fn new(chain_id: u32, name: String, native_token: String) -> Self {
        Self {
            chain_id,
            name,
            native_token,
            enabled: true,
        }
    }

    /// 禁用链
    pub fn disable(&mut self) {
        self.enabled = false;
    }

    /// 启用链
    pub fn enable(&mut self) {
        self.enabled = true;
    }
}

/// XCM配置
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub struct XCMConfig {
    /// 最大重试次数
    pub max_retries: u8,
    /// 消息超时时间（区块数）
    pub message_timeout: u32,
    /// 启用自动重试
    pub auto_retry_enabled: bool,
    /// 最小转移金额
    pub min_transfer_amount: Balance,
}

impl Default for XCMConfig {
    fn default() -> Self {
        Self {
            max_retries: 3,
            message_timeout: 100,
            auto_retry_enabled: true,
            min_transfer_amount: 1000,
        }
    }
}

/// XCM统计信息
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub struct XCMStats {
    /// 总支付数量
    pub total_payments: u32,
    /// 已完成支付数量
    pub completed_payments: u32,
    /// 失败支付数量
    pub failed_payments: u32,
    /// 传输中支付数量
    pub in_transit_payments: u32,
    /// 支持的链数量
    pub supported_chains_count: u32,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_cross_chain_payment_creation() {
        let payment_id = Hash::from([0x01; 32]);
        let source_recipient = AccountId::from([0x02; 32]);
        let amount = 1000;
        let dest_chain = 1;
        let dest_recipient = vec![0x03; 32];

        let payment = CrossChainPayment::new(
            payment_id,
            source_recipient,
            amount,
            dest_chain,
            dest_recipient.clone(),
        );

        assert_eq!(payment.amount, amount);
        assert_eq!(payment.dest_chain, dest_chain);
        assert_eq!(payment.dest_recipient, dest_recipient);
        assert_eq!(payment.status, CrossChainPaymentStatus::Preparing);
        assert_eq!(payment.retry_count, 0);
    }

    #[test]
    fn test_cross_chain_payment_status_update() {
        let payment_id = Hash::from([0x01; 32]);
        let source_recipient = AccountId::from([0x02; 32]);
        let amount = 1000;
        let dest_chain = 1;
        let dest_recipient = vec![0x03; 32];

        let mut payment = CrossChainPayment::new(
            payment_id,
            source_recipient,
            amount,
            dest_chain,
            dest_recipient,
        );

        // 发起支付
        assert!(payment.initiate().is_ok());
        assert_eq!(payment.status, CrossChainPaymentStatus::Sent);

        // 设置交易哈希
        let tx_hash = Hash::from([0x05; 32]);
        payment.set_transaction_hash(tx_hash);
        assert_eq!(payment.status, CrossChainPaymentStatus::InTransit);

        // 标记为已完成
        payment.mark_as_completed();
        assert_eq!(payment.status, CrossChainPaymentStatus::Completed);
    }

    #[test]
    fn test_fee_info() {
        let source_fee = 10;
        let dest_fee = 5;
        let bridge_fee = 15;
        let fee_currency = b"DOT".to_vec();

        let fee_info = FeeInfo::new(source_fee, dest_fee, bridge_fee, fee_currency);

        assert_eq!(fee_info.source_fee, source_fee);
        assert_eq!(fee_info.dest_fee, dest_fee);
        assert_eq!(fee_info.bridge_fee, bridge_fee);
        assert_eq!(fee_info.total_fee, source_fee + dest_fee + bridge_fee);

        let gross_amount = 1000;
        let net_amount = fee_info.get_net_amount(gross_amount);
        assert_eq!(net_amount, gross_amount - fee_info.total_fee);
    }

    #[test]
    fn test_xcm_message() {
        let message_id = vec![0x01; 32];
        let source_chain = 1;
        let dest_chain = 2;
        let sender = vec![0x02; 32];
        let recipient = vec![0x03; 32];
        let amount = 1000;
        let message_type = XCMMessageType::AssetTransfer;

        let message = XCMMessage::new(
            message_id.clone(),
            source_chain,
            dest_chain,
            sender,
            recipient,
            amount,
            message_type,
        );

        assert_eq!(message.message_id, message_id);
        assert_eq!(message.status, XCMMessageStatus::Pending);

        // 测试状态更新
        message.mark_as_sent();
        assert_eq!(message.status, XCMMessageStatus::Sent);

        message.mark_as_executed();
        assert_eq!(message.status, XCMMessageStatus::Executed);
    }

    #[test]
    fn test_chain_info() {
        let chain_id = 1;
        let name = "Polkadot".to_string();
        let native_token = "DOT".to_string();

        let chain_info = ChainInfo::new(chain_id, name.clone(), native_token.clone());

        assert_eq!(chain_info.chain_id, chain_id);
        assert_eq!(chain_info.name, name);
        assert_eq!(chain_info.native_token, native_token);
        assert!(chain_info.enabled);

        // 测试禁用和启用
        chain_info.disable();
        assert!(!chain_info.enabled);

        chain_info.enable();
        assert!(chain_info.enabled);
    }
}