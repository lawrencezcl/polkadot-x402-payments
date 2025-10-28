use ink::prelude::*;
use scale::{Decode, Encode};

/// 支付相关错误
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub enum PaymentError {
    /// 支付不存在
    PaymentNotFound,
    /// 支付已存在
    PaymentAlreadyExists,
    /// 无效的支付金额
    InvalidAmount,
    /// 无效的超时设置
    InvalidTimeout,
    /// 无效的支付状态
    InvalidStatus,
    /// 无效的签名者
    InvalidSigners,
    /// 支付已过期
    PaymentExpired,
    /// 支付已取消
    PaymentCancelled,
    /// 权限不足
    InsufficientPermission,
    /// 资金不足
    InsufficientFunds,
    /// 支付已锁定
    PaymentLocked,
    /// 重复操作
    DuplicateOperation,
    /// 交易失败
    TransactionFailed,
    /// 系统错误
    SystemError,
}

impl PaymentError {
    /// 获取错误描述
    pub fn as_str(&self) -> &'static str {
        match self {
            PaymentError::PaymentNotFound => "Payment not found",
            PaymentError::PaymentAlreadyExists => "Payment already exists",
            PaymentError::InvalidAmount => "Invalid payment amount",
            PaymentError::InvalidTimeout => "Invalid timeout configuration",
            PaymentError::InvalidStatus => "Invalid payment status",
            PaymentError::InvalidSigners => "Invalid signers configuration",
            PaymentError::PaymentExpired => "Payment has expired",
            PaymentError::PaymentCancelled => "Payment has been cancelled",
            PaymentError::InsufficientPermission => "Insufficient permissions",
            PaymentError::InsufficientFunds => "Insufficient funds",
            PaymentError::PaymentLocked => "Payment is locked",
            PaymentError::DuplicateOperation => "Duplicate operation",
            PaymentError::TransactionFailed => "Transaction failed",
            PaymentError::SystemError => "System error",
        }
    }

    /// 获取错误代码
    pub fn code(&self) -> u32 {
        match self {
            PaymentError::PaymentNotFound => 1001,
            PaymentError::PaymentAlreadyExists => 1002,
            PaymentError::InvalidAmount => 1003,
            PaymentError::InvalidTimeout => 1004,
            PaymentError::InvalidStatus => 1005,
            PaymentError::InvalidSigners => 1006,
            PaymentError::PaymentExpired => 1007,
            PaymentError::PaymentCancelled => 1008,
            PaymentError::InsufficientPermission => 1009,
            PaymentError::InsufficientFunds => 1010,
            PaymentError::PaymentLocked => 1011,
            PaymentError::DuplicateOperation => 1012,
            PaymentError::TransactionFailed => 1013,
            PaymentError::SystemError => 1014,
        }
    }
}

/// 多签名相关错误
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub enum MultiSigError {
    /// 钱包不存在
    WalletNotFound,
    /// 钱包已存在
    WalletAlreadyExists,
    /// 钱包未激活
    WalletNotActive,
    /// 未授权的签名者
    UnauthorizedSigner,
    /// 已签名
    AlreadySigned,
    /// 签名验证失败
    SignatureVerificationFailed,
    /// 签名数量不足
    InsufficientSignatures,
    /// 签名数量过多
    ExcessiveSignatures,
    /// 无效的签名
    InvalidSignature,
    /// 钱包已过期
    WalletExpired,
    /// 钱包已取消
    WalletCancelled,
    /// 签名者列表为空
    EmptySignersList,
    /// 所需签名数量无效
    InvalidRequiredSignatures,
    /// 签名列表过长
    SignersListTooLong,
}

