/**
 * 动态路由切换模块
 * 基于实时条件自动切换最优路由路径
 */

import {
  RoutePath,
  RouteNode,
  PaymentRequest,
  DynamicRoutingStrategy,
  PerformanceMetrics,
  MonitoringAlert,
  ChainConfig,
  RouteStatus,
  ChainType
} from '../types/index.js';

export interface RoutingCondition {
  type: 'load' | 'latency' | 'error_rate' | 'cost' | 'capacity' | 'availability';
  threshold: number;
  comparison: 'gt' | 'lt' | 'eq' | 'gte' | 'lte';
  weight: number;
}

export interface SwitchTrigger {
  condition: RoutingCondition;
  action: 'switch_route' | 'adjust_weights' | 'disable_node' | 'enable_backup';
  target?: string;
  cooldown: number; // 冷却时间（毫秒）
}

export interface RoutingState {
  currentPath: RoutePath;
  alternativePaths: RoutePath[];
  activeStrategy: DynamicRoutingStrategy;
  lastSwitchTime: number;
  switchCount: number;
  performanceHistory: PerformanceMetrics[];
}

export interface AdaptiveWeights {
  cost: number;
  time: number;
  reliability: number;
  liquidity: number;
  load: number;
  capacity: number;
}

export class DynamicRoutingManager {
  private strategies: Map<string, DynamicRoutingStrategy> = new Map();
  private routingStates: Map<string, RoutingState> = new Map();
  private switchTriggers: SwitchTrigger[] = [];
  private performanceMonitor: PerformanceMonitor;
  private strategyEngine: StrategyEngine;
  private cooldownManager: CooldownManager;

  constructor(
    performanceMonitor: PerformanceMonitor,
    strategyEngine: StrategyEngine
  ) {
    this.performanceMonitor = performanceMonitor;
    this.strategyEngine = strategyEngine;
    this.cooldownManager = new CooldownManager();
    this.initializeDefaultTriggers();
  }

  /**
   * 初始化默认触发器
   */
  private initializeDefaultTriggers(): void {
    // 高负载触发器
    this.switchTriggers.push({
      condition: {
        type: 'load',
        threshold: 0.8,
        comparison: 'gt',
        weight: 0.3
      },
      action: 'switch_route',
      cooldown: 30000 // 30秒冷却
    });

    // 高延迟触发器
    this.switchTriggers.push({
      condition: {
        type: 'latency',
        threshold: 1000,
        comparison: 'gt',
        weight: 0.25
      },
      action: 'switch_route',
      cooldown: 15000 // 15秒冷却
    });

    // 高错误率触发器
    this.switchTriggers.push({
      condition: {
        type: 'error_rate',
        threshold: 0.05,
        comparison: 'gt',
        weight: 0.4
      },
      action: 'switch_route',
      cooldown: 10000 // 10秒冷却
    });

    // 低可用性触发器
    this.switchTriggers.push({
      condition: {
        type: 'availability',
        threshold: 0.95,
        comparison: 'lt',
        weight: 0.35
      },
      action: 'disable_node',
      cooldown: 60000 // 1分钟冷却
    });
  }

  /**
   * 注册路由策略
   */
  registerStrategy(strategy: DynamicRoutingStrategy): void {
    this.strategies.set(strategy.name, strategy);
  }

  /**
   * 初始化路由状态
   */
  initializeRoutingState(
    requestId: string,
    initialPath: RoutePath,
    alternativePaths: RoutePath[],
    strategyName: string
  ): void {
    const strategy = this.strategies.get(strategyName);
    if (!strategy) {
      throw new Error(`Strategy ${strategyName} not found`);
    }

    this.routingStates.set(requestId, {
      currentPath: initialPath,
      alternativePaths,
      activeStrategy: strategy,
      lastSwitchTime: 0,
      switchCount: 0,
      performanceHistory: []
    });
  }

