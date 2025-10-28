/**
 * XCM跨链消息路由器
 * 负责跨链消息的路由和转发
 */

import {
  XCMMessage,
  XCMRouteConfig,
  XCMMessageTracking,
  XCMHop,
  ChainType,
  XCMMessageType,
  XCMTimelineEvent,
  XCMStatistics
} from '../types';
import { Logger } from '../../utils/logger';
import { EventEmitter } from 'events';

export class XCMMessageRouter extends EventEmitter {
  private logger: Logger;
  private routes: Map<string, XCMRouteConfig>;
  private messageTracking: Map<string, XCMMessageTracking>;
  private activeConnections: Map<string, any>;
  private statistics: XCMStatistics;

  constructor() {
    super();
    this.logger = new Logger('XCMMessageRouter');
    this.routes = new Map();
    this.messageTracking = new Map();
    this.activeConnections = new Map();
    this.statistics = this.initializeStatistics();
  }

  /**
   * 添加路由配置
   */
  async addRoute(config: XCMRouteConfig): Promise<void> {
    this.routes.set(config.routeId, config);
    
    this.logger.info('路由已添加', {
      routeId: config.routeId,
      sourceChainId: config.sourceChainId,
      destinationChainId: config.destinationChainId,
      weight: config.weight
    });

    this.emit('routeAdded', config);
  }

  /**
   * 移除路由配置
   */
  async removeRoute(routeId: string): Promise<void> {
    const config = this.routes.get(routeId);
    if (config) {
      this.routes.delete(routeId);
      
      this.logger.info('路由已移除', { routeId });
      this.emit('routeRemoved', config);
    }
  }

  /**
   * 更新路由配置
   */
  async updateRoute(routeId: string, updates: Partial<XCMRouteConfig>): Promise<void> {
    const config = this.routes.get(routeId);
    if (config) {
      const updatedConfig = { ...config, ...updates, lastUpdated: Date.now() };
      this.routes.set(routeId, updatedConfig);
      
      this.logger.info('路由已更新', { routeId, updates });
      this.emit('routeUpdated', updatedConfig);
    }
  }

  /**
   * 获取最佳路由
   */
  async getBestRoute(
    sourceChainId: string,
    destinationChainId: string,
    messageType: XCMMessageType
  ): Promise<XCMRouteConfig | null> {
    const availableRoutes = Array.from(this.routes.values()).filter(
      route => 
        route.sourceChainId === sourceChainId &&
        route.destinationChainId === destinationChainId &&
        route.status === 'active'
    );

    if (availableRoutes.length === 0) {
      this.logger.warn('未找到可用路由', {
        sourceChainId,
        destinationChainId
      });
      return null;
    }

    // 根据权重和性能指标选择最佳路由
    const bestRoute = availableRoutes.reduce((best, current) => {
      const bestScore = this.calculateRouteScore(best, messageType);
      const currentScore = this.calculateRouteScore(current, messageType);
      return currentScore > bestScore ? current : best;
    });

    this.logger.debug('选择最佳路由', {
      routeId: bestRoute.routeId,
      score: this.calculateRouteScore(bestRoute, messageType)
    });

    return bestRoute;
  }

