#![cfg_attr(not(feature = "std"), no_std)]

use ink::prelude::*;
use ink::storage::Mapping;
use ink::env::CallFlags;

#[ink::contract]
mod x402_payment_v2 {
    use super::*;
    
    /// X402支付合约错误类型（扩展版）
    #[derive(Debug, PartialEq, Eq, scale::Encode, scale::Decode)]
    #[cfg_attr(feature = "std", derive(scale_info::TypeInfo))]
    pub enum Error {
        /// 支付金额无效
        InvalidAmount,
        /// 支付方余额不足
        InsufficientBalance,
        /// 收款方地址无效
        InvalidRecipient,
        /// 支付已过期
        PaymentExpired,
        /// 支付已完成
        PaymentCompleted,
        /// 权限不足
        Unauthorized,
        /// 合约已暂停
        ContractPaused,
        /// 批量操作失败
        BatchOperationFailed,
        /// 支付限额超出
        AmountLimitExceeded,
        /// 重复支付
        DuplicatePayment,
        /// Gas不足
        InsufficientGas,
    }
    
    /// 支付状态（扩展版）
    #[derive(Debug, PartialEq, Eq, scale::Encode, scale::Decode)]
    #[cfg_attr(feature = "std", derive(scale_info::TypeInfo))]
    pub enum PaymentStatus {
        /// 待支付
        Pending,
        /// 已支付
        Completed,
        /// 已取消
        Cancelled,
        /// 已过期
        Expired,
        /// 部分支付
        Partial,
        /// 退款中
        Refunding,
    }
    
    /// 支付类型
    #[derive(Debug, PartialEq, Eq, scale::Encode, scale::Decode)]
    #[cfg_attr(feature = "std", derive(scale_info::TypeInfo))]
    pub enum PaymentType {
        /// 普通支付
        Regular,
        /// 订阅支付
        Subscription,
        /// 分期支付
        Installment,
        /// 托管支付
        Escrow,
    }
    
    /// 支付记录（扩展版）
    #[derive(Debug, scale::Encode, scale::Decode)]
    #[cfg_attr(feature = "std", derive(scale_info::TypeInfo))]
    pub struct Payment {
        /// 支付ID
        pub payment_id: Hash,
        /// 支付方地址
        pub payer: AccountId,
        /// 收款方地址
        pub recipient: AccountId,
        /// 支付金额
        pub amount: Balance,
        /// 已支付金额
        pub paid_amount: Balance,
        /// 支付时间戳
        pub timestamp: u64,
        /// 支付状态
        pub status: PaymentStatus,
        /// 支付过期时间
        pub expiry: u64,
        /// 支付描述
        pub description: String,
        /// 支付类型
        pub payment_type: PaymentType,
        /// 支付元数据
        pub metadata: String,
        /// 手续费
        pub fee: Balance,
    }
    
    /// 批量支付请求
    #[derive(Debug, scale::Encode, scale::Decode)]
    #[cfg_attr(feature = "std", derive(scale_info::TypeInfo))]
    pub struct BatchPaymentRequest {
        pub recipient: AccountId,
        pub amount: Balance,
        pub description: String,
    }
    
    /// 订阅支付配置
    #[derive(Debug, scale::Encode, scale::Decode)]
    #[cfg_attr(feature = "std", derive(scale_info::TypeInfo))]
    pub struct SubscriptionConfig {
        pub interval: u64, // 间隔时间（秒）
        pub total_amount: Balance, // 总金额
        pub amount_per_interval: Balance, // 每次支付金额
        pub max_payments: u32, // 最大支付次数
    }
    
    /// 合约存储（扩展版）
    #[ink(storage)]
    pub struct X402PaymentV2 {
        /// 支付记录映射
        payments: Mapping<Hash, Payment>,
        /// 用户余额映射
        balances: Mapping<AccountId, Balance>,
        /// 管理员地址
        admin: AccountId,
        /// 合约是否暂停
        paused: bool,
        /// 支付计数
        payment_count: u64,
        /// 合约版本
        version: u32,
        /// 手续费率 (basis points)
        fee_rate: u32,
        /// 最小支付金额
        min_payment: Balance,
        /// 最大支付金额
        max_payment: Balance,
        /// 订阅配置映射
        subscriptions: Mapping<Hash, SubscriptionConfig>,
        /// 活跃订阅映射
        active_subscriptions: Mapping<AccountId, Vec<Hash>>,
        /// 支付ID索引（用于清理过期支付）
        payment_index: Mapping<u64, Hash>,
        /// 总交易量
        total_volume: Balance,
        /// 手续费总收入
        total_fees: Balance,
    }
    
