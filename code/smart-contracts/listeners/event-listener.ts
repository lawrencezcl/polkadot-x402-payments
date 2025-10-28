import { ApiPromise, WsProvider } from '@polkadot/api';
import { ContractPromise } from '@polkadot/api-contract';
import EventEmitter from 'eventemitter3';
import { v4 as uuidv4 } from 'uuid';

export interface EventFilter {
  type?: string;
  account?: string;
  blockRange?: {
    from: number;
    to: number;
  };
  timestampRange?: {
    from: number;
    to: number;
  };
}

export interface EventSubscription {
  id: string;
  filter: EventFilter;
  callback: (event: ContractEvent) => void;
  createdAt: number;
  isActive: boolean;
}

export interface ContractEvent {
  id: string;
  type: string;
  data: any;
  blockNumber: number;
  timestamp: number;
  transactionHash: string;
  account?: string;
  rawEvent: any;
}

export interface EventStatistics {
  totalEvents: number;
  eventsByType: { [key: string]: number };
  eventsByAccount: { [key: string]: number };
  timeRange: {
    from: number;
    to: number;
  };
}

export class ContractEventListener extends EventEmitter {
  private api: ApiPromise | null = null;
  private contract: ContractPromise | null = null;
  private subscriptions: Map<string, EventSubscription> = new Map();
  private eventQueue: ContractEvent[] = [];
  private isListening: boolean = false;
  private lastProcessedBlock: number = 0;
  private maxQueueSize: number = 1000;
  private processingInterval: NodeJS.Timeout | null = null;

  constructor() {
    super();
  }

  /**
   * 连接到区块链网络
   */
  async connect(rpcUrl: string, contractAddress: string, abi: any): Promise<void> {
    try {
      const provider = new WsProvider(rpcUrl);
      this.api = await ApiPromise.create({ provider });
      this.contract = new ContractPromise(this.api, abi, contractAddress);
      
      this.emit('connected', { rpcUrl, contractAddress });
    } catch (error) {
      this.emit('error', { type: 'connection', error });
      throw new Error(`连接失败: ${error}`);
    }
  }

  /**
   * 开始监听事件
   */
  startListening(): void {
    if (!this.api || !this.contract) {
      throw new Error('未连接到网络或合约');
    }

    if (this.isListening) {
      return;
    }

    this.isListening = true;
    
    // 订阅新区块
    this.api.rpc.chain.subscribeNewHeads((header) => {
      this.handleNewBlock(header.number.toNumber());
    });

    // 启动事件处理循环
    this.startEventProcessing();

    this.emit('listeningStarted');
  }

  /**
   * 停止监听事件
   */
  stopListening(): void {
    this.isListening = false;
    
    if (this.processingInterval) {
      clearInterval(this.processingInterval);
      this.processingInterval = null;
    }

    this.emit('listeningStopped');
  }

  /**
   * 订阅特定事件
   */
  subscribe(filter: EventFilter, callback: (event: ContractEvent) => void): string {
    const subscriptionId = uuidv4();
    
    const subscription: EventSubscription = {
      id: subscriptionId,
      filter,
      callback,
      createdAt: Date.now(),
      isActive: true
    };

    this.subscriptions.set(subscriptionId, subscription);
    
    this.emit('subscriptionCreated', { subscriptionId, filter });
    
    return subscriptionId;
  }

  /**
   * 取消订阅
   */
  unsubscribe(subscriptionId: string): boolean {
    const subscription = this.subscriptions.get(subscriptionId);
    
    if (subscription) {
      subscription.isActive = false;
      this.subscriptions.delete(subscriptionId);
      
      this.emit('subscriptionRemoved', { subscriptionId });
      return true;
    }

    return false;
  }

  /**
   * 取消所有订阅
   */
  unsubscribeAll(): void {
    this.subscriptions.clear();
    this.emit('allSubscriptionsRemoved');
  }

  /**
   * 获取活跃订阅数量
   */
  getActiveSubscriptionsCount(): number {
    return Array.from(this.subscriptions.values())
      .filter(sub => sub.isActive).length;
  }

