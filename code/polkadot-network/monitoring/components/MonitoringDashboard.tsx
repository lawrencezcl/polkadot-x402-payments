import React, { useState, useEffect, useCallback } from 'react';
import { MonitoringState, Alert, AlertConfig } from '../types';
import { PolkadotMonitoringService } from '../src';
import { formatTime, formatNumber, formatPercent, formatBytes, getStatusColor, getSeverityColor } from '../utils';
import { defaultAlertConfigs, severityColors } from '../config';
import NetworkStatusCard from './NetworkStatusCard';
import BlockInfoCard from './BlockInfoCard';
import SyncStatusCard from './SyncStatusCard';
import MetricsChart from './MetricsChart';
import AlertsPanel from './AlertsPanel';
import AlertConfigPanel from './AlertConfigPanel';

interface MonitoringDashboardProps {
  service?: PolkadotMonitoringService;
}

const MonitoringDashboard: React.FC<MonitoringDashboardProps> = ({ service }) => {
  const [monitoringService] = useState(() => service || new PolkadotMonitoringService());
  const [state, setState] = useState<MonitoringState>(monitoringService.getState());
  const [isRunning, setIsRunning] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'alerts' | 'config'>('overview');

  // 启动/停止监控
  const toggleMonitoring = useCallback(async () => {
    if (isRunning) {
      monitoringService.stop();
      setIsRunning(false);
    } else {
      await monitoringService.start();
      setIsRunning(true);
    }
  }, [isRunning, monitoringService]);

  // 设置事件监听
  useEffect(() => {
    const updateState = () => setState(monitoringService.getState());

    monitoringService.on('started', () => setIsRunning(true));
    monitoringService.on('stopped', () => setIsRunning(false));
    monitoringService.on('networkStatusUpdated', updateState);
    monitoringService.on('blockInfoUpdated', updateState);
    monitoringService.on('syncStatusUpdated', updateState);
    monitoringService.on('metricsUpdated', updateState);
    monitoringService.on('alertTriggered', updateState);
    monitoringService.on('alertAcknowledged', updateState);
    monitoringService.on('alertResolved', updateState);

    return () => {
      monitoringService.off('started', () => setIsRunning(true));
      monitoringService.off('stopped', () => setIsRunning(false));
      monitoringService.off('networkStatusUpdated', updateState);
      monitoringService.off('blockInfoUpdated', updateState);
      monitoringService.off('syncStatusUpdated', updateState);
      monitoringService.off('metricsUpdated', updateState);
      monitoringService.off('alertTriggered', updateState);
      monitoringService.off('alertAcknowledged', updateState);
      monitoringService.off('alertResolved', updateState);
    };
  }, [monitoringService]);

  // 确认告警
  const acknowledgeAlert = useCallback((alertId: string) => {
    monitoringService.acknowledgeAlert(alertId);
  }, [monitoringService]);

  // 解决告警
  const resolveAlert = useCallback((alertId: string) => {
    monitoringService.resolveAlert(alertId);
  }, [monitoringService]);

  // 更新告警配置
  const updateAlertConfig = useCallback((configId: string, updates: Partial<AlertConfig>) => {
    monitoringService.updateAlertConfig(configId, updates);
  }, [monitoringService]);

  const activeAlerts = state.alerts.filter(alert => !alert.resolved);
  const criticalAlerts = activeAlerts.filter(alert => alert.severity === 'critical');
  const highAlerts = activeAlerts.filter(alert => alert.severity === 'high');

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      {/* 头部 */}
      <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">波卡网络监控仪表板</h1>
            <p className="text-gray-600 mt-1">实时监控波卡网络状态和性能指标</p>
          </div>
          <div className="flex items-center space-x-4">
            {/* 告警指示器 */}
            {criticalAlerts.length > 0 && (
              <div className="flex items-center space-x-2 bg-red-100 text-red-800 px-3 py-2 rounded-lg">
                <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse"></div>
                <span className="font-medium">{criticalAlerts.length} 严重告警</span>
              </div>
            )}
            {highAlerts.length > 0 && (
              <div className="flex items-center space-x-2 bg-orange-100 text-orange-800 px-3 py-2 rounded-lg">
                <div className="w-3 h-3 bg-orange-500 rounded-full"></div>
                <span className="font-medium">{highAlerts.length} 高级告警</span>
              </div>
            )}
            
            {/* 控制按钮 */}
            <button
              onClick={toggleMonitoring}
              className={`px-6 py-2 rounded-lg font-medium transition-colors ${
                isRunning
                  ? 'bg-red-600 hover:bg-red-700 text-white'
                  : 'bg-green-600 hover:bg-green-700 text-white'
              }`}
            >
              {isRunning ? '停止监控' : '启动监控'}
            </button>
          </div>
        </div>
      </div>

      {/* 标签页 */}
      <div className="bg-white rounded-lg shadow-sm mb-6">
        <div className="border-b border-gray-200">
          <nav className="flex space-x-8 px-6">
            <button
              onClick={() => setActiveTab('overview')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'overview'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              概览
            </button>
            <button
              onClick={() => setActiveTab('alerts')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'alerts'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              告警管理
              {activeAlerts.length > 0 && (
                <span className="ml-2 bg-red-100 text-red-800 text-xs font-medium px-2.5 py-0.5 rounded-full">
                  {activeAlerts.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('config')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'config'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              告警配置
            </button>
          </nav>
        </div>
      </div>

      {/* 内容区域 */}
      <div className="space-y-6">
        {activeTab === 'overview' && (
          <>
            {/* 状态卡片 */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <NetworkStatusCard status={state.networkStatus} />
              <BlockInfoCard block={state.currentBlock} />
              <SyncStatusCard syncStatus={state.syncStatus} />
            </div>

            {/* 指标图表 */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <MetricsChart
                title="TPS和网络延迟"
                data={monitoringService.getHistory(1)}
                metrics={['tps', 'networkLatency']}
                colors={['#3B82F6', '#EF4444']}
                yAxes={[
                  { label: 'TPS', position: 'left' },
                  { label: '延迟(ms)', position: 'right' }
                ]}
              />
              <MetricsChart
                title="资源使用率"
                data={monitoringService.getHistory(1)}
                metrics={['memoryUsage', 'cpuUsage']}
                colors={['#10B981', '#F59E0B']}
                yAxes={[
                  { label: '使用率(%)', position: 'left' }
                ]}
              />
            </div>

            {/* 最近告警 */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">最近告警</h3>
              {state.alerts.length > 0 ? (
                <div className="space-y-3">
                  {state.alerts.slice(0, 5).map((alert) => (
                    <div
                      key={alert.id}
                      className={`flex items-center justify-between p-3 rounded-lg border-l-4 ${
                        alert.severity === 'critical' ? 'border-red-500 bg-red-50' :
                        alert.severity === 'high' ? 'border-orange-500 bg-orange-50' :
                        alert.severity === 'medium' ? 'border-yellow-500 bg-yellow-50' :
                        'border-blue-500 bg-blue-50'
                      }`}
                    >
                      <div className="flex-1">
                        <div className="flex items-center space-x-2">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                              alert.severity === 'critical' ? 'bg-red-100 text-red-800' :
                              alert.severity === 'high' ? 'bg-orange-100 text-orange-800' :
                              alert.severity === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                              'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {alert.severity}
                          </span>
                          <span className="text-sm text-gray-600">{formatTime(alert.timestamp)}</span>
                        </div>
                        <p className="text-sm text-gray-900 mt-1">{alert.message}</p>
                      </div>
                      <div className="flex items-center space-x-2">
                        {!alert.acknowledged && (
                          <button
                            onClick={() => acknowledgeAlert(alert.id)}
                            className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                          >
                            确认
                          </button>
                        )}
                        {!alert.resolved && (
                          <button
                            onClick={() => resolveAlert(alert.id)}
                            className="text-green-600 hover:text-green-800 text-sm font-medium"
                          >
                            解决
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500 text-center py-8">暂无告警</p>
              )}
            </div>
          </>
        )}

        {activeTab === 'alerts' && (
          <AlertsPanel
            alerts={state.alerts}
            onAcknowledge={acknowledgeAlert}
            onResolve={resolveAlert}
          />
        )}

        {activeTab === 'config' && (
          <AlertConfigPanel
            configs={monitoringService.getAlertConfigs()}
            onUpdate={updateAlertConfig}
          />
        )}
      </div>
    </div>
  );
};

export default MonitoringDashboard;