    /// 合约事件（扩展版）
    #[ink(event)]
    pub struct PaymentCreated {
        #[ink(topic)]
        pub payment_id: Hash,
        #[ink(topic)]
        pub payer: AccountId,
        #[ink(topic)]
        pub recipient: AccountId,
        pub amount: Balance,
        pub payment_type: PaymentType,
        pub timestamp: u64,
    }
    
    #[ink(event)]
    pub struct PaymentCompleted {
        #[ink(topic)]
        pub payment_id: Hash,
        #[ink(topic)]
        pub payer: AccountId,
        #[ink(topic)]
        pub recipient: AccountId,
        pub amount: Balance,
        pub fee: Balance,
        pub timestamp: u64,
    }
    
    #[ink(event)]
    pub struct PaymentCancelled {
        #[ink(topic)]
        pub payment_id: Hash,
        #[ink(topic)]
        pub payer: AccountId,
        pub timestamp: u64,
    }
    
    #[ink(event)]
    pub struct BatchPaymentCompleted {
        #[ink(topic)]
        pub payer: AccountId,
        pub payment_count: u32,
        pub total_amount: Balance,
        pub total_fees: Balance,
        pub timestamp: u64,
    }
    
    #[ink(event)]
    pub struct SubscriptionCreated {
        #[ink(topic)]
        pub subscription_id: Hash,
        #[ink(topic)]
        pub subscriber: AccountId,
        pub config: SubscriptionConfig,
        pub timestamp: u64,
    }
    
    #[ink(event)]
    pub struct SubscriptionPayment {
        #[ink(topic)]
        pub subscription_id: Hash,
        #[ink(topic)]
        pub subscriber: AccountId,
        pub amount: Balance,
        pub payment_count: u32,
        pub timestamp: u64,
    }
    
    #[ink(event)]
    pub struct BalanceUpdated {
        #[ink(topic)]
        pub account: AccountId,
        pub old_balance: Balance,
        pub new_balance: Balance,
    }
    
    #[ink(event)]
    pub struct FeeRateUpdated {
        pub old_rate: u32,
        pub new_rate: u32,
    }
    
    impl X402PaymentV2 {
        /// 构造函数（扩展版）
        #[ink(constructor)]
        pub fn new(
            admin: AccountId,
            fee_rate: u32,
            min_payment: Balance,
            max_payment: Balance,
        ) -> Self {
            Self {
                payments: Mapping::new(),
                balances: Mapping::new(),
                admin,
                paused: false,
                payment_count: 0,
                version: 2,
                fee_rate,
                min_payment,
                max_payment,
                subscriptions: Mapping::new(),
                active_subscriptions: Mapping::new(),
                payment_index: Mapping::new(),
                total_volume: 0,
                total_fees: 0,
            }
        }
        
        /// 创建支付（扩展版）
        #[ink(message)]
        pub fn create_payment(
            &mut self,
            recipient: AccountId,
            amount: Balance,
            expiry: u64,
            description: String,
            payment_type: PaymentType,
            metadata: String,
        ) -> Result<Hash, Error> {
            if self.paused {
                return Err(Error::ContractPaused);
            }
            
            if amount < self.min_payment || amount > self.max_payment {
                return Err(Error::AmountLimitExceeded);
            }
            
            if expiry <= Self::env().block_timestamp() {
                return Err(Error::PaymentExpired);
            }
            
            let caller = Self::env().caller();
            let payment_id = self.generate_payment_id(caller, recipient, amount, expiry);
            
            // 检查是否已存在支付记录
            if self.payments.contains(payment_id) {
                return Err(Error::DuplicatePayment);
            }
            
            let fee = self.calculate_fee(amount);
            
            let payment = Payment {
                payment_id,
                payer: caller,
                recipient,
                amount,
                paid_amount: 0,
                timestamp: Self::env().block_timestamp(),
                status: PaymentStatus::Pending,
                expiry,
                description,
                payment_type,
                metadata,
                fee,
            };
            
            self.payments.insert(payment_id, &payment);
            self.payment_index.insert(self.payment_count, &payment_id);
            self.payment_count += 1;
            
            Self::env().emit_event(PaymentCreated {
                payment_id,
                payer: caller,
                recipient,
                amount,
                payment_type,
                timestamp: Self::env().block_timestamp(),
            });
            
            Ok(payment_id)
        }
        
