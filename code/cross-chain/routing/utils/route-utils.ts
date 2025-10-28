/**
 * 路由系统工具函数
 * 提供通用的辅助功能和实用工具
 */

import {
  RoutePath,
  RouteNode,
  ChainConfig,
  PaymentRequest,
  PerformanceMetrics,
  ChainType,
  RouteStatus
} from '../types/index.js';

/**
 * 路由路径验证工具
 */
export class RouteValidator {
  /**
   * 验证路由路径的完整性
   */
  static validateRoutePath(path: RoutePath): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // 检查路径长度
    if (path.nodes.length < 2) {
      errors.push('Route must contain at least 2 nodes');
    }

    // 检查节点连续性
    for (let i = 0; i < path.nodes.length - 1; i++) {
      const current = path.nodes[i];
      const next = path.nodes[i + 1];
      
      if (current.chainId === next.chainId) {
        warnings.push(`Nodes ${current.id} and ${next.id} are on the same chain`);
      }

      // 检查是否可以直接连接
      if (!this.canNodesConnect(current, next)) {
        errors.push(`Nodes ${current.id} and ${next.id} cannot be connected`);
      }
    }

    // 检查成本合理性
    if (path.totalCost <= 0) {
      errors.push('Route total cost must be positive');
    }

    // 检查时间合理性
    if (path.estimatedTime <= 0) {
      errors.push('Route estimated time must be positive');
    }

    // 检查成功率
    if (path.successProbability < 0 || path.successProbability > 1) {
      errors.push('Route success probability must be between 0 and 1');
    }

    // 检查风险评分
    if (path.riskScore < 0 || path.riskScore > 1) {
      errors.push('Route risk score must be between 0 and 1');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * 检查两个节点是否可以连接
   */
  static canNodesConnect(node1: RouteNode, node2: RouteNode): boolean {
    // 同一链上的节点可以直接连接
    if (node1.chainId === node2.chainId) {
      return true;
    }

    // 不同链的节点需要跨链桥
    // 这里应该检查实际的桥接配置
    return true; // 简化实现
  }

  /**
   * 验证支付请求
   */
  static validatePaymentRequest(request: PaymentRequest): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!request.id) {
      errors.push('Payment request ID is required');
    }

    if (!request.sourceChain) {
      errors.push('Source chain is required');
    }

    if (!request.destinationChain) {
      errors.push('Destination chain is required');
    }

    if (request.amount <= 0) {
      errors.push('Payment amount must be positive');
    }

    if (!request.currency) {
      errors.push('Currency is required');
    }

    if (!request.recipient) {
      errors.push('Recipient address is required');
    }

    if (request.maxFee && request.maxFee < 0) {
      errors.push('Maximum fee cannot be negative');
    }

    if (request.deadline && request.deadline < new Date()) {
      errors.push('Deadline must be in the future');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }
}

/**
 * 路由性能分析工具
 */
export class RouteAnalyzer {
  /**
   * 分析路由性能特征
   */
  static analyzePerformance(path: RoutePath, metrics?: PerformanceMetrics): RouteAnalysis {
    const analysis: RouteAnalysis = {
      pathId: path.id,
      costEfficiency: this.calculateCostEfficiency(path),
      timeEfficiency: this.calculateTimeEfficiency(path),
      reliabilityScore: path.successProbability,
      riskAssessment: this.assessRisk(path),
      bottlenecks: this.identifyBottlenecks(path),
      recommendations: []
    };

    // 生成优化建议
    analysis.recommendations = this.generateRecommendations(analysis);

    return analysis;
  }

  /**
   * 计算成本效率
   */
  private static calculateCostEfficiency(path: RoutePath): number {
    const avgCostPerHop = path.totalCost / path.nodes.length;
    return 1 / Math.max(avgCostPerHop, 1);
  }

  /**
   * 计算时间效率
   */
  private static calculateTimeEfficiency(path: RoutePath): number {
    const avgTimePerHop = path.estimatedTime / path.nodes.length;
    return 1 / Math.max(avgTimePerHop, 1);
  }

