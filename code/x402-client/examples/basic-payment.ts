/**
 * X402 Client Basic Payment Example
 * 
 * This example demonstrates how to create a basic payment using the X402 client.
 */

import { X402Client, utils } from '../src/index'

async function basicPaymentExample() {
  console.log('🚀 X402 基本支付示例')
  console.log('='.repeat(50))

  try {
    // 1. 创建客户端
    console.log('\n📡 创建客户端...')
    const client = new X402Client({
      apiUrl: 'https://api.example.com', // 替换为实际的API URL
      apiKey: 'your-api-key', // 替换为实际的API密钥
      defaultNetwork: 'Base Sepolia',
      defaultAsset: 'USDC',
      enableLogging: true
    })

    // 2. 检查服务健康状态
    console.log('\n🏥 检查服务健康状态...')
    const isHealthy = await client.healthCheck()
    console.log(`服务状态: ${isHealthy ? '健康' : '不健康'}`)

    if (!isHealthy) {
      console.log('❌ 服务不可用，请检查API URL和网络连接')
      return
    }

    // 3. 创建支付请求
    console.log('\n💰 创建支付请求...')
    const paymentRequest = {
      amount: 0.001, // 0.001 USDC
      recipientAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
      assetType: 'USDC',
      network: 'Base Sepolia',
      description: 'API使用费用支付',
      metadata: {
        userId: 'user-123',
        serviceType: 'api-call',
        timestamp: Date.now()
      }
    }

    console.log('支付详情:')
    console.log(`  金额: ${paymentRequest.amount} ${paymentRequest.assetType}`)
    console.log(`  收款地址: ${paymentRequest.recipientAddress}`)
    console.log(`  网络: ${paymentRequest.network}`)
    console.log(`  描述: ${paymentRequest.description}`)

    // 4. 执行支付
    console.log('\n⚡ 执行支付流程...')
    const result = await client.executePayment(paymentRequest, {
      timeout: 30000,
      metadata: {
        clientVersion: '1.0.0',
        requestId: 'req-' + Date.now()
      }
    })

    // 5. 处理结果
    console.log('\n📊 支付结果:')
    if (result.success) {
      console.log('✅ 支付成功!')
      console.log(`  交易ID: ${result.transaction?.transactionId}`)
      console.log(`  区块链哈希: ${result.blockchainHash}`)
      console.log(`  结算时间: ${result.settlementTime}`)
      
      // 显示元数据
      if (result.metadata) {
        console.log('  元数据:')
        Object.entries(result.metadata).forEach(([key, value]) => {
          console.log(`    ${key}: ${value}`)
        })
      }
    } else {
      console.log('❌ 支付失败!')
      console.log(`  错误: ${result.error}`)
      
      if (result.metadata) {
        console.log('  错误元数据:')
        Object.entries(result.metadata).forEach(([key, value]) => {
          console.log(`    ${key}: ${value}`)
        })
      }
    }

    // 6. 查询交易详情
    if (result.success && result.transaction) {
      console.log('\n🔍 查询交易详情...')
      const transaction = await client.getTransaction(result.transaction.transactionId)
      console.log('交易详情:')
      console.log(`  状态: ${transaction.status}`)
      console.log(`  金额: ${transaction.amount} ${transaction.assetType}`)
      console.log(`  网络: ${transaction.network}`)
      console.log(`  创建时间: ${transaction.createdAt}`)
      console.log(`  验证状态: ${transaction.verified ? '已验证' : '未验证'}`)
    }

  } catch (error) {
    console.error('\n💥 发生错误:')
    console.error(`  类型: ${error.constructor.name}`)
    console.error(`  消息: ${error.message}`)
    
    if (error.details) {
      console.error('  详情:')
      Object.entries(error.details).forEach(([key, value]) => {
        console.error(`    ${key}: ${value}`)
      })
    }
  }
}

async function utilityFunctionsExample() {
  console.log('\n\n🔧 工具函数示例')
  console.log('='.repeat(50))

  // 验证支付请求
  const validRequest = {
    amount: 1.0,
    recipientAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
    assetType: 'USDC',
    network: 'Base Sepolia'
  }

  const invalidRequest = {
    amount: -1,
    recipientAddress: '',
    assetType: '',
    network: ''
  }

  console.log('\n✅ 验证有效请求:', utils.validatePaymentRequest(validRequest))
  console.log('❌ 验证无效请求:', utils.validatePaymentRequest(invalidRequest))

  // 格式化金额
  console.log('\n💰 格式化金额:')
  console.log(`  格式化 1.234567: ${utils.formatAmount(1.234567, 6)}`)
  console.log(`  格式化 "1000000": ${utils.formatAmount("1000000", 6)}`)

  // 生成随机数
  console.log('\n🎲 生成随机数:')
  console.log(`  随机数: ${utils.generateNonce()}`)

  // 验证签名格式
  console.log('\n🔐 验证签名格式:')
  const validSignature = '0x' + '1'.repeat(130)
  const invalidSignature = '0x123'
  console.log(`  有效签名: ${utils.isValidSignature(validSignature)}`)
  console.log(`  无效签名: ${utils.isValidSignature(invalidSignature)}`)

  // 获取支持的网络
  console.log('\n🌐 支持的网络:')
  const networks = utils.getNetworks()
  networks.forEach(network => {
    console.log(`  ${network.name} (${network.type})`)
  })
}

async function eventListenersExample() {
  console.log('\n\n📡 事件监听器示例')
  console.log('='.repeat(50))

  const client = new X402Client({
    apiUrl: 'https://api.example.com',
    enableLogging: true
  })

  // 设置事件监听器
  client.setEventListeners({
    onPaymentCreated: (payment) => {
      console.log(`🎯 支付已创建: ${payment.transactionId}`)
    },
    onPaymentSigned: (signature) => {
      console.log(`✍️  支付已签名: ${signature.signature.substring(0, 16)}...`)
    },
    onPaymentVerified: (result) => {
      console.log(`✅ 支付验证: ${result.success ? '成功' : '失败'}`)
    },
    onPaymentSettled: (result) => {
      console.log(`💎 支付结算: ${result.success ? '成功' : '失败'}`)
      if (result.blockchainHash) {
        console.log(`   区块链哈希: ${result.blockchainHash}`)
      }
    },
    onError: (error) => {
      console.log(`💥 发生错误: ${error.message}`)
    }
  })

  console.log('事件监听器已设置，现在可以执行支付来观察事件触发')
}

// 如果直接运行此文件
if (require.main === module) {
  basicPaymentExample()
    .then(() => utilityFunctionsExample())
    .then(() => eventListenersExample())
    .catch(console.error)
}

export { basicPaymentExample, utilityFunctionsExample, eventListenersExample }