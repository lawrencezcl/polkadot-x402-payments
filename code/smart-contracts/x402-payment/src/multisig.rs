use ink::prelude::*;
use scale::{Decode, Encode};

/// 多签名钱包
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub struct MultiSigWallet {
    /// 关联的支付ID
    pub payment_id: Hash,
    /// 所需签名数量
    pub required_signatures: u8,
    /// 签名者列表
    pub signers: Vec<AccountId>,
    /// 已收集的签名
    pub signatures: ink::storage::Mapping<AccountId, bool>,
    /// 创建时间
    pub created_at: u64,
    /// 钱包状态
    pub status: MultiSigWalletStatus,
}

impl MultiSigWallet {
    /// 创建新的多签名钱包
    pub fn new(payment_id: Hash, required_signatures: u8, signers: Vec<AccountId>) -> Self {
        // 验证参数
        assert!(required_signatures > 0, "Required signatures must be greater than 0");
        assert!(required_signatures <= signers.len() as u8, "Required signatures cannot exceed number of signers");
        assert!(!signers.is_empty(), "Signers list cannot be empty");

        let mut signatures = ink::storage::Mapping::new();
        let created_at = ink::env::block_number::<ink::env::DefaultEnvironment>();

        // 初始化签名为false
        for signer in &signers {
            signatures.insert(signer, &false);
        }

        Self {
            payment_id,
            required_signatures,
            signers,
            signatures,
            created_at,
            status: MultiSigWalletStatus::Active,
        }
    }

    /// 添加签名
    pub fn add_signature(&mut self, signer: AccountId) -> Result<(), super::errors::MultiSigError> {
        // 检查钱包状态
        if self.status != MultiSigWalletStatus::Active {
            return Err(super::errors::MultiSigError::WalletNotActive);
        }

        // 检查签名者是否在列表中
        if !self.signers.contains(&signer) {
            return Err(super::errors::MultiSigError::UnauthorizedSigner);
        }

        // 检查是否已经签名
        if self.signatures.get(&signer).unwrap_or(false) {
            return Err(super::errors::MultiSigError::AlreadySigned);
        }

        // 添加签名
        self.signatures.insert(&signer, &true);

        // 检查是否达到所需签名数量
        let signature_count = self.get_signature_count();
        if signature_count >= self.required_signatures {
            self.status = MultiSigWalletStatus::Completed;
        }

        Ok(())
    }

    /// 获取当前签名数量
    pub fn get_signature_count(&self) -> u8 {
        let mut count = 0;
        for signer in &self.signers {
            if self.signatures.get(signer).unwrap_or(false) {
                count += 1;
            }
        }
        count
    }

    /// 检查签名者是否已签名
    pub fn has_signed(&self, signer: AccountId) -> bool {
        self.signatures.get(&signer).unwrap_or(false)
    }

    /// 检查是否已完成
    pub fn is_completed(&self) -> bool {
        self.status == MultiSigWalletStatus::Completed
    }

    /// 检查是否超时
    pub fn is_expired(&self, timeout_blocks: u32) -> bool {
        let current_block = ink::env::block_number::<ink::env::DefaultEnvironment>();
        current_block >= self.created_at + timeout_blocks as u64
    }

    /// 取消钱包
    pub fn cancel(&mut self) {
        self.status = MultiSigWalletStatus::Cancelled;
    }

    /// 获取签名者列表
    pub fn get_signers(&self) -> &Vec<AccountId> {
        &self.signers
    }

    /// 获取所需签名数量
    pub fn get_required_signatures(&self) -> u8 {
        self.required_signatures
    }
}

/// 多签名钱包状态
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub enum MultiSigWalletStatus {
    /// 活跃状态
    Active,
    /// 已完成
    Completed,
    /// 已取消
    Cancelled,
    /// 已过期
    Expired,
}

/// 多签名管理器
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub struct MultiSigManager {
    /// 钱包存储映射
    wallets: ink::storage::Mapping<Hash, MultiSigWallet>,
    /// 签名者到支付ID的映射
    signer_payments: ink::storage::Mapping<AccountId, Vec<Hash>>,
}

impl MultiSigManager {
    /// 创建新的多签名管理器
    pub fn new() -> Self {
        Self {
            wallets: ink::storage::Mapping::new(),
            signer_payments: ink::storage::Mapping::new(),
        }
    }