  /**
   * 路由消息
   */
  async routeMessage(message: XCMMessage): Promise<XCMMessageTracking> {
    const trackingId = `tracking_${message.id}`;
    
    try {
      // 获取最佳路由
      const route = await this.getBestRoute(
        message.source.chainId,
        message.destination.chainId,
        message.type
      );

      if (!route) {
        throw new Error(`未找到从 ${message.source.chainId} 到 ${message.destination.chainId} 的路由`);
      }

      // 创建路由跳点
      const hops = await this.createRouteHops(route, message);
      
      // 创建跟踪记录
      const tracking: XCMMessageTracking = {
        messageId: message.id,
        status: 'routed',
        route: {
          routeId: route.routeId,
          hops
        },
        timeline: [
          {
            type: 'created',
            timestamp: Date.now(),
            location: message.source.chainId,
            description: '消息已创建'
          },
          {
            type: 'routed',
            timestamp: Date.now(),
            location: message.source.chainId,
            description: `消息已路由，路径: ${route.routeId}`
          }
        ],
        currentState: {
          location: message.source.chainId,
          timestamp: Date.now(),
          description: '消息已路由'
        },
        metrics: {
          latency: 0,
          deliveryTime: 0,
          executionTime: 0
        }
      };

      this.messageTracking.set(trackingId, tracking);
      
      // 更新统计信息
      this.updateStatistics('messageRouted', { routeId: route.routeId });
      
      this.logger.info('消息路由成功', {
        messageId: message.id,
        routeId: route.routeId,
        hopCount: hops.length
      });

      // 异步转发消息
      this.forwardMessage(message, hops).catch(error => {
        this.logger.error('消息转发失败', { error: error.message, messageId: message.id });
        this.updateTrackingStatus(trackingId, 'failed', error.message);
      });

      return tracking;
    } catch (error) {
      this.logger.error('消息路由失败', { error: error.message, messageId: message.id });
      this.updateStatistics('messageFailed', { error: error.message });
      throw error;
    }
  }

  /**
   * 转发消息
   */
  private async forwardMessage(message: XCMMessage, hops: XCMHop[]): Promise<void> {
    for (let i = 0; i < hops.length; i++) {
      const hop = hops[i];
      
      try {
        // 更新跳点状态
        hop.status = 'active';
        this.updateTrackingStatus(`tracking_${message.id}`, 'routed', undefined, hop.hopId);

        // 模拟消息转发
        await this.simulateMessageForward(message, hop);

        // 更新跳点状态为完成
        hop.status = 'completed';
        
        this.logger.debug('消息跳点完成', {
          messageId: message.id,
          hopId: hop.hopId,
          chainId: hop.chainId
        });

        // 如果是最后一跳，标记为已送达
        if (i === hops.length - 1) {
          this.updateTrackingStatus(`tracking_${message.id}`, 'delivered');
        }
      } catch (error) {
        hop.status = 'failed';
        this.updateTrackingStatus(`tracking_${message.id}`, 'failed', error.message, hop.hopId);
        throw error;
      }
    }
  }

