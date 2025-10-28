/**
 * X402支付状态追踪系统 - 主入口文件
 */

export { PaymentStatus, EventType, PaymentState, StatusChangeEvent, PaymentMetrics, QueryFilter, QueryResult, WebSocketMessage, StorageConfig, EventEmitterConfig, StateMachineConfig } from './types.js';
export { PaymentStateMachine } from './state-machine.js';
export { StatusEventSystem } from './event-system.js';
export { RealtimeStatusUpdater } from './realtime-updater.js';
export { StorageManager, MemoryStorage, RedisStorage, DatabaseStorage, CompositeStorage, StorageFactory } from './storage-manager.js';
export { StatusAPIServer } from './api-server.js';
export { PaymentTrackingSystem, TrackingSystemConfig } from './tracking-system.js';

/**
 * 便捷创建函数
 */
import { PaymentTrackingSystem, TrackingSystemConfig } from './tracking-system.js';
import { MemoryStorage } from './storage-manager.js';

export function createTrackingSystem(config?: Partial<TrackingSystemConfig>): PaymentTrackingSystem {
  const defaultConfig: TrackingSystemConfig = {
    storage: { type: 'memory' },
    api: { port: 3000 },
    stateMachine: {
      timeoutMs: 300000,
      maxRetries: 3,
      autoTransition: true
    },
    realtime: {
      port: 8080,
      host: 'localhost',
      path: '/ws'
    },
    monitoring: {
      enabled: true,
      interval: 60000
    }
  };

  return new PaymentTrackingSystem({
    ...defaultConfig,
    ...config
  });
}

/**
 * 快速启动函数
 */
export async function quickStart(options?: {
  port?: number;
  storage?: 'memory' | 'redis' | 'database';
}): Promise<PaymentTrackingSystem> {
  const config: TrackingSystemConfig = {
    storage: { type: options?.storage || 'memory' },
    api: { port: options?.port || 3000 },
    realtime: { port: 8080 }
  };

  const system = new PaymentTrackingSystem(config);
  await system.start();
  
  console.log('X402支付状态追踪系统快速启动完成');
  console.log(`API: http://localhost:${config.api.port}`);
  console.log(`WebSocket: ws://localhost:${config.realtime.port}${config.realtime.path}`);
  
  return system;
}