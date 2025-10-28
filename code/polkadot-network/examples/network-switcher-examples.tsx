/**
 * 多测试网切换功能使用示例
 * 演示如何使用 NetworkSwitcher 和 NetworkSelector 组件
 */

import React, { useState, useEffect } from 'react';
import { NetworkSwitcher, NetworkInfo } from '../managers/network-switcher';
import NetworkSelector from '../components/NetworkSelector';

// 示例1: 基础使用
export function BasicUsageExample() {
  const [switcher] = useState(() => new NetworkSwitcher());
  const [currentNetwork, setCurrentNetwork] = useState<string>('');
  const [isConnected, setIsConnected] = useState<boolean>(false);

  useEffect(() => {
    // 初始化网络切换器
    const initialize = async () => {
      try {
        await switcher.initialize();
        console.log('网络切换器初始化成功');
      } catch (error) {
        console.error('初始化失败:', error);
      }
    };

    initialize();

    // 监听网络变化
    switcher.on('switchComplete', (event) => {
      setCurrentNetwork(event.data.network);
      console.log(`切换到网络: ${event.data.network}`);
    });

    switcher.on('connected', () => {
      setIsConnected(true);
    });

    switcher.on('disconnected', () => {
      setIsConnected(false);
    });

    return () => {
      switcher.destroy();
    };
  }, [switcher]);

  const handleNetworkChange = (networkName: string, networkInfo: NetworkInfo) => {
    console.log('网络变化:', networkName, networkInfo);
    setCurrentNetwork(networkName);
  };

  const handleConnectionChange = (connected: boolean, status: any) => {
    console.log('连接状态变化:', connected, status);
    setIsConnected(connected);
  };

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-4">基础使用示例</h2>
      
      <div className="mb-4">
        <p>当前网络: {currentNetwork || '未选择'}</p>
        <p>连接状态: {isConnected ? '已连接' : '未连接'}</p>
      </div>

      <NetworkSelector
        switcher={switcher}
        onNetworkChange={handleNetworkChange}
        onConnectionChange={handleConnectionChange}
        showTestnets={true}
        showMainnets={true}
        showHistory={true}
        enableSearch={true}
        compact={false}
      />
    </div>
  );
}

// 示例2: 高级配置
export function AdvancedConfigExample() {
  const [switcher] = useState(() => new NetworkSwitcher({
    defaultNetwork: 'paseo', // 默认使用测试网
    enablePersistence: true, // 启用状态持久化
    autoReconnect: true,     // 启用自动重连
    reconnectDelay: 5000,    // 5秒重连延迟
    maxReconnectAttempts: 3, // 最多重连3次
    enableHealthCheck: true, // 启用健康检查
    healthCheckInterval: 15000, // 15秒检查一次
    fallbackEndpoints: [
      'wss://custom-endpoint.example.com',
      'wss://backup-endpoint.example.com'
    ]
  }));

  const [statistics, setStatistics] = useState<any>({});
  const [networkHistory, setNetworkHistory] = useState<string[]>([]);

  useEffect(() => {
    const initialize = async () => {
      try {
        await switcher.initialize();
        
        // 获取统计信息
        setStatistics(switcher.getStatistics());
        setNetworkHistory(switcher.getNetworkHistory());
      } catch (error) {
        console.error('初始化失败:', error);
      }
    };

    initialize();

    // 监听各种事件
    switcher.on('switchComplete', () => {
      setStatistics(switcher.getStatistics());
      setNetworkHistory(switcher.getNetworkHistory());
    });

    switcher.on('reconnectFailed', (event) => {
      console.log('重连失败:', event.data);
    });

    return () => {
      switcher.destroy();
    };
  }, [switcher]);

  const handleManualSwitch = async (networkName: string) => {
    try {
      await switcher.switchNetwork(networkName, {
        validateConnection: true,
        notifyOnSwitch: true
      });
    } catch (error) {
      console.error('手动切换失败:', error);
    }
  };

  const handleClearHistory = () => {
    switcher.clearPersistenceData();
    setNetworkHistory([]);
    setStatistics({});
  };

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-4">高级配置示例</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <div className="bg-gray-50 p-4 rounded-lg">
          <h3 className="font-semibold mb-2">统计信息</h3>
          <div className="space-y-1 text-sm">
            <p>总连接数: {statistics.totalConnections || 0}</p>
            <p>成功切换: {statistics.successfulSwitches || 0}</p>
            <p>失败切换: {statistics.failedSwitches || 0}</p>
            <p>平均连接时间: {statistics.averageConnectionTime ? `${Math.round(statistics.averageConnectionTime)}ms` : 'N/A'}</p>
          </div>
        </div>

        <div className="bg-gray-50 p-4 rounded-lg">
          <h3 className="font-semibold mb-2">网络历史</h3>
          <div className="space-y-1">
            {networkHistory.length > 0 ? (
              networkHistory.map((network, index) => (
                <span key={index} className="inline-block bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded mr-1 mb-1">
                  {network}
                </span>
              ))
            ) : (
              <p className="text-sm text-gray-500">暂无历史记录</p>
            )}
          </div>
          <button
            onClick={handleClearHistory}
            className="mt-2 text-xs text-red-600 hover:text-red-800"
          >
            清除历史
          </button>
        </div>
      </div>

      <div className="mb-4">
        <h3 className="font-semibold mb-2">手动切换网络</h3>
        <div className="flex flex-wrap gap-2">
          {switcher.getAvailableNetworks().map((network) => (
            <button
              key={network}
              onClick={() => handleManualSwitch(network)}
              className="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 text-sm"
            >
              {network}
            </button>
          ))}
        </div>
      </div>

      <NetworkSelector
        switcher={switcher}
        showTestnets={true}
        showMainnets={true}
        showHistory={true}
        enableSearch={true}
        compact={true}
      />
    </div>
  );
}