  /**
   * 评估风险
   */
  private static assessRisk(path: RoutePath): RiskAssessment {
    const riskFactors = {
      nodeReliability: 1 - path.successProbability,
      pathComplexity: path.nodes.length / 10,
      costVolatility: this.calculateCostVolatility(path),
      timeVolatility: this.calculateTimeVolatility(path)
    };

    const overallRisk = Object.values(riskFactors)
      .reduce((sum, risk) => sum + risk, 0) / Object.keys(riskFactors).length;

    let riskLevel: 'low' | 'medium' | 'high' | 'critical';
    if (overallRisk < 0.2) riskLevel = 'low';
    else if (overallRisk < 0.4) riskLevel = 'medium';
    else if (overallRisk < 0.7) riskLevel = 'high';
    else riskLevel = 'critical';

    return {
      level: riskLevel,
      score: overallRisk,
      factors: riskFactors
    };
  }

  /**
   * 识别瓶颈
   */
  private static identifyBottlenecks(path: RoutePath): Bottleneck[] {
    const bottlenecks: Bottleneck[] = [];

    path.nodes.forEach((node, index) => {
      // 高成本节点
      if (node.fees.base > 10) {
        bottlenecks.push({
          type: 'cost',
          nodeId: node.id,
          severity: node.fees.base > 20 ? 'high' : 'medium',
          impact: node.fees.base / 10,
          description: `High cost node: ${node.fees.base}`
        });
      }

      // 高延迟节点
      if (node.latency > 500) {
        bottlenecks.push({
          type: 'latency',
          nodeId: node.id,
          severity: node.latency > 1000 ? 'high' : 'medium',
          impact: node.latency / 500,
          description: `High latency node: ${node.latency}ms`
        });
      }

      // 低可靠性节点
      if (node.successRate < 0.9) {
        bottlenecks.push({
          type: 'reliability',
          nodeId: node.id,
          severity: node.successRate < 0.7 ? 'critical' : 'medium',
          impact: (0.9 - node.successRate) / 0.9,
          description: `Low reliability node: ${node.successRate}`
        });
      }

      // 高负载节点
      if (node.load / node.capacity > 0.8) {
        bottlenecks.push({
          type: 'capacity',
          nodeId: node.id,
          severity: node.load / node.capacity > 0.95 ? 'critical' : 'high',
          impact: node.load / node.capacity,
          description: `High load node: ${(node.load / node.capacity * 100).toFixed(1)}%`
        });
      }
    });

    return bottlenecks;
  }

  /**
   * 生成优化建议
   */
  private static generateRecommendations(analysis: RouteAnalysis): string[] {
    const recommendations: string[] = [];

    if (analysis.costEfficiency < 0.5) {
      recommendations.push('Consider optimizing costs by using lower-fee nodes or alternative routes');
    }

    if (analysis.timeEfficiency < 0.5) {
      recommendations.push('Consider reducing latency by selecting faster nodes or shorter paths');
    }

    if (analysis.reliabilityScore < 0.9) {
      recommendations.push('Consider replacing low-reliability nodes to improve success rate');
    }

    if (analysis.riskAssessment.level === 'high' || analysis.riskAssessment.level === 'critical') {
      recommendations.push('High risk detected. Consider using alternative routes or additional safety measures');
    }

    const criticalBottlenecks = analysis.bottlenecks.filter(b => b.severity === 'critical');
    if (criticalBottlenecks.length > 0) {
      recommendations.push(`Address ${criticalBottlenecks.length} critical bottlenecks immediately`);
    }

    return recommendations;
  }

  /**
   * 计算成本波动性
   */
  private static calculateCostVolatility(path: RoutePath): number {
    const costs = path.nodes.map(node => node.fees.base);
    const mean = costs.reduce((sum, cost) => sum + cost, 0) / costs.length;
    const variance = costs.reduce((sum, cost) => sum + Math.pow(cost - mean, 2), 0) / costs.length;
    return Math.sqrt(variance) / Math.max(mean, 1);
  }

