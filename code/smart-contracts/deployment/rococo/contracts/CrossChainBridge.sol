// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@polkadot/contracts/bridge/IBridge.sol";
import "@polkadot/contracts/xcm/IXCM.sol";
import "@polkadot/contracts/asset/IAsset.sol";

/**
 * @title RococoCrossChainBridge
 * @dev 跨链桥合约 - 适配Rococo测试网平行链环境
 * @author CrossChain Team
 */
contract RococoCrossChainBridge is IBridge, IXCM {
    
    // 事件定义
    event BridgeDeployed(address indexed deployer, string network);
    event AssetLocked(address indexed asset, address indexed sender, uint256 amount, bytes32 indexed transferId);
    event AssetUnlocked(address indexed asset, address indexed recipient, uint256 amount, bytes32 indexed transferId);
    event CrossChainTransferInitiated(bytes32 indexed transferId, string fromChain, string toChain, bytes32 messageHash);
    event CrossChainTransferCompleted(bytes32 indexed transferId, string fromChain, string toChain);
    
    // 结构体定义
    struct BridgeConfig {
        uint256 minTransferAmount;
        uint256 maxTransferAmount;
        uint256 feeRate; // basis points
        uint256 lockPeriod; // seconds
        bool isActive;
    }
    
    struct TransferRecord {
        address asset;
        address sender;
        address recipient;
        uint256 amount;
        string fromChain;
        string toChain;
        uint256 timestamp;
        TransferStatus status;
        bytes32 messageHash;
    }
    
    enum TransferStatus {
        PENDING,
        LOCKED,
        TRANSFERRED,
        COMPLETED,
        FAILED
    }
    
    // 状态变量
    mapping(bytes32 => TransferRecord) public transfers;
    mapping(address => bool) public authorizedValidators;
    mapping(string => address) public chainContracts;
    mapping(address => BridgeConfig) public assetConfigs;
    
    address public owner;
    uint256 public totalTransfers;
    uint256 public totalVolume;
    
    // 常量
    string public constant NETWORK_NAME = "ROCOCO";
    uint256 public constant MIN_LOCK_PERIOD = 300; // 5 minutes
    uint256 public constant MAX_LOCK_PERIOD = 86400; // 24 hours
    
    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can call this function");
        _;
    }
    
    modifier onlyValidator() {
        require(authorizedValidators[msg.sender], "Only authorized validators can call this function");
        _;
    }
    
    modifier validAddress(address addr) {
        require(addr != address(0), "Invalid address");
        _;
    }
    
    /**
     * @dev 构造函数
     */
    constructor(
        address[] memory initialValidators,
        address[] memory supportedAssets,
        uint256[] memory minAmounts,
        uint256[] memory maxAmounts
    ) {
        owner = msg.sender;
        
        // 设置初始验证者
        for (uint256 i = 0; i < initialValidators.length; i++) {
            authorizedValidators[initialValidators[i]] = true;
        }
        
        // 设置资产配置
        for (uint256 i = 0; i < supportedAssets.length; i++) {
            assetConfigs[supportedAssets[i]] = BridgeConfig({
                minTransferAmount: minAmounts[i],
                maxTransferAmount: maxAmounts[i],
                feeRate: 50, // 0.5%
                lockPeriod: 1800, // 30 minutes
                isActive: true
            });
        }
        
        emit BridgeDeployed(msg.sender, NETWORK_NAME);
    }
    
    /**
     * @dev 锁定资产并启动跨链转移
     */
    function lockAndTransfer(
        address asset,
        uint256 amount,
        address recipient,
        string calldata toChain
    ) external validAddress(recipient) returns (bytes32) {
        require(amount > 0, "Amount must be greater than 0");
        require(assetConfigs[asset].isActive, "Asset not supported");
        require(amount >= assetConfigs[asset].minTransferAmount, "Amount below minimum");
        require(amount <= assetConfigs[asset].maxTransferAmount, "Amount exceeds maximum");
        
        // 计算费用
        uint256 fee = (amount * assetConfigs[asset].feeRate) / 10000;
        uint256 netAmount = amount - fee;
        
        // 锁定资产（这里需要根据具体资产类型实现）
        _lockAsset(asset, msg.sender, amount);
        
        // 生成转移ID
        bytes32 transferId = keccak256(
            abi.encodePacked(
                block.timestamp,
                msg.sender,
                asset,
                amount,
                recipient,
                toChain,
                totalTransfers
            )
        );
        
        // 记录转移
        transfers[transferId] = TransferRecord({
            asset: asset,
            sender: msg.sender,
            recipient: recipient,
            amount: netAmount,
            fromChain: NETWORK_NAME,
            toChain: toChain,
            timestamp: block.timestamp,
            status: TransferStatus.LOCKED,
            messageHash: bytes32(0)
        });
        
        totalTransfers++;
        totalVolume += netAmount;
        
        // 发送XCM消息到目标链
        bytes32 messageHash = _sendXCMMessage(
            toChain,
            asset,
            recipient,
            netAmount,
            transferId
        );
        
        transfers[transferId].messageHash = messageHash;
        transfers[transferId].status = TransferStatus.TRANSFERRED;
        
        emit AssetLocked(asset, msg.sender, amount, transferId);
        emit CrossChainTransferInitiated(transferId, NETWORK_NAME, toChain, messageHash);
        
        return transferId;
    }
    
    /**
     * @dev 验证并解锁资产（由验证者调用）
     */
    function verifyAndUnlock(
        bytes32 transferId,
        bool success
    ) external onlyValidator {
        TransferRecord storage transfer = transfers[transferId];
        require(transfer.status == TransferStatus.TRANSFERRED, "Invalid transfer status");
        
        if (success) {
            transfer.status = TransferStatus.COMPLETED;
            emit CrossChainTransferCompleted(
                transferId,
                transfer.fromChain,
                transfer.toChain
            );
        } else {
            transfer.status = TransferStatus.FAILED;
            _unlockAsset(transfer.asset, transfer.sender, transfer.amount);
        }
    }
    
    /**
     * @dev 手动解锁（超时后）
     */
    function emergencyUnlock(bytes32 transferId) external {
        TransferRecord storage transfer = transfers[transferId];
        require(transfer.sender == msg.sender, "Only sender can unlock");
        require(transfer.status == TransferStatus.LOCKED, "Invalid status");
        require(
            block.timestamp >= transfer.timestamp + MIN_LOCK_PERIOD,
            "Lock period not expired"
        );
        
        transfer.status = TransferStatus.FAILED;
        _unlockAsset(transfer.asset, transfer.sender, transfer.amount);
        
        emit AssetUnlocked(transfer.asset, transfer.sender, transfer.amount, transferId);
    }
    
    /**
     * @dev 设置链上合约地址
     */
    function setChainContract(string calldata chain, address contractAddress) 
        external onlyOwner validAddress(contractAddress) {
        chainContracts[chain] = contractAddress;
    }
    
    /**
     * @dev 更新资产配置
     */
    function updateAssetConfig(
        address asset,
        uint256 minAmount,
        uint256 maxAmount,
        uint256 feeRate,
        uint256 lockPeriod,
        bool isActive
    ) external onlyOwner {
        require(minAmount <= maxAmount, "Invalid amount range");
        require(feeRate <= 1000, "Fee rate too high"); // 最大10%
        require(lockPeriod >= MIN_LOCK_PERIOD && lockPeriod <= MAX_LOCK_PERIOD, "Invalid lock period");
        
        assetConfigs[asset] = BridgeConfig({
            minTransferAmount: minAmount,
            maxTransferAmount: maxAmount,
            feeRate: feeRate,
            lockPeriod: lockPeriod,
            isActive: isActive
        });
    }
    
    /**
     * @dev 添加验证者
     */
    function addValidator(address validator) external onlyOwner validAddress(validator) {
        authorizedValidators[validator] = true;
    }
    
    /**
     * @dev 移除验证者
     */
    function removeValidator(address validator) external onlyOwner {
        authorizedValidators[validator] = false;
    }
    
    /**
     * @dev 获取转移详情
     */
    function getTransfer(bytes32 transferId) external view returns (TransferRecord memory) {
        return transfers[transferId];
    }
    
    /**
     * @dev 获取资产配置
     */
    function getAssetConfig(address asset) external view returns (BridgeConfig memory) {
        return assetConfigs[asset];
    }
    
    /**
     * @dev 获取桥接统计信息
     */
    function getBridgeStats() external view returns (
        uint256 _totalTransfers,
        uint256 _totalVolume,
        uint256 _activeTransfers
    ) {
        _totalTransfers = totalTransfers;
        _totalVolume = totalVolume;
        
        // 计算活跃转移数量
        uint256 activeCount = 0;
        for (uint256 i = 0; i < totalTransfers; i++) {
            // 这里简化处理，实际应该使用更高效的数据结构
        }
        _activeTransfers = activeCount;
    }
    
    /**
     * @dev 内部函数：锁定资产
     */
    function _lockAsset(address asset, address from, uint256 amount) internal {
        // 实现资产锁定逻辑
        // 根据具体资产类型（ERC20, ERC721等）进行相应处理
        IAsset(asset).transferFrom(from, address(this), amount);
    }
    
    /**
     * @dev 内部函数：解锁资产
     */
    function _unlockAsset(address asset, address to, uint256 amount) internal {
        // 实现资产解锁逻辑
        IAsset(asset).transfer(to, amount);
    }
    
    /**
     * @dev 内部函数：发送XCM消息
     */
    function _sendXCMMessage(
        string memory toChain,
        address asset,
        address recipient,
        uint256 amount,
        bytes32 transferId
    ) internal returns (bytes32) {
        // 构建XCM消息
        bytes memory message = abi.encode(
            "cross_chain_transfer",
            asset,
            recipient,
            amount,
            transferId,
            NETWORK_NAME
        );
        
        // 发送到目标链
        // 这里需要根据Rococo的XCM实现进行具体编码
        bytes32 messageHash = keccak256(message);
        
        // 实际发送XCM消息的逻辑
        _dispatchXCM(toChain, message);
        
        return messageHash;
    }
    
    /**
     * @dev 内部函数：分发XCM消息
     */
    function _dispatchXCM(string memory targetChain, bytes memory message) internal {
        // 实现XCM消息分发逻辑
        // 需要与Rococo的XCM pallet集成
    }
    
    /**
     * @dev 接收XCM消息
     */
    function receiveXCM(bytes calldata message) external {
        // 验证消息来源
        // 解码消息内容
        // 执行相应操作
    }
    
    /**
     * @dev 提取费用（仅所有者）
     */
    function withdrawFees(address asset) external onlyOwner {
        uint256 balance = IAsset(asset).balanceOf(address(this));
        require(balance > 0, "No fees to withdraw");
        IAsset(asset).transfer(owner, balance);
    }
    
    /**
     * @dev 紧急暂停（仅所有者）
     */
    function emergencyPause() external onlyOwner {
        // 暂停所有资产转移
        // 实现暂停逻辑
    }
    
    /**
     * @dev 恢复运营（仅所有者）
     */
    function unpause() external onlyOwner {
        // 恢复运营
        // 实现恢复逻辑
    }
}