    /// 创建多签名钱包
    pub fn create_wallet(&mut self, wallet: MultiSigWallet) -> Result<(), super::errors::MultiSigError> {
        let payment_id = wallet.payment_id;

        // 检查钱包是否已存在
        if self.wallets.contains(&payment_id) {
            return Err(super::errors::MultiSigError::WalletAlreadyExists);
        }

        // 存储钱包
        self.wallets.insert(&payment_id, &wallet);

        // 更新签名者索引
        for signer in &wallet.signers {
            let mut signer_payments = self.signer_payments.get(signer).unwrap_or_default();
            signer_payments.push(payment_id);
            self.signer_payments.insert(signer, &signer_payments);
        }

        Ok(())
    }

    /// 获取钱包
    pub fn get_wallet(&self, payment_id: Hash) -> Option<MultiSigWallet> {
        self.wallets.get(&payment_id)
    }

    /// 添加签名
    pub fn add_signature(&mut self, payment_id: Hash, signer: AccountId) -> Result<(), super::errors::MultiSigError> {
        let mut wallet = self.wallets.get(&payment_id)
            .ok_or(super::errors::MultiSigError::WalletNotFound)?;

        wallet.add_signature(signer)?;
        self.wallets.insert(&payment_id, &wallet);

        Ok(())
    }

    /// 获取钱包状态
    pub fn get_wallet_status(&self, payment_id: Hash) -> Option<MultiSigWalletStatus> {
        self.wallets.get(&payment_id).map(|wallet| wallet.status)
    }

    /// 检查签名者是否已签名
    pub fn has_signed(&self, payment_id: Hash, signer: AccountId) -> bool {
        if let Some(wallet) = self.wallets.get(&payment_id) {
            wallet.has_signed(signer)
        } else {
            false
        }
    }

    /// 获取签名数量
    pub fn get_signature_count(&self, payment_id: Hash) -> Option<u8> {
        self.wallets.get(&payment_id).map(|wallet| wallet.get_signature_count())
    }

    /// 获取所需签名数量
    pub fn get_required_signatures(&self, payment_id: Hash) -> Option<u8> {
        self.wallets.get(&payment_id).map(|wallet| wallet.get_required_signatures())
    }

    /// 获取签名者列表
    pub fn get_signers(&self, payment_id: Hash) -> Option<Vec<AccountId>> {
        self.wallets.get(&payment_id).map(|wallet| wallet.get_signers().clone())
    }

    /// 检查是否已完成
    pub fn is_completed(&self, payment_id: Hash) -> bool {
        if let Some(wallet) = self.wallets.get(&payment_id) {
            wallet.is_completed()
        } else {
            false
        }
    }

    /// 检查是否过期
    pub fn is_expired(&self, payment_id: Hash, timeout_blocks: u32) -> bool {
        if let Some(wallet) = self.wallets.get(&payment_id) {
            wallet.is_expired(timeout_blocks)
        } else {
            false
        }
    }

    /// 取消钱包
    pub fn cancel_wallet(&mut self, payment_id: Hash) -> Result<(), super::errors::MultiSigError> {
        let mut wallet = self.wallets.get(&payment_id)
            .ok_or(super::errors::MultiSigError::WalletNotFound)?;

        wallet.cancel();
        self.wallets.insert(&payment_id, &wallet);

        Ok(())
    }

    /// 删除钱包
    pub fn delete_wallet(&mut self, payment_id: Hash) -> Result<(), super::errors::MultiSigError> {
        if !self.wallets.contains(&payment_id) {
            return Err(super::errors::MultiSigError::WalletNotFound);
        }

        // 获取钱包信息以清理索引
        if let Some(wallet) = self.wallets.get(&payment_id) {
            // 清理签名者索引
            for signer in &wallet.signers {
                let mut signer_payments = self.signer_payments.get(signer).unwrap_or_default();
                signer_payments.retain(|&id| id != payment_id);
                self.signer_payments.insert(signer, &signer_payments);
            }
        }

        // 删除钱包
        self.wallets.remove(&payment_id);
        Ok(())
    }

    /// 获取签名者的所有支付
    pub fn get_signer_payments(&self, signer: AccountId) -> Vec<Hash> {
        self.signer_payments.get(&signer).unwrap_or_default()
    }

