/**
 * X402 Client EVM Network Payment Example
 * 
 * This example demonstrates how to create payments on EVM networks
 * with automatic wallet integration and signing.
 */

import { utils, X402Client } from '../src/index'
import { ethers } from 'ethers'

interface EVMConfig {
  networkName: string
  rpcUrl: string
  privateKey: string
  recipientAddress: string
  assetType: string
  amount: number
}

async function evmPaymentExample() {
  console.log('🚀 X402 EVM网络支付示例')
  console.log('='.repeat(50))

  // EVM网络配置
  const configs: EVMConfig[] = [
    {
      networkName: 'Base Sepolia',
      rpcUrl: 'https://sepolia.base.org',
      privateKey: 'your-private-key-here', // 替换为实际的私钥
      recipientAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
      assetType: 'USDC',
      amount: 0.001
    },
    {
      networkName: 'Ethereum Sepolia',
      rpcUrl: 'https://sepolia.infura.io/v3/YOUR_INFURA_KEY',
      privateKey: 'your-private-key-here',
      recipientAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
      assetType: 'ETH',
      amount: 0.001
    }
  ]

  for (const config of configs) {
    console.log(`\n🌐 配置网络: ${config.networkName}`)
    console.log('-'.repeat(40))

    try {
      // 1. 创建EVM客户端
      console.log('📱 创建EVM客户端...')
      const client = utils.createEVMClient({
        apiUrl: 'https://api.example.com',
        apiKey: 'your-api-key',
        rpcUrl: config.rpcUrl,
        privateKey: config.privateKey
      })

      // 2. 获取网络信息
      console.log('🔍 获取网络信息...')
      const networkInfo = await client.getNetworkStatus(config.networkName)
      console.log(`  网络状态: ${networkInfo.status || 'unknown'}`)

      // 3. 创建支付请求
      const paymentRequest = {
        amount: config.amount,
        recipientAddress: config.recipientAddress,
        assetType: config.assetType,
        network: config.networkName,
        description: `${config.networkName} 支付示例`,
        metadata: {
          networkType: 'EVM',
          clientVersion: '1.0.0',
          timestamp: Date.now()
        }
      }

      console.log('💰 支付请求:')
      console.log(`  金额: ${paymentRequest.amount} ${paymentRequest.assetType}`)
      console.log(`  收款地址: ${paymentRequest.recipientAddress}`)

      // 4. 执行支付
      console.log('⚡ 执行支付...')
      const result = await client.executePayment(paymentRequest, {
        metadata: {
          authorizationMode: 'TransferWithAuthorization',
          fromAddress: await getWalletAddress(config.privateKey)
        }
      })

      // 5. 处理结果
      if (result.success) {
        console.log('✅ 支付成功!')
        console.log(`  交易ID: ${result.transaction?.transactionId}`)
        console.log(`  区块链哈希: ${result.blockchainHash}`)
      } else {
        console.log('❌ 支付失败!')
        console.log(`  错误: ${result.error}`)
      }

    } catch (error) {
      console.error(`💥 网络 ${config.networkName} 错误:`)
      console.error(`  ${error.message}`)
    }
  }
}

async function evmTransferWithAuthorizationExample() {
  console.log('\n\n🔐 EVM TransferWithAuthorization 示例')
  console.log('='.repeat(50))

  const config = {
    rpcUrl: 'https://sepolia.base.org',
    privateKey: 'your-private-key-here',
    apiUrl: 'https://api.example.com',
    recipientAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb'
  }

  try {
    // 创建客户端
    const client = utils.createEVMClient(config)

    // 创建支付请求
    const paymentRequest = {
      amount: 0.001,
      recipientAddress: config.recipientAddress,
      assetType: 'USDC',
      network: 'Base Sepolia',
      description: 'TransferWithAuthorization 支付'
    }

    console.log('💰 创建 TransferWithAuthorization 支付...')

    // 步骤1: 创建支付
    const paymentOffer = await client.createPayment(paymentRequest)
    console.log(`✅ 支付已创建: ${paymentOffer.transactionId}`)

    // 步骤2: 创建签名管理器
    const signatureManager = client['signatureManager']
    if (!signatureManager) {
      throw new Error('签名管理器未设置')
    }

    // 步骤3: 创建 TransferWithAuthorization 签名
    const fromAddress = await signatureManager.getSignerAddress()
    const signatureData = await signatureManager.createTransferWithAuthorization(
      paymentOffer,
      fromAddress
    )

    console.log('✍️  TransferWithAuthorization 签名已创建')
    console.log(`  签名: ${signatureData.signature.substring(0, 32)}...`)
    console.log(`  授权模式: ${signatureData.authorizationMode}`)

    // 步骤4: 验证支付
    const verifyResult = await client.verifyPayment(paymentOffer.transactionId, signatureData)
    console.log(`🔍 验证结果: ${verifyResult.success ? '成功' : '失败'}`)

    // 步骤5: 处理支付
    if (verifyResult.success) {
      const settlementResult = await client.processPayment(paymentOffer.transactionId)
      console.log(`💎 结算结果: ${settlementResult.success ? '成功' : '失败'}`)
      
      if (settlementResult.blockchainHash) {
        console.log(`  区块链哈希: ${settlementResult.blockchainHash}`)
      }
    }

  } catch (error) {
    console.error('💥 TransferWithAuthorization 错误:')
    console.error(`  ${error.message}`)
  }
}

