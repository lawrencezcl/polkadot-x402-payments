import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { supabase } from '@/lib/supabase'
import { Link2, Activity, CheckCircle, AlertCircle, TrendingUp } from 'lucide-react'

export function BlockchainPage() {
  const [networks, setNetworks] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadBlockchainData()
    const interval = setInterval(loadBlockchainData, 60000) // Refresh every 60s
    return () => clearInterval(interval)
  }, [])

  async function loadBlockchainData() {
    try {
      const { data } = await supabase
        .from('blockchain_networks')
        .select('*')
        .order('network_name', { ascending: true })

      if (data) setNetworks(data)
    } catch (error) {
      console.error('Error loading blockchain data:', error)
    } finally {
      setLoading(false)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-success-50 text-success-500'
      case 'maintenance':
        return 'bg-warning-50 text-warning-500'
      case 'inactive':
        return 'bg-error-50 text-error-500'
      default:
        return 'bg-neutral-50 text-neutral-500'
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'active':
        return <CheckCircle className="w-5 h-5 text-success-500" />
      case 'maintenance':
        return <AlertCircle className="w-5 h-5 text-warning-500" />
      case 'inactive':
        return <AlertCircle className="w-5 h-5 text-error-500" />
      default:
        return <Activity className="w-5 h-5 text-neutral-500" />
    }
  }

  const getStatusText = (status: string) => {
    const text = {
      active: '正常',
      maintenance: '维护中',
      inactive: '不可用',
    }
    return text[status as keyof typeof text] || status
  }

  const getNetworkTypeColor = (type: string) => {
    const colors = {
      EVM: 'bg-primary-50 text-primary-500',
      SVM: 'bg-info-50 text-info-500',
      Polkadot: 'bg-purple-50 text-purple-500',
    }
    return colors[type as keyof typeof colors] || 'bg-neutral-50 text-neutral-500'
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-neutral-800">区块链集成</h1>
        <p className="text-neutral-600 mt-2">波卡和多链网络配置与监控</p>
      </div>

      {/* Network Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-lg shadow-card">
          <div className="flex items-center justify-between mb-4">
            <Link2 className="w-6 h-6 text-primary-500" />
          </div>
          <h3 className="text-sm font-medium text-neutral-600 mb-2">支持网络</h3>
          <p className="text-3xl font-bold text-neutral-800">{networks.length}</p>
          <p className="text-xs text-neutral-500 mt-2">已配置区块链</p>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-card">
          <div className="flex items-center justify-between mb-4">
            <CheckCircle className="w-6 h-6 text-success-500" />
          </div>
          <h3 className="text-sm font-medium text-neutral-600 mb-2">活跃网络</h3>
          <p className="text-3xl font-bold text-neutral-800">
            {networks.filter(n => n.status === 'active').length}
          </p>
          <p className="text-xs text-neutral-500 mt-2">正常运行中</p>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-card">
          <div className="flex items-center justify-between mb-4">
            <TrendingUp className="w-6 h-6 text-info-500" />
          </div>
          <h3 className="text-sm font-medium text-neutral-600 mb-2">平均延迟</h3>
          <p className="text-3xl font-bold text-neutral-800">
            {networks.length > 0
              ? Math.round(networks.reduce((sum, n) => sum + (n.latency_ms || 0), 0) / networks.length)
              : 0}ms
          </p>
          <p className="text-xs text-neutral-500 mt-2">网络响应时间</p>
        </div>
      </div>

      {/* Network Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {networks.map((network) => (
          <div key={network.id} className="bg-white p-6 rounded-lg shadow-card hover:shadow-card-hover transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                {getStatusIcon(network.status)}
                <h3 className="text-lg font-semibold text-neutral-800">{network.network_name}</h3>
              </div>
              <span className={`px-3 py-1 text-xs font-semibold rounded-full ${getNetworkTypeColor(network.network_type)}`}>
                {network.network_type}
              </span>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-neutral-600">链ID</span>
                <code className="text-sm font-mono text-neutral-800 bg-neutral-100 px-2 py-1 rounded">
                  {network.chain_id}
                </code>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm text-neutral-600">状态</span>
                <span className={`px-3 py-1 text-xs font-semibold rounded-full ${getStatusColor(network.status)}`}>
                  {getStatusText(network.status)}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm text-neutral-600">区块高度</span>
                <span className="text-sm font-medium text-neutral-800">
                  {network.block_height?.toLocaleString() || '-'}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm text-neutral-600">延迟</span>
                <span className="text-sm font-medium text-neutral-800">
                  {network.latency_ms || 0}ms
                </span>
              </div>

              <div className="pt-3 border-t border-neutral-200">
                <span className="text-xs text-neutral-500">
                  最后检查: {network.last_checked 
                    ? new Date(network.last_checked).toLocaleString('zh-CN')
                    : '-'
                  }
                </span>
              </div>

              {network.metadata && (
                <div className="pt-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-neutral-600">原生代币</span>
                    <span className="font-medium text-neutral-800">
                      {network.metadata.native_token}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* XCM Configuration */}
      <div className="bg-white p-6 rounded-lg shadow-card">
        <h2 className="text-xl font-semibold text-neutral-800 mb-6">XCM跨链配置</h2>
        <div className="space-y-4">
          <div className="p-4 bg-primary-50 border border-primary-200 rounded-lg">
            <h3 className="text-sm font-semibold text-primary-700 mb-2">Polkadot XCM</h3>
            <p className="text-sm text-neutral-700 mb-4">
              跨链消息传递（XCM）允许在波卡生态系统中的不同平行链之间进行资产转移和通信。
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-2">资产转移模型</label>
                <select className="w-full px-3 py-2 border border-neutral-300 rounded-md text-sm">
                  <option>ReserveAssetDeposited</option>
                  <option>WithdrawAsset</option>
                  <option>TransferAsset</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-2">权重管理</label>
                <input
                  type="number"
                  defaultValue={1000000000}
                  className="w-full px-3 py-2 border border-neutral-300 rounded-md text-sm"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Wallet Integration */}
      <div className="bg-white p-6 rounded-lg shadow-card">
        <h2 className="text-xl font-semibold text-neutral-800 mb-6">钱包集成状态</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { name: 'Polkadot.js', status: 'active', version: 'v0.44.1' },
            { name: 'WalletConnect', status: 'active', version: 'v2.0' },
            { name: 'Ledger', status: 'active', version: 'v1.5.2' },
          ].map((wallet) => (
            <div key={wallet.name} className="p-4 border border-neutral-200 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-semibold text-neutral-800">{wallet.name}</h3>
                <CheckCircle className="w-5 h-5 text-success-500" />
              </div>
              <p className="text-xs text-neutral-600">版本: {wallet.version}</p>
              <span className="mt-2 inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-success-50 text-success-500">
                已集成
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
