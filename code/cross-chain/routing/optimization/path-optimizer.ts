/**
 * 链间支付路径优化模块
 * 优化跨链支付路径的成本、时间和可靠性
 */

import {
  RoutePath,
  RouteNode,
  PaymentRequest,
  ChainConfig,
  OptimizationParams,
  ChainType,
  RouteStatus
} from '../types/index.js';

export interface OptimizationResult {
  originalPath: RoutePath;
  optimizedPath: RoutePath;
  improvements: {
    costReduction: number;
    timeReduction: number;
    reliabilityImprovement: number;
    riskReduction: number;
  };
  optimizationTime: number;
  algorithm: string;
}

export interface PathAnalyzer {
  analyzePath(path: RoutePath): Promise<PathAnalysis>;
  suggestOptimizations(path: RoutePath): Promise<OptimizationSuggestion[]>;
  calculatePathMetrics(path: RouteNode[]): Promise<PathMetrics>;
}

export interface PathAnalysis {
  pathId: string;
  totalCost: number;
  totalTime: number;
  reliability: number;
  riskScore: number;
  bottlenecks: BottleneckInfo[];
  alternativeRoutes: AlternativeRoute[];
  recommendations: string[];
}

export interface BottleneckInfo {
  nodeId: string;
  nodeType: 'cost' | 'time' | 'reliability' | 'capacity';
  severity: 'low' | 'medium' | 'high' | 'critical';
  impact: number;
  suggestion: string;
}

export interface AlternativeRoute {
  path: RouteNode[];
  improvement: number;
  reason: string;
}

export interface OptimizationSuggestion {
  type: 'node_replacement' | 'path_rerouting' | 'cost_optimization' | 'time_optimization';
  description: string;
  expectedImprovement: number;
  implementation: {
    removeNodes: string[];
    addNodes: string[];
    newPath: RouteNode[];
  };
  risk: 'low' | 'medium' | 'high';
}

export interface PathMetrics {
  costEfficiency: number;
  timeEfficiency: number;
  reliabilityScore: number;
  capacityUtilization: number;
  liquidityScore: number;
  overallScore: number;
}

export class CrossChainPathOptimizer implements PathAnalyzer {
  private chains: Map<string, ChainConfig> = new Map();
  private nodes: Map<string, RouteNode> = new Map();
  private optimizationParams: OptimizationParams;
  private historicalData: Map<string, number[]> = new Map();

  constructor(chains: ChainConfig[], nodes: RouteNode[], optimizationParams: OptimizationParams) {
    this.optimizationParams = optimizationParams;
    
    chains.forEach(chain => {
      this.chains.set(chain.chainId, chain);
    });

    nodes.forEach(node => {
      this.nodes.set(node.id, node);
    });
  }

  /**
   * 分析路径
   */
  async analyzePath(path: RoutePath): Promise<PathAnalysis> {
    const metrics = await this.calculatePathMetrics(path.nodes);
    const bottlenecks = this.identifyBottlenecks(path);
    const alternativeRoutes = await this.findAlternativeRoutes(path);
    const recommendations = this.generateRecommendations(path, bottlenecks, metrics);

    return {
      pathId: path.id,
      totalCost: path.totalCost,
      totalTime: path.estimatedTime,
      reliability: path.successProbability,
      riskScore: path.riskScore,
      bottlenecks,
      alternativeRoutes,
      recommendations
    };
  }

  /**
   * 建议优化方案
   */
  async suggestOptimizations(path: RoutePath): Promise<OptimizationSuggestion[]> {
    const suggestions: OptimizationSuggestion[] = [];
    const metrics = await this.calculatePathMetrics(path.nodes);

    // 成本优化建议
    const costOptimizations = await this.optimizeCost(path);
    suggestions.push(...costOptimizations);

    // 时间优化建议
    const timeOptimizations = await this.optimizeTime(path);
    suggestions.push(...timeOptimizations);

    // 可靠性优化建议
    const reliabilityOptimizations = await this.optimizeReliability(path);
    suggestions.push(...reliabilityOptimizations);

    // 路径重路由建议
    const reroutingSuggestions = await this.suggestRerouting(path);
    suggestions.push(...reroutingSuggestions);

    return suggestions.sort((a, b) => b.expectedImprovement - a.expectedImprovement);
  }

