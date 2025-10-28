/**
 * 跨链消息路由器
 * 为X402支付系统提供智能的消息路由和负载均衡
 */

import { 
  XCMMessage, 
  RouteConfig, 
  MessageRouter, 
  RouteResult,
  ChainLocation,
  ChainConfig,
  MessagePriority,
  MessageStatus
} from '../types/index.js';

export class CrossChainMessageRouter implements MessageRouter {
  private routes: Map<string, RouteConfig> = new Map();
  private chains: Map<string, ChainConfig> = new Map();
  private routeMetrics: Map<string, RouteMetrics> = new Map();
  private loadBalancer: LoadBalancer;
  private circuitBreaker: CircuitBreaker;

  constructor() {
    this.loadBalancer = new LoadBalancer();
    this.circuitBreaker = new CircuitBreaker();
    this.initializeDefaultRoutes();
  }

  /**
   * 路由消息到目标链
   */
  async route(message: XCMMessage): Promise<RouteResult> {
    try {
      // 生成路由键
      const routeKey = this.generateRouteKey(message.source, message.destination);
      
      // 获取可用路由
      const availableRoutes = this.getAvailableRoutes(routeKey, message.priority);
      
      if (availableRoutes.length === 0) {
        return {
          success: false,
          error: `没有可用的路由: ${routeKey}`
        };
      }

      // 选择最佳路由
      const selectedRoute = await this.selectBestRoute(availableRoutes, message);
      
      // 检查熔断器状态
      if (this.circuitBreaker.isOpen(selectedRoute.source.accountId + selectedRoute.destination.accountId)) {
        return {
          success: false,
          error: '路由熔断器开启，请稍后重试'
        };
      }

      // 更新路由指标
      this.updateRouteMetrics(selectedRoute, 'route_selected', Date.now());

      return {
        success: true,
        routeId: this.generateRouteId(selectedRoute),
        estimatedLatency: selectedRoute.latency,
        cost: selectedRoute.cost
      };

    } catch (error) {
      return {
        success: false,
        error: `路由失败: ${error.message}`
      };
    }
  }

  /**
   * 添加路由配置
   */
  addRoute(route: RouteConfig): void {
    const routeId = this.generateRouteId(route);
    this.routes.set(routeId, route);
    this.routeMetrics.set(routeId, new RouteMetrics());
    
    console.log(`路由已添加: ${routeId}`);
  }

  /**
   * 移除路由配置
   */
  removeRoute(routeId: string): void {
    if (this.routes.delete(routeId)) {
      this.routeMetrics.delete(routeId);
      console.log(`路由已移除: ${routeId}`);
    }
  }

  /**
   * 获取所有路由配置
   */
  getRoutes(): RouteConfig[] {
    return Array.from(this.routes.values());
  }

  /**
   * 优化路由配置
   */
  optimizeRoutes(): void {
    console.log('开始路由优化...');
    
    // 基于性能指标重新排序路由
    const optimizedRoutes = Array.from(this.routes.entries())
      .sort(([, routeA], [, routeB]) => {
        const metricsA = this.routeMetrics.get(this.generateRouteId(routeA));
        const metricsB = this.routeMetrics.get(this.generateRouteId(routeB));
        
        if (!metricsA || !metricsB) return 0;
        
        // 基于延迟、可靠性和成本综合评分
        const scoreA = this.calculateRouteScore(metricsA, routeA);
        const scoreB = this.calculateRouteScore(metricsB, routeB);
        
        return scoreB - scoreA; // 降序排列
      });

    // 重新设置路由
    this.routes.clear();
    optimizedRoutes.forEach(([_, route]) => {
      this.addRoute(route);
    });

    console.log('路由优化完成');
  }

  /**
   * 报告路由结果
   */
  async reportRouteResult(routeId: string, success: boolean, latency: number, error?: string): Promise<void> {
    const metrics = this.routeMetrics.get(routeId);
    if (metrics) {
      metrics.recordAttempt(success, latency, error);
      
      // 更新熔断器状态
      const route = this.routes.get(routeId);
      if (route) {
        const routeKey = route.source.accountId + route.destination.accountId;
        this.circuitBreaker.recordResult(routeKey, success);
      }
    }
  }