  /**
   * 计算时间波动性
   */
  private static calculateTimeVolatility(path: RoutePath): number {
    const times = path.nodes.map(node => node.latency);
    const mean = times.reduce((sum, time) => sum + time, 0) / times.length;
    const variance = times.reduce((sum, time) => sum + Math.pow(time - mean, 2), 0) / times.length;
    return Math.sqrt(variance) / Math.max(mean, 1);
  }
}

/**
 * 路由优化工具
 */
export class RouteOptimizer {
  /**
   * 优化路由路径
   */
  static optimizePath(
    path: RoutePath,
    optimizationGoal: 'cost' | 'time' | 'reliability' | 'balanced' = 'balanced'
  ): RoutePath {
    const optimizedNodes = [...path.nodes];

    switch (optimizationGoal) {
      case 'cost':
        return this.optimizeForCost(optimizedNodes, path);
      case 'time':
        return this.optimizeForTime(optimizedNodes, path);
      case 'reliability':
        return this.optimizeForReliability(optimizedNodes, path);
      case 'balanced':
        return this.optimizeBalanced(optimizedNodes, path);
      default:
        return path;
    }
  }

  /**
   * 成本优化
   */
  private static optimizeForCost(nodes: RouteNode[], originalPath: RoutePath): RoutePath {
    // 简单的成本优化：移除高成本节点
    const optimized = nodes.filter(node => node.fees.base < 15);
    
    if (optimized.length < 2) {
      return originalPath; // 如果过滤后节点太少，返回原路径
    }

    return this.recalculatePathMetrics(optimized, originalPath);
  }

  /**
   * 时间优化
   */
  private static optimizeForTime(nodes: RouteNode[], originalPath: RoutePath): RoutePath {
    // 简单的时间优化：移除高延迟节点
    const optimized = nodes.filter(node => node.latency < 800);
    
    if (optimized.length < 2) {
      return originalPath;
    }

    return this.recalculatePathMetrics(optimized, originalPath);
  }

  /**
   * 可靠性优化
   */
  private static optimizeForReliability(nodes: RouteNode[], originalPath: RoutePath): RoutePath {
    // 简单的可靠性优化：移除低成功率节点
    const optimized = nodes.filter(node => node.successRate > 0.85);
    
    if (optimized.length < 2) {
      return originalPath;
    }

    return this.recalculatePathMetrics(optimized, originalPath);
  }

  /**
   * 平衡优化
   */
  private static optimizeBalanced(nodes: RouteNode[], originalPath: RoutePath): RoutePath {
    // 综合评分优化
    const scored = nodes.map(node => ({
      node,
      score: this.calculateNodeScore(node)
    }));

    // 按评分排序并选择前80%的节点
    const sorted = scored.sort((a, b) => b.score - a.score);
    const keepCount = Math.max(2, Math.floor(sorted.length * 0.8));
    const optimized = sorted.slice(0, keepCount).map(item => item.node);

    return this.recalculatePathMetrics(optimized, originalPath);
  }

  /**
   * 计算节点评分
   */
  private static calculateNodeScore(node: RouteNode): number {
    const costScore = 1 / Math.max(node.fees.base, 1);
    const timeScore = 1 / Math.max(node.latency, 1);
    const reliabilityScore = node.successRate;
    const capacityScore = 1 - (node.load / Math.max(node.capacity, 1));

    return costScore * 0.3 + timeScore * 0.3 + reliabilityScore * 0.3 + capacityScore * 0.1;
  }

  /**
   * 重新计算路径指标
   */
  private static recalculatePathMetrics(nodes: RouteNode[], originalPath: RoutePath): RoutePath {
    const totalCost = nodes.reduce((sum, node, index) => {
      if (index === 0) return sum;
      return sum + node.fees.base + node.fees.gas;
    }, 0);

    const estimatedTime = nodes.reduce((sum, node) => sum + node.latency, 0);
    const successProbability = nodes.reduce((product, node) => product * node.successRate, 1);

    return {
      ...originalPath,
      nodes,
      totalCost,
      estimatedTime,
      successProbability,
      riskScore: 1 - successProbability,
      updatedAt: new Date()
    };
  }
}

