# X402支付系统智能合约

这是一个基于Ink!智能合约的X402支付系统，支持多签名验证、跨链支付和自动退款功能。

## 功能特性

### 🔐 核心支付功能
- **支付请求创建**: 支持创建安全的支付请求
- **支付状态管理**: 完整的支付生命周期状态跟踪
- **支付查询**: 提供详细的支付信息查询接口

### 👥 多签名验证
- **灵活签名配置**: 支持自定义所需签名数量和签名者列表
- **签名状态跟踪**: 实时跟踪每个签名者的签名状态
- **自动完成**: 达到所需签名数量时自动完成验证

### ⏰ 超时管理
- **超时配置**: 支持自定义超时时间设置
- **自动退款**: 超时后自动执行退款操作
- **延迟退款**: 支持延迟退款机制
- **手动管理**: 支持手动退款和取消操作

### 🌉 跨链支付 (XCM)
- **跨链资产转移**: 支持不同区块链间的资产转移
- **消息传递**: 完整的XCM消息处理机制
- **状态同步**: 跨链支付状态的实时同步
- **重试机制**: 失败支付自动重试功能

### 📊 事件系统
- **完整事件日志**: 记录所有关键操作事件
- **实时监控**: 支持事件实时监控和分析
- **事件过滤**: 灵活的事件过滤和查询功能

### 🛡️ 错误处理
- **详细错误分类**: 分类明确的错误类型定义
- **错误代码**: 统一的错误代码体系
- **错误统计**: 错误统计和分析功能

## 项目结构

```
x402-payment/
├── Cargo.toml              # 项目配置文件
└── src/
    ├── lib.rs              # 主合约入口
    ├── payment.rs          # 支付管理模块
    ├── multisig.rs         # 多签名验证模块
    ├── timeout.rs          # 超时管理模块
    ├── xcm.rs              # 跨链支付模块
    ├── events.rs           # 事件系统模块
    └── errors.rs           # 错误处理模块
```

## 快速开始

### 环境要求

- Rust 1.65+
- ink! 4.0+
- Substrate节点环境

### 安装依赖

```bash
# 克隆项目
git clone <repository-url>
cd x402-payment

# 安装依赖
cargo update
```

### 编译合约

```bash
# 编译合约
cargo contract build

# 运行测试
cargo test
```

### 部署合约

```bash
# 部署到本地节点
cargo contract instantiate --constructor new --args

# 部署到测试网
cargo contract instantiate --constructor new --args --suri <your-suri> --url <testnet-url>
```

## API参考

### 主要接口

#### 创建支付请求
```rust
create_payment_request(
    payment_id: Hash,
    recipient: AccountId,
    amount: Balance,
    timeout_blocks: u32,
    required_signatures: u8,
    signers: Vec<AccountId>,
) -> Result<(), PaymentError>
```

#### 确认支付
```rust
confirm_payment(
    payment_id: Hash,
) -> Result<(), PaymentError>
```

#### 查询支付状态
```rust
get_payment_status(
    payment_id: Hash,
) -> Result<PaymentStatus, PaymentError>
```

#### 发起跨链支付
```rust
initiate_cross_chain_payment(
    payment_id: Hash,
    dest_chain: u32,
    dest_account: Vec<u8>,
) -> Result<(), XCMError>
```

#### 处理超时
```rust
handle_timeout(
    payment_id: Hash,
) -> Result<(), TimeoutError>
```

### 事件监听

合约会发射以下类型的事件：

- `PaymentEvent`: 支付相关事件
- `MultiSigEvent`: 多签名相关事件
- `TimeoutEvent`: 超时相关事件
- `XCMLogEvent`: 跨链支付相关事件

## 使用示例

### 创建支付请求

```rust
// 假设我们有一个已部署的合约实例
let mut contract = X402Payment::new();

// 创建支付请求
let payment_id = Hash::from([0x01; 32]);
let recipient = AccountId::from([0x02; 32]);
let amount = 1000;
let timeout_blocks = 100;
let required_signatures = 2;
let signers = vec![
    AccountId::from([0x03; 32]),
    AccountId::from([0x04; 32]),
];

let result = contract.create_payment_request(
    payment_id,
    recipient,
    amount,
    timeout_blocks,
    required_signatures,
    signers,
);

match result {
    Ok(()) => println!("Payment request created successfully"),
    Err(e) => println!("Error: {:?}", e),
}
```

### 多签名确认

```rust
// 第一个签名者确认
let result1 = contract.confirm_payment(payment_id);

// 第二个签名者确认
let result2 = contract.confirm_payment(payment_id);
```

### 跨链支付

```rust
// 发起跨链支付到Polkadot主网
let dest_chain = 1; // Polkadot主网ID
let dest_account = vec![0x05; 32]; // 目标账户

let result = contract.initiate_cross_chain_payment(
    payment_id,
    dest_chain,
    dest_account,
);
```

## 安全考虑

### 权限控制
- 合约实现了适当的权限检查机制
- 管理员操作需要特殊授权

### 输入验证
- 所有输入参数都经过严格验证
- 防止恶意输入和攻击

### 资金安全
- 多签名机制确保资金安全
- 超时机制防止资金锁定
- 自动退款机制保护用户利益

## 性能优化

### 存储优化
- 使用高效的存储映射结构
- 避免不必要的数据重复

### 计算优化
- 最小化链上计算量
- 批量处理支持

### 事件优化
- 精简的事件数据
- 高效的事件过滤

## 测试

### 单元测试
```bash
cargo test
```

### 集成测试
```bash
cargo test --features integration-tests
```

### 性能测试
```bash
cargo test --features performance-tests
```

## 监控和维护

### 日志监控
- 合约事件提供详细的操作日志
- 错误事件用于问题诊断

### 性能监控
- 存储使用量监控
- 交易执行时间跟踪

### 维护工具
- 管理员接口用于系统维护
- 配置更新机制

## 贡献指南

### 开发环境设置
1. 安装Rust和ink!工具链
2. 设置Substrate开发环境
3. 克隆项目并安装依赖

### 代码规范
- 遵循Rust官方代码规范
- 添加适当的注释和文档
- 编写全面的测试用例

### 提交流程
1. Fork项目仓库
2. 创建功能分支
3. 提交代码变更
4. 创建Pull Request

## 许可证

本项目采用MIT许可证。详见LICENSE文件。

## 支持和联系

- 问题反馈: [GitHub Issues](https://github.com/your-repo/issues)
- 技术讨论: [GitHub Discussions](https://github.com/your-repo/discussions)
- 邮件联系: contact@x402.com

## 更新日志

### v1.0.0 (2025-10-28)
- 初始版本发布
- 基础支付功能
- 多签名验证
- 跨链支付支持
- 超时管理
- 事件系统
- 错误处理

---

**注意**: 这是一个示例实现，实际部署时需要根据具体需求进行调整和优化。