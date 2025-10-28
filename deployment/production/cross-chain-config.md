# DOT和其他资产跨链转移配置

## 概述

本配置文档详细说明了资产管理合约中DOT和其他资产的跨链转移功能配置，包括支持的平行链、跨链桥接机制、安全控制等。

## 支持的资产类型

### 1. DOT 原生资产
```json
{
  "asset_id": "0x0000000000000000000000000000000000000000000000000000000000000001",
  "asset_type": "DOT",
  "name": "Polkadot",
  "symbol": "DOT",
  "decimals": 10,
  "total_supply": "118406844830000000000",
  "cross_chain_enabled": true,
  "target_chain": null,
  "bridge_contract": "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY"
}
```

### 2. 平行链资产
```json
{
  "parachain_assets": [
    {
      "asset_id": "0x0000000000000000000000000000000000000000000000000000000000000002",
      "asset_type": "ParachainToken",
      "parachain_id": 2000,
      "name": "Astar",
      "symbol": "ASTR",
      "decimals": 18,
      "cross_chain_enabled": true,
      "target_chain": [0, 2001, 2002]
    },
    {
      "asset_id": "0x0000000000000000000000000000000000000000000000000000000000000003",
      "asset_type": "ParachainToken",
      "parachain_id": 2001,
      "name": "Moonbeam",
      "symbol": "GLMR",
      "decimals": 18,
      "cross_chain_enabled": true,
      "target_chain": [0, 2000, 2002]
    }
  ]
}
```

### 3. 跨链资产
```json
{
  "cross_chain_assets": [
    {
      "asset_id": "0x0000000000000000000000000000000000000000000000000000000000000004",
      "asset_type": "CrossChainAsset",
      "source_chain": 1,
      "source_contract": "0x1234567890123456789012345678901234567890",
      "name": "Ethereum USDT",
      "symbol": "USDT",
      "decimals": 6,
      "cross_chain_enabled": true,
      "bridge_contract": "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY"
    }
  ]
}
```

## 支持的平行链配置

### 1. 主网连接配置
```json
{
  "parachains": {
    "2000": {
      "name": "Astar",
      "rpc_endpoint": "wss://astar.api.onfinality.io/public-ws",
      "explorer_url": "https://astar.subscan.io",
      "bridge_contract": "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY",
      "status": "active",
      "min_transfer": "1000000000",
      "max_transfer": "1000000000000000000",
      "fee_rate": 30
    },
    "2001": {
      "name": "Moonbeam",
      "rpc_endpoint": "wss://moonbeam.api.onfinality.io/public-ws",
      "explorer_url": "https://moonbeam.subscan.io",
      "bridge_contract": "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY",
      "status": "active",
      "min_transfer": "1000000000",
      "max_transfer": "1000000000000000000",
      "fee_rate": 25
    },
    "2002": {
      "name": "Phala",
      "rpc_endpoint": "wss://phala.api.onfinality.io/public-ws",
      "explorer_url": "https://phala.subscan.io",
      "bridge_contract": "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY",
      "status": "active",
      "min_transfer": "1000000000",
      "max_transfer": "500000000000000000",
      "fee_rate": 35
    },
    "2004": {
      "name": "Bifrost",
      "rpc_endpoint": "wss://bifrost.api.onfinality.io/public-ws",
      "explorer_url": "https://bifrost.subscan.io",
      "bridge_contract": "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY",
      "status": "active",
      "min_transfer": "1000000000",
      "max_transfer": "2000000000000000000",
      "fee_rate": 20
    }
  }
}
```

## 跨链转移流程

