/**
 * XCM测试网使用示例
 * 演示如何使用测试网间XCM通道配置
 */

import XCMTestnetManager, { DEFAULT_TESTNET_CONFIG } from './index';
import { XCMMessageBuilder, XCMMessageType, XCMInstruction } from './message-format';
import { ManagementAction } from './channel-management';

// 示例1: 基本初始化和使用
async function basicUsageExample() {
  console.log('=== 基本使用示例 ===');
  
  // 1. 创建管理器实例
  const manager = new XCMTestnetManager({
    environment: 'development',
    monitoring: {
      enabled: true,
      interval: 10000 // 10秒监控间隔
    }
  });

  // 2. 初始化测试网
  const initResult = await manager.initialize();
  console.log('初始化结果:', initResult);

  if (initResult.success) {
    // 3. 获取系统状态
    const status = manager.getStatus();
    console.log('系统状态:', status);

    // 4. 获取网络信息
    const networks = manager.getAllNetworks();
    console.log('可用网络:', networks.map(n => n.name));

    // 5. 获取通道信息
    const channels = manager.getAllChannels();
    console.log('可用通道:', channels.map(c => `${c.name} (${c.status})`));
  }

  // 6. 关闭管理器
  await manager.shutdown();
}

// 示例2: 发送XCM消息
async function sendMessageExample() {
  console.log('\n=== 发送XCM消息示例 ===');
  
  const manager = new XCMTestnetManager();
  await manager.initialize();

  try {
    // 创建消息构建器
    const messageBuilder = new XCMMessageBuilder();
    
    // 构建资产转移消息
    const transferMessage = messageBuilder.createTransferMessage(
      'westend',
      'asset-hub-westend',
      {
        id: {
          Concrete: {
            location: {
              parents: 0,
              interior: []
            }
          }
        },
        fun: {
          Fungible: '1000000000' // 1 WND
        }
      },
      {
        parents: 0,
        interior: [
          { Parachain: 1000 }
        ]
      }
    );

    console.log('发送资产转移消息:', transferMessage.metadata?.id);

    // 发送消息
    const response = await manager.sendMessage(transferMessage);
    console.log('消息响应:', response);

  } catch (error) {
    console.error('消息发送失败:', error);
  } finally {
    await manager.shutdown();
  }
}

// 示例3: 通道管理操作
async function channelManagementExample() {
  console.log('\n=== 通道管理示例 ===');
  
  const manager = new XCMTestnetManager();
  await manager.initialize();

  try {
    // 1. 启用通道
    const enableRequest = {
      action: ManagementAction.ENABLE,
      channelId: 'westend-asset-hub',
      requestedBy: 'admin',
      reason: '启用资产转移通道'
    };

    const enableResult = await manager.executeManagement(enableRequest);
    console.log('启用通道结果:', enableResult);

    // 2. 查看通道状态
    const channelStatus = manager.getChannelInfo('westend-asset-hub');
    console.log('通道状态:', channelStatus);

    // 3. 设置维护模式
    const maintenanceRequest = {
      action: ManagementAction.MAINTENANCE_MODE,
      channelId: 'westend-asset-hub',
      requestedBy: 'admin',
      reason: '系统维护',
      parameters: {
        duration: 3600 // 1小时
      }
    };

    const maintenanceResult = await manager.executeManagement(maintenanceRequest);
    console.log('维护模式结果:', maintenanceResult);

  } catch (error) {
    console.error('通道管理失败:', error);
  } finally {
    await manager.shutdown();
  }
}

// 示例4: 监控和告警
async function monitoringExample() {
  console.log('\n=== 监控和告警示例 ===');
  
  const manager = new XCMTestnetManager({
    monitoring: {
      enabled: true,
      interval: 5000 // 5秒监控间隔
    }
  });
  
  await manager.initialize();

  try {
    // 等待一段时间以收集监控数据
    console.log('等待监控数据收集...');
    await new Promise(resolve => setTimeout(resolve, 15000));

    // 获取监控指标
    const metrics = manager.getMetrics();
    console.log('监控指标:', metrics);

    // 获取告警信息
    const alerts = manager.getAlerts();
    console.log('当前告警:', alerts);

    // 解决告警
    if (alerts.length > 0) {
      const alertId = alerts[0].id;
      const resolved = manager.resolveAlert(alertId);
      console.log(`告警 ${alertId} 解决状态:`, resolved);
    }

  } catch (error) {
    console.error('监控操作失败:', error);
  } finally {
    await manager.shutdown();
  }
}

