#![cfg_attr(not(feature = "std"), no_std)]

use ink::prelude::*;
use ink::storage::Mapping;
use ink::env::CallFlags;

#[ink::contract]
mod asset_management {
    use super::*;
    use ink::storage::Data;
    
    /// 资产管理合约错误类型
    #[derive(Debug, PartialEq, Eq, scale::Encode, scale::Decode)]
    #[cfg_attr(feature = "std", derive(scale_info::TypeInfo))]
    pub enum Error {
        /// 资产ID无效
        InvalidAssetId,
        /// 余额不足
        InsufficientBalance,
        /// 地址无效
        InvalidAddress,
        /// 权限不足
        Unauthorized,
        /// 合约已暂停
        ContractPaused,
        /// 跨链操作失败
        CrossChainFailed,
        /// 资产不支持跨链
        AssetNotSupported,
        /// 转移金额超出限制
        AmountExceedsLimit,
        /// 资产已冻结
        AssetFrozen,
    }
    
    /// 资产类型
    #[derive(Debug, PartialEq, Eq, scale::Encode, scale::Decode)]
    #[cfg_attr(feature = "std", derive(scale_info::TypeInfo))]
    pub enum AssetType {
        /// DOT原生资产
        DOT,
        /// 平行链资产
        ParachainToken(u32),
        /// 跨链资产
        CrossChainAsset(u32, Hash),
        /// ERC20兼容资产
        ERC20Token(Hash),
    }
    
    /// 资产信息
    #[derive(Debug, scale::Encode, scale::Decode)]
    #[cfg_attr(feature = "std", derive(scale_info::TypeInfo))]
    pub struct AssetInfo {
        /// 资产ID
        pub asset_id: Hash,
        /// 资产类型
        pub asset_type: AssetType,
        /// 资产名称
        pub name: String,
        /// 资产符号
        pub symbol: String,
        /// 小数位数
        pub decimals: u8,
        /// 总供应量
        pub total_supply: Balance,
        /// 是否支持跨链
        pub cross_chain_enabled: bool,
        /// 是否已冻结
        pub frozen: bool,
        /// 跨链目标链ID
        pub target_chain: Option<u32>,
        /// 跨链合约地址
        pub bridge_contract: Option<AccountId>,
    }
    
    /// 资产余额
    #[derive(Debug, scale::Encode, scale::Decode)]
    #[cfg_attr(feature = "std", derive(scale_info::TypeInfo))]
    pub struct AssetBalance {
        /// 账户地址
        pub account: AccountId,
        /// 资产ID
        pub asset_id: Hash,
        /// 余额
        pub balance: Balance,
        /// 冻结余额
        pub frozen_balance: Balance,
        /// 最后更新时间
        pub last_updated: u64,
    }
    
    /// 跨链转移记录
    #[derive(Debug, scale::Encode, scale::Decode)]
    #[cfg_attr(feature = "std", derive(scale_info::TypeInfo))]
    pub struct CrossChainTransfer {
        /// 转移ID
        pub transfer_id: Hash,
        /// 源链ID
        pub source_chain: u32,
        /// 目标链ID
        pub target_chain: u32,
        /// 发送者地址
        pub sender: AccountId,
        /// 接收者地址
        pub recipient: AccountId,
        /// 资产ID
        pub asset_id: Hash,
        /// 转移金额
        pub amount: Balance,
        /// 转移状态
        pub status: TransferStatus,
        /// 创建时间
        pub created_at: u64,
        /// 完成时间
        pub completed_at: Option<u64>,
        /// 交易哈希
        pub tx_hash: Option<Hash>,
    }
    
    /// 转移状态
    #[derive(Debug, PartialEq, Eq, scale::Encode, scale::Decode)]
    #[cfg_attr(feature = "std", derive(scale_info::TypeInfo))]
    pub enum TransferStatus {
        /// 待处理
        Pending,
        /// 处理中
        Processing,
        /// 已完成
        Completed,
        /// 已失败
        Failed,
        /// 已取消
        Cancelled,
    }
    