impl MultiSigError {
    /// 获取错误描述
    pub fn as_str(&self) -> &'static str {
        match self {
            MultiSigError::WalletNotFound => "Multi-signature wallet not found",
            MultiSigError::WalletAlreadyExists => "Multi-signature wallet already exists",
            MultiSigError::WalletNotActive => "Multi-signature wallet is not active",
            MultiSigError::UnauthorizedSigner => "Unauthorized signer",
            MultiSigError::AlreadySigned => "Already signed",
            MultiSigError::SignatureVerificationFailed => "Signature verification failed",
            MultiSigError::InsufficientSignatures => "Insufficient signatures",
            MultiSigError::ExcessiveSignatures => "Excessive signatures",
            MultiSigError::InvalidSignature => "Invalid signature",
            MultiSigError::WalletExpired => "Multi-signature wallet has expired",
            MultiSigError::WalletCancelled => "Multi-signature wallet has been cancelled",
            MultiSigError::EmptySignersList => "Signers list is empty",
            MultiSigError::InvalidRequiredSignatures => "Invalid required signatures count",
            MultiSigError::SignersListTooLong => "Signers list is too long",
        }
    }

    /// 获取错误代码
    pub fn code(&self) -> u32 {
        match self {
            MultiSigError::WalletNotFound => 2001,
            MultiSigError::WalletAlreadyExists => 2002,
            MultiSigError::WalletNotActive => 2003,
            MultiSigError::UnauthorizedSigner => 2004,
            MultiSigError::AlreadySigned => 2005,
            MultiSigError::SignatureVerificationFailed => 2006,
            MultiSigError::InsufficientSignatures => 2007,
            MultiSigError::ExcessiveSignatures => 2008,
            MultiSigError::InvalidSignature => 2009,
            MultiSigError::WalletExpired => 2010,
            MultiSigError::WalletCancelled => 2011,
            MultiSigError::EmptySignersList => 2012,
            MultiSigError::InvalidRequiredSignatures => 2013,
            MultiSigError::SignersListTooLong => 2014,
        }
    }
}

/// 超时相关错误
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub enum TimeoutError {
    /// 超时配置不存在
    TimeoutNotFound,
    /// 超时配置已设置
    TimeoutAlreadySet,
    /// 无法更新超时配置
    CannotUpdate,
    /// 支付不存在
    PaymentNotFound,
    /// 状态无效
    InvalidStatus,
    /// 未过期
    NotExpired,
    /// 无法退款
    CannotRefund,
    /// 未配置延迟
    NoDelayConfigured,
    /// 退款已处理
    RefundAlreadyProcessed,
    /// 自动退款被禁用
    AutoRefundDisabled,
    /// 退款金额无效
    InvalidRefundAmount,
    /// 退款失败
    RefundFailed,
    /// 取消失败
    CancelFailed,
}

impl TimeoutError {
    /// 获取错误描述
    pub fn as_str(&self) -> &'static str {
        match self {
            TimeoutError::TimeoutNotFound => "Timeout configuration not found",
            TimeoutError::TimeoutAlreadySet => "Timeout already configured",
            TimeoutError::CannotUpdate => "Cannot update timeout configuration",
            TimeoutError::PaymentNotFound => "Payment not found",
            TimeoutError::InvalidStatus => "Invalid status",
            TimeoutError::NotExpired => "Payment has not expired",
            TimeoutError::CannotRefund => "Cannot process refund",
            TimeoutError::NoDelayConfigured => "No delay configured",
            TimeoutError::RefundAlreadyProcessed => "Refund already processed",
            TimeoutError::AutoRefundDisabled => "Auto-refund is disabled",
            TimeoutError::InvalidRefundAmount => "Invalid refund amount",
            TimeoutError::RefundFailed => "Refund operation failed",
            TimeoutError::CancelFailed => "Cancel operation failed",
        }
    }

    /// 获取错误代码
    pub fn code(&self) -> u32 {
        match self {
            TimeoutError::TimeoutNotFound => 3001,
            TimeoutError::TimeoutAlreadySet => 3002,
            TimeoutError::CannotUpdate => 3003,
            TimeoutError::PaymentNotFound => 3004,
            TimeoutError::InvalidStatus => 3005,
            TimeoutError::NotExpired => 3006,
            TimeoutError::CannotRefund => 3007,
            TimeoutError::NoDelayConfigured => 3008,
            TimeoutError::RefundAlreadyProcessed => 3009,
            TimeoutError::AutoRefundDisabled => 3010,
            TimeoutError::InvalidRefundAmount => 3011,
            TimeoutError::RefundFailed => 3012,
            TimeoutError::CancelFailed => 3013,
        }
    }
}