  /**
   * 计算路径指标
   */
  async calculatePathMetrics(nodes: RouteNode[]): Promise<PathMetrics> {
    if (nodes.length === 0) {
      return {
        costEfficiency: 0,
        timeEfficiency: 0,
        reliabilityScore: 0,
        capacityUtilization: 0,
        liquidityScore: 0,
        overallScore: 0
      };
    }

    const totalCost = nodes.reduce((sum, node, index) => {
      if (index === 0) return sum;
      return sum + node.fees.base + node.fees.gas;
    }, 0);

    const totalTime = nodes.reduce((sum, node) => sum + node.latency, 0);
    const avgReliability = nodes.reduce((sum, node) => sum + node.successRate, 0) / nodes.length;
    const avgCapacity = nodes.reduce((sum, node) => sum + node.capacity, 0) / nodes.length;
    const avgLoad = nodes.reduce((sum, node) => sum + node.load, 0) / nodes.length;

    // 计算效率指标
    const costEfficiency = 1 / Math.max(totalCost, 1);
    const timeEfficiency = 1 / Math.max(totalTime, 1);
    const reliabilityScore = avgReliability;
    const capacityUtilization = avgCapacity / Math.max(avgLoad, 1);
    const liquidityScore = Math.min(avgCapacity, 1000) / 1000;

    const overallScore = (
      costEfficiency * 0.25 +
      timeEfficiency * 0.25 +
      reliabilityScore * 0.3 +
      capacityUtilization * 0.1 +
      liquidityScore * 0.1
    );

    return {
      costEfficiency,
      timeEfficiency,
      reliabilityScore,
      capacityUtilization,
      liquidityScore,
      overallScore
    };
  }

  /**
   * 识别瓶颈
   */
  private identifyBottlenecks(path: RoutePath): BottleneckInfo[] {
    const bottlenecks: BottleneckInfo[] = [];

    path.nodes.forEach((node, index) => {
      // 成本瓶颈
      if (node.fees.base > this.getAverageFee(node.chainId) * 1.5) {
        bottlenecks.push({
          nodeId: node.id,
          nodeType: 'cost',
          severity: node.fees.base > this.getAverageFee(node.chainId) * 2 ? 'high' : 'medium',
          impact: (node.fees.base / this.getAverageFee(node.chainId)) - 1,
          suggestion: `考虑替换高费用节点 ${node.id}，当前费用为 ${node.fees.base}`
        });
      }

      // 时间瓶颈
      if (node.latency > this.getAverageLatency(node.chainId) * 1.5) {
        bottlenecks.push({
          nodeId: node.id,
          nodeType: 'time',
          severity: node.latency > this.getAverageLatency(node.chainId) * 2 ? 'high' : 'medium',
          impact: (node.latency / this.getAverageLatency(node.chainId)) - 1,
          suggestion: `考虑替换高延迟节点 ${node.id}，当前延迟为 ${node.latency}ms`
        });
      }

      // 可靠性瓶颈
      if (node.successRate < 0.9) {
        bottlenecks.push({
          nodeId: node.id,
          nodeType: 'reliability',
          severity: node.successRate < 0.7 ? 'critical' : node.successRate < 0.8 ? 'high' : 'medium',
          impact: 0.9 - node.successRate,
          suggestion: `节点 ${node.id} 可靠性较低 (${node.successRate})，建议替换`
        });
      }

      // 容量瓶颈
      if (node.load / node.capacity > 0.8) {
        bottlenecks.push({
          nodeId: node.id,
          nodeType: 'capacity',
          severity: node.load / node.capacity > 0.95 ? 'critical' : 'high',
          impact: node.load / node.capacity,
          suggestion: `节点 ${node.id} 负载过高 (${(node.load / node.capacity * 100).toFixed(1)}%)`
        });
      }
    });

    return bottlenecks;
  }

