import EventEmitter from 'eventemitter3';
import { 
  EventData, 
  ContractEvent, 
  EventSubscription, 
  EventCallback,
  EventConfig 
} from './types';
import { 
  createEventSubscriptionError, 
  createError, 
  ERROR_CODES 
} from './errors';

/**
 * 事件管理器
 */
export class EventManager extends EventEmitter {
  private subscriptions: Map<string, EventSubscription> = new Map();
  private eventConfig: EventConfig;
  private isPolling: boolean = false;
  private pollingInterval: NodeJS.Timeout | null = null;
  private eventHistory: EventData[] = [];
  private maxHistorySize: number = 1000;

  constructor(eventConfig?: Partial<EventConfig>) {
    super();
    this.eventConfig = {
      paymentCreated: true,
      paymentExecuted: true,
      paymentCancelled: true,
      paymentCompleted: true,
      depositCompleted: true,
      withdrawCompleted: true,
      contractPaused: true,
      contractUnpaused: true,
      error: true,
      ...eventConfig
    };
  }

  /**
   * 订阅事件
   */
  subscribe(
    eventName: string, 
    callback: EventCallback, 
    filter?: any,
    once: boolean = false
  ): string {
    const subscription: EventSubscription = {
      id: this.generateId(),
      eventName,
      callback: (event: ContractEvent) => {
        try {
          // 应用过滤器
          if (filter && !this.matchesFilter(event, filter)) {
            return;
          }

          const eventData: EventData = {
            type: eventName,
            data: event,
            blockNumber: event.blockNumber,
            timestamp: Date.now(),
            transactionHash: event.transactionHash
          };

          // 添加到历史记录
          this.addToHistory(eventData);

          // 调用回调
          callback(eventData);

          // 如果是一次性订阅，删除订阅
          if (once) {
            this.unsubscribe(subscription.id);
          }
        } catch (error) {
          this.emit('error', createError(
            ERROR_CODES.EVENT_LISTENER_ERROR,
            `事件监听器执行失败: ${error}`,
            { eventName, error }
          ));
        }
      },
      filter,
      once
    };

    this.subscriptions.set(subscription.id, subscription);
    return subscription.id;
  }

  /**
   * 取消订阅
   */
  unsubscribe(subscriptionId: string): boolean {
    const subscription = this.subscriptions.get(subscriptionId);
    if (subscription) {
      this.subscriptions.delete(subscriptionId);
      return true;
    }
    return false;
  }

  /**
   * 取消所有订阅
   */
  unsubscribeAll(): void {
    this.subscriptions.clear();
  }

  /**
   * 订阅一次性事件
   */
  once(eventName: string, callback: EventCallback, filter?: any): string {
    return this.subscribe(eventName, callback, filter, true);
  }

  /**
   * 开始事件轮询
   */
  startPolling(interval: number = 5000): void {
    if (this.isPolling) {
      return;
    }

    this.isPolling = true;
    this.pollingInterval = setInterval(() => {
      this.pollEvents();
    }, interval);
  }