### 1. 转移发起流程
```rust
#[ink(message)]
pub fn cross_chain_transfer(
    &mut self,
    target_chain: u32,
    recipient: AccountId,
    asset_id: Hash,
    amount: Balance,
) -> Result<Hash, Error> {
    // 1. 验证目标链是否支持
    if !self.config.supported_parachains.contains(&target_chain) {
        return Err(Error::AssetNotSupported);
    }
    
    // 2. 验证资产是否支持跨链
    let asset = self.assets.get(asset_id).unwrap();
    if !asset.cross_chain_enabled {
        return Err(Error::AssetNotSupported);
    }
    
    // 3. 验证转移金额
    if amount > self.config.max_transfer_amount {
        return Err(Error::AmountExceedsLimit);
    }
    
    // 4. 验证余额
    let sender = self.env().caller();
    let balance_key = (sender, asset_id);
    let mut sender_balance = self.balances.get(balance_key)
        .unwrap_or(AssetBalance {
            account: sender,
            asset_id,
            balance: 0,
            frozen_balance: 0,
            last_updated: 0,
        });
    
    if sender_balance.balance < amount {
        return Err(Error::InsufficientBalance);
    }
    
    // 5. 计算手续费
    let fee = amount * self.config.cross_chain_fee_bps as Balance / 10_000;
    let total_amount = amount + fee;
    
    // 6. 扣除余额
    sender_balance.balance -= total_amount;
    sender_balance.last_updated = self.env().block_timestamp();
    self.balances.insert(balance_key, &sender_balance);
    
    // 7. 创建转移记录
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
    
    // 8. 发送事件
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
```

### 2. 跨链消息处理 (XCM)
```rust
// XCM 消息结构
struct XCMMessage {
    version: u32,
    instructions: Vec<XCMInstruction>,
}

enum XCMInstruction {
    WithdrawAsset(MultiAssets),
    BuyExecution {
        fees: MultiAsset,
        weight_limit: WeightLimit,
    },
    DepositAsset {
        assets: MultiAssets,
        beneficiary: MultiLocation,
    },
}
```

### 3. 跨链确认流程
```rust
#[ink(message)]
pub fn confirm_cross_chain_transfer(
    &mut self,
    transfer_id: Hash,
    tx_hash: Hash,
) -> Result<(), Error> {
    self.ensure_admin()?;
    
    let mut transfer = self.cross_chain_transfers.get(transfer_id)
        .ok_or(Error::InvalidAssetId)?;
    
    // 验证转移状态
    if transfer.status != TransferStatus::Processing {
        return Err(Error::CrossChainFailed);
    }
    
    // 更新转移状态
    transfer.status = TransferStatus::Completed;
    transfer.completed_at = Some(self.env().block_timestamp());
    transfer.tx_hash = Some(tx_hash);
    
    self.cross_chain_transfers.insert(transfer_id, &transfer);
    
    // 发送完成事件
    self.env().emit_event(CrossChainTransferCompleted {
        transfer_id,
        tx_hash,
    });
    
    Ok(())
}
```

## 跨链安全控制

### 1. 手续费配置
```json
{
  "fee_config": {
    "base_fee_rate": 30,
    "dynamic_fee_rates": {
      "low_load": 20,
      "normal_load": 30,
      "high_load": 50,
      "emergency": 100
    },
    "minimum_fee": "1000000000",
    "maximum_fee": "100000000000000"
  }
}
```

### 2. 转移限额
```json
{
  "transfer_limits": {
    "per_transaction": {
      "DOT": "1000000000000000000",
      "ASTR": "100000000000000000000",
      "GLMR": "100000000000000000000"
    },
    "per_day": {
      "DOT": "10000000000000000000",
      "ASTR": "1000000000000000000000",
      "GLMR": "1000000000000000000000"
    },
    "per_month": {
      "DOT": "100000000000000000000",
      "ASTR": "10000000000000000000000",
      "GLMR": "10000000000000000000000"
    }
  }
}
```

### 3. 风险控制
```json
{
  "risk_control": {
    "new_address_limit": "10000000000000",
    "high_value_threshold": "50000000000000000",
    "frequency_limit": 50,
    "blacklist_enabled": true,
    "whitelist_enabled": true,
    "kyc_required": true
  }
}
```

## 跨链桥接配置

### 1. 桥接合约地址
```json
{
  "bridge_contracts": {
    "polkadot_mainnet": "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY",
    "astar": "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY",
    "moonbeam": "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY",
    "phala": "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY",
    "bifrost": "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY"
  }
}
```

### 2. XCM 配置
```json
{
  "xcm_config": {
    "version": "V3",
    "max_instructions": 4,
    "max_assets": 2,
    "weight_limit": "Unlimited",
    "fee_asset": {
      "id": {
        "Concrete": {
          "location": {
            "parents": 0,
            "interior": "Here"
          }
        }
      },
      "fun": {
        "Fungible": "1000000000"
      }
    }
  }
}
```