  /**
   * 处理新区块
   */
  private async handleNewBlock(blockNumber: number): Promise<void> {
    try {
      // 获取区块中的所有事件
      const events = await this.getBlockEvents(blockNumber);
      
      for (const event of events) {
        this.processEvent(event);
      }

      this.lastProcessedBlock = blockNumber;
      
      this.emit('blockProcessed', { blockNumber, eventsCount: events.length });

    } catch (error) {
      this.emit('error', { type: 'block_processing', error, blockNumber });
    }
  }

  /**
   * 获取区块中的事件
   */
  private async getBlockEvents(blockNumber: number): Promise<ContractEvent[]> {
    if (!this.api || !this.contract) {
      return [];
    }

    try {
      const blockHash = await this.api.rpc.chain.getBlockHash(blockNumber);
      const events = await this.api.query.system.events.at(blockHash);
      
      const contractEvents: ContractEvent[] = [];

      for (const eventRecord of events) {
        const { event, phase } = eventRecord;
        
        // 检查是否是合约事件
        if (this.isContractEvent(event)) {
          const contractEvent = this.parseContractEvent(event, blockNumber, phase);
          if (contractEvent) {
            contractEvents.push(contractEvent);
          }
        }
      }

      return contractEvents;

    } catch (error) {
      this.emit('error', { type: 'event_parsing', error, blockNumber });
      return [];
    }
  }

  /**
   * 检查是否是合约事件
   */
  private isContractEvent(event: any): boolean {
    // 这里可以根据具体的事件类型来判断
    // 例如：检查事件方法名或主题
    const eventMethod = event.method.toString();
    return eventMethod.includes('Payment') || 
           eventMethod.includes('Balance') ||
           eventMethod.includes('Subscription');
  }

  /**
   * 解析合约事件
   */
  private parseContractEvent(event: any, blockNumber: number, phase: any): ContractEvent | null {
    try {
      const eventType = event.method.toString();
      const timestamp = Date.now(); // 实际实现中应该从区块时间戳获取
      
      const contractEvent: ContractEvent = {
        id: uuidv4(),
        type: eventType,
        data: event.data.toJSON(),
        blockNumber,
        timestamp,
        transactionHash: eventRecordToTxHash(phase),
        rawEvent: event
      };

      return contractEvent;

    } catch (error) {
      this.emit('error', { type: 'event_parsing', error });
      return null;
    }
  }

  /**
   * 处理事件
   */
  private processEvent(event: ContractEvent): void {
    // 添加到队列
    this.eventQueue.push(event);

    // 保持队列大小
    if (this.eventQueue.length > this.maxQueueSize) {
      this.eventQueue.shift();
    }

    // 通知匹配的订阅者
    this.notifySubscribers(event);
  }

  /**
   * 通知订阅者
   */
  private notifySubscribers(event: ContractEvent): void {
    for (const subscription of this.subscriptions.values()) {
      if (!subscription.isActive) {
        continue;
      }

      if (this.matchesFilter(event, subscription.filter)) {
        try {
          subscription.callback(event);
        } catch (error) {
          this.emit('error', { 
            type: 'subscription_callback', 
            error, 
            subscriptionId: subscription.id 
          });
        }
      }
    }
  }

  /**
   * 检查事件是否匹配过滤器
   */
  private matchesFilter(event: ContractEvent, filter: EventFilter): boolean {
    // 检查事件类型
    if (filter.type && !event.type.includes(filter.type)) {
      return false;
    }

    // 检查账户
    if (filter.account && !event.data.includes(filter.account)) {
      return false;
    }

    // 检查区块范围
    if (filter.blockRange) {
      if (event.blockNumber < filter.blockRange.from || 
          event.blockNumber > filter.blockRange.to) {
        return false;
      }
    }

    // 检查时间范围
    if (filter.timestampRange) {
      if (event.timestamp < filter.timestampRange.from || 
          event.timestamp > filter.timestampRange.to) {
        return false;
      }
    }

    return true;
  }

