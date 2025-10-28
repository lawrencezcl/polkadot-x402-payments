/**
 * X402 Client Error Handling Example
 * 
 * This example demonstrates comprehensive error handling patterns
 * and best practices for the X402 client library.
 */

import { 
  X402Client, 
  utils,
  X402Error,
  NetworkError,
  VerificationError,
  SignatureError,
  AuthorizationError,
  ConfigurationError
} from '../src/index'

async function errorHandlingBasics() {
  console.log('🛡️ X402 错误处理基础示例')
  console.log('='.repeat(50))

  const client = new X402Client({
    apiUrl: 'https://api.example.com',
    apiKey: 'invalid-key', // 故意使用无效密钥
    enableLogging: true
  })

  try {
    // 尝试创建支付（会失败）
    const result = await client.createPayment({
      amount: 1.0,
      recipientAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
      assetType: 'USDC',
      network: 'Base Sepolia'
    })
    
    console.log('意外成功:', result)
  } catch (error) {
    console.log('\n💥 捕获到错误:')
    
    // 错误类型检查和处理
    if (error instanceof AuthorizationError) {
      console.log('🔒 授权错误:', error.message)
      console.log('  解决方案: 检查API密钥和网络权限')
    } else if (error instanceof NetworkError) {
      console.log('🌐 网络错误:', error.message)
      console.log(`  状态码: ${error.statusCode}`)
      console.log('  解决方案: 检查网络连接和服务器状态')
    } else if (error instanceof ConfigurationError) {
      console.log('⚙️ 配置错误:', error.message)
      console.log('  解决方案: 检查客户端配置参数')
    } else if (error instanceof X402Error) {
      console.log('❓ X402错误:', error.message)
      console.log(`  错误代码: ${error.code}`)
    } else {
      console.log('❓ 未知错误:', error.message)
    }

    // 显示错误详情
    if (error.details) {
      console.log('📋 错误详情:')
      Object.entries(error.details).forEach(([key, value]) => {
        console.log(`  ${key}: ${value}`)
      })
    }
  }
}

async function networkErrorHandling() {
  console.log('\n\n🌐 网络错误处理示例')
  console.log('='.repeat(50))

  // 测试不同的网络错误场景
  const scenarios = [
    {
      name: '连接超时',
      config: { timeout: 1000 }, // 很短的超时时间
      expectedError: 'timeout'
    },
    {
      name: '无效API URL',
      apiUrl: 'https://invalid-api-url.example.com',
      expectedError: 'connection'
    },
    {
      name: '服务器错误',
      apiUrl: 'https://httpstat.us/500', // 返回500错误的测试服务
      expectedError: 'server'
    }
  ]

  for (const scenario of scenarios) {
    console.log(`\n🧪 测试场景: ${scenario.name}`)
    
    try {
      const client = new X402Client({
        apiUrl: scenario.apiUrl || 'https://api.example.com',
        timeout: scenario.config?.timeout,
        enableLogging: false
      })

      await client.healthCheck()
      console.log('  ✅ 意外成功')
      
    } catch (error) {
      console.log('  ❌ 预期错误:', error.constructor.name)
      
      if (error instanceof NetworkError) {
        console.log(`    消息: ${error.message}`)
        console.log(`    状态码: ${error.statusCode}`)
        
        // 根据错误类型提供解决建议
        if (error.statusCode === 408) {
          console.log('    💡 建议: 增加超时时间或检查网络延迟')
        } else if (error.statusCode && error.statusCode >= 500) {
          console.log('    💡 建议: 服务器错误，请稍后重试')
        } else if (error.statusCode === 0) {
          console.log('    💡 建议: 检查网络连接和API URL')
        }
      }
    }
  }
}