## 监控和告警

### 1. 跨链监控指标
```json
{
  "monitoring_metrics": {
    "transfer_volume": {
      "realtime": true,
      "aggregation_period": "1h",
      "alert_threshold": "100000000000000000000"
    },
    "transfer_count": {
      "realtime": true,
      "aggregation_period": "1h",
      "alert_threshold": 1000
    },
    "failure_rate": {
      "realtime": false,
      "aggregation_period": "24h",
      "alert_threshold": 0.05
    },
    "average_confirmation_time": {
      "realtime": false,
      "aggregation_period": "1h",
      "alert_threshold": 1800
    }
  }
}
```

### 2. 告警规则
```json
{
  "alert_rules": {
    "high_transfer_volume": {
      "condition": "transfer_volume > 100000000000000000000",
      "severity": "warning",
      "channels": ["email", "slack"]
    },
    "high_failure_rate": {
      "condition": "failure_rate > 0.05",
      "severity": "critical",
      "channels": ["email", "slack", "sms"]
    },
    "slow_confirmation": {
      "condition": "average_confirmation_time > 1800",
      "severity": "warning",
      "channels": ["email", "slack"]
    },
    "bridge_contract_error": {
      "condition": "bridge_error_count > 0",
      "severity": "critical",
      "channels": ["email", "slack", "sms"]
    }
  }
}
```

## 故障处理

### 1. 转移超时处理
```rust
fn handle_transfer_timeout(&mut self, transfer_id: Hash) -> Result<(), Error> {
    let mut transfer = self.cross_chain_transfers.get(transfer_id)
        .ok_or(Error::InvalidAssetId)?;
    
    let timeout = self.config.cross_chain_timeout;
    let elapsed = self.env().block_timestamp() - transfer.created_at;
    
    if elapsed > timeout && transfer.status == TransferStatus::Pending {
        // 标记为失败
        transfer.status = TransferStatus::Failed;
        self.cross_chain_transfers.insert(transfer_id, &transfer);
        
        // 退还资产给发送者
        let sender_balance_key = (transfer.sender, transfer.asset_id);
        let mut sender_balance = self.balances.get(sender_balance_key).unwrap();
        sender_balance.balance += transfer.amount;
        self.balances.insert(sender_balance_key, &sender_balance);
        
        // 发送超时事件
        self.env().emit_event(TransferTimeout {
            transfer_id,
            timeout,
            elapsed,
        });
    }
    
    Ok(())
}
```

### 2. 紧急停止
```rust
#[ink(message)]
pub fn emergency_stop_cross_chain(&mut self) -> Result<(), Error> {
    self.ensure_super_admin()?;
    
    // 停止所有跨链操作
    self.paused = true;
    
    // 处理未完成的转移
    for (transfer_id, mut transfer) in self.cross_chain_transfers.iter() {
        if transfer.status == TransferStatus::Pending {
            transfer.status = TransferStatus::Cancelled;
            self.cross_chain_transfers.insert(transfer_id, &transfer);
            
            // 退还资产
            let sender_balance_key = (transfer.sender, transfer.asset_id);
            let mut sender_balance = self.balances.get(sender_balance_key).unwrap();
            sender_balance.balance += transfer.amount;
            self.balances.insert(sender_balance_key, &sender_balance);
        }
    }
    
    Ok(())
}
```

## 测试配置

### 1. 测试网配置
```json
{
  "testnet_config": {
    "network": "westend",
    "rpc_endpoint": "wss://westend-rpc.polkadot.io",
    "bridge_contract": "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY",
    "test_assets": {
      "WND": {
        "asset_id": "0x0000000000000000000000000000000000000000000000000000000000000001",
        "decimals": 12,
        "test_amount": "1000000000000"
      }
    }
  }
}
```

### 2. 集成测试
```rust
#[cfg(test)]
mod cross_chain_tests {
    use super::*;
    
    #[ink::test]
    fn test_cross_chain_transfer() {
        // 测试跨链转移功能
    }
    
    #[ink::test]
    fn test_transfer_limits() {
        // 测试转移限额
    }
    
    #[ink::test]
    fn test_fee_calculation() {
        // 测试手续费计算
    }
}
```

这个跨链转移配置确保了DOT和其他资产在波卡生态系统中的安全、高效转移。