    /// 权限级别
    #[derive(Debug, PartialEq, Eq, scale::Encode, scale::Decode)]
    #[cfg_attr(feature = "std", derive(scale_info::TypeInfo))]
    pub enum Role {
        /// 普通用户
        User,
        /// 管理员
        Admin,
        /// 超级管理员
        SuperAdmin,
    }
    
    /// 合约存储
    #[ink(storage)]
    pub struct AssetManagement {
        /// 资产信息映射
        assets: Mapping<Hash, AssetInfo>,
        /// 资产余额映射 (account, asset_id) -> AssetBalance
        balances: Mapping<(AccountId, Hash), AssetBalance>,
        /// 跨链转移记录映射
        cross_chain_transfers: Mapping<Hash, CrossChainTransfer>,
        /// 权限映射
        roles: Mapping<AccountId, Role>,
        /// 管理员地址
        admin: AccountId,
        /// 合约是否暂停
        paused: bool,
        /// 资产计数
        asset_count: u64,
        /// 转移计数
        transfer_count: u64,
        /// 合约版本
        version: u32,
        /// 系统配置
        config: ContractConfig,
    }
    
    /// 合约配置
    #[derive(Debug, scale::Encode, scale::Decode)]
    #[cfg_attr(feature = "std", derive(scale_info::TypeInfo))]
    pub struct ContractConfig {
        /// 最大单次转移金额
        pub max_transfer_amount: Balance,
        /// 最大每日转移金额
        pub max_daily_transfer: Balance,
        /// 跨链手续费率 (basis points)
        pub cross_chain_fee_bps: u32,
        /// 最小转移金额
        pub min_transfer_amount: Balance,
        /// 支持的平行链列表
        pub supported_parachains: Vec<u32>,
        /// 跨链超时时间 (秒)
        pub cross_chain_timeout: u64,
    }
    
    /// 合约事件
    #[ink(event)]
    pub struct AssetRegistered {
        #[ink(topic)]
        pub asset_id: Hash,
        pub name: String,
        pub symbol: String,
        pub asset_type: AssetType,
    }
    
    #[ink(event)]
    pub struct AssetTransferred {
        #[ink(topic)]
        pub from: AccountId,
        #[ink(topic)]
        pub to: AccountId,
        #[ink(topic)]
        pub asset_id: Hash,
        pub amount: Balance,
    }
    
    #[ink(event)]
    pub struct CrossChainTransferInitiated {
        #[ink(topic)]
        pub transfer_id: Hash,
        #[ink(topic)]
        pub sender: AccountId,
        #[ink(topic)]
        pub recipient: AccountId,
        #[ink(topic)]
        pub asset_id: Hash,
        pub amount: Balance,
        pub target_chain: u32,
    }
    
    #[ink(event)]
    pub struct CrossChainTransferCompleted {
        #[ink(topic)]
        pub transfer_id: Hash,
        pub tx_hash: Hash,
    }
    
    #[ink(event)]
    pub struct BalanceUpdated {
        #[ink(topic)]
        pub account: AccountId,
        #[ink(topic)]
        pub asset_id: Hash,
        pub old_balance: Balance,
        pub new_balance: Balance,
    }
    
    #[ink(event)]
    pub struct RoleUpdated {
        #[ink(topic)]
        pub account: AccountId,
        pub old_role: Role,
        pub new_role: Role,
    }