  /**
   * 查找替代路径
   */
  private async findAlternativeRoutes(path: RoutePath): Promise<AlternativeRoute[]> {
    const alternatives: AlternativeRoute[] = [];

    // 尝试不同的节点组合
    for (let i = 1; i < path.nodes.length - 1; i++) {
      const beforeNode = path.nodes[i - 1];
      const currentNode = path.nodes[i];
      const afterNode = path.nodes[i + 1];

      const alternativesForNode = this.findNodeAlternatives(currentNode, beforeNode, afterNode);
      
      for (const alternativeNode of alternativesForNode) {
        const newPath = [...path.nodes];
        newPath[i] = alternativeNode;
        
        const improvement = await this.calculatePathImprovement(path.nodes, newPath);
        
        alternatives.push({
          path: newPath,
          improvement,
          reason: `在位置 ${i} 替换节点 ${currentNode.id} 为 ${alternativeNode.id}`
        });
      }
    }

    return alternatives
      .sort((a, b) => b.improvement - a.improvement)
      .slice(0, 5);
  }

  /**
   * 查找节点替代方案
   */
  private findNodeAlternatives(
    targetNode: RouteNode, 
    beforeNode: RouteNode, 
    afterNode: RouteNode
  ): RouteNode[] {
    const alternatives: RouteNode[] = [];

    // 查找同链上的其他节点
    const sameChainNodes = Array.from(this.nodes.values())
      .filter(node => 
        node.chainId === targetNode.chainId &&
        node.id !== targetNode.id &&
        node.status === RouteStatus.ACTIVE
      );

    for (const node of sameChainNodes) {
      // 检查是否可以连接到前后节点
      if (this.canConnect(beforeNode, node) && this.canConnect(node, afterNode)) {
        alternatives.push(node);
      }
    }

    return alternatives.sort((a, b) => {
      // 按综合评分排序
      const scoreA = this.calculateNodeScore(a);
      const scoreB = this.calculateNodeScore(b);
      return scoreB - scoreA;
    }).slice(0, 3); // 返回前3个替代方案
  }

  /**
   * 优化成本
   */
  private async optimizeCost(path: RoutePath): Promise<OptimizationSuggestion[]> {
    const suggestions: OptimizationSuggestion[] = [];

    for (let i = 0; i < path.nodes.length; i++) {
      const node = path.nodes[i];
      const alternatives = this.findCostOptimizedAlternatives(node);

      if (alternatives.length > 0) {
        const bestAlternative = alternatives[0];
        const newPath = [...path.nodes];
        newPath[i] = bestAlternative;

        const originalCost = path.totalCost;
        const newCost = await this.calculatePathCost(newPath);
        const improvement = (originalCost - newCost) / originalCost;

        if (improvement > 0.05) { // 至少5%的改进
          suggestions.push({
            type: 'node_replacement',
            description: `在位置 ${i} 替换高费用节点 ${node.id} 为 ${bestAlternative.id}`,
            expectedImprovement: improvement,
            implementation: {
              removeNodes: [node.id],
              addNodes: [bestAlternative.id],
              newPath
            },
            risk: 'low'
          });
        }
      }
    }

    return suggestions;
  }

  /**
   * 优化时间
   */
  private async optimizeTime(path: RoutePath): Promise<OptimizationSuggestion[]> {
    const suggestions: OptimizationSuggestion[] = [];

    for (let i = 0; i < path.nodes.length; i++) {
      const node = path.nodes[i];
      const alternatives = this.findTimeOptimizedAlternatives(node);

      if (alternatives.length > 0) {
        const bestAlternative = alternatives[0];
        const newPath = [...path.nodes];
        newPath[i] = bestAlternative;

        const originalTime = path.estimatedTime;
        const newTime = await this.calculatePathTime(newPath);
        const improvement = (originalTime - newTime) / originalTime;

        if (improvement > 0.1) { // 至少10%的改进
          suggestions.push({
            type: 'time_optimization',
            description: `在位置 ${i} 替换高延迟节点 ${node.id} 为 ${bestAlternative.id}`,
            expectedImprovement: improvement,
            implementation: {
              removeNodes: [node.id],
              addNodes: [bestAlternative.id],
              newPath
            },
            risk: 'low'
          });
        }
      }
    }

    return suggestions;
  }