  /**
   * 启动事件处理循环
   */
  private startEventProcessing(): void {
    this.processingInterval = setInterval(() => {
      this.processEventQueue();
    }, 1000); // 每秒处理一次
  }

  /**
   * 处理事件队列
   */
  private processEventQueue(): void {
    while (this.eventQueue.length > 0) {
      const event = this.eventQueue.shift();
      if (event) {
        this.emit('eventProcessed', event);
      }
    }
  }

  /**
   * 获取事件统计信息
   */
  getEventStatistics(): EventStatistics {
    const eventsByType: { [key: string]: number } = {};
    const eventsByAccount: { [key: string]: number } = {};
    let totalEvents = 0;

    for (const event of this.eventQueue) {
      totalEvents++;
      
      // 按类型统计
      eventsByType[event.type] = (eventsByType[event.type] || 0) + 1;
      
      // 按账户统计（简化实现）
      if (event.account) {
        eventsByAccount[event.account] = (eventsByAccount[event.account] || 0) + 1;
      }
    }

    return {
      totalEvents,
      eventsByType,
      eventsByAccount,
      timeRange: {
        from: this.eventQueue.length > 0 ? this.eventQueue[0].timestamp : Date.now(),
        to: this.eventQueue.length > 0 ? this.eventQueue[this.eventQueue.length - 1].timestamp : Date.now()
      }
    };
  }

  /**
   * 获取最近的事件
   */
  getRecentEvents(limit: number = 50): ContractEvent[] {
    return this.eventQueue.slice(-limit);
  }

  /**
   * 按类型获取事件
   */
  getEventsByType(eventType: string, limit?: number): ContractEvent[] {
    const events = this.eventQueue.filter(event => event.type.includes(eventType));
    return limit ? events.slice(-limit) : events;
  }

  /**
   * 按账户获取事件
   */
  getEventsByAccount(account: string, limit?: number): ContractEvent[] {
    const events = this.eventQueue.filter(event => 
      JSON.stringify(event.data).includes(account)
    );
    return limit ? events.slice(-limit) : events;
  }

  /**
   * 获取指定时间范围内的事件
   */
  getEventsByTimeRange(from: number, to: number): ContractEvent[] {
    return this.eventQueue.filter(event => 
      event.timestamp >= from && event.timestamp <= to
    );
  }

  /**
   * 导出事件数据
   */
  exportEvents(format: 'json' | 'csv' = 'json'): string {
    if (format === 'json') {
      return JSON.stringify(this.eventQueue, null, 2);
    } else {
      // CSV格式导出
      const headers = ['ID', 'Type', 'BlockNumber', 'Timestamp', 'TransactionHash', 'Data'];
      const rows = this.eventQueue.map(event => [
        event.id,
        event.type,
        event.blockNumber.toString(),
        event.timestamp.toString(),
        event.transactionHash,
        JSON.stringify(event.data)
      ]);
      
      return [headers, ...rows].map(row => row.join(',')).join('\n');
    }
  }

  /**
   * 清除事件历史
   */
  clearEventHistory(): void {
    this.eventQueue = [];
    this.emit('eventHistoryCleared');
  }

  /**
   * 设置队列最大大小
   */
  setMaxQueueSize(size: number): void {
    this.maxQueueSize = size;
    
    // 如果当前队列超过新大小，裁剪队列
    if (this.eventQueue.length > size) {
      this.eventQueue = this.eventQueue.slice(-size);
    }
  }

  /**
   * 获取连接状态
   */
  isConnected(): boolean {
    return this.api?.isConnected || false;
  }

  /**
   * 断开连接
   */
  disconnect(): void {
    this.stopListening();
    this.unsubscribeAll();
    
    if (this.api) {
      this.api.disconnect();
      this.api = null;
    }
    
    this.contract = null;
    this.emit('disconnected');
  }
}

// 辅助函数：从事件记录中获取交易哈希
function eventRecordToTxHash(phase: any): string {
  // 这里需要根据实际的phase结构来提取交易哈希
  // 简化实现
  return '0x' + '0'.repeat(64);
}

export default ContractEventListener;
