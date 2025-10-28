/**
 * 多链路由算法实现
 * 支持多种路由策略和优化算法
 */

import {
  RouteNode,
  RoutePath,
  PaymentRequest,
  RoutingAlgorithm,
  OptimizationParams,
  ChainType,
  RouteStatus,
  ChainConfig
} from '../types/index.js';

export class MultiChainRoutingEngine {
  private algorithms: Map<string, RoutingAlgorithm> = new Map();
  private nodes: Map<string, RouteNode> = new Map();
  private chains: Map<string, ChainConfig> = new Map();
  private optimizationParams: OptimizationParams;

  constructor(optimizationParams: OptimizationParams) {
    this.optimizationParams = optimizationParams;
    this.initializeDefaultAlgorithms();
  }

  /**
   * 初始化默认路由算法
   */
  private initializeDefaultAlgorithms(): void {
    // 最短路径算法 (Dijkstra)
    this.algorithms.set('dijkstra', {
      name: 'dijkstra',
      version: '1.0.0',
      parameters: { weightType: 'cost' },
      weightFactors: {
        cost: 1.0,
        time: 0.3,
        reliability: 0.5,
        liquidity: 0.2
      }
    });

    // A*算法
    this.algorithms.set('astar', {
      name: 'astar',
      version: '1.0.0',
      parameters: { heuristicType: 'time_cost' },
      weightFactors: {
        cost: 0.8,
        time: 0.5,
        reliability: 0.4,
        liquidity: 0.3
      }
    });

    // 遗传算法
    this.algorithms.set('genetic', {
      name: 'genetic',
      version: '1.0.0',
      parameters: { 
        populationSize: 100,
        generations: 50,
        mutationRate: 0.1
      },
      weightFactors: {
        cost: 0.6,
        time: 0.4,
        reliability: 0.7,
        liquidity: 0.5
      }
    });

    // 强化学习算法
    this.algorithms.set('reinforcement', {
      name: 'reinforcement',
      version: '1.0.0',
      parameters: { 
        learningRate: 0.01,
        discountFactor: 0.95,
        explorationRate: 0.1
      },
      weightFactors: {
        cost: 0.5,
        time: 0.6,
        reliability: 0.8,
        liquidity: 0.4
      }
    });
  }

  /**
   * 注册路由算法
   */
  registerAlgorithm(algorithm: RoutingAlgorithm): void {
    this.algorithms.set(algorithm.name, algorithm);
  }

  /**
   * 添加路由节点
   */
  addNode(node: RouteNode): void {
    this.nodes.set(node.id, node);
  }

  /**
   * 添加区块链网络
   */
  addChain(chain: ChainConfig): void {
    this.chains.set(chain.chainId, chain);
  }

  /**
   * 计算最优路由路径
   */
  async calculateOptimalRoute(
    request: PaymentRequest,
    algorithmName: string = 'dijkstra'
  ): Promise<RoutePath[]> {
    const algorithm = this.algorithms.get(algorithmName);
    if (!algorithm) {
      throw new Error(`Algorithm ${algorithmName} not found`);
    }

    const sourceNodes = this.getNodesByChain(request.sourceChain);
    const destinationNodes = this.getNodesByChain(request.destinationChain);

    if (sourceNodes.length === 0 || destinationNodes.length === 0) {
      throw new Error('Source or destination nodes not found');
    }

    let routes: RoutePath[] = [];

    switch (algorithmName) {
      case 'dijkstra':
        routes = await this.dijkstraAlgorithm(sourceNodes, destinationNodes, request, algorithm);
        break;
      case 'astar':
        routes = await this.aStarAlgorithm(sourceNodes, destinationNodes, request, algorithm);
        break;
      case 'genetic':
        routes = await this.geneticAlgorithm(sourceNodes, destinationNodes, request, algorithm);
        break;
      case 'reinforcement':
        routes = await this.reinforcementAlgorithm(sourceNodes, destinationNodes, request, algorithm);
        break;
      default:
        throw new Error(`Unsupported algorithm: ${algorithmName}`);
    }

    return this.rankAndFilterRoutes(routes, request);
  }

