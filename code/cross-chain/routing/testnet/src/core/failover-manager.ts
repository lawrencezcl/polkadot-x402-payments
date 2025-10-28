/**
 * 路由故障转移机制
 */
import { RoutePath, RouteNode, FailoverConfig, RouteEvent } from '../types';
import { routingConfig } from '../config';
import { EventEmitter } from 'events';

interface HealthCheck {
  nodeId: string;
  lastCheck: number;
  status: 'healthy' | 'unhealthy' | 'unknown';
  consecutiveFailures: number;
  consecutiveSuccesses: number;
  responseTime: number;
  error?: string;
}

interface FailoverState {
  primaryPath: string | null;
  activePath: string | null;
  backupPaths: string[];
  currentAttempt: number;
  lastFailover: number;
  isFailoverActive: boolean;
}

export class FailoverManager extends EventEmitter {
  private config: FailoverConfig;
  private healthChecks: Map<string, HealthCheck> = new Map();
  private failoverState: FailoverState;
  private healthCheckInterval: NodeJS.Timeout | null = null;
  private paths: Map<string, RoutePath> = new Map();

  constructor(config?: FailoverConfig) {
    super();
    this.config = config || routingConfig.failover;
    this.failoverState = {
      primaryPath: this.config.primaryPath,
      activePath: null,
      backupPaths: [...this.config.backupPaths],
      currentAttempt: 0,
      lastFailover: 0,
      isFailoverActive: false
    };
    
    this.startHealthChecks();
  }

  /**
   * 开始健康检查
   */
  private startHealthChecks(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
    }