  /**
   * 监控并可能切换路由
   */
  async monitorAndSwitch(requestId: string): Promise<RoutePath | null> {
    const state = this.routingStates.get(requestId);
    if (!state) {
      throw new Error(`Routing state for ${requestId} not found`);
    }

    // 获取当前性能指标
    const currentMetrics = await this.performanceMonitor.getCurrentMetrics(state.currentPath.id);
    if (!currentMetrics) return null;

    // 更新性能历史
    state.performanceHistory.push(currentMetrics);
    if (state.performanceHistory.length > 100) {
      state.performanceHistory.shift();
    }

    // 检查触发条件
    const triggeredActions = this.checkTriggerConditions(currentMetrics, state);
    
    if (triggeredActions.length === 0) {
      return null; // 无需切换
    }

    // 检查冷却时间
    const canSwitch = this.cooldownManager.canSwitch(requestId);
    if (!canSwitch) {
      return null;
    }

    // 执行切换
    const switchedPath = await this.executeSwitch(requestId, triggeredActions, currentMetrics);
    
    if (switchedPath) {
      state.lastSwitchTime = Date.now();
      state.switchCount++;
      this.cooldownManager.recordSwitch(requestId);
    }

    return switchedPath;
  }

  /**
   * 检查触发条件
   */
  private checkTriggerConditions(
    metrics: PerformanceMetrics,
    state: RoutingState
  ): SwitchTrigger[] {
    const triggered: SwitchTrigger[] = [];

    for (const trigger of this.switchTriggers) {
      const isTriggered = this.evaluateCondition(trigger.condition, metrics);
      
      if (isTriggered) {
        // 检查冷却时间
        const lastSwitch = state.lastSwitchTime;
        const timeSinceLastSwitch = Date.now() - lastSwitch;
        
        if (timeSinceLastSwitch >= trigger.cooldown) {
          triggered.push(trigger);
        }
      }
    }

    return triggered;
  }

  /**
   * 评估条件
   */
  private evaluateCondition(condition: RoutingCondition, metrics: PerformanceMetrics): boolean {
    let value: number;

    switch (condition.type) {
      case 'load':
        // 计算当前路径的平均负载
        value = this.calculateAverageLoad(metrics);
        break;
      case 'latency':
        value = metrics.latency;
        break;
      case 'error_rate':
        value = metrics.errorRate;
        break;
      case 'cost':
        value = metrics.averageFee;
        break;
      case 'capacity':
        value = this.calculateCapacityUtilization(metrics);
        break;
      case 'availability':
        value = metrics.successRate;
        break;
      default:
        return false;
    }

    switch (condition.comparison) {
      case 'gt':
        return value > condition.threshold;
      case 'lt':
        return value < condition.threshold;
      case 'eq':
        return value === condition.threshold;
      case 'gte':
        return value >= condition.threshold;
      case 'lte':
        return value <= condition.threshold;
      default:
        return false;
    }
  }

  /**
   * 执行路由切换
   */
  private async executeSwitch(
    requestId: string,
    triggeredActions: SwitchTrigger[],
    currentMetrics: PerformanceMetrics
  ): Promise<RoutePath | null> {
    const state = this.routingStates.get(requestId)!;
    
    // 优先执行路由切换
    const switchAction = triggeredActions.find(action => action.action === 'switch_route');
    if (switchAction) {
      return await this.switchToAlternativePath(requestId, currentMetrics);
    }

    // 执行其他操作
    for (const action of triggeredActions) {
      switch (action.action) {
        case 'adjust_weights':
          await this.adjustStrategyWeights(state, currentMetrics);
          break;
        case 'disable_node':
          await this.disableUnderperformingNode(action.target!);
          break;
        case 'enable_backup':
          await this.enableBackupRoute(requestId);
          break;
      }
    }

    return null;
  }