    impl AssetManagement {
        /// 构造函数
        #[ink(constructor)]
        pub fn new(admin: AccountId) -> Self {
            let config = ContractConfig {
                max_transfer_amount: 1_000_000_000_000_000_000, // 1M tokens (假设18 decimals)
                max_daily_transfer: 100_000_000_000_000_000_000, // 100M tokens
                cross_chain_fee_bps: 30, // 0.3%
                min_transfer_amount: 1_000_000_000_000, // 0.000001 tokens
                supported_parachains: vec![2000, 2001, 2002], // 示例平行链ID
                cross_chain_timeout: 3600, // 1小时
            };
            
            Self {
                assets: Mapping::new(),
                balances: Mapping::new(),
                cross_chain_transfers: Mapping::new(),
                roles: Mapping::new(),
                admin,
                paused: false,
                asset_count: 0,
                transfer_count: 0,
                version: 1,
                config,
            }
        }
        
        /// 注册资产
        #[ink(message)]
        pub fn register_asset(
            &mut self,
            asset_type: AssetType,
            name: String,
            symbol: String,
            decimals: u8,
            total_supply: Balance,
            cross_chain_enabled: bool,
            target_chain: Option<u32>,
        ) -> Result<Hash, Error> {
            self.ensure_admin()?;
            
            let asset_id = self.generate_asset_id();
            
            let asset_info = AssetInfo {
                asset_id,
                asset_type: asset_type.clone(),
                name: name.clone(),
                symbol: symbol.clone(),
                decimals,
                total_supply,
                cross_chain_enabled,
                frozen: false,
                target_chain,
                bridge_contract: None,
            };
            
            self.assets.insert(asset_id, &asset_info);
            self.asset_count += 1;
            
            self.env().emit_event(AssetRegistered {
                asset_id,
                name,
                symbol,
                asset_type,
            });
            
            Ok(asset_id)
        }
        
        /// 转移资产
        #[ink(message)]
        pub fn transfer(
            &mut self,
            to: AccountId,
            asset_id: Hash,
            amount: Balance,
        ) -> Result<(), Error> {
            if self.paused {
                return Err(Error::ContractPaused);
            }
            
            if amount < self.config.min_transfer_amount {
                return Err(Error::AmountExceedsLimit);
            }
            
            let from = self.env().caller();
            
            // 检查资产是否存在
            if !self.assets.contains(asset_id) {
                return Err(Error::InvalidAssetId);
            }
            
            let asset = self.assets.get(asset_id).unwrap();
            if asset.frozen {
                return Err(Error::AssetFrozen);
            }
            
            // 检查余额
            let balance_key = (from, asset_id);
            let mut from_balance = self.balances.get(balance_key).unwrap_or(AssetBalance {
                account: from,
                asset_id,
                balance: 0,
                frozen_balance: 0,
                last_updated: 0,
            });
            
            if from_balance.balance < amount {
                return Err(Error::InsufficientBalance);
            }
            
            // 更新发送者余额
            from_balance.balance -= amount;
            from_balance.last_updated = self.env().block_timestamp();
            self.balances.insert(balance_key, &from_balance);
            
            // 更新接收者余额
            let to_balance_key = (to, asset_id);
            let mut to_balance = self.balances.get(to_balance_key).unwrap_or(AssetBalance {
                account: to,
                asset_id,
                balance: 0,
                frozen_balance: 0,
                last_updated: 0,
            });
            
            to_balance.balance += amount;
            to_balance.last_updated = self.env().block_timestamp();
            self.balances.insert(to_balance_key, &to_balance);
            
            // 发送事件
            self.env().emit_event(AssetTransferred {
                from,
                to,
                asset_id,
                amount,
            });
            
            self.env().emit_event(BalanceUpdated {
                account: from,
                asset_id,
                old_balance: from_balance.balance + amount,
                new_balance: from_balance.balance,
            });
            
            self.env().emit_event(BalanceUpdated {
                account: to,
                asset_id,
                old_balance: to_balance.balance - amount,
                new_balance: to_balance.balance,
            });
            
            Ok(())
        }
        