        /// 批量创建支付
        #[ink(message)]
        pub fn create_batch_payments(
            &mut self,
            payments: Vec<BatchPaymentRequest>,
        ) -> Result<Vec<Hash>, Error> {
            if self.paused {
                return Err(Error::ContractPaused);
            }
            
            if payments.is_empty() || payments.len() > 100 {
                return Err(Error::InvalidAmount);
            }
            
            let caller = Self::env().caller();
            let mut payment_ids = Vec::new();
            let mut total_amount = 0;
            let mut total_fees = 0;
            
            // 预检查所有支付
            for payment_req in &payments {
                if payment_req.amount < self.min_payment || payment_req.amount > self.max_payment {
                    return Err(Error::AmountLimitExceeded);
                }
                total_amount += payment_req.amount;
                total_fees += self.calculate_fee(payment_req.amount);
            }
            
            // 检查总余额
            let caller_balance = self.balances.get(caller).unwrap_or(0);
            if caller_balance < total_amount + total_fees {
                return Err(Error::InsufficientBalance);
            }
            
            // 创建所有支付
            for payment_req in payments {
                let expiry = Self::env().block_timestamp() + 86400; // 24小时过期
                let payment_id = self.create_single_payment(
                    caller,
                    payment_req.recipient,
                    payment_req.amount,
                    expiry,
                    payment_req.description,
                    PaymentType::Regular,
                    String::new(),
                )?;
                payment_ids.push(payment_id);
            }
            
            Self::env().emit_event(BatchPaymentCompleted {
                payer: caller,
                payment_count: payment_ids.len() as u32,
                total_amount,
                total_fees,
                timestamp: Self::env().block_timestamp(),
            });
            
            Ok(payment_ids)
        }
        
        /// 执行支付（扩展版）
        #[ink(message)]
        pub fn execute_payment(&mut self, payment_id: Hash) -> Result<(), Error> {
            if self.paused {
                return Err(Error::ContractPaused);
            }
            
            let mut payment = self.payments.get(payment_id)
                .ok_or(Error::InvalidRecipient)?;
            
            if payment.status == PaymentStatus::Completed {
                return Err(Error::PaymentCompleted);
            }
            
            if payment.status == PaymentStatus::Expired {
                return Err(Error::PaymentExpired);
            }
            
            let caller = Self::env().caller();
            if caller != payment.payer {
                return Err(Error::Unauthorized);
            }
            
            if payment.expiry <= Self::env().block_timestamp() {
                payment.status = PaymentStatus::Expired;
                self.payments.insert(payment_id, &payment);
                return Err(Error::PaymentExpired);
            }
            
            // 检查支付方余额
            let payer_balance = self.balances.get(caller).unwrap_or(0);
            let total_cost = payment.amount + payment.fee;
            if payer_balance < total_cost {
                return Err(Error::InsufficientBalance);
            }
            
            // 执行转账
            let payer_new_balance = payer_balance - total_cost;
            self.balances.insert(caller, &payer_new_balance);
            
            let recipient_balance = self.balances.get(payment.recipient).unwrap_or(0);
            let recipient_new_balance = recipient_balance + payment.amount;
            self.balances.insert(payment.recipient, &recipient_new_balance);
            
            // 更新合约余额（手续费）
            let admin_balance = self.balances.get(self.admin).unwrap_or(0);
            let admin_new_balance = admin_balance + payment.fee;
            self.balances.insert(self.admin, &admin_new_balance);
            
            // 更新支付状态
            payment.status = PaymentStatus::Completed;
            payment.paid_amount = payment.amount;
            self.payments.insert(payment_id, &payment);
            
            // 更新统计信息
            self.total_volume += payment.amount;
            self.total_fees += payment.fee;
            
            // 发送事件
            Self::env().emit_event(PaymentCompleted {
                payment_id,
                payer: caller,
                recipient: payment.recipient,
                amount: payment.amount,
                fee: payment.fee,
                timestamp: Self::env().block_timestamp(),
            });
            
            Self::env().emit_event(BalanceUpdated {
                account: caller,
                old_balance: payer_balance,
                new_balance: payer_new_balance,
            });
            
            Self::env().emit_event(BalanceUpdated {
                account: payment.recipient,
                old_balance: recipient_balance,
                new_balance: recipient_new_balance,
            });
            
            Self::env().emit_event(BalanceUpdated {
                account: self.admin,
                old_balance: admin_balance,
                new_balance: admin_new_balance,
            });
            
            Ok(())
        }
        