  /**
   * 模拟消息转发
   */
  private async simulateMessageForward(message: XCMMessage, hop: XCMHop): Promise<void> {
    try {
      // 模拟网络延迟
      const delay = hop.expectedLatency || 100;
      await new Promise(resolve => setTimeout(resolve, delay));

      // 实际的消息转发逻辑
      await this.forwardToChain(message, hop);

      this.logger.debug('消息已转发到下一个跳点', {
        messageId: message.id,
        hopId: hop.hopId,
        chainId: hop.chainId,
        delay
      });
    } catch (error) {
      this.logger.error('消息转发失败', {
        messageId: message.id,
        hopId: hop.hopId,
        chainId: hop.chainId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * 转发消息到目标链
   */
  private async forwardToChain(message: XCMMessage, hop: XCMHop): Promise<void> {
    // 根据链类型选择不同的转发方式
    switch (hop.chainType) {
      case 'parachain':
      case 'relaychain':
        await this.forwardToSubstrate(message, hop);
        break;
      case 'evm':
        await this.forwardToEVM(message, hop);
        break;
      case 'external':
        await this.forwardToExternal(message, hop);
        break;
      default:
        throw new Error(`不支持的链类型: ${hop.chainType}`);
    }
  }

  /**
   * 转发到Substrate链
   */
  private async forwardToSubstrate(message: XCMMessage, hop: XCMHop): Promise<void> {
    // 模拟Substrate RPC调用
    try {
      const rpcPayload = {
        jsonrpc: '2.0',
        method: 'xcm_send',
        params: [
          {
            message: {
              version: message.version,
              id: message.id,
              type: message.type,
              payload: message.payload,
              timestamp: message.timestamp
            },
            destination: hop.exitPoint
          }
        ],
        id: 1
      };

      // 这里应该实际发送HTTP/WebSocket请求到Substrate节点
      this.logger.debug('Substrate消息转发', {
        messageId: message.id,
        endpoint: hop.exitPoint,
        method: 'xcm_send'
      });

      // 模拟响应
      await new Promise(resolve => setTimeout(resolve, 50));
    } catch (error) {
      throw new Error(`Substrate转发失败: ${error.message}`);
    }
  }

  /**
   * 转发到EVM链
   */
  private async forwardToEVM(message: XCMMessage, hop: XCMHop): Promise<void> {
    // 模拟EVM合约调用
    try {
      const contractPayload = {
        to: hop.exitPoint, // 合约地址
        data: this.encodeEVMMessage(message),
        gasLimit: 200000,
        gasPrice: '20000000000', // 20 Gwei
        value: '0x0'
      };

      // 这里应该实际发送ETH RPC请求
      this.logger.debug('EVM消息转发', {
        messageId: message.id,
        contract: hop.exitPoint,
        method: 'eth_sendTransaction'
      });

      // 模拟响应
      await new Promise(resolve => setTimeout(resolve, 50));
    } catch (error) {
      throw new Error(`EVM转发失败: ${error.message}`);
    }
  }

  /**
   * 转发到外部链
   */
  private async forwardToExternal(message: XCMMessage, hop: XCMHop): Promise<void> {
    // 模拟外部链API调用
    try {
      const apiPayload = {
        chainId: hop.chainId,
        messageId: message.id,
        message: message.payload,
        signature: message.payload.signature,
        timestamp: message.timestamp
      };

      // 这里应该实际发送HTTP请求到外部链API
      this.logger.debug('外部链消息转发', {
        messageId: message.id,
        chainId: hop.chainId,
        endpoint: hop.exitPoint
      });

      // 模拟响应
      await new Promise(resolve => setTimeout(resolve, 50));
    } catch (error) {
      throw new Error(`外部链转发失败: ${error.message}`);
    }
  }

  /**
   * 编码EVM消息
   */
  private encodeEVMMessage(message: XCMMessage): string {
    // 简化的消息编码，实际应该使用ABI编码
    const messageData = JSON.stringify({
      version: message.version,
      id: message.id,
      type: message.type,
      payload: message.payload,
      timestamp: message.timestamp
    });
    
    // 将消息数据转换为十六进制
    return '0x' + Buffer.from(messageData).toString('hex');
  }

  /**
   * 创建路由跳点
   */
  private async createRouteHops(route: XCMRouteConfig, message: XCMMessage): Promise<XCMHop[]> {
    const hops: XCMHop[] = [];
    
    // 源链跳点
    hops.push({
      hopId: `hop_${message.source.chainId}`,
      chainId: message.source.chainId,
      chainType: message.source.chainType,
      entryPoint: message.source.endpoint,
      exitPoint: message.source.endpoint,
      expectedLatency: 50,
      fee: '0',
      status: 'pending'
    });

    // 中间跳点（如果有）
    if (route.validatorEndpoints.length > 0) {
      for (const endpoint of route.validatorEndpoints) {
        hops.push({
          hopId: `hop_${endpoint}`,
          chainId: 'relay-chain',
          chainType: ChainType.RELAYCHAIN,
          entryPoint: endpoint,
          exitPoint: endpoint,
          expectedLatency: 100,
          fee: route.fees.baseFee,
          status: 'pending'
        });
      }
    }

    // 目标链跳点
    hops.push({
      hopId: `hop_${message.destination.chainId}`,
      chainId: message.destination.chainId,
      chainType: message.destination.chainType,
      entryPoint: message.destination.endpoint,
      exitPoint: message.destination.endpoint,
      expectedLatency: 50,
      fee: '0',
      status: 'pending'
    });

    return hops;
  }

  /**
   * 计算路由评分
   */
  private calculateRouteScore(route: XCMRouteConfig, messageType: XCMMessageType): number {
    let score = route.weight;

    // 根据消息类型调整评分
    if (messageType === XCMMessageType.PAYMENT_REQUEST || 
        messageType === XCMMessageType.PAYMENT_RESPONSE) {
      score *= 1.2; // 支付消息优先级更高
    }

    // 根据延迟阈值调整评分
    if (route.latencyThreshold < 1000) {
      score *= 1.1; // 低延迟路由加分
    }

    // 根据成功率阈值调整评分
    if (route.successRateThreshold > 95) {
      score *= 1.1; // 高成功率路由加分
    }

    return score;
  }

  /**
   * 更新跟踪状态
   */
  private updateTrackingStatus(
    trackingId: string,
    status: XCMMessageTracking['status'],
    error?: string,
    hopId?: string
  ): void {
    const tracking = this.messageTracking.get(trackingId);
    if (!tracking) return;

    tracking.status = status;
    tracking.updatedAt = Date.now();

    // 添加时间线事件
    const event: XCMTimelineEvent = {
      type: status as any,
      timestamp: Date.now(),
      location: hopId ? `hop:${hopId}` : tracking.currentState.location,
      description: this.getStatusDescription(status, error),
      ...(error && { data: { error } })
    };

    tracking.timeline.push(event);

    // 更新当前状态
    tracking.currentState = {
      location: event.location,
      timestamp: event.timestamp,
      description: event.description
    };

    // 如果有错误，更新错误信息
    if (error) {
      tracking.error = {
        code: 'ROUTING_ERROR',
        message: error,
        timestamp: Date.now()
      };
    }

    // 更新指标
    if (status === 'delivered') {
      tracking.metrics.deliveryTime = Date.now() - tracking.timeline[0].timestamp;
    } else if (status === 'executed') {
      tracking.metrics.executionTime = Date.now() - tracking.timeline[0].timestamp;
    }

    this.emit('trackingUpdated', tracking);
  }

  /**
   * 获取状态描述
   */
  private getStatusDescription(status: XCMMessageTracking['status'], error?: string): string {
    const descriptions = {
      created: '消息已创建',
      routed: '消息已路由',
      delivered: '消息已送达',
      executed: '消息已执行',
      failed: `消息处理失败${error ? `: ${error}` : ''}`,
      expired: '消息已过期'
    };

    return descriptions[status] || '未知状态';
  }

  /**
   * 获取消息跟踪信息
   */
  getMessageTracking(messageId: string): XCMMessageTracking | undefined {
    return this.messageTracking.get(`tracking_${messageId}`);
  }

  /**
   * 获取所有路由配置
   */
  getAllRoutes(): XCMRouteConfig[] {
    return Array.from(this.routes.values());
  }

  /**
   * 获取路由统计信息
   */
  getRouteStatistics(): XCMStatistics {
    return { ...this.statistics };
  }

  /**
   * 更新统计信息
   */
  private updateStatistics(type: string, data: any): void {
    switch (type) {
      case 'messageRouted':
        this.statistics.messages.totalSent++;
        break;
      case 'messageFailed':
        this.statistics.messages.totalFailed++;
        break;
    }
  }

  /**
   * 初始化统计信息
   */
  private initializeStatistics(): XCMStatistics {
    return {
      messages: {
        totalSent: 0,
        totalReceived: 0,
        totalFailed: 0,
        averageLatency: 0,
        successRate: 0
      },
      routes: {
        activeRoutes: 0,
        totalRoutes: 0,
        averageLatency: 0,
        successRate: 0
      },
      chains: {
        supportedChains: 0,
        activeChains: 0,
        totalTransactions: 0
      },
      timeRange: {
        start: Date.now(),
        end: Date.now()
      }
    };
  }

  /**
   * 清理过期数据
   */
  cleanup(): void {
    const now = Date.now();
    const maxAge = 7 * 24 * 60 * 60 * 1000; // 7天

    // 清理过期的跟踪记录
    for (const [id, tracking] of this.messageTracking.entries()) {
      if (now - tracking.timeline[0].timestamp > maxAge) {
        this.messageTracking.delete(id);
      }
    }

    this.logger.debug('路由器数据清理完成', {
      remainingTracking: this.messageTracking.size
    });
  }
}