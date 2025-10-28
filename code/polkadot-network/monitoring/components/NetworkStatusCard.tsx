import React from 'react';
import { NetworkStatus } from '../types';
import { formatTime, formatDuration } from '../utils';

interface NetworkStatusCardProps {
  status: NetworkStatus;
}

const NetworkStatusCard: React.FC<NetworkStatusCardProps> = ({ status }) => {
  const statusColor = status.isConnected ? '#10B981' : '#EF4444';
  const statusText = status.isConnected ? '已连接' : '未连接';
  const uptime = status.isConnected && status.connectionTime > 0 
    ? Date.now() - status.connectionTime 
    : 0;

  return (
    <div className="bg-white rounded-lg shadow-sm p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900">网络状态</h3>
        <div className="flex items-center space-x-2">
          <div 
            className="w-3 h-3 rounded-full"
            style={{ backgroundColor: statusColor }}
          ></div>
          <span className="text-sm font-medium" style={{ color: statusColor }}>
            {statusText}
          </span>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex justify-between">
          <span className="text-sm text-gray-600">网络名称:</span>
          <span className="text-sm font-medium text-gray-900">{status.networkName}</span>
        </div>

        <div className="flex justify-between">
          <span className="text-sm text-gray-600">节点版本:</span>
          <span className="text-sm font-medium text-gray-900">{status.nodeVersion || '-'}</span>
        </div>

        <div className="flex justify-between">
          <span className="text-sm text-gray-600">对等节点:</span>
          <span className="text-sm font-medium text-gray-900">{status.peers}</span>
        </div>

        <div className="flex justify-between">
          <span className="text-sm text-gray-600">运行时间:</span>
          <span className="text-sm font-medium text-gray-900">
            {status.isConnected ? formatDuration(uptime / 1000) : '-'}
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-sm text-gray-600">最后心跳:</span>
          <span className="text-sm font-medium text-gray-900">
            {status.lastHeartbeat > 0 ? formatTime(status.lastHeartbeat) : '-'}
          </span>
        </div>
      </div>

      {/* 连接状态指示器 */}
      <div className="mt-4 pt-4 border-t border-gray-200">
        <div className="flex items-center justify-between">
          <span className="text-xs text-gray-500">连接状态</span>
          <div className="flex items-center space-x-2">
            <div 
              className={`w-2 h-2 rounded-full ${
                status.isConnected ? 'bg-green-400' : 'bg-red-400'
              }`}
            ></div>
            <span className="text-xs font-medium">
              {status.isConnected ? '正常' : '断开'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NetworkStatusCard;