  /**
   * Dijkstra最短路径算法
   */
  private async dijkstraAlgorithm(
    sourceNodes: RouteNode[],
    destinationNodes: RouteNode[],
    request: PaymentRequest,
    algorithm: RoutingAlgorithm
  ): Promise<RoutePath[]> {
    const routes: RoutePath[] = [];
    const visited = new Set<string>();
    const distances = new Map<string, number>();
    const previous = new Map<string, string>();

    for (const source of sourceNodes) {
      const queue = [source];
      distances.set(source.id, 0);

      while (queue.length > 0) {
        const current = queue.shift()!;
        
        if (visited.has(current.id)) continue;
        visited.add(current.id);

        // 检查是否到达目标
        if (destinationNodes.some(node => node.id === current.id)) {
          const path = this.reconstructPath(previous, current.id);
          const route = await this.createRouteFromPath(path, request, algorithm);
          if (route) routes.push(route);
          continue;
        }

        // 扩展相邻节点
        const neighbors = this.getNeighbors(current.id);
        for (const neighbor of neighbors) {
          if (visited.has(neighbor.id)) continue;

          const cost = this.calculateEdgeCost(current, neighbor, algorithm);
          const newDistance = distances.get(current.id)! + cost;

          if (newDistance < (distances.get(neighbor.id) || Infinity)) {
            distances.set(neighbor.id, newDistance);
            previous.set(neighbor.id, current.id);
            queue.push(neighbor);
          }
        }
      }
    }

    return routes;
  }

  /**
   * A*算法
   */
  private async aStarAlgorithm(
    sourceNodes: RouteNode[],
    destinationNodes: RouteNode[],
    request: PaymentRequest,
    algorithm: RoutingAlgorithm
  ): Promise<RoutePath[]> {
    const routes: RoutePath[] = [];
    const openSet = new Set<string>();
    const closedSet = new Set<string>();
    const gScore = new Map<string, number>();
    const fScore = new Map<string, number>();
    const previous = new Map<string, string>();

    // 初始化
    for (const source of sourceNodes) {
      const g = 0;
      const h = this.heuristic(source, destinationNodes, algorithm);
      gScore.set(source.id, g);
      fScore.set(source.id, g + h);
      openSet.add(source.id);
    }

    while (openSet.size > 0) {
      // 选择fScore最小的节点
      let current = Array.from(openSet).reduce((min, nodeId) => 
        (fScore.get(nodeId)! < fScore.get(min)!) ? nodeId : min
      );

      // 检查是否到达目标
      if (destinationNodes.some(node => node.id === current)) {
        const path = this.reconstructPath(previous, current);
        const route = await this.createRouteFromPath(path, request, algorithm);
        if (route) routes.push(route);
        break;
      }

      openSet.delete(current);
      closedSet.add(current);

      const neighbors = this.getNeighbors(current);
      for (const neighbor of neighbors) {
        if (closedSet.has(neighbor.id)) continue;

        const tentativeGScore = gScore.get(current)! + 
          this.calculateEdgeCost(this.getNode(current)!, neighbor, algorithm);

        if (!openSet.has(neighbor.id)) {
          openSet.add(neighbor.id);
        } else if (tentativeGScore >= gScore.get(neighbor.id)!) {
          continue;
        }

        previous.set(neighbor.id, current);
        gScore.set(neighbor.id, tentativeGScore);
        fScore.set(neighbor.id, tentativeGScore + 
          this.heuristic(neighbor, destinationNodes, algorithm));
      }
    }

    return routes;
  }

  /**
   * 遗传算法
   */
  private async geneticAlgorithm(
    sourceNodes: RouteNode[],
    destinationNodes: RouteNode[],
    request: PaymentRequest,
    algorithm: RoutingAlgorithm
  ): Promise<RoutePath[]> {
    const populationSize = algorithm.parameters.populationSize || 100;
    const generations = algorithm.parameters.generations || 50;
    const mutationRate = algorithm.parameters.mutationRate || 0.1;

    // 初始化种群
    let population = await this.initializePopulation(
      sourceNodes, destinationNodes, populationSize, request
    );

    for (let generation = 0; generation < generations; generation++) {
      // 评估适应度
      const fitnessScores = await Promise.all(
        population.map(path => this.calculateFitness(path, algorithm))
      );

      // 选择
      const selected = this.select(population, fitnessScores);

      // 交叉
      const offspring = this.crossover(selected);

      // 变异
      const mutated = this.mutate(offspring, mutationRate);

      // 更新种群
      population = [...selected, ...mutated];
    }

    // 返回最优路径
    const finalFitness = await Promise.all(
      population.map(path => this.calculateFitness(path, algorithm))
    );

    const sortedIndices = finalFitness
      .map((score, index) => ({ score, index }))
      .sort((a, b) => b.score - a.score)
      .map(item => item.index);

    const topRoutes: RoutePath[] = [];
    for (const index of sortedIndices.slice(0, 10)) {
      const route = await this.createRouteFromPath(population[index], request, algorithm);
      if (route) topRoutes.push(route);
    }

    return topRoutes;
  }

