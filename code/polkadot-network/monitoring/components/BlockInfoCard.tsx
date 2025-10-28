import React from 'react';
import { BlockInfo } from '../types';
import { formatTime } from '../utils';

interface BlockInfoCardProps {
  block: BlockInfo | null;
}

const BlockInfoCard: React.FC<BlockInfoCardProps> = ({ block }) => {
  if (!block) {
    return (
      <div className="bg-white rounded-lg shadow-sm p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">区块信息</h3>
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 rounded-full bg-gray-400"></div>
            <span className="text-sm font-medium text-gray-500">无数据</span>
          </div>
        </div>
        <div className="text-center py-8">
          <p className="text-gray-500">等待区块数据...</p>
        </div>
      </div>
    );
  }

  const shortHash = `${block.hash.slice(0, 8)}...${block.hash.slice(-8)}`;
  const shortParentHash = `${block.parentHash.slice(0, 8)}...${block.parentHash.slice(-8)}`;

  return (
    <div className="bg-white rounded-lg shadow-sm p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900">区块信息</h3>
        <div className="flex items-center space-x-2">
          <div className="w-3 h-3 rounded-full bg-green-400"></div>
          <span className="text-sm font-medium text-green-600">最新</span>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex justify-between">
          <span className="text-sm text-gray-600">区块高度:</span>
          <span className="text-sm font-medium text-gray-900 font-mono">
            {block.height.toLocaleString()}
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-sm text-gray-600">区块哈希:</span>
          <span className="text-sm font-medium text-gray-900 font-mono" title={block.hash}>
            {shortHash}
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-sm text-gray-600">父区块哈希:</span>
          <span className="text-sm font-medium text-gray-900 font-mono" title={block.parentHash}>
            {shortParentHash}
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-sm text-gray-600">时间戳:</span>
          <span className="text-sm font-medium text-gray-900">
            {formatTime(block.timestamp)}
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-sm text-gray-600">作者:</span>
          <span className="text-sm font-medium text-gray-900 font-mono" title={block.author}>
            {`${block.author.slice(0, 8)}...${block.author.slice(-8)}`}
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-sm text-gray-600">状态根:</span>
          <span className="text-sm font-medium text-gray-900 font-mono" title={block.stateRoot}>
            {`${block.stateRoot.slice(0, 8)}...`}
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-sm text-gray-600">Extrinsics根:</span>
          <span className="text-sm font-medium text-gray-900 font-mono" title={block.extrinsicsRoot}>
            {`${block.extrinsicsRoot.slice(0, 8)}...`}
          </span>
        </div>
      </div>

      {/* 区块状态指示器 */}
      <div className="mt-4 pt-4 border-t border-gray-200">
        <div className="flex items-center justify-between">
          <span className="text-xs text-gray-500">区块状态</span>
          <div className="flex items-center space-x-2">
            <div className="w-2 h-2 rounded-full bg-green-400"></div>
            <span className="text-xs font-medium text-green-600">已确认</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BlockInfoCard;