        /// 跨链转移
        #[ink(message)]
        pub fn cross_chain_transfer(
            &mut self,
            target_chain: u32,
            recipient: AccountId,
            asset_id: Hash,
            amount: Balance,
        ) -> Result<Hash, Error> {
            if self.paused {
                return Err(Error::ContractPaused);
            }
            
            // 检查资产是否支持跨链
            if !self.config.supported_parachains.contains(&target_chain) {
                return Err(Error::AssetNotSupported);
            }
            
            let asset = self.assets.get(asset_id).unwrap();
            if !asset.cross_chain_enabled {
                return Err(Error::AssetNotSupported);
            }
            
            if amount > self.config.max_transfer_amount {
                return Err(Error::AmountExceedsLimit);
            }
            
            let sender = self.env().caller();
            
            // 检查余额
            let balance_key = (sender, asset_id);
            let mut sender_balance = self.balances.get(balance_key).unwrap_or(AssetBalance {
                account: sender,
                asset_id,
                balance: 0,
                frozen_balance: 0,
                last_updated: 0,
            });
            
            if sender_balance.balance < amount {
                return Err(Error::InsufficientBalance);
            }
            
            // 计算手续费
            let fee = amount * self.config.cross_chain_fee_bps as Balance / 10_000;
            let total_amount = amount + fee;
            
            if sender_balance.balance < total_amount {
                return Err(Error::InsufficientBalance);
            }
            
            // 扣除余额
            sender_balance.balance -= total_amount;
            sender_balance.last_updated = self.env().block_timestamp();
            self.balances.insert(balance_key, &sender_balance);
            
            // 创建转移记录
            let transfer_id = self.generate_transfer_id();
            let transfer = CrossChainTransfer {
                transfer_id,
                source_chain: 0, // 主网链ID为0
                target_chain,
                sender,
                recipient,
                asset_id,
                amount,
                status: TransferStatus::Pending,
                created_at: self.env().block_timestamp(),
                completed_at: None,
                tx_hash: None,
            };
            
            self.cross_chain_transfers.insert(transfer_id, &transfer);
            self.transfer_count += 1;
            
            // 发送事件
            self.env().emit_event(CrossChainTransferInitiated {
                transfer_id,
                sender,
                recipient,
                asset_id,
                amount,
                target_chain,
            });
            
            Ok(transfer_id)
        }
        
        /// 查询资产余额
        #[ink(message)]
        pub fn get_balance(&self, account: AccountId, asset_id: Hash) -> Balance {
            let balance_key = (account, asset_id);
            let balance = self.balances.get(balance_key);
            match balance {
                Some(b) => b.balance,
                None => 0,
            }
        }
        
        /// 查询资产信息
        #[ink(message)]
        pub fn get_asset_info(&self, asset_id: Hash) -> Option<AssetInfo> {
            self.assets.get(asset_id)
        }
        
        /// 查询跨链转移状态
        #[ink(message)]
        pub fn get_transfer_status(&self, transfer_id: Hash) -> Option<CrossChainTransfer> {
            self.cross_chain_transfers.get(transfer_id)
        }
        
        /// 确认跨链转移完成
        #[ink(message)]
        pub fn confirm_cross_chain_transfer(
            &mut self,
            transfer_id: Hash,
            tx_hash: Hash,
        ) -> Result<(), Error> {
            self.ensure_admin()?;
            
            let mut transfer = self.cross_chain_transfers.get(transfer_id)
                .ok_or(Error::InvalidAssetId)?;
            
            if transfer.status != TransferStatus::Processing {
                return Err(Error::CrossChainFailed);
            }
            
            transfer.status = TransferStatus::Completed;
            transfer.completed_at = Some(self.env().block_timestamp());
            transfer.tx_hash = Some(tx_hash);
            
            self.cross_chain_transfers.insert(transfer_id, &transfer);
            
            self.env().emit_event(CrossChainTransferCompleted {
                transfer_id,
                tx_hash,
            });
            
            Ok(())
        }
        