/**
 * 路由测试工具
 */
export class RouteTester {
  /**
   * 测试路由路径
   */
  static async testRoute(path: RoutePath): Promise<TestResult> {
    const results: TestResult = {
      pathId: path.id,
      success: false,
      latency: 0,
      cost: 0,
      reliability: 0,
      errors: [],
      warnings: []
    };

    try {
      // 模拟路由测试
      const testLatency = this.simulateLatency(path);
      const testCost = this.simulateCost(path);
      const testReliability = this.simulateReliability(path);

      results.latency = testLatency;
      results.cost = testCost;
      results.reliability = testReliability;
      results.success = testReliability > 0.8 && testLatency < 5000;

      // 检查结果合理性
      if (testLatency > path.estimatedTime * 1.5) {
        results.warnings.push('Actual latency significantly exceeds estimated latency');
      }

      if (testCost > path.totalCost * 1.2) {
        results.warnings.push('Actual cost exceeds estimated cost');
      }

    } catch (error) {
      results.errors.push(`Test failed: ${error}`);
    }

    return results;
  }

  /**
   * 模拟延迟测试
   */
  private static simulateLatency(path: RoutePath): number {
    // 基于路径特征模拟延迟
    const baseLatency = path.nodes.reduce((sum, node) => sum + node.latency, 0);
    const variance = Math.random() * 0.2 - 0.1; // ±10% variance
    return Math.max(0, baseLatency * (1 + variance));
  }

  /**
   * 模拟成本测试
   */
  private static simulateCost(path: RoutePath): number {
    // 基于路径特征模拟成本
    const baseCost = path.totalCost;
    const variance = Math.random() * 0.15 - 0.05; // ±5% variance
    return Math.max(0, baseCost * (1 + variance));
  }

  /**
   * 模拟可靠性测试
   */
  private static simulateReliability(path: RoutePath): number {
    // 基于路径特征模拟可靠性
    const baseReliability = path.successProbability;
    const variance = Math.random() * 0.1 - 0.05; // ±5% variance
    return Math.max(0, Math.min(1, baseReliability + variance));
  }
}

/**
 * 路由缓存工具
 */
export class RouteCache {
  private cache: Map<string, CachedRoute> = new Map();
  private maxSize: number;
  private ttl: number;

  constructor(maxSize: number = 1000, ttl: number = 300000) { // 5分钟TTL
    this.maxSize = maxSize;
    this.ttl = ttl;
  }

  /**
   * 获取缓存的路由
   */
  get(key: string): RoutePath | null {
    const cached = this.cache.get(key);
    if (!cached) return null;

    if (Date.now() - cached.timestamp > this.ttl) {
      this.cache.delete(key);
      return null;
    }

    return cached.path;
  }

  /**
   * 设置缓存
   */
  set(key: string, path: RoutePath): void {
    // 如果缓存已满，删除最旧的条目
    if (this.cache.size >= this.maxSize) {
      const oldestKey = this.getOldestKey();
      if (oldestKey) {
        this.cache.delete(oldestKey);
      }
    }

    this.cache.set(key, {
      path: { ...path },
      timestamp: Date.now()
    });
  }

  /**
   * 清空缓存
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * 获取缓存统计
   */
  getStats(): CacheStats {
    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      hitRate: this.calculateHitRate(),
      oldestEntry: this.getOldestEntry()
    };
  }

  private getOldestKey(): string | null {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;

    for (const [key, cached] of this.cache) {
      if (cached.timestamp < oldestTime) {
        oldestTime = cached.timestamp;
        oldestKey = key;
      }
    }

    return oldestKey;
  }

  private getOldestEntry(): { key: string; timestamp: number } | null {
    const oldestKey = this.getOldestKey();
    if (!oldestKey) return null;

    const cached = this.cache.get(oldestKey)!;
    return {
      key: oldestKey,
      timestamp: cached.timestamp
    };
  }

  private calculateHitRate(): number {
    // 简化实现，实际应该记录命中和未命中次数
    return 0.8;
  }
}