    this.healthCheckInterval = setInterval(() => {
      this.performHealthChecks();
    }, this.config.healthCheckInterval);
  }

  /**
   * 执行健康检查
   */
  private async performHealthChecks(): Promise<void> {
    const allNodes = this.getAllNodes();
    
    for (const node of allNodes) {
      await this.checkNodeHealth(node);
    }

    this.evaluateFailoverConditions();
  }

  /**
   * 检查单个节点健康状态
   */
  private async checkNodeHealth(node: RouteNode): Promise<void> {
    const healthCheck = this.healthChecks.get(node.id) || {
      nodeId: node.id,
      lastCheck: 0,
      status: 'unknown',
      consecutiveFailures: 0,
      consecutiveSuccesses: 0,
      responseTime: 0
    };

    try {
      const startTime = Date.now();
      const isHealthy = await this.pingNode(node);
      const responseTime = Date.now() - startTime;

      healthCheck.lastCheck = Date.now();
      healthCheck.responseTime = responseTime;

      if (isHealthy) {
        healthCheck.consecutiveSuccesses++;
        healthCheck.consecutiveFailures = 0;
        healthCheck.status = 'healthy';
      } else {
        healthCheck.consecutiveFailures++;
        healthCheck.consecutiveSuccesses = 0;
        healthCheck.status = 'unhealthy';
      }

      this.healthChecks.set(node.id, healthCheck);
      
      // 更新节点状态
      this.updateNodeStatus(node, isHealthy);

    } catch (error) {
      healthCheck.consecutiveFailures++;
      healthCheck.consecutiveSuccesses = 0;
      healthCheck.status = 'unhealthy';
      healthCheck.error = error instanceof Error ? error.message : 'Unknown error';
      this.healthChecks.set(node.id, healthCheck);
    }
  }

  /**
   * Ping节点检查连通性
   */
  private async pingNode(node: RouteNode): Promise<boolean> {
    try {
      // 简化的健康检查 - 实际实现中应该进行真实的网络检查
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10秒超时

      const response = await fetch(node.endpoint, {
        method: 'HEAD',
        signal: controller.signal
      });

      clearTimeout(timeoutId);
      return response.ok;
    } catch (error) {
      return false;
    }
  }

  /**
   * 更新节点状态
   */
  private updateNodeStatus(node: RouteNode, isHealthy: boolean): void {
    const healthCheck = this.healthChecks.get(node.id);
    if (!healthCheck) return;

    const wasHealthy = node.status === 'online';
    const nowHealthy = isHealthy && healthCheck.consecutiveSuccesses >= this.config.recoveryThreshold;

    if (wasHealthy !== nowHealthy) {
      node.status = nowHealthy ? 'online' : 'offline';
      node.health = nowHealthy ? Math.min(100, node.health + 10) : Math.max(0, node.health - 20);
      node.lastUpdate = Date.now();

      // 触发事件
      this.emit('nodeStatusChanged', {
        nodeId: node.id,
        status: node.status,
        health: node.health
      });
    }
  }

  /**
   * 评估故障转移条件
   */
  private evaluateFailoverConditions(): void {
    if (!this.config.enabled) return;

    const primaryPath = this.failoverState.primaryPath ? 
      this.paths.get(this.failoverState.primaryPath) : null;

    if (!primaryPath) return;

    // 检查主路径是否健康
    const isPrimaryHealthy = this.isPathHealthy(primaryPath);

    if (!isPrimaryHealthy && !this.failoverState.isFailoverActive) {
      this.initiateFailover();
    } else if (isPrimaryHealthy && this.failoverState.isFailoverActive) {
      this.recoverFromFailover();
    }
  }

  /**
   * 检查路径是否健康
   */
  private isPathHealthy(path: RoutePath): boolean {
    const healthyNodes = path.nodes.filter(node => {
      const healthCheck = this.healthChecks.get(node.id);
      return healthCheck?.status === 'healthy';
    });

    const healthRatio = healthyNodes.length / path.nodes.length;
    return healthRatio >= 0.8; // 80%的节点必须健康
  }

  /**
   * 启动故障转移
   */
  private initiateFailover(): void {
    console.log('启动故障转移...');
    
    this.failoverState.isFailoverActive = true;
    this.failoverState.currentAttempt = 0;
    this.failoverState.lastFailover = Date.now();

    // 选择最佳备份路径
    const backupPath = this.selectBestBackupPath();
    
    if (backupPath) {
      this.failoverState.activePath = backupPath.id;
      
      this.emit('failoverInitiated', {
        primaryPath: this.failoverState.primaryPath,
        backupPath: backupPath.id,
        timestamp: Date.now()
      });

      this.logFailoverEvent('failover-initiated', backupPath.id);
    } else {
      this.emit('failoverFailed', {
        reason: 'No healthy backup paths available',
        timestamp: Date.now()
      });
    }
  }

  /**
   * 从故障转移中恢复
   */
  private recoverFromFailover(): void {
    console.log('从故障转移中恢复...');
    
    this.failoverState.isFailoverActive = false;
    this.failoverState.activePath = null;
    this.failoverState.currentAttempt = 0;

    this.emit('failoverRecovered', {
      primaryPath: this.failoverState.primaryPath,
      timestamp: Date.now()
    });

    this.logFailoverEvent('failover-recovered', this.failoverState.primaryPath);
  }

  /**
   * 选择最佳备份路径
   */
  private selectBestBackupPath(): RoutePath | null {
    const backupPaths = this.failoverState.backupPaths
      .map(pathId => this.paths.get(pathId))
      .filter(path => path && this.isPathHealthy(path!))
      .sort((a, b) => {
        // 按可靠性、延迟、成本排序
        const scoreA = a!.reliability - (a!.totalLatency / 100000) - a!.totalCost;
        const scoreB = b!.reliability - (b!.totalLatency / 100000) - b!.totalCost;
        return scoreB - scoreA;
      });

    return backupPaths[0] || null;
  }

  /**
   * 重试失败的路径
   */
  public async retryFailedPath(pathId: string): Promise<boolean> {
    const path = this.paths.get(pathId);
    if (!path) return false;

    this.failoverState.currentAttempt++;
    
    if (this.failoverState.currentAttempt >= this.config.retryAttempts) {
      this.emit('retryExhausted', {
        pathId,
        attempts: this.failoverState.currentAttempt,
        timestamp: Date.now()
      });
      return false;
    }

    // 等待后重试
    await new Promise(resolve => setTimeout(resolve, this.config.timeout));

    const isHealthy = this.isPathHealthy(path);
    
    if (isHealthy) {
      this.failoverState.currentAttempt = 0;
      return true;
    }

    return false;
  }

  /**
   * 添加路径到管理系统
   */
  public addPath(path: RoutePath): void {
    this.paths.set(path.id, path);
    
    // 如果是主路径，更新状态
    if (path.id === this.failoverState.primaryPath) {
      this.evaluateFailoverConditions();
    }
  }

  /**
   * 移除路径
   */
  public removePath(pathId: string): void {
    this.paths.delete(pathId);
    
    // 如果移除的是当前活动路径，启动新的故障转移
    if (this.failoverState.activePath === pathId) {
      this.failoverState.activePath = null;
      this.evaluateFailoverConditions();
    }
  }

  /**
   * 设置主路径
   */
  public setPrimaryPath(pathId: string): void {
    this.failoverState.primaryPath = pathId;
    this.evaluateFailoverConditions();
  }

  /**
   * 添加备份路径
   */
  public addBackupPath(pathId: string): void {
    if (!this.failoverState.backupPaths.includes(pathId)) {
      this.failoverState.backupPaths.push(pathId);
    }
  }

  /**
   * 移除备份路径
   */
  public removeBackupPath(pathId: string): void {
    const index = this.failoverState.backupPaths.indexOf(pathId);
    if (index > -1) {
      this.failoverState.backupPaths.splice(index, 1);
    }
  }

  /**
   * 获取当前活动路径
   */
  public getActivePath(): RoutePath | null {
    const activePathId = this.failoverState.isFailoverActive ? 
      this.failoverState.activePath : 
      this.failoverState.primaryPath;
    
    return activePathId ? this.paths.get(activePathId) || null : null;
  }

  /**
   * 获取故障转移状态
   */
  public getFailoverState(): FailoverState {
    return { ...this.failoverState };
  }

  /**
   * 获取所有节点
   */
  private getAllNodes(): RouteNode[] {
    const nodes: RouteNode[] = [];
    for (const path of this.paths.values()) {
      nodes.push(...path.nodes);
    }
    return nodes;
  }

  /**
   * 记录故障转移事件
   */
  private logFailoverEvent(type: string, pathId: string | null): void {
    const event: RouteEvent = {
      id: `event_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      type: type as any,
      timestamp: Date.now(),
      routeId: pathId || undefined,
      data: {
        failoverState: this.failoverState
      },
      severity: type.includes('recovered') ? 'info' : 'warning'
    };

    this.emit('failoverEvent', event);
  }

  /**
   * 停止健康检查
   */
  public stop(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
    }
  }

  /**
   * 手动触发故障转移
   */
  public manualFailover(): void {
    this.initiateFailover();
  }

  /**
   * 手动恢复
   */
  public manualRecovery(): void {
    this.recoverFromFailover();
  }
}