/**
 * 智能路由算法实现
 */
import { RouteNode, RoutePath, MessageRouteRequest, RoutingAlgorithm } from '../types';
import { routingConfig } from '../config';

export class IntelligentRoutingEngine {
  private algorithms: Map<string, RoutingAlgorithm> = new Map();

  constructor() {
    this.initializeAlgorithms();
  }

  private initializeAlgorithms() {
    routingConfig.algorithms.forEach(algo => {
      this.algorithms.set(algo.name, algo);
    });
  }

  /**
   * 计算路径评分
   */
  private calculatePathScore(path: RoutePath, request: MessageRouteRequest): number {
    let score = 0;
    const weights = routingConfig.loadBalancing.weights || {};

    // 最短路径评分
    if (path.nodes.length > 0) {
      const hopScore = Math.max(0, 1 - (path.nodes.length - 1) / 5);
      score += hopScore * (weights['shortest-path'] || 0.3);
    }

    // 成本评分
    const costScore = Math.max(0, 1 - path.totalCost / (request.maxCost || 1.0));
    score += costScore * (weights['lowest-cost'] || 0.25);

    // 延迟评分
    const latencyScore = Math.max(0, 1 - path.totalLatency / (request.maxLatency || 300000));
    score += latencyScore * (weights['fastest-route'] || 0.2);

    // 可靠性评分
    const reliabilityScore = path.reliability;
    score += reliabilityScore * (weights['most-reliable'] || 0.15);

    // 负载评分
    const avgLoad = path.nodes.reduce((sum, node) => sum + node.load, 0) / path.nodes.length;
    const loadScore = Math.max(0, 1 - avgLoad);
    score += loadScore * (weights['load-balanced'] || 0.1);

    return score;
  }

  /**
   * 查找所有可能的路径
   */
  private findAllPaths(
    sourceChain: string,
    destinationChain: string,
    nodes: RouteNode[],
    maxDepth: number = 5
  ): RoutePath[] {
    const paths: RoutePath[] = [];
    const visited = new Set<string>();

    const findPathsRecursive = (
      currentChain: string,
      currentPath: RouteNode[],
      depth: number
    ) => {
      if (depth > maxDepth) return;
      if (currentChain === destinationChain && currentPath.length > 0) {
        const path = this.createPath(currentPath);
        if (this.isValidPath(path)) {
          paths.push(path);
        }
        return;
      }

      const availableNodes = nodes.filter(node => 
        node.chainId === currentChain && 
        node.status === 'online' &&
        !visited.has(node.id)
      );

      for (const node of availableNodes) {
        visited.add(node.id);
        currentPath.push(node);

        // 查找连接到下一个链的节点
        const nextChainNodes = nodes.filter(nextNode => 
          nextNode.chainId !== currentChain &&
          this.canConnect(node, nextNode)
        );

        for (const nextNode of nextChainNodes) {
          findPathsRecursive(nextNode.chainId, [...currentPath], depth + 1);
        }

        visited.delete(node.id);
        currentPath.pop();
      }
    };

    findPathsRecursive(sourceChain, [], 0);
    return paths;
  }

  /**
   * 检查两个节点是否可以连接
   */
  private canConnect(node1: RouteNode, node2: RouteNode): boolean {
    // 简单的连接规则 - 可以根据实际需求扩展
    const compatibleTypes = [
      ['relay', 'bridge'],
      ['bridge', 'relay'],
      ['gateway', 'relay'],
      ['relay', 'gateway'],
      ['bridge', 'gateway'],
      ['gateway', 'bridge']
    ];

    return compatibleTypes.some(([type1, type2]) => 
      node1.type === type1 && node2.type === type2
    );
  }

  /**
   * 创建路径对象
   */
  private createPath(nodes: RouteNode[]): RoutePath {
    const totalCost = nodes.reduce((sum, node) => sum + node.cost, 0);
    const totalLatency = nodes.reduce((sum, node) => sum + node.latency, 0);
    const avgReliability = nodes.reduce((sum, node) => sum + node.reliability, 0) / nodes.length;
    const minThroughput = Math.min(...nodes.map(node => node.throughput));
    const avgLoad = nodes.reduce((sum, node) => sum + node.load, 0) / nodes.length;

    return {
      id: this.generatePathId(),
      sourceChain: nodes[0].chainId,
      destinationChain: nodes[nodes.length - 1].chainId,
      nodes,
      totalCost,
      totalLatency,
      reliability: avgReliability,
      throughput: minThroughput,
      estimatedTime: totalLatency + (nodes.length * 1000), // 额外的处理时间
      gasLimit: nodes.length * 21000, // 估算的Gas限制
      priority: Math.round((1 - avgLoad) * 100),
      status: 'active',
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
  }

  /**
   * 验证路径是否有效
   */
  private isValidPath(path: RoutePath): boolean {
    // 检查路径是否满足基本要求
    if (path.nodes.length === 0) return false;
    if (path.totalCost > routingConfig.limits.maxCost) return false;
    if (path.totalLatency > routingConfig.limits.maxLatency) return false;
    if (path.reliability < 0.8) return false;

    // 检查所有节点是否健康
    const unhealthyNodes = path.nodes.filter(node => 
      node.health < 50 || node.status !== 'online'
    );
    
    return unhealthyNodes.length === 0;
  }

  /**
   * 生成路径ID
   */
  private generatePathId(): string {
    return `path_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 选择最优路径
   */
  public selectOptimalPath(
    request: MessageRouteRequest,
    availablePaths: RoutePath[]
  ): RoutePath | null {
    if (availablePaths.length === 0) return null;

    // 过滤有效路径
    const validPaths = availablePaths.filter(path => this.isValidPath(path));
    if (validPaths.length === 0) return null;

    // 计算每个路径的评分
    const scoredPaths = validPaths.map(path => ({
      path,
      score: this.calculatePathScore(path, request)
    }));

    // 按评分排序
    scoredPaths.sort((a, b) => b.score - a.score);

    // 返回评分最高的路径
    return scoredPaths[0].path;
  }

  /**
   * 路由请求到最优路径
   */
  public async routeRequest(
    request: MessageRouteRequest,
    nodes: RouteNode[]
  ): Promise<RoutePath | null> {
    try {
      // 查找所有可能的路径
      const allPaths = this.findAllPaths(
        request.sourceChain,
        request.destinationChain,
        nodes
      );

      // 选择最优路径
      const optimalPath = this.selectOptimalPath(request, allPaths);

      return optimalPath;
    } catch (error) {
      console.error('路由请求失败:', error);
      return null;
    }
  }

  /**
   * 获取路由建议
   */
  public getRoutingSuggestions(
    request: MessageRouteRequest,
    nodes: RouteNode[],
    limit: number = 5
  ): RoutePath[] {
    const allPaths = this.findAllPaths(
      request.sourceChain,
      request.destinationChain,
      nodes
    );

    const scoredPaths = allPaths
      .filter(path => this.isValidPath(path))
      .map(path => ({
        path,
        score: this.calculatePathScore(path, request)
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(item => item.path);

    return scoredPaths;
  }

  /**
   * 更新算法权重
   */
  public updateAlgorithmWeights(weights: Record<string, number>): void {
    routingConfig.loadBalancing.weights = weights;
  }

  /**
   * 启用/禁用算法
   */
  public setAlgorithmEnabled(algorithmName: string, enabled: boolean): void {
    const algorithm = this.algorithms.get(algorithmName);
    if (algorithm) {
      algorithm.enabled = enabled;
    }
  }
}