  /**
   * 强化学习算法
   */
  private async reinforcementAlgorithm(
    sourceNodes: RouteNode[],
    destinationNodes: RouteNode[],
    request: PaymentRequest,
    algorithm: RoutingAlgorithm
  ): Promise<RoutePath[]> {
    const learningRate = algorithm.parameters.learningRate || 0.01;
    const discountFactor = algorithm.parameters.discountFactor || 0.95;
    const explorationRate = algorithm.parameters.explorationRate || 0.1;

    const qTable = new Map<string, Map<string, number>>();
    const routes: RoutePath[] = [];

    // Q-Learning过程
    for (let episode = 0; episode < 1000; episode++) {
      let currentNode = this.selectRandomNode(sourceNodes);
      const path: RouteNode[] = [currentNode];
      const visited = new Set<string>([currentNode.id]);

      while (!destinationNodes.some(node => node.id === currentNode.id)) {
        const neighbors = this.getNeighbors(currentNode.id)
          .filter(node => !visited.has(node.id));

        if (neighbors.length === 0) break;

        let nextNode: RouteNode;
        if (Math.random() < explorationRate) {
          // 探索
          nextNode = neighbors[Math.floor(Math.random() * neighbors.length)];
        } else {
          // 利用
          const state = currentNode.id;
          if (!qTable.has(state)) {
            qTable.set(state, new Map());
          }
          
          const stateActions = qTable.get(state)!;
          let bestAction = neighbors[0];
          let bestValue = stateActions.get(bestAction.id) || 0;

          for (const neighbor of neighbors) {
            const value = stateActions.get(neighbor.id) || 0;
            if (value > bestValue) {
              bestValue = value;
              bestAction = neighbor;
            }
          }
          nextNode = bestAction;
        }

        path.push(nextNode);
        visited.add(nextNode.id);

        // 计算奖励
        const reward = this.calculateReward(currentNode, nextNode, request);
        
        // 更新Q值
        const state = currentNode.id;
        const action = nextNode.id;
        
        if (!qTable.has(state)) {
          qTable.set(state, new Map());
        }
        
        const stateActions = qTable.get(state)!;
        const currentQ = stateActions.get(action) || 0;
        
        const maxNextQ = Math.max(
          ...Array.from(this.getNeighbors(nextNode.id))
            .map(neighbor => stateActions.get(neighbor.id) || 0)
        );

        const newQ = currentQ + learningRate * 
          (reward + discountFactor * maxNextQ - currentQ);
        
        stateActions.set(action, newQ);

        currentNode = nextNode;
      }

      if (destinationNodes.some(node => path.some(p => p.id === node.id))) {
        const route = await this.createRouteFromPath(path, request, algorithm);
        if (route) routes.push(route);
      }
    }

    return routes.slice(0, 10);
  }

  /**
   * 获取节点的相邻节点
   */
  private getNeighbors(nodeId: string): RouteNode[] {
    const node = this.getNode(nodeId);
    if (!node) return [];

    const neighbors: RouteNode[] = [];
    for (const [id, otherNode] of this.nodes) {
      if (id !== nodeId && otherNode.chainId !== node.chainId) {
        // 检查是否可以直接连接
        if (this.canConnect(node, otherNode)) {
          neighbors.push(otherNode);
        }
      }
    }
    return neighbors;
  }

  /**
   * 检查两个节点是否可以连接
   */
  private canConnect(node1: RouteNode, node2: RouteNode): boolean {
    const chain1 = this.chains.get(node1.chainId);
    const chain2 = this.chains.get(node2.chainId);

    if (!chain1 || !chain2) return false;

    // 检查是否有跨链桥连接
    const bridgeExists = chain1.bridgeContracts[node2.chainId] || 
                        chain2.bridgeContracts[node1.chainId];

    return bridgeExists !== undefined && 
           node1.status === RouteStatus.ACTIVE && 
           node2.status === RouteStatus.ACTIVE;
  }