  /**
   * 切换到替代路径
   */
  private async switchToAlternativePath(
    requestId: string,
    currentMetrics: PerformanceMetrics
  ): Promise<RoutePath | null> {
    const state = this.routingStates.get(requestId)!;
    
    // 评估所有替代路径
    const evaluatedPaths = await Promise.all(
      state.alternativePaths.map(async path => ({
        path,
        score: await this.evaluatePathPerformance(path, currentMetrics)
      }))
    );

    // 按评分排序
    evaluatedPaths.sort((a, b) => b.score - a.score);
    
    // 选择最佳替代路径
    const bestAlternative = evaluatedPaths[0];
    
    if (bestAlternative && bestAlternative.score > this.calculateCurrentPathScore(state.currentPath, currentMetrics)) {
      return bestAlternative.path;
    }

    return null;
  }

  /**
   * 评估路径性能
   */
  private async evaluatePathPerformance(
    path: RoutePath,
    currentMetrics: PerformanceMetrics
  ): Promise<number> {
    const pathMetrics = await this.performanceMonitor.getEstimatedMetrics(path);
    
    // 综合评分计算
    const latencyScore = 1 / Math.max(pathMetrics.latency, 1);
    const reliabilityScore = pathMetrics.successRate;
    const costScore = 1 / Math.max(pathMetrics.averageFee, 1);
    const errorScore = 1 - pathMetrics.errorRate;
    
    return (
      latencyScore * 0.3 +
      reliabilityScore * 0.4 +
      costScore * 0.2 +
      errorScore * 0.1
    );
  }

  /**
   * 计算当前路径评分
   */
  private calculateCurrentPathScore(path: RoutePath, metrics: PerformanceMetrics): number {
    const latencyScore = 1 / Math.max(metrics.latency, 1);
    const reliabilityScore = metrics.successRate;
    const costScore = 1 / Math.max(metrics.averageFee, 1);
    const errorScore = 1 - metrics.errorRate;
    
    return (
      latencyScore * 0.3 +
      reliabilityScore * 0.4 +
      costScore * 0.2 +
      errorScore * 0.1
    );
  }

  /**
   * 调整策略权重
   */
  private async adjustStrategyWeights(state: RoutingState, metrics: PerformanceMetrics): Promise<void> {
    const strategy = state.activeStrategy;
    const currentWeights = strategy.parameters.weights || {
      cost: 0.25,
      time: 0.25,
      reliability: 0.3,
      liquidity: 0.2
    };

    // 基于性能指标调整权重
    if (metrics.latency > 1000) {
      // 高延迟，增加时间权重
      currentWeights.time = Math.min(currentWeights.time * 1.2, 0.5);
      currentWeights.cost = Math.max(currentWeights.cost * 0.9, 0.1);
    }

    if (metrics.errorRate > 0.05) {
      // 高错误率，增加可靠性权重
      currentWeights.reliability = Math.min(currentWeights.reliability * 1.3, 0.6);
      currentWeights.cost = Math.max(currentWeights.cost * 0.8, 0.1);
    }

    if (metrics.averageFee > 10) {
      // 高费用，增加成本权重
      currentWeights.cost = Math.min(currentWeights.cost * 1.4, 0.6);
      currentWeights.time = Math.max(currentWeights.time * 0.8, 0.1);
    }

    // 归一化权重
    const total = Object.values(currentWeights).reduce((sum, weight) => sum + weight, 0);
    Object.keys(currentWeights).forEach(key => {
      currentWeights[key] = currentWeights[key] / total;
    });

    strategy.parameters.weights = currentWeights;
  }

  /**
   * 禁用性能不佳的节点
   */
  private async disableUnderperformingNode(nodeId: string): Promise<void> {
    // 这里应该实现节点禁用逻辑
    // 例如：更新节点状态、通知监控系统等
    console.log(`Disabling underperforming node: ${nodeId}`);
  }

  /**
   * 启用备份路由
   */
  private async enableBackupRoute(requestId: string): Promise<void> {
    const state = this.routingStates.get(requestId);
    if (!state) return;

    // 查找备份路由或创建新的备份路由
    const backupPath = await this.strategyEngine.createBackupRoute(state.currentPath);
    if (backupPath) {
      state.alternativePaths.push(backupPath);
    }
  }

  /**
   * 计算平均负载
   */
  private calculateAverageLoad(metrics: PerformanceMetrics): number {
    // 这里应该基于实际节点负载数据计算
    // 简化实现，返回基于错误率的估计
    return Math.min(metrics.errorRate * 10, 1);
  }

