/**
 * 多跳路由和负载均衡器
 */
import { RouteNode, RoutePath, LoadBalancingStrategy, MessageRouteRequest } from '../types';
import { routingConfig } from '../config';

interface NodeMetrics {
  nodeId: string;
  requestCount: number;
  averageLatency: number;
  errorCount: number;
  lastUsed: number;
  currentLoad: number;
}

export class MultiHopRouter {
  private nodeMetrics: Map<string, NodeMetrics> = new Map();
  private roundRobinCounters: Map<string, number> = new Map();

  constructor() {
    this.initializeMetrics();
  }

  private initializeMetrics() {
    // 初始化节点指标
    setInterval(() => {
      this.cleanupOldMetrics();
    }, 300000); // 5分钟清理一次
  }

  /**
   * 创建多跳路径
   */
  public createMultiHopPath(
    sourceChain: string,
    destinationChain: string,
    intermediateChains: string[],
    nodes: RouteNode[]
  ): RoutePath[] {
    const paths: RoutePath[] = [];
    const chainSequence = [sourceChain, ...intermediateChains, destinationChain];

    // 为每个链序列组合创建路径
    for (let i = 0; i < chainSequence.length - 1; i++) {
      const fromChain = chainSequence[i];
      const toChain = chainSequence[i + 1];
      
      const segmentNodes = this.findConnectingNodes(fromChain, toChain, nodes);
      if (segmentNodes.length === 0) continue;

      // 为每个段创建多个路径选择
      const segmentPaths = this.createSegmentPaths(segmentNodes);
      
      // 组合所有段形成完整路径
      this.combineSegments(paths, segmentPaths, chainSequence);
    }

    return paths;
  }

  /**
   * 查找连接两个链的节点
   */
  private findConnectingNodes(fromChain: string, toChain: string, nodes: RouteNode[]): RouteNode[] {
    return nodes.filter(node => {
      // 查找可以连接两个链的节点
      const canConnectFrom = this.canConnectFrom(node, fromChain);
      const canConnectTo = this.canConnectTo(node, toChain);
      
      return node.status === 'online' && 
             node.health > 50 && 
             canConnectFrom && 
             canConnectTo;
    });
  }

  /**
   * 检查节点是否可以从指定链连接
   */
  private canConnectFrom(node: RouteNode, chainId: string): boolean {
    // 简化的连接规则
    if (node.chainId === chainId) return true;
    
    // 检查节点类型和连接能力
    const connectionRules = {
      relay: ['polkadot', 'kusama'],
      bridge: ['ethereum', 'polkadot', 'arbitrum', 'optimism'],
      gateway: ['ethereum', 'arbitrum', 'optimism'],
      validator: ['polkadot']
    };

    return connectionRules[node.type]?.includes(chainId) || false;
  }

  /**
   * 检查节点是否可以连接到指定链
   */
  private canConnectTo(node: RouteNode, chainId: string): boolean {
    // 与 canConnectFrom 类似的逻辑
    return this.canConnectFrom(node, chainId);
  }

