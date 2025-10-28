/**
 * X402 HTTP Handlers 使用示例
 * 展示如何在实际应用中使用HTTP 402状态码处理组件
 */

import express from 'express';
import { 
  X402HTTPHandlers, 
  createDefaultX402Handlers,
  PaymentRequest,
  X402HandlerOptions 
} from './index.js';

// 示例1: 基本的Express集成
async function expressExample() {
  console.log('=== Express示例 ===');
  
  const app = express();
  
  // 使用默认配置
  const x402 = createDefaultX402Handlers();
  
  // 添加中间件
  app.use(x402.getExpressMiddleware());
  
  // 你的API路由
  app.get('/api/data', (req, res) => {
    res.json({ message: 'Hello World', timestamp: Date.now() });
  });
  
  app.get('/api/premium', (req, res) => {
    res.json({ message: 'Premium content', data: 'secret' });
  });
  
  app.post('/api/upload', (req, res) => {
    res.json({ message: 'Upload successful' });
  });
  
  // 手动处理支付验证
  app.get('/api/verify-payment', async (req, res) => {
    try {
      const paymentRequest: PaymentRequest = {
        amount: '0.001',
        currency: 'ETH',
        recipient: '0x742d35Cc6634C0532925a3b8D4E9F4C1B3b0f8D9',
        network: 'ethereum',
        paymentId: `demo_${Date.now()}`,
        timestamp: Date.now()
      };
      
      const result = await x402.verifyPayment(paymentRequest);
      
      if (result.isValid) {
        res.json({ status: 'valid', message: 'Payment verified' });
      } else {
        res.status(402).json({
          status: 'invalid',
          errors: result.errors
        });
      }
    } catch (error) {
      await x402.logError(error as Error);
      res.status(500).json({ error: 'Verification failed' });
    }
  });
  
  const server = app.listen(3001, () => {
    console.log('Express服务器运行在端口3001');
  });
  
  return server;
}

// 示例2: 自定义配置的完整示例
async function customConfigExample() {
  console.log('=== 自定义配置示例 ===');
  
  const customOptions: X402HandlerOptions = {
    network: {
      chainId: 137, // Polygon
      rpcUrl: 'https://polygon-rpc.com',
      contractAddress: '0x1234567890123456789012345678901234567890',
      explorerUrl: 'https://polygonscan.com',
      nativeCurrency: 'MATIC',
      minConfirmations: 5
    },
    
    retry: {
      maxRetries: 5,
      initialDelay: 2000,
      maxDelay: 60000,
      backoffMultiplier: 2,
      retryCondition: (error) => {
        return error.message.includes('NETWORK_ERROR') || 
               error.message.includes('TIMEOUT');
      }
    },
    
    interceptor: {
      enabled: true,
      whitelist: ['/health', '/status', '/public'],
      blacklist: ['/admin', '/internal', '/secret'],
      requireAuth: true,
      rateLimit: {
        requests: 50,
        window: 60000
      }
    },
    
    logging: {
      enabled: true,
      level: 'debug',
      output: 'console'
    },
    
    security: {
      requireSignature: true,
      allowedNetworks: [1, 137, 56], // ETH, Polygon, BSC
      maxAmount: '10'
    }
  };
  
  const x402 = new X402HTTPHandlers(customOptions);
  
  const app = express();
  app.use(express.json());
  
  // 添加X402中间件
  app.use(x402.getExpressMiddleware());
  
  // API路由
  app.get('/health', (req, res) => {
    res.json({ status: 'healthy', timestamp: Date.now() });
  });
  
  app.get('/api/protected', (req, res) => {
    res.json({ 
      message: 'Protected content',
      requiresPayment: true,
      timestamp: Date.now()
    });
  });
  
  // 手动发送402响应示例
  app.post('/api/manual-402', async (req, res) => {
    const paymentRequest: PaymentRequest = {
      amount: '0.01',
      currency: 'MATIC',
      recipient: '0x1234567890123456789012345678901234567890',
      network: 'polygon',
      paymentId: `manual_${Date.now()}`,
      metadata: {
        endpoint: '/api/manual-402',
        method: 'POST'
      },
      timestamp: Date.now()
    };
    
    await x402.send402Response(res, paymentRequest, {
      message: 'Manual 402 response example',
      retryAfter: 30
    });
  });
  
  // 获取统计信息
  app.get('/api/stats', (req, res) => {
    const stats = x402.getStats();
    res.json(stats);
  });
  
  const server = app.listen(3002, () => {
    console.log('自定义配置服务器运行在端口3002');
  });
  
  return server;
}