        /// 创建订阅
        #[ink(message)]
        pub fn create_subscription(
            &mut self,
            recipient: AccountId,
            config: SubscriptionConfig,
            description: String,
        ) -> Result<Hash, Error> {
            if self.paused {
                return Err(Error::ContractPaused);
            }
            
            let caller = Self::env().caller();
            let subscription_id = self.generate_payment_id(caller, recipient, config.total_amount, 0);
            
            // 创建初始支付
            let initial_payment_id = self.create_single_payment(
                caller,
                recipient,
                config.amount_per_interval,
                Self::env().block_timestamp() + config.interval,
                format!("{} - Initial payment", description),
                PaymentType::Subscription,
                format!("subscription_id:{:?}", subscription_id),
            )?;
            
            // 存储订阅配置
            self.subscriptions.insert(subscription_id, &config);
            
            // 更新活跃订阅列表
            let mut subscriptions = self.active_subscriptions.get(caller).unwrap_or_default();
            subscriptions.push(subscription_id);
            self.active_subscriptions.insert(caller, &subscriptions);
            
            Self::env().emit_event(SubscriptionCreated {
                subscription_id,
                subscriber: caller,
                config,
                timestamp: Self::env().block_timestamp(),
            });
            
            Ok(subscription_id)
        }
        
        /// 执行订阅支付
        #[ink(message)]
        pub fn execute_subscription_payment(&mut self, subscription_id: Hash) -> Result<(), Error> {
            let caller = Self::env().caller();
            let config = self.subscriptions.get(subscription_id)
                .ok_or(Error::InvalidRecipient)?;
            
            // 这里需要从订阅配置中获取收款方信息
            // 在实际实现中，订阅信息应该包含收款方地址
            
            // 检查是否达到最大支付次数
            let subscriptions = self.active_subscriptions.get(caller).unwrap_or_default();
            let payment_count = subscriptions.iter().filter(|&&id| id == subscription_id).count() as u32;
            
            if payment_count >= config.max_payments {
                // 取消订阅
                self.cancel_subscription(caller, subscription_id)?;
                return Ok(());
            }
            
            // 创建下一次支付
            let next_expiry = Self::env().block_timestamp() + config.interval;
            let _next_payment_id = self.create_single_payment(
                caller,
                caller, // 这里应该是实际的收款方地址
                config.amount_per_interval,
                next_expiry,
                "Subscription payment".to_string(),
                PaymentType::Subscription,
                format!("subscription_id:{:?}", subscription_id),
            )?;
            
            Self::env().emit_event(SubscriptionPayment {
                subscription_id,
                subscriber: caller,
                amount: config.amount_per_interval,
                payment_count: payment_count + 1,
                timestamp: Self::env().block_timestamp(),
            });
            
            Ok(())
        }
        
        /// 取消订阅
        fn cancel_subscription(&mut self, subscriber: AccountId, subscription_id: Hash) -> Result<(), Error> {
            let mut subscriptions = self.active_subscriptions.get(subscriber).unwrap_or_default();
            subscriptions.retain(|&id| id != subscription_id);
            self.active_subscriptions.insert(subscriber, &subscriptions);
            Ok(())
        }
        
        /// 充值余额
        #[ink(message)]
        pub fn deposit(&mut self) -> Result<(), Error> {
            if self.paused {
                return Err(Error::ContractPaused);
            }
            
            let caller = Self::env().caller();
            let amount = Self::env().transferred_value();
            
            if amount == 0 {
                return Err(Error::InvalidAmount);
            }
            
            let current_balance = self.balances.get(caller).unwrap_or(0);
            let new_balance = current_balance + amount;
            self.balances.insert(caller, &new_balance);
            
            Self::env().emit_event(BalanceUpdated {
                account: caller,
                old_balance: current_balance,
                new_balance,
            });
            
            Ok(())
        }
        
        /// 提现余额
        #[ink(message)]
        pub fn withdraw(&mut self, amount: Balance) -> Result<(), Error> {
            if self.paused {
                return Err(Error::ContractPaused);
            }
            
            if amount == 0 {
                return Err(Error::InvalidAmount);
            }
            
            let caller = Self::env().caller();
            let current_balance = self.balances.get(caller).unwrap_or(0);
            
            if current_balance < amount {
                return Err(Error::InsufficientBalance);
            }
            
            let new_balance = current_balance - amount;
            self.balances.insert(caller, &new_balance);
            
            // 转账到调用者
            Self::env().transfer(caller, amount)?;
            
            Self::env().emit_event(BalanceUpdated {
                account: caller,
                old_balance: current_balance,
                new_balance,
            });
            
            Ok(())
        }
        
