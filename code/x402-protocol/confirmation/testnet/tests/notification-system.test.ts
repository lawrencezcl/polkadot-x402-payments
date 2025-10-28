/**
 * 通知系统测试
 */

import { NotificationSystem, NotificationEvent } from '../src/notification-system';
import { ConfigManager } from '../config/confirmation-config';

describe('NotificationSystem', () => {
  let notificationSystem: NotificationSystem;
  let config: ConfigManager;

  beforeEach(() => {
    config = new ConfigManager({
      notification: {
        enabled: true,
        channels: {
          websocket: {
            enabled: false // 在测试中禁用WebSocket
          },
          webhook: {
            enabled: false // 在测试中禁用Webhook
          },
          email: {
            enabled: false // 在测试中禁用邮件
          }
        },
        retryAttempts: 3,
        retryDelay: 5000
      }
    });
    notificationSystem = new NotificationSystem(config);
  });

  afterEach(() => {
    notificationSystem.cleanup();
  });

  describe('通知发送', () => {
    it('应该能够发送通知事件', async () => {
      const event: NotificationEvent = {
        id: 'test-event-1',
        type: 'confirmation',
        paymentId: 'payment-1',
        transactionHash: '0x1234567890abcdef',
        network: 'ethereum',
        status: 'confirmed',
        message: 'Payment confirmed successfully',
        timestamp: Date.now(),
        severity: 'success'
      };

      const results = await notificationSystem.sendNotification(event);
      
      expect(Array.isArray(results)).toBe(true);
      expect(results.length).toBeGreaterThan(0);
      
      // 验证通知历史
      const history = notificationSystem.getNotificationHistory();
      expect(history).toContain(event);
    });

    it('应该处理禁用的通知', async () => {
      const disabledConfig = new ConfigManager({
        notification: {
          enabled: false,
          channels: {
            websocket: { enabled: false },
            webhook: { enabled: false },
            email: { enabled: false }
          },
          retryAttempts: 3,
          retryDelay: 5000
        }
      });

      const disabledSystem = new NotificationSystem(disabledConfig);
      
      const event: NotificationEvent = {
        id: 'test-event-disabled',
        type: 'confirmation',
        paymentId: 'payment-disabled',
        transactionHash: '0xdisabled1234567890',
        network: 'ethereum',
        status: 'confirmed',
        message: 'This should not be sent',
        timestamp: Date.now(),
        severity: 'info'
      };

      const results = await disabledSystem.sendNotification(event);
      
      expect(results).toHaveLength(0);
      disabledSystem.cleanup();
    });

    it('应该处理不同类型的通知事件', async () => {
      const eventTypes: NotificationEvent['type'][] = ['confirmation', 'timeout', 'failure', 'success', 'retry'];
      
      for (const type of eventTypes) {
        const event: NotificationEvent = {
          id: `test-event-${type}`,
          type,
          paymentId: `payment-${type}`,
          transactionHash: `0x${type}1234567890`,
          network: 'polkadot',
          status: 'pending',
          message: `Test ${type} event`,
          timestamp: Date.now(),
          severity: 'info'
        };

        const results = await notificationSystem.sendNotification(event);
        expect(results.length).toBeGreaterThan(0);
      }
    });

    it('应该处理不同严重级别的事件', async () => {
      const severities: NotificationEvent['severity'][] = ['info', 'warning', 'error', 'success'];
      
      for (const severity of severities) {
        const event: NotificationEvent = {
          id: `test-event-${severity}`,
          type: 'confirmation',
          paymentId: `payment-${severity}`,
          transactionHash: `0x${severity}1234567890`,
          network: 'assethub',
          status: 'confirmed',
          message: `Test ${severity} event`,
          timestamp: Date.now(),
          severity
        };

        const results = await notificationSystem.sendNotification(event);
        expect(results.length).toBeGreaterThan(0);
      }
    });
  });

  describe('通知历史', () => {
    it('应该记录通知历史', async () => {
      const event: NotificationEvent = {
        id: 'test-history-event',
        type: 'confirmation',
        paymentId: 'payment-history',
        transactionHash: '0xhistory1234567890',
        network: 'ethereum',
        status: 'confirmed',
        message: 'Test history event',
        timestamp: Date.now(),
        severity: 'info'
      };

      await notificationSystem.sendNotification(event);
      
      const history = notificationSystem.getNotificationHistory();
      expect(history).toHaveLength(1);
      expect(history[0]).toEqual(event);
    });

    it('应该限制历史记录数量', async () => {
      // 发送大量通知
      for (let i = 0; i < 1500; i++) {
        const event: NotificationEvent = {
          id: `test-event-${i}`,
          type: 'confirmation',
          paymentId: `payment-${i}`,
          transactionHash: `0x${i.toString(16).padStart(64, '0')}`,
          network: 'ethereum',
          status: 'confirmed',
          message: `Test event ${i}`,
          timestamp: Date.now(),
          severity: 'info'
        };

        await notificationSystem.sendNotification(event);
      }

      const history = notificationSystem.getNotificationHistory();
      expect(history.length).toBeLessThanOrEqual(1000); // 应该被限制在1000条
    });

    it('应该能够获取限制数量的历史记录', async () => {
      // 发送几个通知
      for (let i = 0; i < 5; i++) {
        const event: NotificationEvent = {
          id: `test-limit-event-${i}`,
          type: 'confirmation',
          paymentId: `payment-limit-${i}`,
          transactionHash: `0xlimit${i}1234567890`,
          network: 'polkadot',
          status: 'confirmed',
          message: `Test limit event ${i}`,
          timestamp: Date.now(),
          severity: 'info'
        };

        await notificationSystem.sendNotification(event);
      }

      const limitedHistory = notificationSystem.getNotificationHistory(3);
      expect(limitedHistory).toHaveLength(3);
    });
  });

  describe('渠道统计', () => {
    it('应该记录渠道统计信息', async () => {
      const event: NotificationEvent = {
        id: 'test-stats-event',
        type: 'confirmation',
        paymentId: 'payment-stats',
        transactionHash: '0xstats1234567890',
        network: 'ethereum',
        status: 'confirmed',
        message: 'Test stats event',
        timestamp: Date.now(),
        severity: 'info'
      };

      await notificationSystem.sendNotification(event);
      
      const stats = notificationSystem.getChannelStats();
      expect(typeof stats).toBe('object');
    });

    it('应该跟踪WebSocket客户端数量', () => {
      const clientCount = notificationSystem.getWebSocketClientCount();
      expect(typeof clientCount).toBe('number');
      expect(clientCount).toBeGreaterThanOrEqual(0);
    });
  });

  describe('广播消息', () => {
    it('应该能够广播消息到WebSocket客户端', () => {
      const message = {
        type: 'system',
        data: 'Test broadcast message'
      };

      // 这应该不会抛出错误，即使没有WebSocket服务器
      expect(() => {
        notificationSystem.broadcastMessage(message);
      }).not.toThrow();
    });
  });

  describe('错误处理', () => {
    it('应该处理无效的通知事件', async () => {
      const invalidEvent = {
        // 缺少必需字段
        id: 'invalid-event'
      } as any;

      await expect(notificationSystem.sendNotification(invalidEvent))
        .rejects.toThrow();
    });

    it('应该处理发送失败的情况', async () => {
      // 使用无效配置创建通知系统
      const invalidConfig = new ConfigManager({
        notification: {
          enabled: true,
          channels: {
            websocket: {
              enabled: true,
              url: 'invalid-websocket-url'
            },
            webhook: {
              enabled: true,
              url: 'invalid-webhook-url'
            },
            email: {
              enabled: true,
              smtpConfig: {
                host: 'invalid-smtp-host',
                port: 587,
                username: 'invalid',
                password: 'invalid'
              }
            }
          },
          retryAttempts: 1,
          retryDelay: 100
        }
      });

      const invalidSystem = new NotificationSystem(invalidConfig);
      
      const event: NotificationEvent = {
        id: 'test-error-event',
        type: 'confirmation',
        paymentId: 'payment-error',
        transactionHash: '0xerror1234567890',
        network: 'ethereum',
        status: 'confirmed',
        message: 'This will fail to send',
        timestamp: Date.now(),
        severity: 'error'
      };

      // 即使发送失败，也不应该抛出错误
      const results = await invalidSystem.sendNotification(event);
      expect(Array.isArray(results)).toBe(true);
      
      invalidSystem.cleanup();
    });
  });

  describe('资源清理', () => {
    it('应该正确清理资源', () => {
      expect(() => {
        notificationSystem.cleanup();
      }).not.toThrow();
    });

    it('清理后应该能够重新初始化', () => {
      notificationSystem.cleanup();
      
      // 重新创建应该不会失败
      expect(() => {
        new NotificationSystem(config);
      }).not.toThrow();
    });
  });

  describe('性能测试', () => {
    it('应该能够处理大量通知', async () => {
      const notificationCount = 100;
      const promises: Promise<any>[] = [];

      for (let i = 0; i < notificationCount; i++) {
        const event: NotificationEvent = {
          id: `test-performance-${i}`,
          type: 'confirmation',
          paymentId: `payment-performance-${i}`,
          transactionHash: `0x${i.toString(16).padStart(64, '0')}`,
          network: 'ethereum',
          status: 'confirmed',
          message: `Performance test event ${i}`,
          timestamp: Date.now(),
          severity: 'info'
        };

        promises.push(notificationSystem.sendNotification(event));
      }

      const results = await Promise.all(promises);
      
      expect(results).toHaveLength(notificationCount);
      expect(notificationSystem.getNotificationHistory().length).toBe(notificationCount);
    }, 10000); // 10秒超时
  });
});