/// XCM跨链相关错误
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub enum XCMError {
    /// 跨链支付不存在
    PaymentNotFound,
    /// 跨链支付已存在
    PaymentAlreadyExists,
    /// 不支持的链
    UnsupportedChain,
    /// 金额不足
    InsufficientAmount,
    /// 支付未确认
    PaymentNotConfirmed,
    /// 状态无效
    InvalidStatus,
    /// 无法取消
    CannotCancel,
    /// 无法重试
    CannotRetry,
    /// XCM消息不存在
    MessageNotFound,
    /// 消息已存在
    MessageAlreadyExists,
    /// 消息执行失败
    MessageExecutionFailed,
    /// 消息确认失败
    MessageConfirmationFailed,
    /// 消息发送失败
    MessageSendFailed,
    /// 链连接失败
    ChainConnectionFailed,
    /// 费用计算错误
    FeeCalculationError,
    /// 资产不足
    AssetInsufficient,
    /// 跨链桥错误
    BridgeError,
    /// 网络错误
    NetworkError,
    /// 超时错误
    TimeoutError,
    /// 配置错误
    ConfigurationError,
}

impl XCMError {
    /// 获取错误描述
    pub fn as_str(&self) -> &'static str {
        match self {
            XCMError::PaymentNotFound => "Cross-chain payment not found",
            XCMError::PaymentAlreadyExists => "Cross-chain payment already exists",
            XCMError::UnsupportedChain => "Unsupported chain",
            XCMError::InsufficientAmount => "Insufficient amount",
            XCMError::PaymentNotConfirmed => "Payment not confirmed",
            XCMError::InvalidStatus => "Invalid status",
            XCMError::CannotCancel => "Cannot cancel payment",
            XCMError::CannotRetry => "Cannot retry payment",
            XCMError::MessageNotFound => "XCM message not found",
            XCMError::MessageAlreadyExists => "XCM message already exists",
            XCMError::MessageExecutionFailed => "XCM message execution failed",
            XCMError::MessageConfirmationFailed => "XCM message confirmation failed",
            XCMError::MessageSendFailed => "XCM message send failed",
            XCMError::ChainConnectionFailed => "Chain connection failed",
            XCMError::FeeCalculationError => "Fee calculation error",
            XCMError::AssetInsufficient => "Asset insufficient",
            XCMError::BridgeError => "Bridge error",
            XCMError::NetworkError => "Network error",
            XCMError::TimeoutError => "Timeout error",
            XCMError::ConfigurationError => "Configuration error",
        }
    }

    /// 获取错误代码
    pub fn code(&self) -> u32 {
        match self {
            XCMError::PaymentNotFound => 4001,
            XCMError::PaymentAlreadyExists => 4002,
            XCMError::UnsupportedChain => 4003,
            XCMError::InsufficientAmount => 4004,
            XCMError::PaymentNotConfirmed => 4005,
            XCMError::InvalidStatus => 4006,
            XCMError::CannotCancel => 4007,
            XCMError::CannotRetry => 4008,
            XCMError::MessageNotFound => 4009,
            XCMError::MessageAlreadyExists => 4010,
            XCMError::MessageExecutionFailed => 4011,
            XCMError::MessageConfirmationFailed => 4012,
            XCMError::MessageSendFailed => 4013,
            XCMError::ChainConnectionFailed => 4014,
            XCMError::FeeCalculationError => 4015,
            XCMError::AssetInsufficient => 4016,
            XCMError::BridgeError => 4017,
            XCMError::NetworkError => 4018,
            XCMError::TimeoutError => 4019,
            XCMError::ConfigurationError => 4020,
        }
    }
}

