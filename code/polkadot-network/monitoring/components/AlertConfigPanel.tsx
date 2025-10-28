import React, { useState } from 'react';
import { AlertConfig } from '../types';
import { getSeverityColor } from '../utils';
import { severityColors } from '../config';

interface AlertConfigPanelProps {
  configs: AlertConfig[];
  onUpdate: (configId: string, updates: Partial<AlertConfig>) => void;
}

const AlertConfigPanel: React.FC<AlertConfigPanelProps> = ({ configs, onUpdate }) => {
  const [editingConfig, setEditingConfig] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<AlertConfig>>({});

  const startEditing = (config: AlertConfig) => {
    setEditingConfig(config.id);
    setEditForm(config);
  };

  const cancelEditing = () => {
    setEditingConfig(null);
    setEditForm({});
  };

  const saveChanges = () => {
    if (editingConfig && editForm) {
      onUpdate(editingConfig, editForm);
      setEditingConfig(null);
      setEditForm({});
    }
  };

  const toggleEnabled = (config: AlertConfig) => {
    onUpdate(config.id, { enabled: !config.enabled });
  };

  const getMetricLabel = (metric: string) => {
    const labels: Record<string, string> = {
      connection: '网络连接',
      sync: '同步状态',
      tps: 'TPS',
      networkLatency: '网络延迟',
      memoryUsage: '内存使用率',
      cpuUsage: 'CPU使用率',
      speed: '同步速度'
    };
    return labels[metric] || metric;
  };

  const getComparisonLabel = (comparison: string) => {
    const labels: Record<string, string> = {
      gt: '大于',
      lt: '小于',
      eq: '等于'
    };
    return labels[comparison] || comparison;
  };

  return (
    <div className="bg-white rounded-lg shadow-sm">
      <div className="p-6 border-b border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900">告警配置</h3>
        <p className="text-sm text-gray-600 mt-1">管理告警规则和阈值设置</p>
      </div>

      <div className="divide-y divide-gray-200">
        {configs.map((config) => (
          <div key={config.id} className="p-6">
            {editingConfig === config.id ? (
              // 编辑模式
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      告警名称
                    </label>
                    <input
                      type="text"
                      value={editForm.name || ''}
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                      className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      严重级别
                    </label>
                    <select
                      value={editForm.severity || 'medium'}
                      onChange={(e) => setEditForm({ ...editForm, severity: e.target.value as any })}
                      className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="low">低级</option>
                      <option value="medium">中级</option>
                      <option value="high">高级</option>
                      <option value="critical">严重</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      监控指标
                    </label>
                    <select
                      value={editForm.metric || 'tps'}
                      onChange={(e) => setEditForm({ ...editForm, metric: e.target.value as any })}
                      className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="connection">网络连接</option>
                      <option value="sync">同步状态</option>
                      <option value="tps">TPS</option>
                      <option value="networkLatency">网络延迟</option>
                      <option value="memoryUsage">内存使用率</option>
                      <option value="cpuUsage">CPU使用率</option>
                      <option value="speed">同步速度</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      比较操作
                    </label>
                    <select
                      value={editForm.comparison || 'gt'}
                      onChange={(e) => setEditForm({ ...editForm, comparison: e.target.value as any })}
                      className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="gt">大于</option>
                      <option value="lt">小于</option>
                      <option value="eq">等于</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      阈值
                    </label>
                    <input
                      type="number"
                      value={editForm.threshold || 0}
                      onChange={(e) => setEditForm({ ...editForm, threshold: Number(e.target.value) })}
                      className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      冷却时间 (秒)
                    </label>
                    <input
                      type="number"
                      value={editForm.cooldown || 300}
                      onChange={(e) => setEditForm({ ...editForm, cooldown: Number(e.target.value) })}
                      className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div className="flex items-center space-x-3">
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={editForm.enabled || false}
                      onChange={(e) => setEditForm({ ...editForm, enabled: e.target.checked })}
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="ml-2 text-sm text-gray-700">启用此告警</span>
                  </label>
                </div>

                <div className="flex items-center space-x-3 pt-4">
                  <button
                    onClick={saveChanges}
                    className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    保存
                  </button>
                  <button
                    onClick={cancelEditing}
                    className="px-4 py-2 bg-gray-300 text-gray-700 text-sm font-medium rounded-md hover:bg-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-500"
                  >
                    取消
                  </button>
                </div>
              </div>
            ) : (
              // 显示模式
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-3 mb-2">
                    <h4 className="text-sm font-medium text-gray-900">{config.name}</h4>
                    <span
                      className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                      style={{
                        backgroundColor: getSeverityColor(config.severity) + '20',
                        color: getSeverityColor(config.severity)
                      }}
                    >
                      {config.severity}
                    </span>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        config.enabled
                          ? 'bg-green-100 text-green-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}
                    >
                      {config.enabled ? '已启用' : '已禁用'}
                    </span>
                  </div>

                  <div className="text-sm text-gray-600 space-y-1">
                    <p>
                      监控指标: <span className="font-medium">{getMetricLabel(config.metric)}</span>
                    </p>
                    <p>
                      触发条件: <span className="font-medium">
                        {getMetricLabel(config.metric)} {getComparisonLabel(config.comparison)} {config.threshold}
                      </span>
                    </p>
                    <p>
                      冷却时间: <span className="font-medium">{config.cooldown}秒</span>
                    </p>
                    {config.lastTriggered > 0 && (
                      <p>
                        最后触发: <span className="font-medium">
                          {new Date(config.lastTriggered).toLocaleString('zh-CN')}
                        </span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center space-x-2 ml-4">
                  <button
                    onClick={() => toggleEnabled(config)}
                    className={`px-3 py-1 text-xs font-medium rounded ${
                      config.enabled
                        ? 'text-red-600 bg-red-100 hover:bg-red-200'
                        : 'text-green-600 bg-green-100 hover:bg-green-200'
                    }`}
                  >
                    {config.enabled ? '禁用' : '启用'}
                  </button>
                  <button
                    onClick={() => startEditing(config)}
                    className="px-3 py-1 text-xs font-medium text-blue-600 bg-blue-100 rounded hover:bg-blue-200"
                  >
                    编辑
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* 底部说明 */}
      <div className="p-6 border-t border-gray-200 bg-gray-50">
        <div className="text-sm text-gray-600">
          <h4 className="font-medium mb-2">配置说明:</h4>
          <ul className="space-y-1 text-xs">
            <li>• 告警触发后会进入冷却期，避免重复告警</li>
            <li>• 严重级别决定告警的显示优先级和颜色</li>
            <li>• 禁用告警将停止监控该指标</li>
            <li>• 修改配置后立即生效</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default AlertConfigPanel;