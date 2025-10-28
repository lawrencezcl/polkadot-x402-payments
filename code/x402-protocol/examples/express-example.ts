/**
 * X402协议使用示例
 * 展示如何在Express应用中使用X402协议
 */

import express from 'express';
import {
  X402Processor,
  X402Middleware,
  defaultX402MiddlewareConfig,
  validateConfig,
  X402Logger,
  LogLevel
} from '../src';

// 创建Express应用
const app = express();
app.use(express.json());

// 配置日志
const logger = new X402Logger('X402Example', LogLevel.DEBUG);

// 配置X402
const config = validateConfig({
  defaultNetwork: 'base-mainnet',
  defaultAsset: 'USDC',
  payeeAddress: '0x1234567890123456789012345678901234567890', // 替换为实际地址
  facilitatorEndpoints: ['https://facilitator.x402.org'],
  paymentTimeout: 30000,
  maxRetries: 3,
  enableDelayedPayment: true,
  security: {
    minValidAfter: 300,
    maxValidBefore: 3600,
    enableNonceCheck: true,
    enableChainIdBinding: true
  }
});

// 创建X402处理器
const processor = new X402Processor(config);

// 创建中间件
const middlewareConfig = {
  ...defaultX402MiddlewareConfig,
  ...config,
  enabled: true,
  paymentPaths: ['/api/premium/*', '/api/ai/*'],
  skipPaths: ['/health', '/status', '/api/public/*']
};

const x402Middleware = new X402Middleware(middlewareConfig);

// 使用X402中间件
app.use(x402Middleware.middleware());

// 健康检查端点
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 公共API端点（不需要支付）
app.get('/api/public/data', (req, res) => {
  res.json({
    message: '这是公共数据，无需支付',
    data: { value: 'public' }
  });
});

// 高级API端点（需要支付）
app.get('/api/premium/data', (req, res) => {
  // 检查是否已经通过支付验证
  const paymentResponse = (req as any).x402PaymentResponse;
  
  if (paymentResponse && paymentResponse.status === 'confirmed') {
    res.json({
      message: '这是高级数据，已通过支付验证',
      data: { value: 'premium', paymentVerified: true },
      transactionHash: paymentResponse.transactionHash
    });
  } else {
    res.status(402).json({
      error: 'Payment Required',
      message: '需要支付才能访问此资源'
    });
  }
});

// AI API端点（需要支付）
app.post('/api/ai/generate', async (req, res) => {
  try {
    // 检查是否已经通过支付验证
    const paymentResponse = (req as any).x402PaymentResponse;
    
    if (!paymentResponse || paymentResponse.status !== 'confirmed') {
      return res.status(402).json({
        error: 'Payment Required',
        message: '需要支付才能使用AI服务'
      });
    }

    // 模拟AI生成
    const { prompt } = req.body;
    
    // 模拟处理时间
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    const result = {
      prompt,
      generated: `AI对"${prompt}"的响应`,
      tokens: Math.floor(Math.random() * 1000) + 100,
      cost: '0.001'
    };

    res.json({
      success: true,
      data: result,
      paymentVerified: true,
      transactionHash: paymentResponse.transactionHash
    });

  } catch (error) {
    logger.error('AI生成失败', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'AI生成失败'
    });
  }
});

// 手动支付处理端点
app.post('/api/manual-payment', async (req, res) => {
  try {
    const { paymentRequest, requestId } = req.body;
    
    if (!paymentRequest) {
      return res.status(400).json({
        error: 'Bad Request',
        message: '缺少支付请求数据'
      });
    }

    // 创建上下文
    const context = {
      requestId: requestId || `manual_${Date.now()}`,
      userId: 'user_123',
      clientInfo: {
        ip: req.ip,
        userAgent: req.get('User-Agent') || 'Unknown',
        timestamp: Date.now()
      },
      state: {
        stage: 'initial' as const,
        retryCount: 0
      }
    };

    // 处理支付
    const response = await processor.processPayment(paymentRequest, context);

    res.json({
      success: response.status === 'confirmed',
      paymentResponse: response,
      requestId: context.requestId
    });

  } catch (error) {
    logger.error('手动支付处理失败', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: '支付处理失败'
    });
  }
});

// 支付状态查询端点
app.get('/api/payment/status/:requestId', async (req, res) => {
  try {
    const { requestId } = req.params;
    const status = await processor.getPaymentStatus(requestId);
    
    res.json({
      requestId,
      status
    });

  } catch (error) {
    logger.error('查询支付状态失败', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: '查询支付状态失败'
    });
  }
});

// 延迟支付端点
app.post('/api/delayed-payment', async (req, res) => {
  try {
    const { commitment, requestId } = req.body;
    
    if (!commitment) {
      return res.status(400).json({
        error: 'Bad Request',
        message: '缺少延迟支付承诺'
      });
    }

    // 创建上下文
    const context = {
      requestId: requestId || `delayed_${Date.now()}`,
      userId: 'user_123',
      clientInfo: {
        ip: req.ip,
        userAgent: req.get('User-Agent') || 'Unknown',
        timestamp: Date.now()
      },
      state: {
        stage: 'initial' as const,
        retryCount: 0
      }
    };

    // 处理延迟支付
    const response = await processor.processDelayedPayment(commitment, context);

    res.json({
      success: response.status === 'confirmed',
      paymentResponse: response,
      requestId: context.requestId
    });

  } catch (error) {
    logger.error('延迟支付处理失败', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: '延迟支付处理失败'
    });
  }
});

// 批量结算端点
app.post('/api/batch-settlement', async (req, res) => {
  try {
    const { commitmentIds, requestId } = req.body;
    
    if (!commitmentIds || !Array.isArray(commitmentIds)) {
      return res.status(400).json({
        error: 'Bad Request',
        message: '缺少承诺ID列表'
      });
    }

    // 创建上下文
    const context = {
      requestId: requestId || `batch_${Date.now()}`,
      userId: 'admin',
      clientInfo: {
        ip: req.ip,
        userAgent: req.get('User-Agent') || 'Unknown',
        timestamp: Date.now()
      },
      state: {
        stage: 'initial' as const,
        retryCount: 0
      }
    };

    // 执行批量结算
    const results = await processor.settleDelayedPayments(commitmentIds, context);

    res.json({
      success: true,
      results,
      requestId: context.requestId
    });

  } catch (error) {
    logger.error('批量结算失败', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: '批量结算失败'
    });
  }
});

// 错误处理中间件
app.use((error: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error('Express错误处理', error);
  res.status(500).json({
    error: 'Internal Server Error',
    message: '服务器内部错误'
  });
});

// 启动服务器
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  logger.info(`X402示例服务器启动成功`, {
    port: PORT,
    endpoints: [
      'GET /health',
      'GET /api/public/data',
      'GET /api/premium/data',
      'POST /api/ai/generate',
      'POST /api/manual-payment',
      'GET /api/payment/status/:requestId',
      'POST /api/delayed-payment',
      'POST /api/batch-settlement'
    ]
  });
});

export default app;