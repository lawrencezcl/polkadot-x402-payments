#![cfg_attr(not(feature = "std"), no_std)]
#![allow(clippy::too_many_arguments)]

use ink::prelude::*;
use scale::{Decode, Encode};

pub mod payment;
pub mod multisig;
pub mod timeout;
pub mod xcm;
pub mod events;
pub mod errors;

use payment::{PaymentManager, PaymentRequest, PaymentStatus};
use multisig::{MultiSigManager, MultiSigWallet};
use timeout::{TimeoutManager, TimeoutConfig};
use xcm::{XCMManager, CrossChainPayment};
use events::{PaymentEvent, MultiSigEvent, TimeoutEvent, XCMLogEvent};
use errors::{PaymentError, MultiSigError, TimeoutError, XCMError};

#[ink::contract]
pub mod x402_payment {
    use super::*;

    /// X402支付系统主合约
    #[ink(storage)]
    pub struct X402Payment {
        /// 支付管理器
        payment_manager: payment::PaymentManager,
        /// 多签名管理器
        multisig_manager: multisig::MultiSigManager,
        /// 超时管理器
        timeout_manager: timeout::TimeoutManager,
        /// XCM管理器
        xcm_manager: xcm::XCMManager,
    }

    impl X402Payment {
        /// 构造函数 - 初始化合约
        #[ink(constructor)]
        pub fn new() -> Self {
            Self {
                payment_manager: PaymentManager::new(),
                multisig_manager: MultiSigManager::new(),
                timeout_manager: TimeoutManager::new(),
                xcm_manager: XCMManager::new(),
            }
        }

        /// 创建新的支付请求
        #[ink(message)]
        pub fn create_payment_request(
            &mut self,
            payment_id: Hash,
            recipient: AccountId,
            amount: Balance,
            timeout_blocks: u32,
            required_signatures: u8,
            signers: Vec<AccountId>,
        ) -> Result<(), PaymentError> {
            // 创建支付请求
            let payment_request = PaymentRequest::new(
                payment_id,
                self.env().caller(),
                recipient,
                amount,
                timeout_blocks,
            )?;

            // 验证签名者数量
            if signers.len() != required_signatures as usize {
                return Err(PaymentError::InvalidSigners);
            }

            // 创建多签名钱包
            let wallet = MultiSigWallet::new(payment_id, required_signatures, signers);
            self.multisig_manager.create_wallet(wallet)?;

            // 设置超时配置
            let timeout_config = TimeoutConfig::new(timeout_blocks);
            self.timeout_manager.set_timeout(payment_id, timeout_config)?;

            // 存储支付请求
            self.payment_manager.create_payment(payment_request)?;

            // 记录事件
            self.env().emit_event(PaymentEvent::PaymentCreated {
                payment_id,
                payer: self.env().caller(),
                recipient,
                amount,
                timeout_blocks,
                required_signatures,
            });

            Ok(())
        }

        /// 确认支付（需要多签名）
        #[ink(message)]
        pub fn confirm_payment(
            &mut self,
            payment_id: Hash,
        ) -> Result<(), PaymentError> {
            let caller = self.env().caller();
            
            // 检查支付是否存在且处于待确认状态
            let mut payment = self.payment_manager.get_payment(payment_id)?
                .ok_or(PaymentError::PaymentNotFound)?;

            if payment.status != PaymentStatus::Pending {
                return Err(PaymentError::InvalidStatus);
            }

            // 添加签名
            self.multisig_manager.add_signature(payment_id, caller)?;

            // 检查是否达到所需签名数量
            let required_signatures = self.multisig_manager.get_required_signatures(payment_id)
                .ok_or(PaymentError::PaymentNotFound)?;
            let current_signatures = self.multisig_manager.get_signature_count(payment_id);

            if current_signatures >= required_signatures {
                // 所有签名完成，标记支付为已确认
                payment.status = PaymentStatus::Confirmed;
                self.payment_manager.update_payment(payment)?;

                // 记录事件
                self.env().emit_event(PaymentEvent::PaymentConfirmed {
                    payment_id,
                    signatures_count: current_signatures,
                });

                // 记录多签名事件
                self.env().emit_event(MultiSigEvent::AllSignaturesCollected {
                    payment_id,
                    signatures_count: current_signatures,
                });
            } else {
                // 记录事件
                self.env().emit_event(MultiSigEvent::SignatureAdded {
                    payment_id,
                    signer: caller,
                    signatures_count: current_signatures,
                });
            }

            Ok(())
        }

        /// 查询支付状态
        #[ink(message)]
        pub fn get_payment_status(&self, payment_id: Hash) -> Result<PaymentStatus, PaymentError> {
            let payment = self.payment_manager.get_payment(payment_id)?
                .ok_or(PaymentError::PaymentNotFound)?;
            Ok(payment.status)
        }

