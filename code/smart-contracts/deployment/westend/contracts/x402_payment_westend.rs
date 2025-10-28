#![cfg_attr(not(feature = "std"), no_std)]
#![allow(clippy::too_many_arguments)]
#![allow(clippy::type_complexity)]

use ink::prelude::*;
use scale::{Decode, Encode};

pub mod payment;
pub mod multisig;
pub mod timeout;
pub mod xcm;
pub mod events;
pub mod errors;
pub mod governance;

use payment::{PaymentManager, PaymentRequest, PaymentStatus};
use multisig::{MultiSigManager, MultiSigWallet};
use timeout::{TimeoutManager, TimeoutConfig};
use xcm::{XCMManager, CrossChainPayment};
use events::{PaymentEvent, MultiSigEvent, TimeoutEvent, XCMLogEvent};
use errors::{PaymentError, MultiSigError, TimeoutError, XCMError};
use governance::{GovernanceManager, AdminConfig, Proposal};

#[ink::contract]
pub mod x402_payment_westend {
    use super::*;

    /// X402支付系统主合约 - Westend优化版本
    #[ink(storage)]
    pub struct X402PaymentWestend {
        /// 支付管理器
        payment_manager: payment::PaymentManager,
        /// 多签名管理器
        multisig_manager: multisig::MultiSigManager,
        /// 超时管理器
        timeout_manager: timeout::TimeoutManager,
        /// XCM管理器
        xcm_manager: xcm::XCMManager,
        /// 治理管理器
        governance_manager: governance::GovernanceManager,
        /// 合约状态
        contract_state: ContractState,
        /// 版本信息
        version: String,
        /// 部署信息
        deploy_info: DeployInfo,
    }

    /// 合约状态枚举
    #[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
    #[cfg_attr(feature = "std", derive(scale_info::TypeInfo))]
    pub enum ContractState {
        /// 正常运行
        Active,
        /// 维护模式
        Maintenance,
        /// 紧急暂停
        EmergencyPaused,
        /// 只读模式
        ReadOnly,
    }

    /// 部署信息
    #[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
    #[cfg_attr(feature = "std", derive(scale_info::TypeInfo))]
    pub struct DeployInfo {
        pub deployer: AccountId,
        pub deploy_block: u32,
        pub network_id: u32,
        pub contract_version: String,
    }

