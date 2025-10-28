/**
 * HTTP 402响应处理器
 * 负责生成和处理Payment Required状态码响应
 */

import { HTTP402Response, PaymentRequest } from './types.js';

export class HTTP402ResponseHandler {
  private baseHeaders: Record<string, string>;

  constructor() {
    this.baseHeaders = {
      'Content-Type': 'application/json',
      'X-Payment-Required': 'true',
      'X-Payment-Protocol': 'X402',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0'
    };
  }

  /**
   * 创建标准HTTP 402响应
   */
  create402Response(
    paymentRequest: PaymentRequest,
    message?: string,
    retryAfter?: number
  ): HTTP402Response {
    const response: HTTP402Response = {
      status: 402,
      statusText: 'Payment Required',
      headers: {
        ...this.baseHeaders,
        ...(retryAfter && { 'Retry-After': retryAfter.toString() }),
        'WWW-Authenticate': this.createAuthenticateHeader(paymentRequest)
      },
      body: {
        error: 'PAYMENT_REQUIRED',
        code: 'PAYMENT_REQUIRED',
        message: message || `Payment required for ${paymentRequest.amount} ${paymentRequest.currency}`,
        paymentRequest,
        ...(retryAfter && { retryAfter }),
        paymentUrl: this.generatePaymentUrl(paymentRequest)
      }
    };

    return response;
  }

  /**
   * 创建带详细信息的402响应
   */
  createDetailed402Response(
    paymentRequest: PaymentRequest,
    details: {
      insufficientBalance?: boolean;
      expiredPayment?: boolean;
      invalidNetwork?: boolean;
      customMessage?: string;
    }
  ): HTTP402Response {
    const { insufficientBalance, expiredPayment, invalidNetwork, customMessage } = details;
    
    let message = customMessage || 'Payment required';
    let retryAfter: number | undefined;

    if (insufficientBalance) {
      message = 'Insufficient balance for payment';
    } else if (expiredPayment) {
      message = 'Payment request has expired';
      retryAfter = 0; // 不重试
    } else if (invalidNetwork) {
      message = 'Invalid payment network';
    }

    return this.create402Response(paymentRequest, message, retryAfter);
  }

  /**
   * 发送HTTP 402响应到客户端
   */
  async send402Response(
    response: any,
    paymentRequest: PaymentRequest,
    options?: {
      message?: string;
      retryAfter?: number;
      headers?: Record<string, string>;
    }
  ): Promise<void> {
    const http402Response = this.create402Response(
      paymentRequest,
      options?.message,
      options?.retryAfter
    );

    // 设置状态码
    response.status(http402Response.status);
    
    // 设置响应头
    const headers = { ...http402Response.headers, ...options?.headers };
    Object.entries(headers).forEach(([key, value]) => {
      response.setHeader(key, value);
    });

    // 发送响应体
    response.json(http402Response.body);
  }

  /**
   * 创建WWW-Authenticate头
   */
  private createAuthenticateHeader(paymentRequest: PaymentRequest): string {
    const params = [
      `protocol="X402"`,
      `network="${paymentRequest.network}"`,
      `amount="${paymentRequest.amount}"`,
      `currency="${paymentRequest.currency}"`,
      `recipient="${paymentRequest.recipient}"`
    ];

    if (paymentRequest.paymentId) {
      params.push(`payment_id="${paymentRequest.paymentId}"`);
    }

    return `X402 ${params.join(', ')}`;
  }

  /**
   * 生成支付URL
   */
  private generatePaymentUrl(paymentRequest: PaymentRequest): string {
    const baseUrl = process.env.X402_PAYMENT_URL || 'https://pay.example.com';
    const params = new URLSearchParams({
      amount: paymentRequest.amount,
      currency: paymentRequest.currency,
      recipient: paymentRequest.recipient,
      network: paymentRequest.network,
      ...(paymentRequest.paymentId && { paymentId: paymentRequest.paymentId })
    });

    return `${baseUrl}/pay?${params.toString()}`;
  }

  /**
   * 验证响应格式
   */
  validateResponse(response: any): response is HTTP402Response {
    return (
      response &&
      response.status === 402 &&
      response.statusText === 'Payment Required' &&
      response.body &&
      response.body.error === 'PAYMENT_REQUIRED' &&
      response.body.paymentRequest
    );
  }

  /**
   * 从响应中提取支付请求信息
   */
  extractPaymentRequest(response: HTTP402Response): PaymentRequest | null {
    return response.body.paymentRequest || null;
  }

  /**
   * 创建重定向到支付页面的响应
   */
  createPaymentRedirectResponse(
    paymentRequest: PaymentRequest,
    customPaymentUrl?: string
  ): { status: 302; headers: Record<string, string>; body: null } {
    const paymentUrl = customPaymentUrl || this.generatePaymentUrl(paymentRequest);
    
    return {
      status: 302,
      headers: {
        'Location': paymentUrl,
        'X-Payment-Required': 'true',
        'X-Payment-Protocol': 'X402'
      },
      body: null
    };
  }
}

export default HTTP402ResponseHandler;