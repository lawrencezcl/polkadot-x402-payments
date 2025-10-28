import React from 'react';
import ReactDOM from 'react-dom/client';
import MonitoringDashboard from './components/MonitoringDashboard';
import { PolkadotMonitoringService } from './src';
import './index.css';

// 创建监控服务实例
const monitoringService = new PolkadotMonitoringService({
  endpoint: 'wss://polkadot.api.onfinality.io/public-ws',
  updateInterval: 5000,
  historyRetention: 24,
  enableMetrics: true,
  enableNotifications: true
});

// 渲染应用
const root = ReactDOM.createRoot(
  document.getElementById('root') as HTMLElement
);

root.render(
  <React.StrictMode>
    <MonitoringDashboard service={monitoringService} />
  </React.StrictMode>
);

// 全局错误处理
window.addEventListener('error', (event) => {
  console.error('应用错误:', event.error);
});

window.addEventListener('unhandledrejection', (event) => {
  console.error('未处理的Promise拒绝:', event.reason);
});

// 导出监控服务供调试使用
(window as any).polkadotMonitoring = monitoringService;