    impl X402PaymentWestend {
        /// 构造函数 - 初始化合约
        #[ink(constructor)]
        pub fn new(
            admin_config: AdminConfig,
            network_id: u32,
        ) -> Self {
            let deployer = Self::env().caller();
            let deploy_block = Self::env().block_number();
            
            Self {
                payment_manager: PaymentManager::new(),
                multisig_manager: MultiSigManager::new(),
                timeout_manager: TimeoutManager::new(),
                xcm_manager: XCMManager::new(),
                governance_manager: GovernanceManager::new(admin_config),
                contract_state: ContractState::Active,
                version: "1.0.0-westend".to_string(),
                deploy_info: DeployInfo {
                    deployer,
                    deploy_block,
                    network_id,
                    contract_version: "1.0.0-westend".to_string(),
                },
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
            // 检查合约状态
            if self.contract_state == ContractState::EmergencyPaused {
                return Err(PaymentError::ContractPaused);
            }

            if self.contract_state == ContractState::ReadOnly {
                return Err(PaymentError::ReadOnlyMode);
            }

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
            // 检查合约状态
            if self.contract_state == ContractState::EmergencyPaused {
                return Err(PaymentError::ContractPaused);
            }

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
            // 检查合约状态
            if self.contract_state == ContractState::EmergencyPaused {
                return Err(XCMError::ContractPaused);
            }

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
            // 检查管理员权限
            if !self.governance_manager.is_admin(self.env().caller()) {
                return Err(PaymentError::Unauthorized);
            }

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

        /// 治理功能：创建提案
        #[ink(message)]
        pub fn create_proposal(
            &mut self,
            proposal_id: Hash,
            proposal_type: String,
            description: String,
            target_function: String,
            parameters: Vec<u8>,
        ) -> Result<(), errors::GovernanceError> {
            // 检查管理员权限
            if !self.governance_manager.is_admin(self.env().caller()) {
                return Err(errors::GovernanceError::Unauthorized);
            }

            let proposal = Proposal::new(
                proposal_id,
                self.env().caller(),
                proposal_type,
                description,
                target_function,
                parameters,
            );

            self.governance_manager.create_proposal(proposal)?;
            Ok(())
        }

        /// 治理功能：投票
        #[ink(message)]
        pub fn vote_proposal(
            &mut self,
            proposal_id: Hash,
            vote: bool,
        ) -> Result<(), errors::GovernanceError> {
            // 检查管理员权限
            if !self.governance_manager.is_admin(self.env().caller()) {
                return Err(errors::GovernanceError::Unauthorized);
            }

            self.governance_manager.vote(proposal_id, self.env().caller(), vote)?;
            Ok(())
        }

        /// 治理功能：执行提案
        #[ink(message)]
        pub fn execute_proposal(&mut self, proposal_id: Hash) -> Result<(), errors::GovernanceError> {
            // 检查管理员权限
            if !self.governance_manager.is_admin(self.env().caller()) {
                return Err(errors::GovernanceError::Unauthorized);
            }

            self.governance_manager.execute_proposal(proposal_id)?;
            Ok(())
        }

        /// 紧急暂停合约
        #[ink(message)]
        pub fn emergency_pause(&mut self) -> Result<(), errors::GovernanceError> {
            // 检查管理员权限
            if !self.governance_manager.is_admin(self.env().caller()) {
                return Err(errors::GovernanceError::Unauthorized);
            }

            self.contract_state = ContractState::EmergencyPaused;
            Ok(())
        }

        /// 恢复合约
        #[ink(message)]
        pub fn resume_contract(&mut self) -> Result<(), errors::GovernanceError> {
            // 检查管理员权限
            if !self.governance_manager.is_admin(self.env().caller()) {
                return Err(errors::GovernanceError::Unauthorized);
            }

            self.contract_state = ContractState::Active;
            Ok(())
        }

        /// 设置维护模式
        #[ink(message)]
        pub fn set_maintenance_mode(&mut self, enabled: bool) -> Result<(), errors::GovernanceError> {
            // 检查管理员权限
            if !self.governance_manager.is_admin(self.env().caller()) {
                return Err(errors::GovernanceError::Unauthorized);
            }

            self.contract_state = if enabled {
                ContractState::Maintenance
            } else {
                ContractState::Active
            };
            Ok(())
        }

        /// 查询合约状态
        #[ink(message)]
        pub fn get_contract_state(&self) -> ContractState {
            self.contract_state.clone()
        }

        /// 获取部署信息
        #[ink(message)]
        pub fn get_deploy_info(&self) -> DeployInfo {
            self.deploy_info.clone()
        }

        /// 获取合约版本
        #[ink(message)]
        pub fn version(&self) -> String {
            self.version.clone()
        }

        /// 获取治理信息
        #[ink(message)]
        pub fn get_governance_info(&self) -> governance::GovernanceInfo {
            self.governance_manager.get_info()
        }
    }

    /// 合约单元测试
    #[cfg(test)]
    mod tests {
        use super::*;

        #[ink::test]
        fn test_create_payment_request() {
            let admin_config = AdminConfig::default();
            let mut contract = X402PaymentWestend::new(admin_config, 4202);
            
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

        #[ink::test]
        fn test_emergency_pause() {
            let admin_config = AdminConfig::default();
            let mut contract = X402PaymentWestend::new(admin_config, 4202);
            
            // 暂停合约
            let result = contract.emergency_pause();
            assert!(result.is_ok());
            
            // 检查状态
            assert_eq!(contract.get_contract_state(), ContractState::EmergencyPaused);
        }
    }
}