    /// 获取统计信息
    pub fn get_stats(&self, account: AccountId) -> MultiSigStats {
        let signer_payments = self.get_signer_payments(account);
        
        let mut total_wallets = signer_payments.len();
        let mut signed_wallets = 0;
        let mut pending_wallets = 0;
        let mut completed_wallets = 0;

        for payment_id in &signer_payments {
            if let Some(wallet) = self.wallets.get(payment_id) {
                match wallet.status {
                    MultiSigWalletStatus::Active => {
                        if wallet.has_signed(account) {
                            signed_wallets += 1;
                        } else {
                            pending_wallets += 1;
                        }
                    }
                    MultiSigWalletStatus::Completed => {
                        completed_wallets += 1;
                        if wallet.has_signed(account) {
                            signed_wallets += 1;
                        }
                    }
                    _ => {}
                }
            }
        }

        MultiSigStats {
            total_wallets,
            signed_wallets,
            pending_wallets,
            completed_wallets,
        }
    }
}

/// 多签名统计信息
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub struct MultiSigStats {
    /// 总钱包数量
    pub total_wallets: usize,
    /// 已签名钱包数量
    pub signed_wallets: usize,
    /// 待签名钱包数量
    pub pending_wallets: usize,
    /// 已完成钱包数量
    pub completed_wallets: usize,
}

#[cfg(test)]
mod tests {
    use super::*;
    use ink::env::test;

    #[test]
    fn test_multisig_wallet_creation() {
        let payment_id = Hash::from([0x01; 32]);
        let required_signatures = 2;
        let signers = vec![
            AccountId::from([0x02; 32]),
            AccountId::from([0x03; 32]),
            AccountId::from([0x04; 32]),
        ];

        let wallet = MultiSigWallet::new(payment_id, required_signatures, signers.clone());

        assert_eq!(wallet.required_signatures, required_signatures);
        assert_eq!(wallet.signers, signers);
        assert_eq!(wallet.status, MultiSigWalletStatus::Active);
        assert_eq!(wallet.get_signature_count(), 0);
    }

    #[test]
    fn test_add_signature() {
        let payment_id = Hash::from([0x01; 32]);
        let required_signatures = 2;
        let signers = vec![
            AccountId::from([0x02; 32]),
            AccountId::from([0x03; 32]),
        ];

        let mut wallet = MultiSigWallet::new(payment_id, required_signatures, signers);

        // 添加第一个签名
        let signer1 = signers[0];
        assert!(wallet.add_signature(signer1).is_ok());
        assert_eq!(wallet.get_signature_count(), 1);
        assert!(wallet.has_signed(signer1));

        // 添加第二个签名
        let signer2 = signers[1];
        assert!(wallet.add_signature(signer2).is_ok());
        assert_eq!(wallet.get_signature_count(), 2);
        assert!(wallet.has_signed(signer2));
        assert!(wallet.is_completed());
    }

    #[test]
    fn test_duplicate_signature() {
        let payment_id = Hash::from([0x01; 32]);
        let required_signatures = 1;
        let signers = vec![AccountId::from([0x02; 32])];

        let mut wallet = MultiSigWallet::new(payment_id, required_signatures, signers);
        let signer = signers[0];

        // 第一次签名
        assert!(wallet.add_signature(signer).is_ok());
        
        // 重复签名应该失败
        assert!(wallet.add_signature(signer).is_err());
    }

    #[test]
    fn test_unauthorized_signer() {
        let payment_id = Hash::from([0x01; 32]);
        let required_signatures = 1;
        let signers = vec![AccountId::from([0x02; 32])];

        let mut wallet = MultiSigWallet::new(payment_id, required_signatures, signers);
        let unauthorized_signer = AccountId::from([0x99; 32]);

        // 尝试使用未授权的签名者签名
        assert!(wallet.add_signature(unauthorized_signer).is_err());
    }

    #[test]
    fn test_multisig_manager() {
        let mut manager = MultiSigManager::new();
        
        let payment_id = Hash::from([0x01; 32]);
        let required_signatures = 2;
        let signers = vec![
            AccountId::from([0x02; 32]),
            AccountId::from([0x03; 32]),
        ];

        let wallet = MultiSigWallet::new(payment_id, required_signatures, signers.clone());

        // 创建钱包
        assert!(manager.create_wallet(wallet).is_ok());

        // 获取钱包
        let retrieved = manager.get_wallet(payment_id);
        assert!(retrieved.is_some());

        // 添加签名
        let signer1 = signers[0];
        assert!(manager.add_signature(payment_id, signer1).is_ok());
        assert_eq!(manager.get_signature_count(payment_id).unwrap(), 1);

        // 检查签名者索引
        let signer_payments = manager.get_signer_payments(signer1);
        assert_eq!(signer_payments.len(), 1);
        assert!(signer_payments.contains(&payment_id));
    }
}