async function evmPermitExample() {
  console.log('\n\n📝 EVM Permit 签名示例')
  console.log('='.repeat(50))

  const config = {
    rpcUrl: 'https://sepolia.base.org',
    privateKey: 'your-private-key-here',
    apiUrl: 'https://api.example.com',
    recipientAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb'
  }

  try {
    // 创建客户端
    const client = utils.createEVMClient(config)

    // 创建支付请求
    const paymentRequest = {
      amount: 0.001,
      recipientAddress: config.recipientAddress,
      assetType: 'USDC',
      network: 'Base Sepolia',
      description: 'Permit 签名支付'
    }

    console.log('💰 创建 Permit 签名支付...')

    // 创建支付
    const paymentOffer = await client.createPayment(paymentRequest)
    console.log(`✅ 支付已创建: ${paymentOffer.transactionId}`)

    // 创建签名管理器
    const signatureManager = client['signatureManager']
    if (!signatureManager) {
      throw new Error('签名管理器未设置')
    }

    // 创建 Permit 签名
    const fromAddress = await signatureManager.getSignerAddress()
    const signatureData = await signatureManager.createPermit(
      paymentOffer,
      fromAddress,
      config.recipientAddress,
      1 // nonce
    )

    console.log('✍️  Permit 签名已创建')
    console.log(`  签名: ${signatureData.signature.substring(0, 32)}...`)
    console.log(`  授权模式: ${signatureData.authorizationMode}`)

    // 验证和结算
    const verifyResult = await client.verifyPayment(paymentOffer.transactionId, signatureData)
    if (verifyResult.success) {
      const settlementResult = await client.processPayment(paymentOffer.transactionId)
      console.log(`💎 结算结果: ${settlementResult.success ? '成功' : '失败'}`)
    }

  } catch (error) {
    console.error('💥 Permit 签名错误:')
    console.error(`  ${error.message}`)
  }
}

async function evmWalletIntegrationExample() {
  console.log('\n\n👛 EVM 钱包集成示例')
  console.log('='.repeat(50))

  // 使用 ethers.js 直接集成
  const provider = new ethers.JsonRpcProvider('https://sepolia.base.org')
  const wallet = new ethers.Wallet('your-private-key-here', provider)

  console.log(`🔑 钱包地址: ${await wallet.getAddress()}`)

  // 获取余额
  const balance = await provider.getBalance(await wallet.getAddress())
  console.log(`💰 ETH 余额: ${ethers.formatEther(balance)} ETH`)

  // 创建客户端并设置签名管理器
  const client = new X402Client({
    apiUrl: 'https://api.example.com',
    enableLogging: true
  })

  // 手动创建签名管理器
  const { SignatureProviderFactory, SignatureManager } = await import('../src/index')
  const signatureProvider = SignatureProviderFactory.createEVMProvider(provider, wallet)
  const signatureManager = new SignatureManager(signatureProvider, 'EVM')
  
  client.setSignatureManager(signatureManager)

  console.log('✅ 钱包集成完成')

  // 现在可以使用客户端进行支付
  const paymentRequest = {
    amount: 0.001,
    recipientAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
    assetType: 'ETH',
    network: 'Base Sepolia',
    description: '钱包集成支付示例'
  }

  console.log('💰 执行钱包集成支付...')
  const result = await client.executePayment(paymentRequest)
  
  if (result.success) {
    console.log('✅ 支付成功!')
    console.log(`  交易哈希: ${result.blockchainHash}`)
  } else {
    console.log('❌ 支付失败:', result.error)
  }
}

// 辅助函数：获取钱包地址
async function getWalletAddress(privateKey: string): Promise<string> {
  const wallet = new ethers.Wallet(privateKey)
  return await wallet.getAddress()
}

// 辅助函数：获取代币余额
async function getTokenBalance(
  provider: ethers.JsonRpcProvider,
  tokenAddress: string,
  walletAddress: string
): Promise<string> {
  const tokenContract = new ethers.Contract(
    tokenAddress,
    [
      'function balanceOf(address owner) view returns (uint256)',
      'function decimals() view returns (uint8)',
      'function symbol() view returns (string)'
    ],
    provider
  )

  const [balance, decimals, symbol] = await Promise.all([
    tokenContract.balanceOf(walletAddress),
    tokenContract.decimals(),
    tokenContract.symbol()
  ])

  const formattedBalance = ethers.formatUnits(balance, decimals)
  return `${formattedBalance} ${symbol}`
}

// 如果直接运行此文件
if (require.main === module) {
  evmPaymentExample()
    .then(() => evmTransferWithAuthorizationExample())
    .then(() => evmPermitExample())
    .then(() => evmWalletIntegrationExample())
    .catch(console.error)
}

export { 
  evmPaymentExample, 
  evmTransferWithAuthorizationExample, 
  evmPermitExample,
  evmWalletIntegrationExample 
}