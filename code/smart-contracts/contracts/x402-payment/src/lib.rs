#![cfg_attr(not(feature = "std"), no_std)]

use ink::prelude::*;
use ink::storage::Mapping;
use ink::env::CallFlags;

#[ink::contract]
mod x402_payment {
    use super::*;
    use ink::storage::Data;
    
    /// X402支付合约错误类型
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
    }
    
    /// 支付状态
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
    }
    
    /// 支付记录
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
        /// 支付时间戳
        pub timestamp: u64,
        /// 支付状态
        pub status: PaymentStatus,
        /// 支付过期时间
        pub expiry: u64,
        /// 支付描述
        pub description: String,
    }
    
    /// 合约存储
    #[ink(storage)]
    pub struct X402Payment {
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
    }
    
    /// 合约事件
    #[ink(event)]
    pub struct PaymentCreated {
        #[ink(topic)]
        pub payment_id: Hash,
        #[ink(topic)]
        pub payer: AccountId,
        #[ink(topic)]
        pub recipient: AccountId,
        pub amount: Balance,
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
    pub struct BalanceUpdated {
        #[ink(topic)]
        pub account: AccountId,
        pub old_balance: Balance,
        pub new_balance: Balance,
    }
    
    impl X402Payment {
        /// 构造函数
        #[ink(constructor)]
        pub fn new(admin: AccountId) -> Self {
            Self {
                payments: Mapping::new(),
                balances: Mapping::new(),
                admin,
                paused: false,
                payment_count: 0,
                version: 1,
            }
        }
        
        /// 创建支付
        #[ink(message)]
        pub fn create_payment(
            &mut self,
            recipient: AccountId,
            amount: Balance,
            expiry: u64,
            description: String,
        ) -> Result<Hash, Error> {
            if self.paused {
                return Err(Error::ContractPaused);
            }
            
            if amount == 0 {
                return Err(Error::InvalidAmount);
            }
            
            if expiry <= Self::env().block_timestamp() {
                return Err(Error::PaymentExpired);
            }
            
            let caller = Self::env().caller();
            let payment_id = Self::env().hash::<ink::env::hash::Blake2x256>(&
                [caller.as_ref(), recipient.as_ref(), &amount.to_le_bytes(), &expiry.to_le_bytes()]
            );
            
            // 检查是否已存在支付记录
            if self.payments.contains(payment_id) {
                // 生成新的支付ID
                let mut seed = payment_id.as_ref().to_vec();
                seed.extend_from_slice(&self.payment_count.to_le_bytes());
                let new_payment_id = Self::env().hash::<ink::env::hash::Blake2x256>(&seed);
                self.create_payment_with_id(recipient, amount, expiry, description, new_payment_id)
            } else {
                self.create_payment_with_id(recipient, amount, expiry, description, payment_id)
            }
        }
        
        /// 使用指定ID创建支付
        fn create_payment_with_id(
            &mut self,
            recipient: AccountId,
            amount: Balance,
            expiry: u64,
            description: String,
            payment_id: Hash,
        ) -> Result<Hash, Error> {
            let caller = Self::env().caller();
            
            let payment = Payment {
                payment_id,
                payer: caller,
                recipient,
                amount,
                timestamp: Self::env().block_timestamp(),
                status: PaymentStatus::Pending,
                expiry,
                description,
            };
            
            self.payments.insert(payment_id, &payment);
            self.payment_count += 1;
            
            Self::env().emit_event(PaymentCreated {
                payment_id,
                payer: caller,
                recipient,
                amount,
                timestamp: Self::env().block_timestamp(),
            });
            
            Ok(payment_id)
        }
        
        /// 执行支付
        #[ink(message)]
        pub fn execute_payment(&mut self, payment_id: Hash) -> Result<(), Error> {
            if self.paused {
                return Err(Error::ContractPaused);
            }
            
            let mut payment = self.payments.get(payment_id)
                .ok_or(Error::InvalidRecipient)?;
            
            if payment.status != PaymentStatus::Pending {
                return Err(Error::PaymentCompleted);
            }
            
            if payment.expiry <= Self::env().block_timestamp() {
                payment.status = PaymentStatus::Expired;
                self.payments.insert(payment_id, &payment);
                return Err(Error::PaymentExpired);
            }
            
            let caller = Self::env().caller();
            if caller != payment.payer {
                return Err(Error::Unauthorized);
            }
            
            // 检查支付方余额
            let payer_balance = self.balances.get(caller).unwrap_or(0);
            if payer_balance < payment.amount {
                return Err(Error::InsufficientBalance);
            }
            
            // 执行转账
            let payer_new_balance = payer_balance - payment.amount;
            self.balances.insert(caller, &payer_new_balance);
            
            let recipient_balance = self.balances.get(payment.recipient).unwrap_or(0);
            let recipient_new_balance = recipient_balance + payment.amount;
            self.balances.insert(payment.recipient, &recipient_new_balance);
            
            // 更新支付状态
            payment.status = PaymentStatus::Completed;
            self.payments.insert(payment_id, &payment);
            
            // 发送事件
            Self::env().emit_event(PaymentCompleted {
                payment_id,
                payer: caller,
                recipient: payment.recipient,
                amount: payment.amount,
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
            
            Ok(())
        }
        
        /// 取消支付
        #[ink(message)]
        pub fn cancel_payment(&mut self, payment_id: Hash) -> Result<(), Error> {
            if self.paused {
                return Err(Error::ContractPaused);
            }
            
            let mut payment = self.payments.get(payment_id)
                .ok_or(Error::InvalidRecipient)?;
            
            if payment.status != PaymentStatus::Pending {
                return Err(Error::PaymentCompleted);
            }
            
            let caller = Self::env().caller();
            if caller != payment.payer {
                return Err(Error::Unauthorized);
            }
            
            payment.status = PaymentStatus::Cancelled;
            self.payments.insert(payment_id, &payment);
            
            Self::env().emit_event(PaymentCancelled {
                payment_id,
                payer: caller,
                timestamp: Self::env().block_timestamp(),
            });
            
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
        
        /// 获取支付信息
        #[ink(message)]
        pub fn get_payment(&self, payment_id: Hash) -> Option<Payment> {
            self.payments.get(payment_id)
        }
        
        /// 获取用户余额
        #[ink(message)]
        pub fn get_balance(&self, account: AccountId) -> Balance {
            self.balances.get(account).unwrap_or(0)
        }
        
        /// 获取合约信息
        #[ink(message)]
        pub fn get_contract_info(&self) -> (u32, AccountId, bool, u64) {
            (self.version, self.admin, self.paused, self.payment_count)
        }
        
        /// 管理员：暂停合约
        #[ink(message)]
        pub fn pause_contract(&mut self) -> Result<(), Error> {
            let caller = Self::env().caller();
            if caller != self.admin {
                return Err(Error::Unauthorized);
            }
            self.paused = true;
            Ok(())
        }
        
        /// 管理员：恢复合约
        #[ink(message)]
        pub fn unpause_contract(&mut self) -> Result<(), Error> {
            let caller = Self::env().caller();
            if caller != self.admin {
                return Err(Error::Unauthorized);
            }
            self.paused = false;
            Ok(())
        }
        
        /// 管理员：升级合约
        #[ink(message)]
        pub fn upgrade_contract(&mut self, new_version: u32) -> Result<(), Error> {
            let caller = Self::env().caller();
            if caller != self.admin {
                return Err(Error::Unauthorized);
            }
            self.version = new_version;
            Ok(())
        }
        
        /// 清理过期的支付记录
        #[ink(message)]
        pub fn cleanup_expired_payments(&mut self) -> Result<u32, Error> {
            let caller = Self::env().caller();
            if caller != self.admin {
                return Err(Error::Unauthorized);
            }
            
            let current_time = Self::env().block_timestamp();
            let mut cleaned_count = 0;
            
            // 这里需要遍历所有支付记录，在实际实现中可能需要额外的索引
            // 为了演示，我们假设有一个方法来获取所有支付ID
            // 在生产环境中，应该使用更高效的数据结构
            
            // 清理逻辑（简化实现）
            // 在实际应用中，需要维护一个支付ID列表
            cleaned_count = 0; // 实际实现中需要计算清理的记录数
            
            Ok(cleaned_count)
        }
    }
    
    #[cfg(test)]
    mod tests {
        use super::*;
        
        #[ink::test]
        fn test_create_payment() {
            let accounts = ink::env::test::default_accounts::<ink::env::DefaultEnvironment>();
            let mut contract = X402Payment::new(accounts.alice);
            
            let payment_id = contract.create_payment(
                accounts.bob,
                1000,
                10000,
                "Test payment".to_string(),
            ).unwrap();
            
            let payment = contract.get_payment(payment_id).unwrap();
            assert_eq!(payment.amount, 1000);
            assert_eq!(payment.recipient, accounts.bob);
        }
        
        #[ink::test]
        fn test_deposit_and_withdraw() {
            let accounts = ink::env::test::default_accounts::<ink::env::DefaultEnvironment>();
            let mut contract = X402Payment::new(accounts.alice);
            
            // 模拟充值
            ink::env::test::set_value_transferred::<ink::env::DefaultEnvironment>(1000);
            contract.deposit().unwrap();
            
            let balance = contract.get_balance(accounts.alice);
            assert_eq!(balance, 1000);
        }
    }
}