        /// 创建单个支付（内部方法）
        fn create_single_payment(
            &mut self,
            payer: AccountId,
            recipient: AccountId,
            amount: Balance,
            expiry: u64,
            description: String,
            payment_type: PaymentType,
            metadata: String,
        ) -> Result<Hash, Error> {
            let payment_id = self.generate_payment_id(payer, recipient, amount, expiry);
            
            let fee = self.calculate_fee(amount);
            
            let payment = Payment {
                payment_id,
                payer,
                recipient,
                amount,
                paid_amount: 0,
                timestamp: Self::env().block_timestamp(),
                status: PaymentStatus::Pending,
                expiry,
                description,
                payment_type,
                metadata,
                fee,
            };
            
            self.payments.insert(payment_id, &payment);
            self.payment_index.insert(self.payment_count, &payment_id);
            self.payment_count += 1;
            
            Ok(payment_id)
        }
        
        /// 生成支付ID
        fn generate_payment_id(&self, payer: AccountId, recipient: AccountId, amount: Balance, expiry: u64) -> Hash {
            let mut data = Vec::new();
            data.extend_from_slice(payer.as_ref());
            data.extend_from_slice(recipient.as_ref());
            data.extend_from_slice(&amount.to_le_bytes());
            data.extend_from_slice(&expiry.to_le_bytes());
            data.extend_from_slice(&self.payment_count.to_le_bytes());
            data.extend_from_slice(&Self::env().block_timestamp().to_le_bytes());
            
            Self::env().hash::<ink::env::hash::Blake2x256>(&data)
        }
        
        /// 计算手续费
        fn calculate_fee(&self, amount: Balance) -> Balance {
            (amount * self.fee_rate as Balance) / 10000 // basis points to percentage
        }
        
        // 查询方法
        #[ink(message)]
        pub fn get_payment(&self, payment_id: Hash) -> Option<Payment> {
            self.payments.get(payment_id)
        }
        
        #[ink(message)]
        pub fn get_balance(&self, account: AccountId) -> Balance {
            self.balances.get(account).unwrap_or(0)
        }
        
        #[ink(message)]
        pub fn get_contract_info(&self) -> (u32, AccountId, bool, u64, u32, Balance, Balance) {
            (
                self.version,
                self.admin,
                self.paused,
                self.payment_count,
                self.fee_rate,
                self.total_volume,
                self.total_fees,
            )
        }
        
        #[ink(message)]
        pub fn get_subscription_config(&self, subscription_id: Hash) -> Option<SubscriptionConfig> {
            self.subscriptions.get(subscription_id)
        }
        
        #[ink(message)]
        pub fn get_active_subscriptions(&self, account: AccountId) -> Vec<Hash> {
            self.active_subscriptions.get(account).unwrap_or_default()
        }
        
        // 管理员方法
        #[ink(message)]
        pub fn pause_contract(&mut self) -> Result<(), Error> {
            let caller = Self::env().caller();
            if caller != self.admin {
                return Err(Error::Unauthorized);
            }
            self.paused = true;
            Ok(())
        }
        
        #[ink(message)]
        pub fn unpause_contract(&mut self) -> Result<(), Error> {
            let caller = Self::env().caller();
            if caller != self.admin {
                return Err(Error::Unauthorized);
            }
            self.paused = false;
            Ok(())
        }
        
        #[ink(message)]
        pub fn update_fee_rate(&mut self, new_rate: u32) -> Result<(), Error> {
            let caller = Self::env().caller();
            if caller != self.admin {
                return Err(Error::Unauthorized);
            }
            
            let old_rate = self.fee_rate;
            self.fee_rate = new_rate;
            
            Self::env().emit_event(FeeRateUpdated {
                old_rate,
                new_rate,
            });
            
            Ok(())
        }
        
        #[ink(message)]
        pub fn upgrade_contract(&mut self, new_version: u32) -> Result<(), Error> {
            let caller = Self::env().caller();
            if caller != self.admin {
                return Err(Error::Unauthorized);
            }
            self.version = new_version;
            Ok(())
        }
        
        #[ink(message)]
        pub fn cleanup_expired_payments(&mut self) -> Result<u32, Error> {
            let caller = Self::env().caller();
            if caller != self.admin {
                return Err(Error::Unauthorized);
            }
            
            let current_time = Self::env().block_timestamp();
            let mut cleaned_count = 0;
            
            // 清理过期的支付记录
            for i in 0..self.payment_count {
                if let Some(payment_id) = self.payment_index.get(i) {
                    if let Some(mut payment) = self.payments.get(payment_id) {
                        if payment.status == PaymentStatus::Pending && payment.expiry <= current_time {
                            payment.status = PaymentStatus::Expired;
                            self.payments.insert(payment_id, &payment);
                            cleaned_count += 1;
                        }
                    }
                }
            }
            
            Ok(cleaned_count)
        }
    }
}