// 示例3: 错误处理和日志记录示例
async function errorHandlingExample() {
  console.log('=== 错误处理示例 ===');
  
  const x402 = createDefaultX402Handlers();
  
  const app = express();
  app.use(express.json());
  
  // 错误处理中间件
  app.use(x402.getExpressMiddleware());
  
  // 模拟各种错误场景
  app.get('/error/network', async (req, res, next) => {
    try {
      // 模拟网络错误
      const error = new Error('NETWORK_ERROR: Connection failed');
      await x402.logError(error);
      next(error);
    } catch (err) {
      await x402.logError(err as Error);
      res.status(500).json({ error: 'Network error simulated' });
    }
  });
  
  app.get('/error/validation', async (req, res) => {
    const invalidPayment: PaymentRequest = {
      amount: '-1', // 无效金额
      currency: '',
      recipient: 'invalid',
      network: 'unknown',
      timestamp: Date.now()
    };
    
    const result = await x402.validatePaymentRequest(invalidPayment);
    
    if (!result.isValid) {
      await x402.logWarning('Invalid payment request', {
        errors: result.errors,
        paymentRequest: invalidPayment
      });
      
      res.status(400).json({
        error: 'Validation failed',
        details: result.errors
      });
    }
  });
  
  app.get('/error/rate-limit', async (req, res) => {
    // 模拟速率限制
    const shouldRetry = x402.shouldRetry(req, 'Rate limit exceeded');
    const retryDelay = x402.getRetryDelay(req);
    
    await x402.logInfo('Rate limit check', {
      shouldRetry,
      retryDelay
    });
    
    if (shouldRetry) {
      res.status(429).json({
        error: 'Rate limit exceeded',
        retryAfter: retryDelay
      });
    } else {
      res.json({ message: 'Request allowed' });
    }
  });
  
  const server = app.listen(3003, () => {
    console.log('错误处理服务器运行在端口3003');
  });
  
  return server;
}

// 示例4: 支付验证流程示例
async function paymentFlowExample() {
  console.log('=== 支付流程示例 ===');
  
  const x402 = createDefaultX402Handlers();
  
  const app = express();
  app.use(express.json());
  
  app.use(x402.getExpressMiddleware());
  
  // 步骤1: 请求支付
  app.post('/api/request-payment', async (req, res) => {
    const { amount, currency, network } = req.body;
    
    const paymentRequest: PaymentRequest = {
      amount,
      currency,
      recipient: '0x742d35Cc6634C0532925a3b8D4C0532925a3b8',
      network,
      paymentId: `flow_${Date.now()}`,
      metadata: {
        userId: req.headers['x-user-id'],
        endpoint: '/api/request-payment'
      },
      timestamp: Date.now()
    };
    
    // 验证支付请求
    const validation = await x402.validatePaymentRequest(paymentRequest);
    
    if (!validation.isValid) {
      await x402.logWarning('Invalid payment request', {
        errors: validation.errors,
        paymentRequest
      });
      
      return res.status(400).json({
        error: 'Invalid payment request',
        details: validation.errors
      });
    }
    
    // 返回支付信息
    res.json({
      status: 'payment_required',
      paymentRequest,
      paymentUrl: `https://pay.example.com/pay?request=${encodeURIComponent(JSON.stringify(paymentRequest))}`
    });
  });
  
  // 步骤2: 确认支付
  app.post('/api/confirm-payment', async (req, res) => {
    const { paymentId, transactionHash } = req.body;
    
    try {
      // 这里应该验证区块链交易
      // 目前模拟验证过程
      await x402.logInfo('Payment confirmation received', {
        paymentId,
        transactionHash
      });
      
      res.json({
        status: 'confirmed',
        message: 'Payment confirmed successfully'
      });
    } catch (error) {
      await x402.logError(error as Error, {
        request: req,
        paymentId,
        transactionHash
      });
      
      res.status(400).json({
        error: 'Payment confirmation failed'
      });
    }
  });
  
  // 步骤3: 访问受保护的资源
  app.get('/api/premium-content', async (req, res) => {
    // 检查是否有有效的支付
    const hasValidPayment = await checkValidPayment(req);
    
    if (!hasValidPayment) {
      const paymentRequest: PaymentRequest = {
        amount: '0.001',
        currency: 'ETH',
        recipient: '0x742d35Cc6634C0532925a3b8D4C0532925a3b8',
        network: 'ethereum',
        paymentId: `content_${Date.now()}`,
        timestamp: Date.now()
      };
      
      return await x402.send402Response(res, paymentRequest, {
        message: 'Payment required to access premium content'
      });
    }
    
    res.json({
      message: 'Premium content accessed successfully',
      data: 'Secret premium data',
      timestamp: Date.now()
    });
  });
  
  const server = app.listen(3004, () => {
    console.log('支付流程服务器运行在端口3004');
  });
  
  return server;
}

// 辅助函数：检查有效支付
async function checkValidPayment(req: any): Promise<boolean> {
  // 这里应该检查用户的支付状态
  // 目前返回模拟结果
  return Math.random() > 0.5;
}

// 运行所有示例
async function runExamples() {
  try {
    const servers = [];
    
    // 启动所有示例服务器
    servers.push(await expressExample());
    servers.push(await customConfigExample());
    servers.push(await errorHandlingExample());
    servers.push(await paymentFlowExample());
    
    console.log('\n所有示例服务器已启动');
    console.log('Express示例: http://localhost:3001');
    console.log('自定义配置示例: http://localhost:3002');
    console.log('错误处理示例: http://localhost:3003');
    console.log('支付流程示例: http://localhost:3004');
    console.log('\n按 Ctrl+C 停止所有服务器');
    
    // 优雅关闭
    process.on('SIGINT', () => {
      console.log('\n正在关闭服务器...');
      servers.forEach(server => server.close());
      process.exit(0);
    });
    
  } catch (error) {
    console.error('启动示例时出错:', error);
  }
}

// 如果直接运行此文件
if (import.meta.url === `file://${process.argv[1]}`) {
  runExamples();
}

export {
  expressExample,
  customConfigExample,
  errorHandlingExample,
  paymentFlowExample
};