  /**
   * 优化可靠性
   */
  private async optimizeReliability(path: RoutePath): Promise<OptimizationSuggestion[]> {
    const suggestions: OptimizationSuggestion[] = [];

    for (let i = 0; i < path.nodes.length; i++) {
      const node = path.nodes[i];
      
      if (node.successRate < 0.9) {
        const alternatives = this.findReliabilityOptimizedAlternatives(node);

        if (alternatives.length > 0) {
          const bestAlternative = alternatives[0];
          const newPath = [...path.nodes];
          newPath[i] = bestAlternative;

          const originalReliability = path.successProbability;
          const newReliability = await this.calculatePathReliability(newPath);
          const improvement = (newReliability - originalReliability) / originalReliability;

          if (improvement > 0.05) { // 至少5%的改进
            suggestions.push({
              type: 'node_replacement',
              description: `在位置 ${i} 替换低可靠性节点 ${node.id} 为 ${bestAlternative.id}`,
              expectedImprovement: improvement,
              implementation: {
                removeNodes: [node.id],
                addNodes: [bestAlternative.id],
                newPath
              },
              risk: 'medium'
            });
          }
        }
      }
    }

    return suggestions;
  }

  /**
   * 建议重路由
   */
  private async suggestRerouting(path: RoutePath): Promise<OptimizationSuggestion[]> {
    const suggestions: OptimizationSuggestion[] = [];

    // 分析是否可以通过减少跳数来优化
    const directRoutes = await this.findDirectRoutes(
      path.sourceChain, 
      path.destinationChain
    );

    for (const directRoute of directRoutes) {
      if (directRoute.length < path.nodes.length) {
        const improvement = await this.calculatePathImprovement(path.nodes, directRoute);
        
        if (improvement > 0.1) { // 至少10%的改进
          suggestions.push({
            type: 'path_rerouting',
            description: `通过直连路径减少跳数从 ${path.nodes.length} 到 ${directRoute.length}`,
            expectedImprovement: improvement,
            implementation: {
              removeNodes: path.nodes.map(n => n.id),
              addNodes: directRoute.map(n => n.id),
              newPath: directRoute
            },
            risk: 'low'
          });
        }
      }
    }

    return suggestions;
  }

  /**
   * 生成建议
   */
  private generateRecommendations(
    path: RoutePath, 
    bottlenecks: BottleneckInfo[], 
    metrics: PathMetrics
  ): string[] {
    const recommendations: string[] = [];

    // 基于瓶颈的建议
    const criticalBottlenecks = bottlenecks.filter(b => b.severity === 'critical');
    if (criticalBottlenecks.length > 0) {
      recommendations.push(`发现 ${criticalBottlenecks.length} 个关键瓶颈，建议立即优化`);
    }

    // 基于指标的建议
    if (metrics.costEfficiency < 0.5) {
      recommendations.push('路径成本效率较低，建议优化费用结构');
    }

    if (metrics.timeEfficiency < 0.5) {
      recommendations.push('路径时间效率较低，建议减少高延迟节点');
    }

    if (metrics.reliabilityScore < 0.9) {
      recommendations.push('路径可靠性不足，建议替换低成功率节点');
    }

    if (metrics.capacityUtilization > 0.8) {
      recommendations.push('节点负载过高，建议分散流量到其他节点');
    }

    // 基于历史数据的建议
    const historicalPerformance = this.getHistoricalPerformance(path.id);
    if (historicalPerformance && historicalPerformance.length > 10) {
      const avgSuccessRate = historicalPerformance.reduce((sum, rate) => sum + rate, 0) / historicalPerformance.length;
      if (avgSuccessRate < 0.9) {
        recommendations.push('历史数据显示该路径成功率较低，建议考虑替代路径');
      }
    }

    return recommendations;
  }

