import React from 'react';
import { SyncStatus } from '../types';
import { formatTime, formatNumber, formatDuration, calculateSyncProgress } from '../utils';

interface SyncStatusCardProps {
  syncStatus: SyncStatus;
}

const SyncStatusCard: React.FC<SyncStatusCardProps> = ({ syncStatus }) => {
  const progress = calculateSyncProgress(syncStatus);
  const isSyncing = syncStatus.isSyncing;
  const statusColor = isSyncing ? '#F59E0B' : '#10B981';
  const statusText = isSyncing ? '同步中' : '已同步';

  return (
    <div className="bg-white rounded-lg shadow-sm p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900">同步状态</h3>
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

      {/* 进度条 */}
      <div className="mb-4">
        <div className="flex justify-between text-sm text-gray-600 mb-1">
          <span>同步进度</span>
          <span>{formatNumber(progress, 1)}%</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div 
            className="h-2 rounded-full transition-all duration-300"
            style={{ 
              width: `${progress}%`,
              backgroundColor: statusColor
            }}
          ></div>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex justify-between">
          <span className="text-sm text-gray-600">起始区块:</span>
          <span className="text-sm font-medium text-gray-900 font-mono">
            {syncStatus.startingBlock.toLocaleString()}
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-sm text-gray-600">当前区块:</span>
          <span className="text-sm font-medium text-gray-900 font-mono">
            {syncStatus.currentBlock.toLocaleString()}
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-sm text-gray-600">最高区块:</span>
          <span className="text-sm font-medium text-gray-900 font-mono">
            {syncStatus.highestBlock.toLocaleString()}
          </span>
        </div>

        {isSyncing && (
          <>
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">同步速度:</span>
              <span className="text-sm font-medium text-gray-900">
                {formatNumber(syncStatus.speed, 2)} blocks/s
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-sm text-gray-600">剩余时间:</span>
              <span className="text-sm font-medium text-gray-900">
                {syncStatus.timeRemaining > 0 ? formatDuration(syncStatus.timeRemaining) : '-'}
              </span>
            </div>

            {syncStatus.warpChunksToDownload > 0 && (
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Warp块下载:</span>
                <span className="text-sm font-medium text-gray-900">
                  {syncStatus.warpChunksProcessed}/{syncStatus.warpChunksToDownload}
                </span>
              </div>
            )}

            {syncStatus.knownStates > 0 && (
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">状态同步:</span>
                <span className="text-sm font-medium text-gray-900">
                  {syncStatus.syncedStates}/{syncStatus.knownStates}
                </span>
              </div>
            )}
          </>
        )}
      </div>

      {/* 同步状态指示器 */}
      <div className="mt-4 pt-4 border-t border-gray-200">
        <div className="flex items-center justify-between">
          <span className="text-xs text-gray-500">状态</span>
          <div className="flex items-center space-x-2">
            <div 
              className={`w-2 h-2 rounded-full ${
                isSyncing ? 'bg-yellow-400 animate-pulse' : 'bg-green-400'
              }`}
            ></div>
            <span className="text-xs font-medium" style={{ color: statusColor }}>
              {isSyncing ? '正在同步' : '已同步'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SyncStatusCard;