        /// 冻结资产
        #[ink(message)]
        pub fn freeze_asset(&mut self, asset_id: Hash) -> Result<(), Error> {
            self.ensure_admin()?;
            
            let mut asset = self.assets.get(asset_id)
                .ok_or(Error::InvalidAssetId)?;
            
            asset.frozen = true;
            self.assets.insert(asset_id, &asset);
            
            Ok(())
        }
        
        /// 解冻资产
        #[ink(message)]
        pub fn unfreeze_asset(&mut self, asset_id: Hash) -> Result<(), Error> {
            self.ensure_admin()?;
            
            let mut asset = self.assets.get(asset_id)
                .ok_or(Error::InvalidAssetId)?;
            
            asset.frozen = false;
            self.assets.insert(asset_id, &asset);
            
            Ok(())
        }
        
        /// 设置用户角色
        #[ink(message)]
        pub fn set_role(&mut self, account: AccountId, role: Role) -> Result<(), Error> {
            self.ensure_super_admin()?;
            
            let old_role = self.roles.get(account).unwrap_or(Role::User);
            self.roles.insert(account, &role);
            
            self.env().emit_event(RoleUpdated {
                account,
                old_role,
                new_role: role,
            });
            
            Ok(())
        }
        
        /// 暂停/恢复合约
        #[ink(message)]
        pub fn set_pause(&mut self, paused: bool) -> Result<(), Error> {
            self.ensure_admin()?;
            self.paused = paused;
            Ok(())
        }
        
        /// 更新配置
        #[ink(message)]
        pub fn update_config(&mut self, config: ContractConfig) -> Result<(), Error> {
            self.ensure_admin()?;
            self.config = config;
            Ok(())
        }
        
        /// 获取合约版本
        #[ink(message)]
        pub fn version(&self) -> u32 {
            self.version
        }
        
        /// 获取合约状态
        #[ink(message)]
        pub fn get_contract_status(&self) -> ContractStatus {
            ContractStatus {
                paused: self.paused,
                asset_count: self.asset_count,
                transfer_count: self.transfer_count,
                version: self.version,
                admin: self.admin,
            }
        }
        
        /// 内部方法：生成资产ID
        fn generate_asset_id(&self) -> Hash {
            let mut input = Vec::new();
            input.extend_from_slice(b"asset");
            input.extend_from_slice(&self.asset_count.to_le_bytes());
            input.extend_from_slice(&self.env().block_timestamp().to_le_bytes());
            
            Hash::from(input.as_slice())
        }
        
        /// 内部方法：生成转移ID
        fn generate_transfer_id(&self) -> Hash {
            let mut input = Vec::new();
            input.extend_from_slice(b"transfer");
            input.extend_from_slice(&self.transfer_count.to_le_bytes());
            input.extend_from_slice(&self.env().block_timestamp().to_le_bytes());
            
            Hash::from(input.as_slice())
        }
        
        /// 内部方法：检查管理员权限
        fn ensure_admin(&self) -> Result<(), Error> {
            let caller = self.env().caller();
            let role = self.roles.get(caller).unwrap_or(Role::User);
            
            if role == Role::Admin || role == Role::SuperAdmin || caller == self.admin {
                Ok(())
            } else {
                Err(Error::Unauthorized)
            }
        }
        
        /// 内部方法：检查超级管理员权限
        fn ensure_super_admin(&self) -> Result<(), Error> {
            let caller = self.env().caller();
            let role = self.roles.get(caller).unwrap_or(Role::User);
            
            if role == Role::SuperAdmin || caller == self.admin {
                Ok(())
            } else {
                Err(Error::Unauthorized)
            }
        }
    }
    
    /// 合约状态
    #[derive(Debug, scale::Encode, scale::Decode)]
    #[cfg_attr(feature = "std", derive(scale_info::TypeInfo))]
    pub struct ContractStatus {
        pub paused: bool,
        pub asset_count: u64,
        pub transfer_count: u64,
        pub version: u32,
        pub admin: AccountId,
    }
}