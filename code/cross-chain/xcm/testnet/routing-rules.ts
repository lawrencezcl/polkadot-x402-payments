/**
 * 跨链消息路由规则配置
 * 测试网间XCM消息路由规则和策略
 */

import { XCMArchitecture, ChannelConfig, NetworkConfig } from './architecture';
import { XCMMessage, XCMMessageType } from './message-format';

// 路由策略类型
export enum RoutingStrategy {
  SHORTEST_PATH = 'shortest_path',
  LOWEST_COST = 'lowest_cost',
  FASTEST = 'fastest',
  LOAD_BALANCED = 'load_balanced',
  PRIORITY_BASED = 'priority_based',
  CUSTOM = 'custom'
}

// 路由规则
export interface RoutingRule {
  id: string;
  name: string;
  source: string;
  destination: string;
  strategy: RoutingStrategy;
  priority: number;
  conditions: {
    messageType?: XCMMessageType;
    assetId?: string;
    amount?: {
      min?: string;
      max?: string;
    };
    timeWindow?: {
      start: number;
      end: number;
    };
    custom?: Record<string, any>;
  };
  constraints: {
    maxLatency?: number;
    maxCost?: string;
    requiredChannels?: string[];
    blockedChannels?: string[];
    maxHops?: number;
  };
  fallback?: {
    enabled: boolean;
    strategies: RoutingStrategy[];
    maxFallbackAttempts: number;
  };
}

// 路由路径
export interface RoutingPath {
  path: string[];
  totalLatency: number;
  totalCost: string;
  channels: string[];
  estimatedTime: number;
  reliability: number;
  score: number;
}

// 路由决策
export interface RoutingDecision {
  messageId: string;
  source: string;
  destination: string;
  selectedPath: RoutingPath;
  alternativePaths: RoutingPath[];
  decisionTime: number;
  strategy: RoutingStrategy;
  reasoning: string;
}

// 路由性能指标
export interface RoutingMetrics {
  totalRoutes: number;
  successfulRoutes: number;
  failedRoutes: number;
  averageLatency: number;
  averageCost: string;
  channelUtilization: Record<string, number>;
  strategyUsage: Record<RoutingStrategy, number>;
  topRoutes: Array<{
    path: string[];
    usage: number;
  }>;
}

// 默认路由规则
export const DEFAULT_ROUTING_RULES: RoutingRule[] = [
  {
    id: 'westend-rococo-direct',
    name: 'Westend-Rococo直接路由',
    source: 'westend',
    destination: 'rococo',
    strategy: RoutingStrategy.SHORTEST_PATH,
    priority: 1,
    conditions: {
      messageType: XCMMessageType.TRANSFER
    },
    constraints: {
      maxLatency: 5000,
      maxHops: 2
    },
    fallback: {
      enabled: true,
      strategies: [RoutingStrategy.FASTEST, RoutingStrategy.LOWEST_COST],
      maxFallbackAttempts: 2
    }
  },
  {
    id: 'westend-asset-hub-direct',
    name: 'Westend-AssetHub直接路由',
    source: 'westend',
    destination: 'asset-hub-westend',
    strategy: RoutingStrategy.FASTEST,
    priority: 2,
    conditions: {
      messageType: XCMMessageType.TRANSFER
    },
    constraints: {
      maxLatency: 3000,
      maxCost: '1000000'
    },
    fallback: {
      enabled: true,
      strategies: [RoutingStrategy.LOWEST_COST, RoutingStrategy.PRIORITY_BASED],
      maxFallbackAttempts: 2
    }
  },
  {
    id: 'rococo-asset-hub-direct',
    name: 'Rococo-AssetHub直接路由',
    source: 'rococo',
    destination: 'asset-hub-rococo',
    strategy: RoutingStrategy.FASTEST,
    priority: 2,
    conditions: {
      messageType: XCMMessageType.TRANSFER
    },
    constraints: {
      maxLatency: 3000,
      maxCost: '1000000'
    },
    fallback: {
      enabled: true,
      strategies: [RoutingStrategy.LOWEST_COST, RoutingStrategy.PRIORITY_BASED],
      maxFallbackAttempts: 2
    }
  },
  {
    id: 'cross-asset-hub',
    name: '跨AssetHub路由',
    source: 'asset-hub-westend',
    destination: 'asset-hub-rococo',
    strategy: RoutingStrategy.LOAD_BALANCED,
    priority: 3,
    conditions: {
      messageType: XCMMessageType.TRANSFER
    },
    constraints: {
      maxLatency: 10000,
      maxCost: '5000000',
      maxHops: 3
    },
    fallback: {
      enabled: true,
      strategies: [RoutingStrategy.SHORTEST_PATH, RoutingStrategy.FASTEST],
      maxFallbackAttempts: 3
    }
  },
  {
    id: 'teleport-priority',
    name: '远程转账优先级路由',
    source: '*',
    destination: '*',
    strategy: RoutingStrategy.PRIORITY_BASED,
    priority: 1,
    conditions: {
      messageType: XCMMessageType.TELEPORT
    },
    constraints: {
      maxLatency: 8000,
      maxHops: 2
    },
    fallback: {
      enabled: true,
      strategies: [RoutingStrategy.FASTEST, RoutingStrategy.LOWEST_COST],
      maxFallbackAttempts: 2
    }
  }
];