  /**
   * 停止事件轮询
   */
  stopPolling(): void {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }
    this.isPolling = false;
  }

  /**
   * 轮询事件
   */
  private async pollEvents(): Promise<void> {
    try {
      // 这里可以添加实际的事件轮询逻辑
      // 例如从区块链节点获取最新事件
      this.emit('polling', { timestamp: Date.now() });
    } catch (error) {
      this.emit('error', createEventSubscriptionError(`事件轮询失败: ${error}`));
    }
  }

  /**
   * 触发事件
   */
  emitEvent(eventName: string, eventData: ContractEvent): void {
    if (!this.isEventEnabled(eventName)) {
      return;
    }

    const subscription = this.subscriptions.get(eventName);
    if (subscription) {
      subscription.callback(eventData);
    }

    // 触发通用事件
    this.emit('event', { type: eventName, data: eventData });
  }

  /**
   * 检查事件是否启用
   */
  private isEventEnabled(eventName: string): boolean {
    return (this.eventConfig as any)[eventName] !== false;
  }

  /**
   * 启用/禁用事件
   */
  enableEvent(eventName: string): void {
    (this.eventConfig as any)[eventName] = true;
  }

  disableEvent(eventName: string): void {
    (this.eventConfig as any)[eventName] = false;
  }

  /**
   * 获取订阅列表
   */
  getSubscriptions(): EventSubscription[] {
    return Array.from(this.subscriptions.values());
  }

  /**
   * 获取订阅统计
   */
  getSubscriptionStats(): {
    total: number;
    byEvent: { [eventName: string]: number };
  } {
    const stats = {
      total: this.subscriptions.size,
      byEvent: {} as { [eventName: string]: number }
    };

    this.subscriptions.forEach(subscription => {
      stats.byEvent[subscription.eventName] = 
        (stats.byEvent[subscription.eventName] || 0) + 1;
    });

    return stats;
  }

  /**
   * 获取事件历史
   */
  getEventHistory(limit?: number): EventData[] {
    const history = this.eventHistory;
    return limit ? history.slice(-limit) : history;
  }

  /**
   * 清空事件历史
   */
  clearHistory(): void {
    this.eventHistory = [];
  }

  /**
   * 添加到历史记录
   */
  private addToHistory(eventData: EventData): void {
    this.eventHistory.push(eventData);
    
    // 限制历史记录大小
    if (this.eventHistory.length > this.maxHistorySize) {
      this.eventHistory = this.eventHistory.slice(-this.maxHistorySize);
    }
  }

  /**
   * 检查事件是否匹配过滤器
   */
  private matchesFilter(event: ContractEvent, filter: any): boolean {
    if (!filter) return true;

    // 简单的过滤器匹配逻辑
    for (const [key, value] of Object.entries(filter)) {
      const eventValue = (event as any)[key];
      if (eventValue !== value) {
        return false;
      }
    }

    return true;
  }

  /**
   * 生成唯一ID
   */
  private generateId(): string {
    return `event_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 更新事件配置
   */
  updateConfig(config: Partial<EventConfig>): void {
    this.eventConfig = { ...this.eventConfig, ...config };
  }

  /**
   * 获取当前配置
   */
  getConfig(): EventConfig {
    return { ...this.eventConfig };
  }

  /**
   * 销毁事件管理器
   */
  destroy(): void {
    this.stopPolling();
    this.unsubscribeAll();
    this.removeAllListeners();
    this.clearHistory();
  }
}

/**
 * 合约事件监听器
 */
export class ContractEventListener extends EventManager {
  private contractAddress: string;
  private fromBlock: number = 0;
  private webSocketConnection: any = null;

  constructor(contractAddress: string, eventConfig?: Partial<EventConfig>) {
    super(eventConfig);
    this.contractAddress = contractAddress;
  }

  /**
   * 监听合约事件
   */
  async listenToContractEvents(
    api: any,
    fromBlock?: number
  ): Promise<void> {
    try {
      const startBlock = fromBlock || this.fromBlock;

      // 这里应该实现实际的事件监听逻辑
      // 例如使用 Polkadot API 的 query 方法

      this.emit('listening', {
        contractAddress: this.contractAddress,
        fromBlock: startBlock
      });

    } catch (error) {
      throw createEventSubscriptionError(`合约事件监听失败: ${error}`);
    }
  }

  /**
   * 监听特定事件
   */
  async listenToSpecificEvent(
    api: any,
    eventName: string,
    callback: EventCallback,
    fromBlock?: number
  ): Promise<string> {
    try {
      const subscriptionId = this.subscribe(eventName, callback);

      // 启动监听
      await this.listenToContractEvents(api, fromBlock);

      return subscriptionId;
    } catch (error) {
      throw createEventSubscriptionError(`特定事件监听失败: ${error}`);
    }
  }

  /**
   * 设置起始区块
   */
  setFromBlock(blockNumber: number): void {
    this.fromBlock = blockNumber;
  }

  /**
   * 获取起始区块
   */
  getFromBlock(): number {
    return this.fromBlock;
  }

  /**
   * WebSocket 事件监听
   */
  async startWebSocketListening(
    wsUrl: string,
    events: string[] = []
  ): Promise<void> {
    try {
      // 这里应该实现 WebSocket 连接和事件监听
      // 简化实现

      this.emit('websocketStarted', {
        url: wsUrl,
        contractAddress: this.contractAddress,
        events
      });

    } catch (error) {
      throw createEventSubscriptionError(`WebSocket 事件监听失败: ${error}`);
    }
  }

  /**
   * 停止 WebSocket 监听
   */
  stopWebSocketListening(): void {
    if (this.webSocketConnection) {
      this.webSocketConnection.close();
      this.webSocketConnection = null;
    }

    this.emit('websocketStopped');
  }

  /**
   * 获取监听状态
   */
  getListeningStatus(): {
    isListening: boolean;
    isWebSocketConnected: boolean;
    fromBlock: number;
    contractAddress: string;
  } {
    return {
      isListening: this.isPolling,
      isWebSocketConnected: this.webSocketConnection !== null,
      fromBlock: this.fromBlock,
      contractAddress: this.contractAddress
    };
  }
}

/**
 * 事件过滤器
 */
export class EventFilter {
  /**
   * 创建区块范围过滤器
   */
  static blockRange(fromBlock: number, toBlock: number): any {
    return {
      blockRange: { fromBlock, toBlock }
    };
  }

  /**
   * 创建地址过滤器
   */
  static address(address: string): any {
    return { address };
  }

  /**
   * 创建主题过滤器
   */
  static topics(topics: string[]): any {
    return { topics };
  }

  /**
   * 创建复合过滤器
   */
  static combine(...filters: any[]): any {
    return filters.reduce((combined, filter) => ({
      ...combined,
      ...filter
    }), {});
  }
}

// 导出默认实例
export const defaultEventManager = new EventManager();