  /**
   * 计算边权重
   */
  private calculateEdgeCost(
    from: RouteNode, 
    to: RouteNode, 
    algorithm: RoutingAlgorithm
  ): number {
    const { weightFactors } = algorithm;
    
    const cost = from.fees.base + to.fees.base + from.fees.gas + to.fees.gas;
    const time = (from.latency + to.latency) / 2;
    const reliability = (from.successRate + to.successRate) / 2;
    const liquidity = Math.min(from.capacity, to.capacity);

    return (
      weightFactors.cost * cost +
      weightFactors.time * time +
      weightFactors.reliability * (1 - reliability) +
      weightFactors.liquidity * (1 / Math.max(liquidity, 1))
    );
  }

  /**
   * A*启发式函数
   */
  private heuristic(
    node: RouteNode, 
    destinations: RouteNode[], 
    algorithm: RoutingAlgorithm
  ): number {
    const minDistance = Math.min(
      ...destinations.map(dest => 
        this.estimateDistance(node, dest)
      )
    );
    
    return minDistance * algorithm.weightFactors.time;
  }

  /**
   * 估算距离
   */
  private estimateDistance(node1: RouteNode, node2: RouteNode): number {
    // 简化的距离估算，实际实现中可以使用更复杂的算法
    return Math.abs(node1.latency - node2.latency) + 
           Math.abs(node1.fees.base - node2.fees.base);
  }

  /**
   * 初始化遗传算法种群
   */
  private async initializePopulation(
    sourceNodes: RouteNode[],
    destinationNodes: RouteNode[],
    size: number,
    request: PaymentRequest
  ): Promise<RouteNode[][]> {
    const population: RouteNode[][] = [];
    
    for (let i = 0; i < size; i++) {
      const route: RouteNode[] = [];
      let currentNode = sourceNodes[Math.floor(Math.random() * sourceNodes.length)];
      route.push(currentNode);

      // 随机生成路径
      for (let hop = 0; hop < this.optimizationParams.maxHops; hop++) {
        const neighbors = this.getNeighbors(currentNode.id);
        if (neighbors.length === 0) break;

        currentNode = neighbors[Math.floor(Math.random() * neighbors.length)];
        route.push(currentNode);

        if (destinationNodes.some(node => node.id === currentNode.id)) {
          break;
        }
      }

      population.push(route);
    }

    return population;
  }

  /**
   * 计算适应度
   */
  private async calculateFitness(path: RouteNode[], algorithm: RoutingAlgorithm): Promise<number> {
    if (path.length < 2) return 0;

    let totalCost = 0;
    let totalTime = 0;
    let totalReliability = 1;

    for (let i = 0; i < path.length - 1; i++) {
      totalCost += this.calculateEdgeCost(path[i], path[i + 1], algorithm);
      totalTime += path[i].latency + path[i + 1].latency;
      totalReliability *= (path[i].successRate + path[i + 1].successRate) / 2;
    }

    const fitness = (
      algorithm.weightFactors.cost * (1 / Math.max(totalCost, 1)) +
      algorithm.weightFactors.time * (1 / Math.max(totalTime, 1)) +
      algorithm.weightFactors.reliability * totalReliability
    );

    return fitness;
  }

  /**
   * 选择操作
   */
  private select(population: RouteNode[][], fitnessScores: number[]): RouteNode[][] {
    const totalFitness = fitnessScores.reduce((sum, score) => sum + score, 0);
    const selected: RouteNode[][] = [];

    for (let i = 0; i < population.length / 2; i++) {
      let random = Math.random() * totalFitness;
      let current = 0;

      for (let j = 0; j < population.length; j++) {
        current += fitnessScores[j];
        if (current >= random) {
          selected.push([...population[j]]);
          break;
        }
      }
    }

    return selected;
  }

  /**
   * 交叉操作
   */
  private crossover(parents: RouteNode[][]): RouteNode[][] {
    const offspring: RouteNode[][] = [];

    for (let i = 0; i < parents.length; i += 2) {
      if (i + 1 >= parents.length) break;

      const parent1 = parents[i];
      const parent2 = parents[i + 1];
      const crossoverPoint = Math.floor(Math.random() * Math.min(parent1.length, parent2.length));

      const child1 = [...parent1.slice(0, crossoverPoint), ...parent2.slice(crossoverPoint)];
      const child2 = [...parent2.slice(0, crossoverPoint), ...parent1.slice(crossoverPoint)];

      offspring.push(child1, child2);
    }

    return offspring;
  }