  /**
   * 计算容量利用率
   */
  private calculateCapacityUtilization(metrics: PerformanceMetrics): number {
    // 这里应该基于实际容量数据计算
    // 简化实现，返回基于吞吐量的估计
    return Math.min(metrics.throughput / 1000, 1);
  }

  /**
   * 获取路由状态
   */
  getRoutingState(requestId: string): RoutingState | undefined {
    return this.routingStates.get(requestId);
  }

  /**
   * 清理路由状态
   */
  cleanupRoutingState(requestId: string): void {
    this.routingStates.delete(requestId);
    this.cooldownManager.cleanup(requestId);
  }

  /**
   * 获取切换统计
   */
  getSwitchStatistics(requestId: string): {
    switchCount: number;
    lastSwitchTime: number;
    averageSwitchInterval: number;
  } | null {
    const state = this.routingStates.get(requestId);
    if (!state || state.switchCount === 0) return null;

    const intervals: number[] = [];
    // 这里应该计算实际的切换间隔
    // 简化实现
    const averageInterval = 60000; // 1分钟

    return {
      switchCount: state.switchCount,
      lastSwitchTime: state.lastSwitchTime,
      averageSwitchInterval: averageInterval
    };
  }
}

/**
 * 性能监控器
 */
export class PerformanceMonitor {
  private metricsCache: Map<string, PerformanceMetrics> = new Map();
  private historicalData: Map<string, PerformanceMetrics[]> = new Map();

  /**
   * 获取当前性能指标
   */
  async getCurrentMetrics(routeId: string): Promise<PerformanceMetrics | null> {
    return this.metricsCache.get(routeId) || null;
  }

  /**
   * 获取估算的性能指标
   */
  async getEstimatedMetrics(path: RoutePath): Promise<PerformanceMetrics> {
    // 基于路径特征估算性能指标
    const totalLatency = path.nodes.reduce((sum, node) => sum + node.latency, 0);
    const avgSuccessRate = path.nodes.reduce((sum, node) => sum + node.successRate, 0) / path.nodes.length;
    const totalFees = path.nodes.reduce((sum, node) => sum + node.fees.base, 0);

    return {
      routeId: path.id,
      timestamp: new Date(),
      latency: totalLatency,
      throughput: 1000, // 估算值
      successRate: avgSuccessRate,
      errorRate: 1 - avgSuccessRate,
      averageFee: totalFees,
      totalTransactions: 0,
      failedTransactions: 0,
      averageConfirmationTime: totalLatency
    };
  }

  /**
   * 更新性能指标
   */
  updateMetrics(routeId: string, metrics: PerformanceMetrics): void {
    this.metricsCache.set(routeId, metrics);
    
    if (!this.historicalData.has(routeId)) {
      this.historicalData.set(routeId, []);
    }
    
    const history = this.historicalData.get(routeId)!;
    history.push(metrics);
    
    // 保持最近1000条记录
    if (history.length > 1000) {
      history.shift();
    }
  }

  /**
   * 获取历史性能数据
   */
  getHistoricalMetrics(routeId: string, limit: number = 100): PerformanceMetrics[] {
    const history = this.historicalData.get(routeId) || [];
    return history.slice(-limit);
  }
}

/**
 * 策略引擎
 */
export class StrategyEngine {
  private strategies: Map<string, DynamicRoutingStrategy> = new Map();

  /**
   * 注册策略
   */
  registerStrategy(strategy: DynamicRoutingStrategy): void {
    this.strategies.set(strategy.name, strategy);
  }

  /**
   * 创建备份路由
   */
  async createBackupRoute(currentPath: RoutePath): Promise<RoutePath | null> {
    // 这里应该实现备份路由创建逻辑
    // 简化实现，返回null
    return null;
  }