// 路由管理器
export class XCMRoutingManager {
  private architecture: XCMArchitecture;
  private routingRules: Map<string, RoutingRule>;
  private metrics: RoutingMetrics;
  private activeRoutes: Map<string, RoutingPath>;

  constructor() {
    this.architecture = new XCMArchitecture();
    this.routingRules = new Map(DEFAULT_ROUTING_RULES.map(rule => [rule.id, rule]));
    this.metrics = this.initializeMetrics();
    this.activeRoutes = new Map();
  }

  /**
   * 路由消息
   */
  async routeMessage(message: XCMMessage): Promise<RoutingDecision> {
    const startTime = Date.now();
    
    try {
      // 1. 查找匹配的路由规则
      const matchingRules = this.findMatchingRules(message);
      
      if (matchingRules.length === 0) {
        throw new Error('没有找到匹配的路由规则');
      }

      // 2. 按优先级排序
      matchingRules.sort((a, b) => a.priority - b.priority);

      // 3. 生成路由路径
      const paths = await this.generateRoutingPaths(message, matchingRules[0]);
      
      if (paths.length === 0) {
        throw new Error('无法生成路由路径');
      }

      // 4. 选择最佳路径
      const selectedPath = this.selectBestPath(paths, matchingRules[0].strategy);

      // 5. 更新指标
      this.updateMetrics(message, selectedPath, true);

      const decision: RoutingDecision = {
        messageId: message.metadata?.id || '',
        source: message.metadata?.source || '',
        destination: message.metadata?.destination || '',
        selectedPath,
        alternativePaths: paths.filter(p => p !== selectedPath),
        decisionTime: Date.now() - startTime,
        strategy: matchingRules[0].strategy,
        reasoning: this.generateReasoning(selectedPath, matchingRules[0])
      };

      return decision;

    } catch (error) {
      // 更新失败指标
      this.updateMetrics(message, null, false);
      throw error;
    }
  }

  /**
   * 查找匹配的路由规则
   */
  private findMatchingRules(message: XCMMessage): RoutingRule[] {
    const rules = Array.from(this.routingRules.values());
    const source = message.metadata?.source || '';
    const destination = message.metadata?.destination || '';

    return rules.filter(rule => {
      // 检查源和目标网络
      if (rule.source !== '*' && rule.source !== source) {
        return false;
      }
      if (rule.destination !== '*' && rule.destination !== destination) {
        return false;
      }

      // 检查消息类型
      if (rule.conditions.messageType && rule.conditions.messageType !== message.type) {
        return false;
      }

      // 检查时间窗口
      if (rule.conditions.timeWindow) {
        const now = Date.now();
        if (now < rule.conditions.timeWindow.start || now > rule.conditions.timeWindow.end) {
          return false;
        }
      }

      return true;
    });
  }