async function paymentErrorScenarios() {
  console.log('\n\n💰 支付错误场景示例')
  console.log('='.repeat(50))

  const client = new X402Client({
    apiUrl: 'https://api.example.com',
    apiKey: 'test-key',
    enableLogging: true
  })

  // 测试各种支付错误场景
  const errorScenarios = [
    {
      name: '无效金额',
      request: {
        amount: -1,
        recipientAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
        assetType: 'USDC',
        network: 'Base Sepolia'
      },
      expectedError: 'invalid amount'
    },
    {
      name: '无效收款地址',
      request: {
        amount: 1.0,
        recipientAddress: 'invalid-address',
        assetType: 'USDC',
        network: 'Base Sepolia'
      },
      expectedError: 'invalid address'
    },
    {
      name: '不支持的网络',
      request: {
        amount: 1.0,
        recipientAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
        assetType: 'USDC',
        network: 'Unsupported Network'
      },
      expectedError: 'unsupported network'
    },
    {
      name: '不支持的资产类型',
      request: {
        amount: 1.0,
        recipientAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
        assetType: 'UNSUPPORTED_TOKEN',
        network: 'Base Sepolia'
      },
      expectedError: 'unsupported asset'
    }
  ]

  for (const scenario of errorScenarios) {
    console.log(`\n🧪 测试支付错误: ${scenario.name}`)
    
    try {
      const result = await client.createPayment(scenario.request)
      console.log('  ✅ 意外成功:', result)
      
    } catch (error) {
      console.log('  ❌ 预期错误:', error.constructor.name)
      console.log(`    消息: ${error.message}`)
      
      // 提供具体的解决建议
      if (error.message.includes('amount')) {
        console.log('    💡 建议: 确保金额为正数且格式正确')
      } else if (error.message.includes('address')) {
        console.log('    💡 建议: 使用有效的区块链地址格式')
      } else if (error.message.includes('network')) {
        console.log('    💡 建议: 使用支持的网络名称')
      } else if (error.message.includes('asset')) {
        console.log('    💡 建议: 使用支持的资产类型')
      }
    }
  }
}

async function signatureErrorHandling() {
  console.log('\n\n✍️ 签名错误处理示例')
  console.log('='.repeat(50))

  try {
    // 尝试创建签名管理器但使用无效的私钥
    const client = utils.createEVMClient({
      apiUrl: 'https://api.example.com',
      rpcUrl: 'https://sepolia.base.org',
      privateKey: 'invalid-private-key'
    })

    console.log('✅ 客户端创建成功（私钥验证在签名时进行）')

    // 尝试签名操作
    const paymentRequest = {
      amount: 1.0,
      recipientAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
      assetType: 'USDC',
      network: 'Base Sepolia'
    }

    const paymentOffer = await client.createPayment(paymentRequest)
    
    // 尝试签名（这里会失败）
    await client.signPayment(paymentOffer)
    
  } catch (error) {
    console.log('💥 签名错误处理:')
    
    if (error instanceof SignatureError) {
      console.log('✍️ 签名错误:', error.message)
      console.log('  💡 建议: 检查私钥格式和网络连接')
    } else if (error instanceof ConfigurationError) {
      console.log('⚙️ 配置错误:', error.message)
      console.log('  💡 建议: 检查私钥格式和钱包配置')
    } else {
      console.log('❓ 其他错误:', error.message)
    }
  }
}

async function retryMechanismExample() {
  console.log('\n\n🔄 重试机制示例')
  console.log('='.repeat(50))

  // 创建带重试配置的客户端
  const client = new X402Client({
    apiUrl: 'https://api.example.com',
    retryAttempts: 3,
    retryDelay: 1000,
    enableLogging: true
  })

  console.log('⚙️ 重试配置:')
  console.log(`  最大重试次数: ${client.getConfig().retryAttempts}`)
  console.log(`  重试延迟: ${client.getConfig().retryDelay}ms`)

  try {
    // 模拟一个可能失败的支付
    const result = await client.executePayment({
      amount: 1.0,
      recipientAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
      assetType: 'USDC',
      network: 'Base Sepolia'
    })
    
    if (result.success) {
      console.log('✅ 支付成功（可能经过重试）')
    } else {
      console.log('❌ 支付失败:', result.error)
    }
    
  } catch (error) {
    console.log('💥 最终错误:', error.message)
    console.log('  💡 所有重试都已失败')
  }
}