/// 系统相关错误
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub enum SystemError {
    /// 合约未初始化
    ContractNotInitialized,
    /// 配置错误
    ConfigurationError,
    /// 权限不足
    InsufficientPermission,
    /// 操作被拒绝
    OperationRejected,
    /// 资源不足
    InsufficientResources,
    /// 存储空间不足
    InsufficientStorage,
    /// 计算资源不足
    InsufficientComputation,
    /// 网络错误
    NetworkError,
    /// 数据库错误
    DatabaseError,
    /// 序列化错误
    SerializationError,
    /// 反序列化错误
    DeserializationError,
    /// 编码错误
    EncodingError,
    /// 解码错误
    DecodingError,
    /// 验证失败
    ValidationFailed,
    /// 检查失败
    VerificationFailed,
    /// 哈希错误
    HashError,
    /// 加密错误
    CryptographyError,
    /// 随机数生成错误
    RandomnessError,
    /// 时间戳错误
    TimestampError,
    /// 区块错误
    BlockError,
}

impl SystemError {
    /// 获取错误描述
    pub fn as_str(&self) -> &'static str {
        match self {
            SystemError::ContractNotInitialized => "Contract not initialized",
            SystemError::ConfigurationError => "Configuration error",
            SystemError::InsufficientPermission => "Insufficient permission",
            SystemError::OperationRejected => "Operation rejected",
            SystemError::InsufficientResources => "Insufficient resources",
            SystemError::InsufficientStorage => "Insufficient storage",
            SystemError::InsufficientComputation => "Insufficient computation",
            SystemError::NetworkError => "Network error",
            SystemError::DatabaseError => "Database error",
            SystemError::SerializationError => "Serialization error",
            SystemError::DeserializationError => "Deserialization error",
            SystemError::EncodingError => "Encoding error",
            SystemError::DecodingError => "Decoding error",
            SystemError::ValidationFailed => "Validation failed",
            SystemError::VerificationFailed => "Verification failed",
            SystemError::HashError => "Hash error",
            SystemError::CryptographyError => "Cryptography error",
            SystemError::RandomnessError => "Randomness error",
            SystemError::TimestampError => "Timestamp error",
            SystemError::BlockError => "Block error",
        }
    }

    /// 获取错误代码
    pub fn code(&self) -> u32 {
        match self {
            SystemError::ContractNotInitialized => 5001,
            SystemError::ConfigurationError => 5002,
            SystemError::InsufficientPermission => 5003,
            SystemError::OperationRejected => 5004,
            SystemError::InsufficientResources => 5005,
            SystemError::InsufficientStorage => 5006,
            SystemError::InsufficientComputation => 5007,
            SystemError::NetworkError => 5008,
            SystemError::DatabaseError => 5009,
            SystemError::SerializationError => 5010,
            SystemError::DeserializationError => 5011,
            SystemError::EncodingError => 5012,
            SystemError::DecodingError => 5013,
            SystemError::ValidationFailed => 5014,
            SystemError::VerificationFailed => 5015,
            SystemError::HashError => 5016,
            SystemError::CryptographyError => 5017,
            SystemError::RandomnessError => 5018,
            SystemError::TimestampError => 5019,
            SystemError::BlockError => 5020,
        }
    }
}

/// 安全相关错误
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub enum SecurityError {
    /// 访问被拒绝
    AccessDenied,
    /// 认证失败
    AuthenticationFailed,
    /// 授权失败
    AuthorizationFailed,
    /// 签名无效
    InvalidSignature,
    /// 密钥无效
    InvalidKey,
    /// 证书无效
    InvalidCertificate,
    /// 权限被撤销
    PermissionRevoked,
    /// 账户被锁定
    AccountLocked,
    /// 账户被禁用
    AccountDisabled,
    /// 密码错误
    InvalidPassword,
    /// 令牌无效
    InvalidToken,
    /// 会话过期
    SessionExpired,
    /// 双重认证失败
    TwoFactorAuthenticationFailed,
    /// CAPTCHA验证失败
    CaptchaVerificationFailed,
    /// 速率限制超出
    RateLimitExceeded,
    /// 检测到恶意活动
    MaliciousActivityDetected,
    /// 检测到异常行为
    AnomalousBehaviorDetected,
    /// 安全策略违规
    SecurityPolicyViolation,
    /// 加密失败
    EncryptionFailed,
    /// 解密失败
    DecryptionFailed,
}

