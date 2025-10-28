import React, { useState } from 'react';
import { Alert } from '../types';
import { formatTime, getSeverityColor } from '../utils';
import { severityColors } from '../config';

interface AlertsPanelProps {
  alerts: Alert[];
  onAcknowledge: (alertId: string) => void;
  onResolve: (alertId: string) => void;
}

const AlertsPanel: React.FC<AlertsPanelProps> = ({ alerts, onAcknowledge, onResolve }) => {
  const [filter, setFilter] = useState<'all' | 'active' | 'acknowledged' | 'resolved'>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | 'critical' | 'high' | 'medium' | 'low'>('all');

  const filteredAlerts = alerts.filter(alert => {
    const statusMatch = 
      filter === 'all' ||
      (filter === 'active' && !alert.acknowledged && !alert.resolved) ||
      (filter === 'acknowledged' && alert.acknowledged && !alert.resolved) ||
      (filter === 'resolved' && alert.resolved);
    
    const severityMatch = severityFilter === 'all' || alert.severity === severityFilter;
    
    return statusMatch && severityMatch;
  });

  const getSeverityBadgeClass = (severity: string) => {
    const baseClass = 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium';
    switch (severity) {
      case 'critical':
        return `${baseClass} bg-red-100 text-red-800`;
      case 'high':
        return `${baseClass} bg-orange-100 text-orange-800`;
      case 'medium':
        return `${baseClass} bg-yellow-100 text-yellow-800`;
      case 'low':
        return `${baseClass} bg-blue-100 text-blue-800`;
      default:
        return `${baseClass} bg-gray-100 text-gray-800`;
    }
  };

  const getStatusBadgeClass = (alert: Alert) => {
    const baseClass = 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium';
    if (alert.resolved) {
      return `${baseClass} bg-green-100 text-green-800`;
    } else if (alert.acknowledged) {
      return `${baseClass} bg-blue-100 text-blue-800`;
    } else {
      return `${baseClass} bg-red-100 text-red-800`;
    }
  };

  const getStatusText = (alert: Alert) => {
    if (alert.resolved) return '已解决';
    if (alert.acknowledged) return '已确认';
    return '待处理';
  };

  return (
    <div className="bg-white rounded-lg shadow-sm">
      {/* 筛选器 */}
      <div className="p-6 border-b border-gray-200">
        <div className="flex flex-wrap gap-4">
          {/* 状态筛选 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">状态筛选</label>
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as any)}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">全部</option>
              <option value="active">活跃告警</option>
              <option value="acknowledged">已确认</option>
              <option value="resolved">已解决</option>
            </select>
          </div>

          {/* 严重级别筛选 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">严重级别</label>
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value as any)}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">全部</option>
              <option value="critical">严重</option>
              <option value="high">高级</option>
              <option value="medium">中级</option>
              <option value="low">低级</option>
            </select>
          </div>
        </div>

        {/* 统计信息 */}
        <div className="mt-4 flex flex-wrap gap-4 text-sm text-gray-600">
          <span>总计: {alerts.length}</span>
          <span>活跃: {alerts.filter(a => !a.acknowledged && !a.resolved).length}</span>
          <span>已确认: {alerts.filter(a => a.acknowledged && !a.resolved).length}</span>
          <span>已解决: {alerts.filter(a => a.resolved).length}</span>
        </div>
      </div>

      {/* 告警列表 */}
      <div className="divide-y divide-gray-200">
        {filteredAlerts.length > 0 ? (
          filteredAlerts.map((alert) => (
            <div key={alert.id} className="p-6 hover:bg-gray-50 transition-colors">
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-3 mb-2">
                    <span className={getSeverityBadgeClass(alert.severity)}>
                      {alert.severity}
                    </span>
                    <span className={getStatusBadgeClass(alert)}>
                      {getStatusText(alert)}
                    </span>
                    <span className="text-sm text-gray-500">
                      {formatTime(alert.timestamp)}
                    </span>
                  </div>
                  
                  <p className="text-sm text-gray-900 mb-2">{alert.message}</p>
                  
                  <div className="flex items-center space-x-4 text-xs text-gray-500">
                    <span>ID: {alert.id}</span>
                    <span>配置ID: {alert.configId}</span>
                  </div>
                </div>

                <div className="flex items-center space-x-2 ml-4">
                  {!alert.acknowledged && (
                    <button
                      onClick={() => onAcknowledge(alert.id)}
                      className="px-3 py-1 text-xs font-medium text-blue-600 bg-blue-100 rounded hover:bg-blue-200 transition-colors"
                    >
                      确认
                    </button>
                  )}
                  
                  {!alert.resolved && (
                    <button
                      onClick={() => onResolve(alert.id)}
                      className="px-3 py-1 text-xs font-medium text-green-600 bg-green-100 rounded hover:bg-green-200 transition-colors"
                    >
                      解决
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="p-12 text-center">
            <svg className="w-12 h-12 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-gray-500">暂无告警</p>
          </div>
        )}
      </div>

      {/* 底部统计 */}
      {filteredAlerts.length > 0 && (
        <div className="p-6 border-t border-gray-200 bg-gray-50">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-red-600">
                {alerts.filter(a => a.severity === 'critical' && !a.resolved).length}
              </div>
              <div className="text-sm text-gray-600">严重告警</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-orange-600">
                {alerts.filter(a => a.severity === 'high' && !a.resolved).length}
              </div>
              <div className="text-sm text-gray-600">高级告警</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-yellow-600">
                {alerts.filter(a => a.severity === 'medium' && !a.resolved).length}
              </div>
              <div className="text-sm text-gray-600">中级告警</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">
                {alerts.filter(a => a.severity === 'low' && !a.resolved).length}
              </div>
              <div className="text-sm text-gray-600">低级告警</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AlertsPanel;