  /**
   * 优化路径
   */
  async optimizePath(path: RoutePath, strategy: 'cost' | 'time' | 'reliability' | 'balanced' = 'balanced'): Promise<OptimizationResult> {
    const startTime = Date.now();
    const originalPath = { ...path };
    
    let optimizedPath = { ...path };
    
    switch (strategy) {
      case 'cost':
        optimizedPath = await this.optimizeForCost(path);
        break;
      case 'time':
        optimizedPath = await this.optimizeForTime(path);
        break;
      case 'reliability':
        optimizedPath = await this.optimizeForReliability(path);
        break;
      case 'balanced':
        optimizedPath = await this.optimizeBalanced(path);
        break;
    }

    const optimizationTime = Date.now() - startTime;
    
    const improvements = {
      costReduction: (originalPath.totalCost - optimizedPath.totalCost) / originalPath.totalCost,
      timeReduction: (originalPath.estimatedTime - optimizedPath.estimatedTime) / originalPath.estimatedTime,
      reliabilityImprovement: (optimizedPath.successProbability - originalPath.successProbability) / originalPath.successProbability,
      riskReduction: (originalPath.riskScore - optimizedPath.riskScore) / originalPath.riskScore
    };

    return {
      originalPath,
      optimizedPath,
      improvements,
      optimizationTime,
      algorithm: strategy
    };
  }

  /**
   * 成本优化
   */
  private async optimizeForCost(path: RoutePath): Promise<RoutePath> {
    const suggestions = await this.optimizeCost(path);
    const bestSuggestion = suggestions[0];
    
    if (bestSuggestion && bestSuggestion.expectedImprovement > 0.1) {
      return this.createOptimizedPath(bestSuggestion.implementation.newPath, path);
    }
    
    return path;
  }

  /**
   * 时间优化
   */
  private async optimizeForTime(path: RoutePath): Promise<RoutePath> {
    const suggestions = await this.optimizeTime(path);
    const bestSuggestion = suggestions[0];
    
    if (bestSuggestion && bestSuggestion.expectedImprovement > 0.1) {
      return this.createOptimizedPath(bestSuggestion.implementation.newPath, path);
    }
    
    return path;
  }

  /**
   * 可靠性优化
   */
  private async optimizeForReliability(path: RoutePath): Promise<RoutePath> {
    const suggestions = await this.optimizeReliability(path);
    const bestSuggestion = suggestions[0];
    
    if (bestSuggestion && bestSuggestion.expectedImprovement > 0.1) {
      return this.createOptimizedPath(bestSuggestion.implementation.newPath, path);
    }
    
    return path;
  }

  /**
   * 平衡优化
   */
  private async optimizeBalanced(path: RoutePath): Promise<RoutePath> {
    const costSuggestions = await this.optimizeCost(path);
    const timeSuggestions = await this.optimizeTime(path);
    const reliabilitySuggestions = await this.optimizeReliability(path);
    
    const allSuggestions = [...costSuggestions, ...timeSuggestions, ...reliabilitySuggestions];
    const bestSuggestion = allSuggestions
      .sort((a, b) => b.expectedImprovement - a.expectedImprovement)[0];
    
    if (bestSuggestion && bestSuggestion.expectedImprovement > 0.05) {
      return this.createOptimizedPath(bestSuggestion.implementation.newPath, path);
    }
    
    return path;
  }