async function customErrorHandler() {
  console.log('\n\n🎨 自定义错误处理器示例')
  console.log('='.repeat(50))

  // 创建自定义错误处理器
  function handleX402Error(error: any): { shouldRetry: boolean; message: string; action: string } {
    if (error instanceof NetworkError) {
      if (error.statusCode === 408) {
        return {
          shouldRetry: true,
          message: '请求超时',
          action: '增加超时时间或检查网络延迟'
        }
      } else if (error.statusCode && error.statusCode >= 500) {
        return {
          shouldRetry: true,
          message: '服务器错误',
          action: '稍后重试'
        }
      } else {
        return {
          shouldRetry: false,
          message: '网络连接错误',
          action: '检查网络连接和API URL'
        }
      }
    } else if (error instanceof AuthorizationError) {
      return {
        shouldRetry: false,
        message: '授权失败',
        action: '检查API密钥和权限'
      }
    } else if (error instanceof VerificationError) {
      return {
        shouldRetry: false,
        message: '支付验证失败',
        action: '检查签名和支付参数'
      }
    } else if (error instanceof SignatureError) {
      return {
        shouldRetry: false,
        message: '签名失败',
        action: '检查私钥和签名配置'
      }
    } else {
      return {
        shouldRetry: false,
        message: '未知错误',
        action: '查看错误详情并联系支持'
      }
    }
  }

  // 使用自定义错误处理器
  const client = new X402Client({
    apiUrl: 'https://api.example.com',
    enableLogging: true
  })

  try {
    await client.createPayment({
      amount: 1.0,
      recipientAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
      assetType: 'USDC',
      network: 'Base Sepolia'
    })
  } catch (error) {
    const handling = handleX402Error(error)
    
    console.log('🎯 自定义错误处理:')
    console.log(`  错误类型: ${error.constructor.name}`)
    console.log(`  消息: ${handling.message}`)
    console.log(`  建议操作: ${handling.action}`)
    console.log(`  是否重试: ${handling.shouldRetry ? '是' : '否'}`)
    
    if (handling.shouldRetry) {
      console.log('  🔄 可以实现自动重试逻辑')
    } else {
      console.log('  🛑 需要用户干预或配置修正')
    }
  }
}

async function errorMonitoringExample() {
  console.log('\n\n📊 错误监控示例')
  console.log('='.repeat(50))

  // 错误统计
  const errorStats = {
    total: 0,
    byType: {} as Record<string, number>,
    byCode: {} as Record<string, number>
  }

  // 错误日志记录器
  function logError(error: any, context: string) {
    errorStats.total++
    
    const errorType = error.constructor.name
    const errorCode = error.code || 'UNKNOWN'
    
    errorStats.byType[errorType] = (errorStats.byType[errorType] || 0) + 1
    errorStats.byCode[errorCode] = (errorStats.byCode[errorCode] || 0) + 1
    
    console.log(`📝 [${context}] ${errorType}: ${error.message}`)
  }

  // 模拟多个错误场景
  const testCases = [
    { context: '支付创建', error: new AuthorizationError('Invalid API key') },
    { context: '网络检查', error: new NetworkError('Connection timeout', 408) },
    { context: '签名验证', error: new SignatureError('User rejected signature') },
    { context: '支付验证', error: new VerificationError('Invalid signature') },
    { context: '配置检查', error: new ConfigurationError('Missing RPC URL') }
  ]

  for (const testCase of testCases) {
    try {
      throw testCase.error
    } catch (error) {
      logError(error, testCase.context)
    }
  }

  // 显示错误统计
  console.log('\n📊 错误统计:')
  console.log(`  总错误数: ${errorStats.total}`)
  
  console.log('\n  按类型分布:')
  Object.entries(errorStats.byType).forEach(([type, count]) => {
    console.log(`    ${type}: ${count}`)
  })
  
  console.log('\n  按代码分布:')
  Object.entries(errorStats.byCode).forEach(([code, count]) => {
    console.log(`    ${code}: ${count}`)
  })
}

// 如果直接运行此文件
if (require.main === module) {
  errorHandlingBasics()
    .then(() => networkErrorHandling())
    .then(() => paymentErrorScenarios())
    .then(() => signatureErrorHandling())
    .then(() => retryMechanismExample())
    .then(() => customErrorHandler())
    .then(() => errorMonitoringExample())
    .catch(console.error)
}

export {
  errorHandlingBasics,
  networkErrorHandling,
  paymentErrorScenarios,
  signatureErrorHandling,
  retryMechanismExample,
  customErrorHandler,
  errorMonitoringExample
}