  /**
   * 生成路由路径
   */
  private async generateRoutingPaths(message: XCMMessage, rule: RoutingRule): Promise<RoutingPath[]> {
    const paths: RoutingPath[] = [];
    const source = message.metadata?.source || '';
    const destination = message.metadata?.destination || '';

    // 1. 直接路径
    const directPath = await this.buildDirectPath(source, destination, rule);
    if (directPath) {
      paths.push(directPath);
    }

    // 2. 通过中继链的路径
    const relayPath = await this.buildRelayPath(source, destination, rule);
    if (relayPath) {
      paths.push(relayPath);
    }

    // 3. 多跳路径（如果允许）
    if (!rule.constraints.maxHops || rule.constraints.maxHops > 2) {
      const multiHopPath = await this.buildMultiHopPath(source, destination, rule);
      if (multiHopPath) {
        paths.push(multiHopPath);
      }
    }

    return paths;
  }

  /**
   * 构建直接路径
   */
  private async buildDirectPath(source: string, destination: string, rule: RoutingRule): Promise<RoutingPath | null> {
    const route = this.architecture.getRoute(source, destination);
    
    if (route.length === 2) {
      const channels = this.findChannelsBetween(source, destination);
      const channel = channels.find(ch => !rule.constraints.blockedChannels?.includes(ch.id));
      
      if (channel) {
        return {
          path: route,
          totalLatency: 1000,
          totalCost: '1000000',
          channels: [channel.id],
          estimatedTime: 2000,
          reliability: 0.95,
          score: this.calculatePathScore(channel, rule)
        };
      }
    }

    return null;
  }

  /**
   * 构建通过中继链的路径
   */
  private async buildRelayPath(source: string, destination: string, rule: RoutingRule): Promise<RoutingPath | null> {
    const sourceNetwork = this.architecture.getNetwork(source);
    const destNetwork = this.architecture.getNetwork(destination);

    if (!sourceNetwork || !destNetwork) {
      return null;
    }

    const relayChain = sourceNetwork.relayChain;
    const route = [source, relayChain, destination];

    const channels = this.findChannelsBetween(source, relayChain)
      .concat(this.findChannelsBetween(relayChain, destination));

    const validChannels = channels.filter(ch => !rule.constraints.blockedChannels?.includes(ch.id));

    if (validChannels.length === 2) {
      return {
        path: route,
        totalLatency: 2000,
        totalCost: '2000000',
        channels: validChannels.map(ch => ch.id),
        estimatedTime: 4000,
        reliability: 0.90,
        score: this.calculateMultiChannelScore(validChannels, rule)
      };
    }

    return null;
  }

  /**
   * 构建多跳路径
   */
  private async buildMultiHopPath(source: string, destination: string, rule: RoutingRule): Promise<RoutingPath | null> {
    // 简化的多跳路径构建
    // 实际实现中需要更复杂的图算法
    return null;
  }

  /**
   * 选择最佳路径
   */
  private selectBestPath(paths: RoutingPath[], strategy: RoutingStrategy): RoutingPath {
    switch (strategy) {
      case RoutingStrategy.SHORTEST_PATH:
        return paths.sort((a, b) => a.path.length - b.path.length)[0];
      
      case RoutingStrategy.LOWEST_COST:
        return paths.sort((a, b) => 
          BigInt(a.totalCost) - BigInt(b.totalCost)
        )[0];
      
      case RoutingStrategy.FASTEST:
        return paths.sort((a, b) => a.totalLatency - b.totalLatency)[0];
      
      case RoutingStrategy.LOAD_BALANCED:
        return paths.sort((a, b) => b.reliability - a.reliability)[0];
      
      case RoutingStrategy.PRIORITY_BASED:
        return paths.sort((a, b) => b.score - a.score)[0];
      
      default:
        return paths[0];
    }
  }