/**
 * 路由生成工具
 */
export class RouteGenerator {
  /**
   * 生成随机路由路径
   */
  static generateRandomRoute(
    sourceChain: string,
    destinationChain: string,
    availableNodes: RouteNode[],
    maxHops: number = 5
  ): RoutePath | null {
    if (availableNodes.length < 2) {
      return null;
    }

    const sourceNodes = availableNodes.filter(node => node.chainId === sourceChain);
    const destinationNodes = availableNodes.filter(node => node.chainId === destinationChain);

    if (sourceNodes.length === 0 || destinationNodes.length === 0) {
      return null;
    }

    const path: RouteNode[] = [];
    const visited = new Set<string>();

    // 选择起始节点
    const startNode = sourceNodes[Math.floor(Math.random() * sourceNodes.length)];
    path.push(startNode);
    visited.add(startNode.id);

    // 生成中间路径
    for (let hop = 1; hop < maxHops - 1; hop++) {
      const availableNodesForHop = availableNodes.filter(node => 
        !visited.has(node.id) && 
        node.status === RouteStatus.ACTIVE
      );

      if (availableNodesForHop.length === 0) break;

      const nextNode = availableNodesForHop[Math.floor(Math.random() * availableNodesForHop.length)];
      path.push(nextNode);
      visited.add(nextNode.id);
    }

    // 选择目标节点
    const endNode = destinationNodes[Math.floor(Math.random() * destinationNodes.length)];
    path.push(endNode);

    // 计算路径指标
    const totalCost = path.reduce((sum, node, index) => {
      if (index === 0) return sum;
      return sum + node.fees.base + node.fees.gas;
    }, 0);

    const estimatedTime = path.reduce((sum, node) => sum + node.latency, 0);
    const successProbability = path.reduce((product, node) => product * node.successRate, 1);

    return {
      id: `generated_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      sourceChain,
      destinationChain,
      nodes: path,
      totalCost,
      estimatedTime,
      successProbability,
      riskScore: 1 - successProbability,
      status: RouteStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date()
    };
  }

  /**
   * 生成多个候选路由
   */
  static generateMultipleRoutes(
    sourceChain: string,
    destinationChain: string,
    availableNodes: RouteNode[],
    count: number = 5,
    maxHops: number = 5
  ): RoutePath[] {
    const routes: RoutePath[] = [];
    const attempts = count * 3; // 尝试次数是目标数量的3倍

    for (let i = 0; i < attempts && routes.length < count; i++) {
      const route = this.generateRandomRoute(sourceChain, destinationChain, availableNodes, maxHops);
      if (route) {
        // 避免重复路径
        const isDuplicate = routes.some(existing => 
          JSON.stringify(existing.nodes.map(n => n.id)) === JSON.stringify(route.nodes.map(n => n.id))
        );
        
        if (!isDuplicate) {
          routes.push(route);
        }
      }
    }

    return routes;
  }
}

// 类型定义
export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export interface RouteAnalysis {
  pathId: string;
  costEfficiency: number;
  timeEfficiency: number;
  reliabilityScore: number;
  riskAssessment: RiskAssessment;
  bottlenecks: Bottleneck[];
  recommendations: string[];
}

export interface RiskAssessment {
  level: 'low' | 'medium' | 'high' | 'critical';
  score: number;
  factors: {
    nodeReliability: number;
    pathComplexity: number;
    costVolatility: number;
    timeVolatility: number;
  };
}

export interface Bottleneck {
  type: 'cost' | 'latency' | 'reliability' | 'capacity';
  nodeId: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  impact: number;
  description: string;
}

export interface TestResult {
  pathId: string;
  success: boolean;
  latency: number;
  cost: number;
  reliability: number;
  errors: string[];
  warnings: string[];
}

interface CachedRoute {
  path: RoutePath;
  timestamp: number;
}

export interface CacheStats {
  size: number;
  maxSize: number;
  hitRate: number;
  oldestEntry: { key: string; timestamp: number } | null;
}