  /**
   * 执行策略
   */
  async executeStrategy(
    strategyName: string,
    request: PaymentRequest,
    availablePaths: RoutePath[]
  ): Promise<RoutePath | null> {
    const strategy = this.strategies.get(strategyName);
    if (!strategy) return null;

    switch (strategy.type) {
      case 'load_balancing':
        return this.loadBalancingStrategy(strategy, availablePaths);
      case 'cost_optimization':
        return this.costOptimizationStrategy(strategy, availablePaths);
      case 'speed_optimization':
        return this.speedOptimizationStrategy(strategy, availablePaths);
      case 'reliability_focus':
        return this.reliabilityFocusStrategy(strategy, availablePaths);
      default:
        return null;
    }
  }

  /**
   * 负载均衡策略
   */
  private loadBalancingStrategy(
    strategy: DynamicRoutingStrategy,
    paths: RoutePath[]
  ): RoutePath | null {
    // 选择负载最低的路径
    return paths.reduce((best, current) => {
      const bestLoad = this.calculatePathLoad(best);
      const currentLoad = this.calculatePathLoad(current);
      return currentLoad < bestLoad ? current : best;
    });
  }

  /**
   * 成本优化策略
   */
  private costOptimizationStrategy(
    strategy: DynamicRoutingStrategy,
    paths: RoutePath[]
  ): RoutePath | null {
    // 选择成本最低的路径
    return paths.reduce((best, current) => 
      current.totalCost < best.totalCost ? current : best
    );
  }

  /**
   * 速度优化策略
   */
  private speedOptimizationStrategy(
    strategy: DynamicRoutingStrategy,
    paths: RoutePath[]
  ): RoutePath | null {
    // 选择时间最短的路径
    return paths.reduce((best, current) => 
      current.estimatedTime < best.estimatedTime ? current : best
    );
  }

  /**
   * 可靠性优先策略
   */
  private reliabilityFocusStrategy(
    strategy: DynamicRoutingStrategy,
    paths: RoutePath[]
  ): RoutePath | null {
    // 选择可靠性最高的路径
    return paths.reduce((best, current) => 
      current.successProbability > best.successProbability ? current : best
    );
  }

  /**
   * 计算路径负载
   */
  private calculatePathLoad(path: RoutePath): number {
    return path.nodes.reduce((sum, node) => sum + node.load / node.capacity, 0) / path.nodes.length;
  }
}

/**
 * 冷却管理器
 */
export class CooldownManager {
  private lastSwitchTimes: Map<string, number> = new Map();
  private switchIntervals: Map<string, number[]> = new Map();

  /**
   * 检查是否可以切换
   */
  canSwitch(requestId: string): boolean {
    const lastSwitch = this.lastSwitchTimes.get(requestId);
    if (!lastSwitch) return true;

    const minInterval = this.getMinSwitchInterval(requestId);
    return Date.now() - lastSwitch >= minInterval;
  }

  /**
   * 记录切换
   */
  recordSwitch(requestId: string): void {
    const now = Date.now();
    const lastSwitch = this.lastSwitchTimes.get(requestId);
    
    this.lastSwitchTimes.set(requestId, now);
    
    if (lastSwitch) {
      const interval = now - lastSwitch;
      if (!this.switchIntervals.has(requestId)) {
        this.switchIntervals.set(requestId, []);
      }
      
      const intervals = this.switchIntervals.get(requestId)!;
      intervals.push(interval);
      
      // 保持最近10次间隔记录
      if (intervals.length > 10) {
        intervals.shift();
      }
    }
  }

  /**
   * 获取最小切换间隔
   */
  private getMinSwitchInterval(requestId: string): number {
    const intervals = this.switchIntervals.get(requestId);
    if (!intervals || intervals.length === 0) {
      return 30000; // 默认30秒
    }
    
    // 基于历史间隔调整最小间隔
    const avgInterval = intervals.reduce((sum, interval) => sum + interval, 0) / intervals.length;
    return Math.max(avgInterval * 0.5, 10000); // 至少10秒
  }

  /**
   * 清理请求数据
   */
  cleanup(requestId: string): void {
    this.lastSwitchTimes.delete(requestId);
    this.switchIntervals.delete(requestId);
  }
}