impl SecurityError {
    /// 获取错误描述
    pub fn as_str(&self) -> &'static str {
        match self {
            SecurityError::AccessDenied => "Access denied",
            SecurityError::AuthenticationFailed => "Authentication failed",
            SecurityError::AuthorizationFailed => "Authorization failed",
            SecurityError::InvalidSignature => "Invalid signature",
            SecurityError::InvalidKey => "Invalid key",
            SecurityError::InvalidCertificate => "Invalid certificate",
            SecurityError::PermissionRevoked => "Permission revoked",
            SecurityError::AccountLocked => "Account locked",
            SecurityError::AccountDisabled => "Account disabled",
            SecurityError::InvalidPassword => "Invalid password",
            SecurityError::InvalidToken => "Invalid token",
            SecurityError::SessionExpired => "Session expired",
            SecurityError::TwoFactorAuthenticationFailed => "Two-factor authentication failed",
            SecurityError::CaptchaVerificationFailed => "CAPTCHA verification failed",
            SecurityError::RateLimitExceeded => "Rate limit exceeded",
            SecurityError::MaliciousActivityDetected => "Malicious activity detected",
            SecurityError::AnomalousBehaviorDetected => "Anomalous behavior detected",
            SecurityError::SecurityPolicyViolation => "Security policy violation",
            SecurityError::EncryptionFailed => "Encryption failed",
            SecurityError::DecryptionFailed => "Decryption failed",
        }
    }

    /// 获取错误代码
    pub fn code(&self) -> u32 {
        match self {
            SecurityError::AccessDenied => 6001,
            SecurityError::AuthenticationFailed => 6002,
            SecurityError::AuthorizationFailed => 6003,
            SecurityError::InvalidSignature => 6004,
            SecurityError::InvalidKey => 6005,
            SecurityError::InvalidCertificate => 6006,
            SecurityError::PermissionRevoked => 6007,
            SecurityError::AccountLocked => 6008,
            SecurityError::AccountDisabled => 6009,
            SecurityError::InvalidPassword => 6010,
            SecurityError::InvalidToken => 6011,
            SecurityError::SessionExpired => 6012,
            SecurityError::TwoFactorAuthenticationFailed => 6013,
            SecurityError::CaptchaVerificationFailed => 6014,
            SecurityError::RateLimitExceeded => 6015,
            SecurityError::MaliciousActivityDetected => 6016,
            SecurityError::AnomalousBehaviorDetected => 6017,
            SecurityError::SecurityPolicyViolation => 6018,
            SecurityError::EncryptionFailed => 6019,
            SecurityError::DecryptionFailed => 6020,
        }
    }
}

/// 通用错误类型
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub enum Error {
    /// 支付错误
    Payment(PaymentError),
    /// 多签名错误
    MultiSig(MultiSigError),
    /// 超时错误
    Timeout(TimeoutError),
    /// XCM错误
    XCM(XCMError),
    /// 系统错误
    System(SystemError),
    /// 安全错误
    Security(SecurityError),
}

impl Error {
    /// 获取错误描述
    pub fn as_str(&self) -> &'static str {
        match self {
            Error::Payment(err) => err.as_str(),
            Error::MultiSig(err) => err.as_str(),
            Error::Timeout(err) => err.as_str(),
            Error::XCM(err) => err.as_str(),
            Error::System(err) => err.as_str(),
            Error::Security(err) => err.as_str(),
        }
    }

    /// 获取错误代码
    pub fn code(&self) -> u32 {
        match self {
            Error::Payment(err) => err.code(),
            Error::MultiSig(err) => err.code(),
            Error::Timeout(err) => err.code(),
            Error::XCM(err) => err.code(),
            Error::System(err) => err.code(),
            Error::Security(err) => err.code(),
        }
    }

    /// 获取错误类别
    pub fn category(&self) -> &'static str {
        match self {
            Error::Payment(_) => "Payment",
            Error::MultiSig(_) => "MultiSig",
            Error::Timeout(_) => "Timeout",
            Error::XCM(_) => "XCM",
            Error::System(_) => "System",
            Error::Security(_) => "Security",
        }
    }
}

/// 错误结果类型
pub type Result<T> = core::result::Result<T, Error>;

/// 转换实现
impl From<PaymentError> for Error {
    fn from(err: PaymentError) -> Self {
        Error::Payment(err)
    }
}