        /// 获取支付信息
        #[ink(message)]
        pub fn get_payment_info(&self, payment_id: Hash) -> Result<payment::PaymentInfo, PaymentError> {
            let payment = self.payment_manager.get_payment(payment_id)?
                .ok_or(PaymentError::PaymentNotFound)?;
            
            Ok(payment::PaymentInfo {
                payment_id: payment.payment_id,
                payer: payment.payer,
                recipient: payment.recipient,
                amount: payment.amount,
                status: payment.status,
                created_at: payment.created_at,
                timeout_blocks: payment.timeout_blocks,
            })
        }

        /// 发起跨链支付
        #[ink(message)]
        pub fn initiate_cross_chain_payment(
            &mut self,
            payment_id: Hash,
            dest_chain: u32,
            dest_account: Vec<u8>,
        ) -> Result<(), XCMError> {
            // 检查支付状态
            let payment = self.payment_manager.get_payment(payment_id)?
                .ok_or(PaymentError::PaymentNotFound.into())?;

            if payment.status != PaymentStatus::Confirmed {
                return Err(XCMError::PaymentNotConfirmed);
            }

            // 创建跨链支付
            let cross_chain_payment = CrossChainPayment::new(
                payment_id,
                payment.recipient,
                payment.amount,
                dest_chain,
                dest_account,
            );

            self.xcm_manager.initiate_payment(cross_chain_payment)?;

            // 记录事件
            self.env().emit_event(XCMLogEvent::CrossChainPaymentInitiated {
                payment_id,
                dest_chain,
                amount: payment.amount,
            });

            Ok(())
        }

        /// 处理跨链支付结果
        #[ink(message)]
        pub fn handle_cross_chain_result(
            &mut self,
            payment_id: Hash,
            success: bool,
        ) -> Result<(), XCMError> {
            let mut payment = self.payment_manager.get_payment(payment_id)?
                .ok_or(PaymentError::PaymentNotFound.into())?;

            if success {
                payment.status = PaymentStatus::Completed;
                self.env().emit_event(PaymentEvent::PaymentCompleted { payment_id });
            } else {
                payment.status = PaymentStatus::Failed;
                self.env().emit_event(PaymentEvent::PaymentFailed { 
                    payment_id,
                    reason: "Cross-chain payment failed".into(),
                });
            }

            self.payment_manager.update_payment(payment)?;
            Ok(())
        }

        /// 处理超时支付（自动退款）
        #[ink(message)]
        pub fn handle_timeout(&mut self, payment_id: Hash) -> Result<(), TimeoutError> {
            let mut payment = self.payment_manager.get_payment(payment_id)
                .map_err(|_| TimeoutError::PaymentNotFound)?;

            if payment.status != PaymentStatus::Pending {
                return Err(TimeoutError::InvalidStatus);
            }

            // 检查是否超时
            if !self.timeout_manager.is_expired(payment_id)? {
                return Err(TimeoutError::NotExpired);
            }

            // 执行退款
            payment.status = PaymentStatus::Refunded;
            self.payment_manager.update_payment(payment)?;

            // 记录事件
            self.env().emit_event(TimeoutEvent::PaymentRefunded {
                payment_id,
                amount: payment.amount,
                reason: "Timeout refund".into(),
            });

            Ok(())
        }

        /// 管理员功能：手动执行退款
        #[ink(message)]
        pub fn admin_refund(
            &mut self,
            payment_id: Hash,
            reason: String,
        ) -> Result<(), PaymentError> {
            // 这里应该添加管理员权限检查
            // 简化实现，实际应用中需要proper权限控制

            let mut payment = self.payment_manager.get_payment(payment_id)?
                .ok_or(PaymentError::PaymentNotFound)?;

            if payment.status == PaymentStatus::Completed || payment.status == PaymentStatus::Refunded {
                return Err(PaymentError::InvalidStatus);
            }

            payment.status = PaymentStatus::Refunded;
            self.payment_manager.update_payment(payment)?;

            self.env().emit_event(TimeoutEvent::PaymentRefunded {
                payment_id,
                amount: payment.amount,
                reason,
            });

            Ok(())
        }

        /// 获取合约版本
        #[ink(message)]
        pub fn version(&self) -> String {
            "X402 Payment System v1.0.0".to_string()
        }
    }

    /// 合约单元测试
    #[cfg(test)]
    mod tests {
        use super::*;

        #[ink::test]
        fn test_create_payment_request() {
            let mut contract = X402Payment::new();
            
            let payment_id = Hash::from([0x01; 32]);
            let recipient = AccountId::from([0x02; 32]);
            let amount = 1000;
            let timeout_blocks = 100;
            let required_signatures = 2;
            let signers = vec![AccountId::from([0x03; 32]), AccountId::from([0x04; 32])];

            let result = contract.create_payment_request(
                payment_id,
                recipient,
                amount,
                timeout_blocks,
                required_signatures,
                signers,
            );

            assert!(result.is_ok());
        }
    }
}