/**
 * 网络选择器组件
 * 提供多测试网切换的UI界面
 */

import React, { useState, useEffect, useCallback } from 'react';
import { NetworkSwitcher, NetworkInfo, NetworkValidationResult } from '../managers/network-switcher';
import { NetworkConfig } from '../types';

export interface NetworkSelectorProps {
  switcher: NetworkSwitcher;
  onNetworkChange?: (networkName: string, networkInfo: NetworkInfo) => void;
  onConnectionChange?: (isConnected: boolean, status: any) => void;
  showTestnets?: boolean;
  showMainnets?: boolean;
  showHistory?: boolean;
  enableSearch?: boolean;
  compact?: boolean;
  className?: string;
}

export interface NetworkSelectorState {
  currentNetwork: string;
  networks: Record<string, NetworkInfo>;
  isConnected: boolean;
  isConnecting: boolean;
  connectionStatus: any;
  searchQuery: string;
  selectedCategory: 'all' | 'mainnet' | 'testnet' | 'history';
  showDetails: boolean;
  validationResults: Record<string, NetworkValidationResult>;
}

const NetworkSelector: React.FC<NetworkSelectorProps> = ({
  switcher,
  onNetworkChange,
  onConnectionChange,
  showTestnets = true,
  showMainnets = true,
  showHistory = true,
  enableSearch = true,
  compact = false,
  className = ''
}) => {
  const [state, setState] = useState<NetworkSelectorState>({
    currentNetwork: '',
    networks: {},
    isConnected: false,
    isConnecting: false,
    connectionStatus: null,
    searchQuery: '',
    selectedCategory: 'all',
    showDetails: false,
    validationResults: {}
  });

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * 初始化组件
   */
  useEffect(() => {
    const initializeComponent = async () => {
      try {
        setIsLoading(true);
        await switcher.initialize();
        updateNetworkInfo();
        setupEventListeners();
      } catch (err) {
        setError(err instanceof Error ? err.message : '初始化失败');
      } finally {
        setIsLoading(false);
      }
    };

    initializeComponent();

    return () => {
      // 清理事件监听器
      switcher.off('switchStart', handleSwitchStart);
      switcher.off('switchComplete', handleSwitchComplete);
      switcher.off('switchFailed', handleSwitchFailed);
      switcher.off('connected', handleConnected);
      switcher.off('disconnected', handleDisconnected);
      switcher.off('statusChange', handleStatusChange);
    };
  }, []);

  /**
   * 设置事件监听器
   */
  const setupEventListeners = useCallback(() => {
    switcher.on('switchStart', handleSwitchStart);
    switcher.on('switchComplete', handleSwitchComplete);
    switcher.on('switchFailed', handleSwitchFailed);
    switcher.on('connected', handleConnected);
    switcher.on('disconnected', handleDisconnected);
    switcher.on('statusChange', handleStatusChange);
  }, []);

  /**
   * 处理网络切换开始
   */
  const handleSwitchStart = useCallback((event: any) => {
    setState(prev => ({ ...prev, isConnecting: true, error: null }));
  }, []);

  /**
   * 处理网络切换完成
   */
  const handleSwitchComplete = useCallback((event: any) => {
    const { network } = event.data;
    updateNetworkInfo();
    setState(prev => ({ 
      ...prev, 
      currentNetwork: network,
      isConnecting: false,
      error: null
    }));
    
    if (onNetworkChange) {
      const networkInfo = switcher.getNetworkInfo(network);
      if (networkInfo) {
        onNetworkChange(network, networkInfo);
      }
    }
  }, [onNetworkChange]);

  /**
   * 处理网络切换失败
   */
  const handleSwitchFailed = useCallback((event: any) => {
    const { error: errorMessage } = event.data;
    setState(prev => ({ 
      ...prev, 
      isConnecting: false,
      error: errorMessage
    }));
  }, []);

  /**
   * 处理连接成功
   */
  const handleConnected = useCallback((event: any) => {
    setState(prev => ({ 
      ...prev, 
      isConnected: true,
      connectionStatus: switcher.getConnectionStatus()
    }));
    
    if (onConnectionChange) {
      onConnectionChange(true, switcher.getConnectionStatus());
    }
  }, [onConnectionChange]);

  /**
   * 处理连接断开
   */
  const handleDisconnected = useCallback((event: any) => {
    setState(prev => ({ 
      ...prev, 
      isConnected: false,
      connectionStatus: switcher.getConnectionStatus()
    }));
    
    if (onConnectionChange) {
      onConnectionChange(false, switcher.getConnectionStatus());
    }
  }, [onConnectionChange]);

  /**
   * 处理状态变化
   */
  const handleStatusChange = useCallback((event: any) => {
    setState(prev => ({ 
      ...prev, 
      connectionStatus: event.data.status
    }));
  }, []);

  /**
   * 更新网络信息
   */
  const updateNetworkInfo = useCallback(() => {
    const networks = switcher.getAllNetworksInfo();
    const currentNetwork = switcher.getCurrentNetwork();
    const connectionStatus = switcher.getConnectionStatus();
    
    setState(prev => ({
      ...prev,
      networks,
      currentNetwork,
      isConnected: switcher.isConnected(),
      isConnecting: switcher.isConnecting(),
      connectionStatus
    }));

    // 验证所有网络配置
    const validationResults: Record<string, NetworkValidationResult> = {};
    Object.keys(networks).forEach(networkName => {
      validationResults[networkName] = switcher.validateNetworkConfig(networkName);
    });
    setState(prev => ({ ...prev, validationResults }));
  }, []);

  /**
   * 切换网络
   */
  const handleNetworkSwitch = useCallback(async (networkName: string) => {
    if (networkName === state.currentNetwork) return;

    try {
      setIsLoading(true);
      setError(null);
      await switcher.switchNetwork(networkName);
    } catch (err) {
      setError(err instanceof Error ? err.message : '网络切换失败');
    } finally {
      setIsLoading(false);
    }
  }, [state.currentNetwork, switcher]);

  /**
   * 获取过滤后的网络列表
   */
  const getFilteredNetworks = useCallback(() => {
    let networks = Object.values(state.networks);

    // 按类别过滤
    switch (state.selectedCategory) {
      case 'mainnet':
        networks = networks.filter(n => switcher.getMainnetNetworks().includes(n.name));
        break;
      case 'testnet':
        networks = networks.filter(n => switcher.getTestnetNetworks().includes(n.name));
        break;
      case 'history':
        const history = switcher.getNetworkHistory();
        networks = networks.filter(n => history.includes(n.name));
        break;
    }

    // 按搜索查询过滤
    if (state.searchQuery) {
      const query = state.searchQuery.toLowerCase();
      networks = networks.filter(n => 
        n.name.toLowerCase().includes(query) ||
        n.displayName.toLowerCase().includes(query) ||
        n.config.tokenSymbol.toLowerCase().includes(query)
      );
    }

    // 按显示设置过滤
    networks = networks.filter(n => {
      if (!showMainnets && switcher.getMainnetNetworks().includes(n.name)) return false;
      if (!showTestnets && switcher.getTestnetNetworks().includes(n.name)) return false;
      return true;
    });

    return networks.sort((a, b) => {
      // 当前网络排在前面
      if (a.name === state.currentNetwork) return -1;
      if (b.name === state.currentNetwork) return 1;
      
      // 然后按历史记录排序
      const history = switcher.getNetworkHistory();
      const aIndex = history.indexOf(a.name);
      const bIndex = history.indexOf(b.name);
      if (aIndex !== -1 && bIndex !== -1) return aIndex - bIndex;
      if (aIndex !== -1) return -1;
      if (bIndex !== -1) return 1;
      
      // 最后按名称排序
      return a.name.localeCompare(b.name);
    });
  }, [state.networks, state.selectedCategory, state.searchQuery, state.currentNetwork, switcher, showMainnets, showTestnets]);

  /**
   * 获取网络状态显示
   */
  const getNetworkStatusDisplay = (network: NetworkInfo) => {
    if (network.name === state.currentNetwork) {
      if (state.isConnecting) return { text: '连接中...', color: 'text-yellow-500', icon: '⏳' };
      if (state.isConnected) return { text: '已连接', color: 'text-green-500', icon: '✅' };
      return { text: '未连接', color: 'text-red-500', icon: '❌' };
    }
    
    return { text: '可用', color: 'text-gray-500', icon: '⚪' };
  };

  /**
   * 获取健康分数显示
   */
  const getHealthScoreDisplay = (score: number) => {
    if (score >= 0.8) return { text: '优秀', color: 'text-green-500', bg: 'bg-green-100' };
    if (score >= 0.6) return { text: '良好', color: 'text-blue-500', bg: 'bg-blue-100' };
    if (score >= 0.4) return { text: '一般', color: 'text-yellow-500', bg: 'bg-yellow-100' };
    return { text: '较差', color: 'text-red-500', bg: 'bg-red-100' };
  };

  /**
   * 获取网络图标
   */
  const getNetworkIcon = (networkName: string) => {
    const icons: Record<string, string> = {
      polkadot: '🟣',
      kusama: '🟡',
      westend: '🔵',
      rococo: '🟠',
      assethub: '🟢',
      statemine: '🟢'
    };
    return icons[networkName] || '⚪';
  };

  if (isLoading && !state.currentNetwork) {
    return (
      <div className={`network-selector ${className}`}>
        <div className="flex items-center justify-center p-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
          <span className="ml-2 text-gray-600">加载中...</span>
        </div>
      </div>
    );
  }

  const filteredNetworks = getFilteredNetworks();
  const currentNetworkInfo = state.networks[state.currentNetwork];

  return (
    <div className={`network-selector bg-white rounded-lg shadow-lg ${className}`}>
      {/* 头部 */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">网络选择器</h2>
          <div className="flex items-center space-x-2">
            {state.isConnected && (
              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                <span className="w-2 h-2 bg-green-400 rounded-full mr-1"></span>
                已连接
              </span>
            )}
            {state.isConnecting && (
              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                <span className="w-2 h-2 bg-yellow-400 rounded-full mr-1 animate-pulse"></span>
                连接中
              </span>
            )}
          </div>
        </div>

        {/* 当前网络信息 */}
        {currentNetworkInfo && (
          <div className="bg-gray-50 rounded-lg p-3 mb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <span className="text-2xl">{getNetworkIcon(currentNetworkInfo.name)}</span>
                <div>
                  <div className="font-medium text-gray-900">{currentNetworkInfo.displayName}</div>
                  <div className="text-sm text-gray-500">{currentNetworkInfo.config.tokenSymbol}</div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm font-medium text-gray-900">
                  {getNetworkStatusDisplay(currentNetworkInfo).text}
                </div>
                {currentNetworkInfo.healthScore !== undefined && (
                  <div className={`text-xs px-2 py-1 rounded-full ${getHealthScoreDisplay(currentNetworkInfo.healthScore).bg} ${getHealthScoreDisplay(currentNetworkInfo.healthScore).color}`}>
                    健康度: {Math.round(currentNetworkInfo.healthScore * 100)}%
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 错误信息 */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4">
            <div className="flex items-center">
              <span className="text-red-500 mr-2">⚠️</span>
              <span className="text-red-700 text-sm">{error}</span>
            </div>
          </div>
        )}

        {/* 搜索和过滤器 */}
        <div className="space-y-3">
          {enableSearch && (
            <div className="relative">
              <input
                type="text"
                placeholder="搜索网络..."
                value={state.searchQuery}
                onChange={(e) => setState(prev => ({ ...prev, searchQuery: e.target.value }))}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <span className="absolute left-3 top-2.5 text-gray-400">🔍</span>
            </div>
          )}

          <div className="flex space-x-2">
            {showMainnets && (
              <button
                onClick={() => setState(prev => ({ ...prev, selectedCategory: 'mainnet' }))}
                className={`px-3 py-1 rounded-full text-sm font-medium ${
                  state.selectedCategory === 'mainnet'
                    ? 'bg-blue-100 text-blue-700'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                主网
              </button>
            )}
            {showTestnets && (
              <button
                onClick={() => setState(prev => ({ ...prev, selectedCategory: 'testnet' }))}
                className={`px-3 py-1 rounded-full text-sm font-medium ${
                  state.selectedCategory === 'testnet'
                    ? 'bg-orange-100 text-orange-700'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                测试网
              </button>
            )}
            {showHistory && (
              <button
                onClick={() => setState(prev => ({ ...prev, selectedCategory: 'history' }))}
                className={`px-3 py-1 rounded-full text-sm font-medium ${
                  state.selectedCategory === 'history'
                    ? 'bg-purple-100 text-purple-700'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                历史
              </button>
            )}
            <button
              onClick={() => setState(prev => ({ ...prev, selectedCategory: 'all' }))}
              className={`px-3 py-1 rounded-full text-sm font-medium ${
                state.selectedCategory === 'all'
                  ? 'bg-gray-200 text-gray-800'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              全部
            </button>
          </div>
        </div>
      </div>

      {/* 网络列表 */}
      <div className="max-h-96 overflow-y-auto">
        {filteredNetworks.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            <span className="text-4xl mb-2 block">🔍</span>
            <p>没有找到匹配的网络</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {filteredNetworks.map((network) => {
              const status = getNetworkStatusDisplay(network);
              const validation = state.validationResults[network.name];
              const isActive = network.name === state.currentNetwork;
              
              return (
                <div
                  key={network.name}
                  className={`p-4 hover:bg-gray-50 cursor-pointer transition-colors ${
                    isActive ? 'bg-blue-50 border-r-4 border-blue-500' : ''
                  }`}
                  onClick={() => handleNetworkSwitch(network.name)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <span className="text-xl">{getNetworkIcon(network.name)}</span>
                      <div>
                        <div className="font-medium text-gray-900 flex items-center space-x-2">
                          <span>{network.displayName}</span>
                          {isActive && <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full">当前</span>}
                          {network.features.includes('testnet') && (
                            <span className="text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded-full">测试网</span>
                          )}
                        </div>
                        <div className="text-sm text-gray-500">
                          {network.config.tokenSymbol} • {network.endpoints.length} 个端点
                        </div>
                        {validation && validation.warnings.length > 0 && (
                          <div className="text-xs text-yellow-600 mt-1">
                            ⚠️ {validation.warnings[0]}
                          </div>
                        )}
                      </div>
                    </div>
                    
                    <div className="text-right">
                      <div className={`text-sm ${status.color} flex items-center space-x-1`}>
                        <span>{status.icon}</span>
                        <span>{status.text}</span>
                      </div>
                      {network.healthScore !== undefined && (
                        <div className={`text-xs mt-1 px-2 py-1 rounded-full ${getHealthScoreDisplay(network.healthScore).bg} ${getHealthScoreDisplay(network.healthScore).color}`}>
                          {Math.round(network.healthScore * 100)}%
                        </div>
                      )}
                      {network.lastConnected && (
                        <div className="text-xs text-gray-400 mt-1">
                          最后连接: {new Date(network.lastConnected).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 详细信息 */}
                  {!compact && state.showDetails && (
                    <div className="mt-3 pt-3 border-t border-gray-200">
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="text-gray-500">网络ID:</span>
                          <span className="ml-2 font-mono">{network.config.metadata?.networkId || 'N/A'}</span>
                        </div>
                        <div>
                          <span className="text-gray-500">前缀:</span>
                          <span className="ml-2 font-mono">{network.config.prefix}</span>
                        </div>
                        <div>
                          <span className="text-gray-500">小数位:</span>
                          <span className="ml-2 font-mono">{network.config.decimals}</span>
                        </div>
                        <div>
                          <span className="text-gray-500">特性:</span>
                          <span className="ml-2">{network.features.slice(0, 3).join(', ')}</span>
                        </div>
                      </div>
                      
                      {network.endpoints.length > 0 && (
                        <div className="mt-2">
                          <span className="text-gray-500 text-sm">端点:</span>
                          <div className="mt-1 space-y-1">
                            {network.endpoints.slice(0, 2).map((endpoint, index) => (
                              <div key={index} className="text-xs font-mono text-gray-600 bg-gray-100 px-2 py-1 rounded">
                                {endpoint}
                              </div>
                            ))}
                            {network.endpoints.length > 2 && (
                              <div className="text-xs text-gray-500">
                                还有 {network.endpoints.length - 2} 个端点...
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 底部操作栏 */}
      <div className="p-4 border-t border-gray-200 bg-gray-50">
        <div className="flex items-center justify-between">
          <div className="text-sm text-gray-600">
            {filteredNetworks.length} 个网络可用
          </div>
          <div className="flex space-x-2">
            <button
              onClick={() => setState(prev => ({ ...prev, showDetails: !prev.showDetails }))}
              className="text-sm text-blue-600 hover:text-blue-800"
            >
              {state.showDetails ? '隐藏详情' : '显示详情'}
            </button>
            <button
              onClick={updateNetworkInfo}
              className="text-sm text-gray-600 hover:text-gray-800"
            >
              刷新
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NetworkSelector;