impl From<MultiSigError> for Error {
    fn from(err: MultiSigError) -> Self {
        Error::MultiSig(err)
    }
}

impl From<TimeoutError> for Error {
    fn from(err: TimeoutError) -> Self {
        Error::Timeout(err)
    }
}

impl From<XCMError> for Error {
    fn from(err: XCMError) -> Self {
        Error::XCM(err)
    }
}

impl From<SystemError> for Error {
    fn from(err: SystemError) -> Self {
        Error::System(err)
    }
}

impl From<SecurityError> for Error {
    fn from(err: SecurityError) -> Self {
        Error::Security(err)
    }
}

/// 错误处理工具
pub struct ErrorHandler;

impl ErrorHandler {
    /// 创建自定义错误
    pub fn custom_error(category: &str, code: u32, message: &str) -> Error {
        // 这里可以根据类别和代码创建相应的错误
        // 简化实现，返回系统错误
        let _ = (category, code, message);
        Error::System(SystemError::ConfigurationError)
    }

    /// 记录错误
    pub fn log_error(error: &Error) {
        // 这里可以添加错误日志记录逻辑
        // 简化实现，只打印到控制台
        let _ = error;
    }

    /// 获取错误统计
    pub fn get_error_stats() -> ErrorStats {
        ErrorStats::default()
    }
}

/// 错误统计信息
#[derive(Debug, Clone, PartialEq, Eq, Encode, Decode, Default)]
#[cfg_attr(feature = "std", derive(::scale_info::TypeInfo))]
pub struct ErrorStats {
    /// 总错误数
    pub total_errors: u32,
    /// 支付错误数
    pub payment_errors: u32,
    /// 多签名错误数
    pub multisig_errors: u32,
    /// 超时错误数
    pub timeout_errors: u32,
    /// XCM错误数
    pub xcm_errors: u32,
    /// 系统错误数
    pub system_errors: u32,
    /// 安全错误数
    pub security_errors: u32,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_payment_error() {
        let error = PaymentError::PaymentNotFound;
        assert_eq!(error.as_str(), "Payment not found");
        assert_eq!(error.code(), 1001);
    }

    #[test]
    fn test_multisig_error() {
        let error = MultiSigError::WalletNotFound;
        assert_eq!(error.as_str(), "Multi-signature wallet not found");
        assert_eq!(error.code(), 2001);
    }

    #[test]
    fn test_timeout_error() {
        let error = TimeoutError::TimeoutNotFound;
        assert_eq!(error.as_str(), "Timeout configuration not found");
        assert_eq!(error.code(), 3001);
    }

    #[test]
    fn test_xcm_error() {
        let error = XCMError::PaymentNotFound;
        assert_eq!(error.as_str(), "Cross-chain payment not found");
        assert_eq!(error.code(), 4001);
    }

    #[test]
    fn test_system_error() {
        let error = SystemError::ContractNotInitialized;
        assert_eq!(error.as_str(), "Contract not initialized");
        assert_eq!(error.code(), 5001);
    }

    #[test]
    fn test_security_error() {
        let error = SecurityError::AccessDenied;
        assert_eq!(error.as_str(), "Access denied");
        assert_eq!(error.code(), 6001);
    }

    #[test]
    fn test_generic_error() {
        let error = Error::Payment(PaymentError::PaymentNotFound);
        assert_eq!(error.as_str(), "Payment not found");
        assert_eq!(error.code(), 1001);
        assert_eq!(error.category(), "Payment");
    }

    #[test]
    fn test_error_conversion() {
        let payment_error = PaymentError::InvalidAmount;
        let generic_error: Error = payment_error.into();
        
        match generic_error {
            Error::Payment(PaymentError::InvalidAmount) => {
                assert!(true);
            }
            _ => {
                assert!(false, "Error conversion failed");
            }
        }
    }

    #[test]
    fn test_error_stats() {
        let stats = ErrorStats::default();
        assert_eq!(stats.total_errors, 0);
        assert_eq!(stats.payment_errors, 0);
        assert_eq!(stats.multisig_errors, 0);
    }
}