  /**
   * 变异操作
   */
  private mutate(population: RouteNode[][], mutationRate: number): RouteNode[][] {
    const mutated: RouteNode[][] = [];

    for (const route of population) {
      const newRoute = [...route];
      
      if (Math.random() < mutationRate && newRoute.length > 2) {
        const mutationPoint = Math.floor(Math.random() * (newRoute.length - 1)) + 1;
        const neighbors = this.getNeighbors(newRoute[mutationPoint - 1].id);
        
        if (neighbors.length > 0) {
          newRoute[mutationPoint] = neighbors[Math.floor(Math.random() * neighbors.length)];
        }
      }

      mutated.push(newRoute);
    }

    return mutated;
  }

  /**
   * 计算强化学习奖励
   */
  private calculateReward(from: RouteNode, to: RouteNode, request: PaymentRequest): number {
    const costReward = -this.calculateEdgeCost(from, to, {
      name: 'reward',
      version: '1.0.0',
      parameters: {},
      weightFactors: { cost: 1, time: 0, reliability: 0, liquidity: 0 }
    });

    const reliabilityReward = (from.successRate + to.successRate) / 2;
    const liquidityReward = Math.min(from.capacity, to.capacity) / 1000;

    return costReward + reliabilityReward + liquidityReward;
  }

  /**
   * 重构路径
   */
  private reconstructPath(previous: Map<string, string>, endId: string): RouteNode[] {
    const path: RouteNode[] = [];
    let current = endId;

    while (current) {
      const node = this.getNode(current);
      if (!node) break;
      
      path.unshift(node);
      current = previous.get(current) || '';
    }

    return path;
  }

  /**
   * 从路径创建路由
   */
  private async createRouteFromPath(
    path: RouteNode[], 
    request: PaymentRequest, 
    algorithm: RoutingAlgorithm
  ): Promise<RoutePath | null> {
    if (path.length < 2) return null;

    const totalCost = path.reduce((sum, node, index) => {
      if (index === 0) return sum;
      return sum + this.calculateEdgeCost(path[index - 1], node, algorithm);
    }, 0);

    const estimatedTime = path.reduce((sum, node) => sum + node.latency, 0);
    const successProbability = path.reduce((product, node) => 
      product * node.successRate, 1
    );

    const riskScore = 1 - successProbability;

    return {
      id: this.generateRouteId(),
      sourceChain: request.sourceChain,
      destinationChain: request.destinationChain,
      nodes: path,
      totalCost,
      estimatedTime,
      successProbability,
      riskScore,
      status: RouteStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date()
    };
  }

  /**
   * 排名和过滤路由
   */
  private rankAndFilterRoutes(routes: RoutePath[], request: PaymentRequest): RoutePath[] {
    return routes
      .filter(route => {
        return (
          route.totalCost <= (request.maxFee || this.optimizationParams.maxCost) &&
          route.estimatedTime <= this.optimizationParams.maxTime &&
          route.successProbability >= this.optimizationParams.minSuccessRate &&
          route.riskScore <= this.optimizationParams.riskTolerance
        );
      })
      .sort((a, b) => {
        // 综合评分排序
        const scoreA = this.calculateRouteScore(a);
        const scoreB = this.calculateRouteScore(b);
        return scoreB - scoreA;
      })
      .slice(0, 10); // 返回前10个最优路径
  }

  /**
   * 计算路由评分
   */
  private calculateRouteScore(route: RoutePath): number {
    const costScore = 1 / Math.max(route.totalCost, 1);
    const timeScore = 1 / Math.max(route.estimatedTime, 1);
    const reliabilityScore = route.successProbability;
    const riskScore = 1 - route.riskScore;

    return costScore * 0.3 + timeScore * 0.2 + reliabilityScore * 0.3 + riskScore * 0.2;
  }

  /**
   * 获取链上的节点
   */
  private getNodesByChain(chainId: string): RouteNode[] {
    return Array.from(this.nodes.values())
      .filter(node => node.chainId === chainId);
  }

  /**
   * 获取节点
   */
  private getNode(nodeId: string): RouteNode | undefined {
    return this.nodes.get(nodeId);
  }

  /**
   * 选择随机节点
   */
  private selectRandomNode(nodes: RouteNode[]): RouteNode {
    return nodes[Math.floor(Math.random() * nodes.length)];
  }

  /**
   * 生成路由ID
   */
  private generateRouteId(): string {
    return `route_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}