  /**
   * 计算路径得分
   */
  private calculatePathScore(channel: ChannelConfig, rule: RoutingRule): number {
    let score = 0;

    // 通道优先级
    score += channel.priority * 10;

    // 延迟得分
    const latencyScore = Math.max(0, 1000 - channel.timeout);
    score += latencyScore / 100;

    // 可靠性得分
    score += 50; // 假设可靠性为50%

    // 约束检查
    if (rule.constraints.maxLatency && channel.timeout > rule.constraints.maxLatency) {
      score *= 0.5;
    }

    return score;
  }

  /**
   * 计算多通道得分
   */
  private calculateMultiChannelScore(channels: ChannelConfig[], rule: RoutingRule): number {
    return channels.reduce((total, channel) => {
      return total + this.calculatePathScore(channel, rule);
    }, 0) / channels.length;
  }

  /**
   * 查找通道
   */
  private findChannelsBetween(source: string, destination: string): ChannelConfig[] {
    return this.architecture.getAllChannels().filter(channel =>
      (channel.source === source && channel.destination === destination) ||
      (channel.source === destination && channel.destination === source)
    );
  }

  /**
   * 生成决策推理
   */
  private generateReasoning(path: RoutingPath, rule: RoutingRule): string {
    return `使用${rule.strategy}策略选择路径 ${path.path.join(' -> ')}，` +
           `总延迟 ${path.totalLatency}ms，成本 ${path.totalCost}，` +
           `可靠性 ${(path.reliability * 100).toFixed(1)}%`;
  }

  /**
   * 更新指标
   */
  private updateMetrics(message: XCMMessage, path: RoutingPath | null, success: boolean): void {
    this.metrics.totalRoutes++;

    if (success && path) {
      this.metrics.successfulRoutes++;
      
      // 更新通道利用率
      path.channels.forEach(channelId => {
        this.metrics.channelUtilization[channelId] = 
          (this.metrics.channelUtilization[channelId] || 0) + 1;
      });

      // 更新策略使用统计
      const rule = this.findMatchingRules(message)[0];
      if (rule) {
        this.metrics.strategyUsage[rule.strategy] = 
          (this.metrics.strategyUsage[rule.strategy] || 0) + 1;
      }
    } else {
      this.metrics.failedRoutes++;
    }
  }

  /**
   * 初始化指标
   */
  private initializeMetrics(): RoutingMetrics {
    return {
      totalRoutes: 0,
      successfulRoutes: 0,
      failedRoutes: 0,
      averageLatency: 0,
      averageCost: '0',
      channelUtilization: {},
      strategyUsage: {} as Record<RoutingStrategy, number>,
      topRoutes: []
    };
  }

  /**
   * 添加路由规则
   */
  addRoutingRule(rule: RoutingRule): void {
    this.routingRules.set(rule.id, rule);
  }

  /**
   * 删除路由规则
   */
  removeRoutingRule(ruleId: string): boolean {
    return this.routingRules.delete(ruleId);
  }

  /**
   * 获取路由规则
   */
  getRoutingRule(ruleId: string): RoutingRule | undefined {
    return this.routingRules.get(ruleId);
  }

  /**
   * 获取所有路由规则
   */
  getAllRoutingRules(): RoutingRule[] {
    return Array.from(this.routingRules.values());
  }

  /**
   * 获取路由指标
   */
  getMetrics(): RoutingMetrics {
    return { ...this.metrics };
  }

  /**
   * 重置指标
   */
  resetMetrics(): void {
    this.metrics = this.initializeMetrics();
  }
}

export default XCMRoutingManager;