// 示例3: 自定义网络配置验证
export function ValidationExample() {
  const [switcher] = useState(() => new NetworkSwitcher());
  const [validationResults, setValidationResults] = useState<Record<string, any>>({});

  useEffect(() => {
    const initialize = async () => {
      try {
        await switcher.initialize();
        
        // 验证所有网络配置
        const results: Record<string, any> = {};
        switcher.getAvailableNetworks().forEach((network) => {
          results[network] = switcher.validateNetworkConfig(network);
        });
        setValidationResults(results);
      } catch (error) {
        console.error('初始化失败:', error);
      }
    };

    initialize();
  }, [switcher]);

  const handleValidateNetwork = (networkName: string) => {
    const result = switcher.validateNetworkConfig(networkName);
    setValidationResults(prev => ({
      ...prev,
      [networkName]: result
    }));
  };

  const handleAddPreferredEndpoint = (networkName: string, endpoint: string) => {
    switcher.addPreferredEndpoint(networkName, endpoint);
    console.log(`为 ${networkName} 添加首选端点: ${endpoint}`);
  };

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-4">网络配置验证示例</h2>
      
      <div className="mb-6">
        <h3 className="font-semibold mb-3">验证结果</h3>
        <div className="space-y-4">
          {Object.entries(validationResults).map(([network, result]) => (
            <div key={network} className="border rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-medium">{network}</h4>
                <span className={`px-2 py-1 rounded text-xs ${
                  result.isValid 
                    ? 'bg-green-100 text-green-800' 
                    : 'bg-red-100 text-red-800'
                }`}>
                  {result.isValid ? '有效' : '无效'}
                </span>
              </div>
              
              {result.errors.length > 0 && (
                <div className="mb-2">
                  <p className="text-sm font-medium text-red-700">错误:</p>
                  <ul className="text-sm text-red-600 list-disc list-inside">
                    {result.errors.map((error: string, index: number) => (
                      <li key={index}>{error}</li>
                    ))}
                  </ul>
                </div>
              )}
              
              {result.warnings.length > 0 && (
                <div className="mb-2">
                  <p className="text-sm font-medium text-yellow-700">警告:</p>
                  <ul className="text-sm text-yellow-600 list-disc list-inside">
                    {result.warnings.map((warning: string, index: number) => (
                      <li key={index}>{warning}</li>
                    ))}
                  </ul>
                </div>
              )}
              
              {result.suggestions.length > 0 && (
                <div className="mb-2">
                  <p className="text-sm font-medium text-blue-700">建议:</p>
                  <ul className="text-sm text-blue-600 list-disc list-inside">
                    {result.suggestions.map((suggestion: string, index: number) => (
                      <li key={index}>{suggestion}</li>
                    ))}
                  </ul>
                </div>
              )}
              
              <button
                onClick={() => handleValidateNetwork(network)}
                className="mt-2 px-3 py-1 bg-blue-500 text-white rounded text-sm hover:bg-blue-600"
              >
                重新验证
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="mb-4">
        <h3 className="font-semibold mb-2">管理首选端点</h3>
        <div className="space-y-2">
          {switcher.getAvailableNetworks().map((network) => (
            <div key={network} className="flex items-center space-x-2">
              <span className="w-20 text-sm font-medium">{network}:</span>
              <input
                type="text"
                placeholder="输入端点URL"
                className="flex-1 px-2 py-1 border rounded text-sm"
                onKeyPress={(e) => {
                  if (e.key === 'Enter') {
                    const endpoint = (e.target as HTMLInputElement).value;
                    if (endpoint) {
                      handleAddPreferredEndpoint(network, endpoint);
                      (e.target as HTMLInputElement).value = '';
                    }
                  }
                }}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// 示例4: 完整应用示例
export function CompleteAppExample() {
  const [switcher] = useState(() => new NetworkSwitcher({
    enablePersistence: true,
    autoReconnect: true,
    enableHealthCheck: true
  }));
  
  const [activeTab, setActiveTab] = useState<'selector' | 'monitor' | 'config'>('selector');
  const [connectionLogs, setConnectionLogs] = useState<string[]>([]);

  useEffect(() => {
    const initialize = async () => {
      try {
        await switcher.initialize();
        addLog('网络切换器初始化成功');
      } catch (error) {
        addLog(`初始化失败: ${error instanceof Error ? error.message : String(error)}`);
      }
    };

    initialize();

    // 监听所有事件用于日志记录
    const events = ['switchStart', 'switchComplete', 'switchFailed', 'connected', 'disconnected', 'error', 'reconnectFailed'];
    events.forEach(eventType => {
      switcher.on(eventType, (event) => {
        const timestamp = new Date().toLocaleTimeString();
        const message = `[${timestamp}] ${event.type}: ${JSON.stringify(event.data)}`;
        addLog(message);
      });
    });

    return () => {
      switcher.destroy();
    };
  }, [switcher]);

  const addLog = (message: string) => {
    setConnectionLogs(prev => [message, ...prev.slice(0, 99)]); // 保留最近100条日志
  };

  const handleNetworkChange = (networkName: string, networkInfo: NetworkInfo) => {
    addLog(`切换到网络: ${networkName} (${networkInfo.displayName})`);
  };

  const handleConnectionChange = (connected: boolean, status: any) => {
    addLog(`连接状态: ${connected ? '已连接' : '未连接'}`);
  };

  const clearLogs = () => {
    setConnectionLogs([]);
  };

  return (
    <div className="min-h-screen bg-gray-100">
      <div className="container mx-auto p-6">
        <h1 className="text-3xl font-bold text-center mb-8">波卡多测试网切换器</h1>
        
        {/* 标签页导航 */}
        <div className="flex justify-center mb-6">
          <div className="bg-white rounded-lg shadow-md p-1 flex">
            <button
              onClick={() => setActiveTab('selector')}
              className={`px-4 py-2 rounded-md font-medium transition-colors ${
                activeTab === 'selector'
                  ? 'bg-blue-500 text-white'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              网络选择器
            </button>
            <button
              onClick={() => setActiveTab('monitor')}
              className={`px-4 py-2 rounded-md font-medium transition-colors ${
                activeTab === 'monitor'
                  ? 'bg-blue-500 text-white'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              连接监控
            </button>
            <button
              onClick={() => setActiveTab('config')}
              className={`px-4 py-2 rounded-md font-medium transition-colors ${
                activeTab === 'config'
                  ? 'bg-blue-500 text-white'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              配置管理
            </button>
          </div>
        </div>

        {/* 标签页内容 */}
        <div className="bg-white rounded-lg shadow-lg p-6">
          {activeTab === 'selector' && (
            <NetworkSelector
              switcher={switcher}
              onNetworkChange={handleNetworkChange}
              onConnectionChange={handleConnectionChange}
              showTestnets={true}
              showMainnets={true}
              showHistory={true}
              enableSearch={true}
              compact={false}
            />
          )}

          {activeTab === 'monitor' && (
            <div>
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-semibold">连接监控</h2>
                <button
                  onClick={clearLogs}
                  className="px-3 py-1 bg-red-500 text-white rounded text-sm hover:bg-red-600"
                >
                  清除日志
                </button>
              </div>
              
              <div className="bg-gray-900 text-green-400 p-4 rounded-lg h-96 overflow-y-auto font-mono text-sm">
                {connectionLogs.length > 0 ? (
                  connectionLogs.map((log, index) => (
                    <div key={index} className="mb-1">
                      {log}
                    </div>
                  ))
                ) : (
                  <div className="text-gray-500">暂无日志记录</div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'config' && (
            <div>
              <h2 className="text-xl font-semibold mb-4">配置管理</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h3 className="font-medium mb-2">当前配置</h3>
                  <div className="bg-gray-50 p-4 rounded-lg space-y-2 text-sm">
                    <div>当前网络: {switcher.getCurrentNetwork()}</div>
                    <div>连接状态: {switcher.isConnected() ? '已连接' : '未连接'}</div>
                    <div>自动重连: {switcher.getUserPreference('autoReconnect') ? '启用' : '禁用'}</div>
                    <div>健康检查: {switcher.getUserPreference('enableHealthCheck') ? '启用' : '禁用'}</div>
                  </div>
                </div>
                
                <div>
                  <h3 className="font-medium mb-2">可用网络</h3>
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <div className="space-y-1 text-sm">
                      {switcher.getAvailableNetworks().map((network) => (
                        <div key={network} className="flex justify-between">
                          <span>{network}</span>
                          <span className="text-gray-500">
                            {switcher.getNetworkGroup(network)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default {
  BasicUsageExample,
  AdvancedConfigExample,
  ValidationExample,
  CompleteAppExample
};