  /**
   * 创建优化后的路径
   */
  private createOptimizedPath(nodes: RouteNode[], originalPath: RoutePath): RoutePath {
    const totalCost = nodes.reduce((sum, node, index) => {
      if (index === 0) return sum;
      return sum + node.fees.base + node.fees.gas;
    }, 0);

    const estimatedTime = nodes.reduce((sum, node) => sum + node.latency, 0);
    const successProbability = nodes.reduce((product, node) => 
      product * node.successRate, 1
    );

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

  /**
   * 查找成本优化的替代节点
   */
  private findCostOptimizedAlternatives(node: RouteNode): RouteNode[] {
    return Array.from(this.nodes.values())
      .filter(n => 
        n.chainId === node.chainId &&
        n.id !== node.id &&
        n.status === RouteStatus.ACTIVE &&
        n.fees.base < node.fees.base
      )
      .sort((a, b) => a.fees.base - b.fees.base)
      .slice(0, 3);
  }

  /**
   * 查找时间优化的替代节点
   */
  private findTimeOptimizedAlternatives(node: RouteNode): RouteNode[] {
    return Array.from(this.nodes.values())
      .filter(n => 
        n.chainId === node.chainId &&
        n.id !== node.id &&
        n.status === RouteStatus.ACTIVE &&
        n.latency < node.latency
      )
      .sort((a, b) => a.latency - b.latency)
      .slice(0, 3);
  }

  /**
   * 查找可靠性优化的替代节点
   */
  private findReliabilityOptimizedAlternatives(node: RouteNode): RouteNode[] {
    return Array.from(this.nodes.values())
      .filter(n => 
        n.chainId === node.chainId &&
        n.id !== node.id &&
        n.status === RouteStatus.ACTIVE &&
        n.successRate > node.successRate
      )
      .sort((a, b) => b.successRate - a.successRate)
      .slice(0, 3);
  }

  /**
   * 查找直连路径
   */
  private async findDirectRoutes(sourceChain: string, destinationChain: string): Promise<RouteNode[][]> {
    const sourceNodes = Array.from(this.nodes.values())
      .filter(n => n.chainId === sourceChain && n.status === RouteStatus.ACTIVE);
    
    const destinationNodes = Array.from(this.nodes.values())
      .filter(n => n.chainId === destinationChain && n.status === RouteStatus.ACTIVE);

    const directRoutes: RouteNode[][] = [];

    for (const source of sourceNodes) {
      for (const dest of destinationNodes) {
        if (this.canConnect(source, dest)) {
          directRoutes.push([source, dest]);
        }
      }
    }

    return directRoutes;
  }

  /**
   * 计算路径改进程度
   */
  private async calculatePathImprovement(originalNodes: RouteNode[], newNodes: RouteNode[]): Promise<number> {
    const originalMetrics = await this.calculatePathMetrics(originalNodes);
    const newMetrics = await this.calculatePathMetrics(newNodes);
    
    return (newMetrics.overallScore - originalMetrics.overallScore) / originalMetrics.overallScore;
  }

  /**
   * 计算路径成本
   */
  private async calculatePathCost(nodes: RouteNode[]): Promise<number> {
    return nodes.reduce((sum, node, index) => {
      if (index === 0) return sum;
      return sum + node.fees.base + node.fees.gas;
    }, 0);
  }

  /**
   * 计算路径时间
   */
  private async calculatePathTime(nodes: RouteNode[]): Promise<number> {
    return nodes.reduce((sum, node) => sum + node.latency, 0);
  }

  /**
   * 计算路径可靠性
   */
  private async calculatePathReliability(nodes: RouteNode[]): Promise<number> {
    return nodes.reduce((product, node) => product * node.successRate, 1);
  }

  /**
   * 检查节点是否可以连接
   */
  private canConnect(node1: RouteNode, node2: RouteNode): boolean {
    const chain1 = this.chains.get(node1.chainId);
    const chain2 = this.chains.get(node2.chainId);

    if (!chain1 || !chain2) return false;

    const bridgeExists = chain1.bridgeContracts[node2.chainId] || 
                        chain2.bridgeContracts[node1.chainId];

    return bridgeExists !== undefined;
  }

  /**
   * 计算节点评分
   */
  private calculateNodeScore(node: RouteNode): number {
    return (
      (1 / Math.max(node.fees.base, 1)) * 0.3 +
      (1 / Math.max(node.latency, 1)) * 0.3 +
      node.successRate * 0.4
    );
  }

  /**
   * 获取平均费用
   */
  private getAverageFee(chainId: string): number {
    const chainNodes = Array.from(this.nodes.values())
      .filter(n => n.chainId === chainId);
    
    if (chainNodes.length === 0) return 0;
    
    return chainNodes.reduce((sum, node) => sum + node.fees.base, 0) / chainNodes.length;
  }

  /**
   * 获取平均延迟
   */
  private getAverageLatency(chainId: string): number {
    const chainNodes = Array.from(this.nodes.values())
      .filter(n => n.chainId === chainId);
    
    if (chainNodes.length === 0) return 0;
    
    return chainNodes.reduce((sum, node) => sum + node.latency, 0) / chainNodes.length;
  }

  /**
   * 获取历史性能数据
   */
  private getHistoricalPerformance(pathId: string): number[] | null {
    return this.historicalData.get(pathId) || null;
  }

  /**
   * 记录性能数据
   */
  recordPerformance(pathId: string, successRate: number): void {
    if (!this.historicalData.has(pathId)) {
      this.historicalData.set(pathId, []);
    }
    
    const data = this.historicalData.get(pathId)!;
    data.push(successRate);
    
    // 保持最近100条记录
    if (data.length > 100) {
      data.shift();
    }
  }
}