  /**
   * 为节点组创建路径组合
   */
  private createSegmentPaths(nodes: RouteNode[]): RoutePath[] {
    const paths: RoutePath[] = [];
    
    // 单节点路径
    nodes.forEach(node => {
      paths.push(this.createSingleNodePath(node));
    });

    // 多节点组合路径（如果需要冗余）
    if (nodes.length > 1) {
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          paths.push(this.createMultiNodePath([nodes[i], nodes[j]]));
        }
      }
    }

    return paths;
  }

  /**
   * 创建单节点路径
   */
  private createSingleNodePath(node: RouteNode): RoutePath {
    return {
      id: this.generatePathId(),
      sourceChain: node.chainId,
      destinationChain: node.chainId,
      nodes: [node],
      totalCost: node.cost,
      totalLatency: node.latency,
      reliability: node.reliability,
      throughput: node.throughput,
      estimatedTime: node.latency,
      gasLimit: 21000,
      priority: Math.round((1 - node.load) * 100),
      status: 'active',
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
  }

  /**
   * 创建多节点路径
   */
  private createMultiNodePath(nodes: RouteNode[]): RoutePath {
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
      estimatedTime: totalLatency + (nodes.length * 500),
      gasLimit: nodes.length * 21000,
      priority: Math.round((1 - avgLoad) * 100),
      status: 'active',
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
  }

  /**
   * 组合段形成完整路径
   */
  private combineSegments(
    completePaths: RoutePath[],
    segmentPaths: RoutePath[],
    chainSequence: string[]
  ): void {
    // 简化实现：直接使用第一个段路径作为完整路径
    // 实际实现中需要更复杂的路径组合逻辑
    segmentPaths.forEach(segment => {
      completePaths.push({
        ...segment,
        id: this.generatePathId(),
        sourceChain: chainSequence[0],
        destinationChain: chainSequence[chainSequence.length - 1],
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
    });
  }

  /**
   * 负载均衡器
   */
  public class LoadBalancer {
    private strategy: LoadBalancingStrategy;
    private nodeMetrics: Map<string, NodeMetrics>;

    constructor(strategy: LoadBalancingStrategy) {
      this.strategy = strategy;
      this.nodeMetrics = new Map();
    }

    /**
     * 选择节点
     */
    public selectNode(nodes: RouteNode[], request: MessageRouteRequest): RouteNode | null {
      if (nodes.length === 0) return null;

      const availableNodes = nodes.filter(node => 
        node.status === 'online' && node.health > 50
      );

      if (availableNodes.length === 0) return null;

      switch (this.strategy.type) {
        case 'round-robin':
          return this.roundRobinSelect(availableNodes);
        case 'weighted':
          return this.weightedSelect(availableNodes);
        case 'least-connections':
          return this.leastConnectionsSelect(availableNodes);
        case 'latency-based':
          return this.latencyBasedSelect(availableNodes);
        case 'cost-based':
          return this.costBasedSelect(availableNodes);
        default:
          return availableNodes[0];
      }
    }

    /**
     * 轮询选择
     */
    private roundRobinSelect(nodes: RouteNode[]): RouteNode {
      const key = nodes.map(n => n.id).sort().join(',');
      const current = this.roundRobinCounters.get(key) || 0;
      const selected = nodes[current % nodes.length];
      
      this.roundRobinCounters.set(key, current + 1);
      return selected;
    }

    /**
     * 加权选择
     */
    private weightedSelect(nodes: RouteNode[]): RouteNode {
      if (!this.strategy.weights) {
        return nodes[Math.floor(Math.random() * nodes.length)];
      }

      const weights = nodes.map(node => 
        this.strategy.weights![node.id] || 1
      );

      const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
      let random = Math.random() * totalWeight;

      for (let i = 0; i < nodes.length; i++) {
        random -= weights[i];
        if (random <= 0) {
          return nodes[i];
        }
      }

      return nodes[nodes.length - 1];
    }

    /**
     * 最少连接选择
     */
    private leastConnectionsSelect(nodes: RouteNode[]): RouteNode {
      return nodes.reduce((selected, node) => {
        const selectedConnections = this.getNodeConnections(selected.id);
        const nodeConnections = this.getNodeConnections(node.id);
        
        return nodeConnections < selectedConnections ? node : selected;
      });
    }

    /**
     * 基于延迟选择
     */
    private latencyBasedSelect(nodes: RouteNode[]): RouteNode {
      return nodes.reduce((selected, node) => 
        node.latency < selected.latency ? node : selected
      );
    }

    /**
     * 基于成本选择
     */
    private costBasedSelect(nodes: RouteNode[]): RouteNode {
      return nodes.reduce((selected, node) => 
        node.cost < selected.cost ? node : selected
      );
    }

    /**
     * 获取节点连接数
     */
    private getNodeConnections(nodeId: string): number {
      const metrics = this.nodeMetrics.get(nodeId);
      return metrics?.requestCount || 0;
    }

    /**
     * 更新节点指标
     */
    public updateNodeMetrics(nodeId: string, latency: number, success: boolean): void {
      const metrics = this.nodeMetrics.get(nodeId) || {
        nodeId,
        requestCount: 0,
        averageLatency: 0,
        errorCount: 0,
        lastUsed: 0,
        currentLoad: 0
      };

      metrics.requestCount++;
      metrics.averageLatency = (metrics.averageLatency + latency) / 2;
      metrics.lastUsed = Date.now();
      
      if (!success) {
        metrics.errorCount++;
      }

      this.nodeMetrics.set(nodeId, metrics);
    }
  }

  /**
   * 生成路径ID
   */
  private generatePathId(): string {
    return `path_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 清理旧的指标数据
   */
  private cleanupOldMetrics(): void {
    const now = Date.now();
    const maxAge = 3600000; // 1小时

    for (const [nodeId, metrics] of this.nodeMetrics) {
      if (now - metrics.lastUsed > maxAge) {
        this.nodeMetrics.delete(nodeId);
      }
    }
  }

  /**
   * 获取负载均衡器实例
   */
  public getLoadBalancer(): LoadBalancer {
    return new LoadBalancer(routingConfig.loadBalancing);
  }
}