// 示例5: 路由规则管理
async function routingExample() {
  console.log('\n=== 路由规则示例 ===');
  
  const manager = new XCMTestnetManager();
  await manager.initialize();

  try {
    // 获取路由规则
    const routingRules = manager.getRoutingRules();
    console.log('当前路由规则:', routingRules);

    // 显示路由决策过程
    const messageBuilder = new XCMMessageBuilder();
    const teleportMessage = messageBuilder.createTeleportMessage(
      'westend',
      'rococo',
      {
        id: {
          Concrete: {
            location: {
              parents: 0,
              interior: []
            }
          }
        },
        fun: {
          Fungible: '500000000' // 0.5 DOT
        }
      },
      {
        parents: 0,
        interior: []
      }
    );

    // 这里需要直接使用路由管理器来演示路由决策
    // 在实际应用中，这会在sendMessage内部自动处理
    console.log('消息路由演示:', {
      messageId: teleportMessage.metadata?.id,
      source: teleportMessage.metadata?.source,
      destination: teleportMessage.metadata?.destination,
      type: teleportMessage.type
    });

  } catch (error) {
    console.error('路由操作失败:', error);
  } finally {
    await manager.shutdown();
  }
}

// 示例6: 完整的工作流程
async function completeWorkflowExample() {
  console.log('\n=== 完整工作流程示例 ===');
  
  const manager = new XCMTestnetManager(DEFAULT_TESTNET_CONFIG);
  
  try {
    // 1. 初始化
    console.log('步骤1: 初始化测试网');
    const initResult = await manager.initialize();
    if (!initResult.success) {
      throw new Error(initResult.message);
    }

    // 2. 检查系统状态
    console.log('步骤2: 检查系统状态');
    const status = manager.getStatus();
    console.log('系统健康状态:', status.systemHealth);

    // 3. 执行管理操作
    console.log('步骤3: 执行通道管理');
    const restartRequest = {
      action: ManagementAction.RESTART,
      channelId: 'westend-rococo',
      requestedBy: 'system',
      reason: '定期重启'
    };
    
    const restartResult = await manager.executeManagement(restartRequest);
    console.log('重启结果:', restartResult.success ? '成功' : '失败');

    // 4. 发送测试消息
    console.log('步骤4: 发送测试消息');
    const messageBuilder = new XCMMessageBuilder();
    
    const testMessage = messageBuilder.createReserveTransferMessage(
      'westend',
      'asset-hub-westend',
      {
        id: {
          Concrete: {
            location: {
              parents: 0,
              interior: []
            }
          }
        },
        fun: {
          Fungible: '2000000000' // 2 WND
        }
      },
      {
        parents: 0,
        interior: [
          { Parachain: 1000 }
        ]
      }
    );

    const sendResult = await manager.sendMessage(testMessage);
    console.log('消息发送结果:', {
      success: sendResult.status === 'success',
      executionTime: sendResult.executionTime + 'ms'
    });

    // 5. 监控结果
    console.log('步骤5: 检查监控状态');
    await new Promise(resolve => setTimeout(resolve, 5000));
    
    const metrics = manager.getMetrics();
    const alerts = manager.getAlerts();
    
    console.log('监控摘要:', {
      监控通道数: metrics.length,
      活跃告警数: alerts.filter(a => !a.resolved).length
    });

    console.log('工作流程完成!');

  } catch (error) {
    console.error('工作流程失败:', error);
  } finally {
    await manager.shutdown();
  }
}

// 运行所有示例
async function runAllExamples() {
  console.log('XCM测试网配置示例演示\n');
  
  try {
    await basicUsageExample();
    await sendMessageExample();
    await channelManagementExample();
    await monitoringExample();
    await routingExample();
    await completeWorkflowExample();
    
    console.log('\n所有示例演示完成!');
  } catch (error) {
    console.error('示例运行失败:', error);
  }
}

// 如果直接运行此文件，执行示例
if (require.main === module) {
  runAllExamples().catch(console.error);
}

export {
  basicUsageExample,
  sendMessageExample,
  channelManagementExample,
  monitoringExample,
  routingExample,
  completeWorkflowExample,
  runAllExamples
};