  /**
   * 获取路由统计信息
   */
  getRouteStatistics(): RouteStatistics {
    const stats: RouteStatistics = {
      totalRoutes: this.routes.size,
      activeRoutes: 0,
      averageLatency: 0,
      successRate: 0,
      totalMessages: 0,
      failedMessages: 0,
      circuitBreakerOpen: 0
    };

    let totalLatency = 0;
    let totalSuccess = 0;
    let totalAttempts = 0;

    this.routeMetrics.forEach((metrics, routeId) => {
      const route = this.routes.get(routeId);
      if (route) {
        const isActive = metrics.isActive();
        if (isActive) {
          stats.activeRoutes++;
        }

        totalLatency += metrics.getAverageLatency();
        totalSuccess += metrics.getSuccessCount();
        totalAttempts += metrics.getTotalAttempts();

        if (this.circuitBreaker.isOpen(route.source.accountId + route.destination.accountId)) {
          stats.circuitBreakerOpen++;
        }
      }
    });

    if (stats.activeRoutes > 0) {
      stats.averageLatency = totalLatency / stats.activeRoutes;
    }

    if (totalAttempts > 0) {
      stats.successRate = (totalSuccess / totalAttempts) * 100;
      stats.totalMessages = totalAttempts;
      stats.failedMessages = totalAttempts - totalSuccess;
    }

    return stats;
  }

  /**
   * 生成路由键
   */
  private generateRouteKey(source: ChainLocation, destination: ChainLocation): string {
    const sourceKey = source.parachainId ? `para_${source.parachainId}` : `relay_${source.accountId}`;
    const destKey = destination.parachainId ? `para_${destination.parachainId}` : `relay_${destination.accountId}`;
    return `${sourceKey}_to_${destKey}`;
  }

  /**
   * 获取可用路由
   */
  private getAvailableRoutes(routeKey: string, priority: MessagePriority): RouteConfig[] {
    const routes = Array.from(this.routes.values()).filter(route => {
      const currentRouteKey = this.generateRouteKey(route.source, route.destination);
      return currentRouteKey === routeKey;
    });

    // 根据优先级过滤路由
    return routes.filter(route => {
      return this.isRouteAvailable(route, priority);
    });
  }

  /**
   * 检查路由是否可用
   */
  private isRouteAvailable(route: RouteConfig, priority: MessagePriority): boolean {
    const metrics = this.routeMetrics.get(this.generateRouteId(route));
    if (!metrics) return false;

    // 检查可靠性阈值
    if (metrics.getSuccessRate() < 50) {
      return false;
    }

    // 检查延迟阈值
    if (route.latency > 30000 && priority === MessagePriority.CRITICAL) {
      return false;
    }

    // 检查成本阈值
    if (route.cost > 100 && priority === MessagePriority.LOW) {
      return false;
    }

    return true;
  }

  /**
   * 选择最佳路由
   */
  private async selectBestRoute(routes: RouteConfig[], message: XCMMessage): Promise<RouteConfig> {
    // 使用负载均衡器选择路由
    const selectedRoute = await this.loadBalancer.selectRoute(routes, message);
    
    return selectedRoute;
  }

  /**
   * 计算路由评分
   */
  private calculateRouteScore(metrics: RouteMetrics, route: RouteConfig): number {
    const successRate = metrics.getSuccessRate();
    const avgLatency = metrics.getAverageLatency();
    const throughput = metrics.getThroughput();
    
    // 综合评分算法
    const reliabilityScore = successRate * 0.4;
    const latencyScore = Math.max(0, (30000 - avgLatency) / 30000) * 0.3; // 30秒为基准
    const costScore = Math.max(0, (100 - route.cost) / 100) * 0.2; // 100为基准成本
    const throughputScore = Math.min(1, throughput / 1000) * 0.1; // 1000 TPS为基准
    
    return reliabilityScore + latencyScore + costScore + throughputScore;
  }

  /**
   * 生成路由ID
   */
  private generateRouteId(route: RouteConfig): string {
    return this.generateRouteKey(route.source, route.destination);
  }

  /**
   * 更新路由指标
   */
  private updateRouteMetrics(route: RouteConfig, event: string, timestamp: number): void {
    const routeId = this.generateRouteId(route);
    const metrics = this.routeMetrics.get(routeId);
    if (metrics) {
      metrics.recordEvent(event, timestamp);
    }
  }

  /**
   * 初始化默认路由
   */
  private initializeDefaultRoutes(): void {
    // 这里可以添加一些默认的路由配置
    console.log('默认路由初始化完成');
  }
}

/**
 * 负载均衡器
 */
class LoadBalancer {
  private roundRobinCounters: Map<string, number> = new Map();

  async selectRoute(routes: RouteConfig[], message: XCMMessage): Promise<RouteConfig> {
    if (routes.length === 1) {
      return routes[0];
    }

    // 根据消息优先级选择负载均衡策略
    switch (message.priority) {
      case MessagePriority.CRITICAL:
        return this.selectLowestLatencyRoute(routes);
      case MessagePriority.HIGH:
        return this.selectHighestReliabilityRoute(routes);
      case MessagePriority.NORMAL:
        return this.selectWeightedRoute(routes);
      case MessagePriority.LOW:
        return this.selectCostEffectiveRoute(routes);
      default:
        return this.selectWeightedRoute(routes);
    }
  }

  private selectLowestLatencyRoute(routes: RouteConfig[]): RouteConfig {
    return routes.reduce((lowest, current) => 
      current.latency < lowest.latency ? current : lowest
    );
  }

  private selectHighestReliabilityRoute(routes: RouteConfig[]): RouteConfig {
    return routes.reduce((highest, current) => 
      current.reliability > highest.reliability ? current : highest
    );
  }

  private selectWeightedRoute(routes: RouteConfig[]): RouteConfig {
    const totalWeight = routes.reduce((sum, route) => sum + route.weight, 0);
    let random = Math.random() * totalWeight;
    
    for (const route of routes) {
      random -= route.weight;
      if (random <= 0) {
        return route;
      }
    }
    
    return routes[0];
  }

  private selectCostEffectiveRoute(routes: RouteConfig[]): RouteConfig {
    return routes.reduce((cheapest, current) => 
      current.cost < cheapest.cost ? current : cheapest
    );
  }
}

/**
 * 熔断器
 */
class CircuitBreaker {
  private states: Map<string, CircuitBreakerState> = new Map();
  private readonly failureThreshold = 5;
  private readonly recoveryTimeout = 60000; // 1分钟

  isOpen(routeKey: string): boolean {
    const state = this.states.get(routeKey);
    return state ? state.isOpen() : false;
  }

  recordResult(routeKey: string, success: boolean): void {
    let state = this.states.get(routeKey);
    if (!state) {
      state = new CircuitBreakerState(this.failureThreshold, this.recoveryTimeout);
      this.states.set(routeKey, state);
    }

    state.recordResult(success);
  }
}

/**
 * 熔断器状态
 */
class CircuitBreakerState {
  private failureCount = 0;
  private lastFailureTime = 0;
  private isOpenState = false;

  constructor(
    private readonly failureThreshold: number,
    private readonly recoveryTimeout: number
  ) {}

  recordResult(success: boolean): void {
    if (success) {
      this.failureCount = 0;
      this.isOpenState = false;
    } else {
      this.failureCount++;
      if (this.failureCount >= this.failureThreshold) {
        this.isOpenState = true;
        this.lastFailureTime = Date.now();
      }
    }
  }

  isOpen(): boolean {
    if (this.isOpenState) {
      const now = Date.now();
      if (now - this.lastFailureTime > this.recoveryTimeout) {
        this.isOpenState = false;
        this.failureCount = 0;
        return false;
      }
      return true;
    }
    return false;
  }
}

/**
 * 路由指标
 */
class RouteMetrics {
  private attempts = 0;
  private successes = 0;
  private latencies: number[] = [];
  private errors: string[] = [];
  private events: { event: string; timestamp: number }[] = [];
  private lastActivity = Date.now();

  recordAttempt(success: boolean, latency: number, error?: string): void {
    this.attempts++;
    this.lastActivity = Date.now();
    
    if (success) {
      this.successes++;
    } else if (error) {
      this.errors.push(error);
    }
    
    this.latencies.push(latency);
    
    // 保持最近1000次的记录
    if (this.latencies.length > 1000) {
      this.latencies.shift();
    }
  }

  recordEvent(event: string, timestamp: number): void {
    this.events.push({ event, timestamp });
    
    // 保持最近100个事件
    if (this.events.length > 100) {
      this.events.shift();
    }
  }

  getSuccessRate(): number {
    return this.attempts > 0 ? (this.successes / this.attempts) * 100 : 0;
  }

  getAverageLatency(): number {
    return this.latencies.length > 0 
      ? this.latencies.reduce((sum, lat) => sum + lat, 0) / this.latencies.length 
      : 0;
  }

  getThroughput(): number {
    const timeSpan = Date.now() - this.lastActivity;
    return timeSpan > 0 ? (this.attempts / timeSpan) * 1000 : 0; // TPS
  }

  getTotalAttempts(): number {
    return this.attempts;
  }

  getSuccessCount(): number {
    return this.successes;
  }

  isActive(): boolean {
    const inactiveTime = Date.now() - this.lastActivity;
    return inactiveTime < 300000; // 5分钟无活动认为不活跃
  }
}

/**
 * 路由统计信息
 */
interface RouteStatistics {
  totalRoutes: number;
  activeRoutes: number;
  averageLatency: number;
  successRate: number;
  totalMessages: number;
  failedMessages: number;
  circuitBreakerOpen: number;
}