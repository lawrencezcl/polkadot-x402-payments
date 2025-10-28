import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { 
  TrendingUp, 
  DollarSign, 
  Smartphone, 
  CheckCircle, 
  ArrowRight,
  Activity,
  FileText,
  Code,
  Plus
} from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { CreatePaymentDialog } from '@/components/ui/CreatePaymentDialog'

interface KPIData {
  avgSettlementTime: string
  successRate: string
  activeDevices: number
  todayTransactions: number
}

export function DashboardPage() {
  const { t } = useTranslation(['dashboard', 'common'])
  const [kpiData, setKpiData] = useState<KPIData>({
    avgSettlementTime: '2.1s',
    successRate: '98.7%',
    activeDevices: 342,
    todayTransactions: 15678,
  })
  const [recentTransactions, setRecentTransactions] = useState<any[]>([])
  const [chartData, setChartData] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [showPaymentDialog, setShowPaymentDialog] = useState(false)

  useEffect(() => {
    loadDashboardData()
  }, [])

  async function loadDashboardData() {
    setLoading(true)
    try {
      // Load recent transactions
      const { data: transactions } = await supabase
        .from('transactions')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(10)

      if (transactions) {
        setRecentTransactions(transactions)
      }

      // Load metrics data
      const { data: metrics } = await supabase
        .from('system_metrics')
        .select('*')
        .order('recorded_at', { ascending: false })
        .limit(20)

      if (metrics) {
        // Update KPI data from metrics
        const latestMetrics = metrics.reduce((acc: any, metric: any) => {
          acc[metric.metric_type] = metric.metric_value
          return acc
        }, {})

        if (latestMetrics.avg_latency) {
          setKpiData(prev => ({ ...prev, avgSettlementTime: `${latestMetrics.avg_latency}s` }))
        }
        if (latestMetrics.success_rate) {
          setKpiData(prev => ({ ...prev, successRate: `${latestMetrics.success_rate}%` }))
        }
        if (latestMetrics.active_devices) {
          setKpiData(prev => ({ ...prev, activeDevices: latestMetrics.active_devices }))
        }
        if (latestMetrics.total_transactions_today) {
          setKpiData(prev => ({ ...prev, todayTransactions: latestMetrics.total_transactions_today }))
        }

        // Prepare chart data (mock data for demonstration)
        const hours = []
        for (let i = 23; i >= 0; i--) {
          hours.push({
            time: `${i}:00`,
            transactions: Math.floor(Math.random() * 500) + 200,
            successRate: 95 + Math.random() * 4,
          })
        }
        setChartData(hours.reverse())
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error)
    } finally {
      setLoading(false)
    }
  }

  const kpiCards = [
    {
      title: t('dashboard:kpi.settlementTime'),
      value: kpiData.avgSettlementTime,
      icon: TrendingUp,
      color: 'text-primary-500',
      bg: 'bg-primary-50',
    },
    {
      title: t('dashboard:kpi.successRate'),
      value: kpiData.successRate,
      icon: CheckCircle,
      color: 'text-success-500',
      bg: 'bg-success-50',
    },
    {
      title: t('dashboard:kpi.deviceCount'),
      value: kpiData.activeDevices.toLocaleString(),
      icon: Smartphone,
      color: 'text-info-500',
      bg: 'bg-blue-50',
    },
    {
      title: t('dashboard:kpi.todayTransactions'),
      value: kpiData.todayTransactions.toLocaleString(),
      icon: DollarSign,
      color: 'text-warning-500',
      bg: 'bg-warning-50',
    },
  ]

  const quickActions = [
    { name: t('dashboard:quickActions.createPayment'), action: () => setShowPaymentDialog(true), icon: Plus, primary: true },
    { name: t('dashboard:quickActions.viewTransactions'), href: '/transactions', icon: FileText },
    { name: t('dashboard:quickActions.apiDocumentation'), href: '/developer', icon: Code },
  ]

  const getStatusBadge = (status: string) => {
    const styles = {
      completed: 'bg-success-50 text-success-500',
      pending: 'bg-warning-50 text-warning-500',
      failed: 'bg-error-50 text-error-500',
      processing: 'bg-blue-50 text-info-500',
    }
    return styles[status as keyof typeof styles] || styles.pending
  }

  const getStatusText = (status: string) => {
    const text = {
      completed: t('common:status.completed'),
      pending: t('common:status.pending'),
      failed: t('common:status.failed'),
      processing: t('common:status.processing'),
    }
    return text[status as keyof typeof text] || status
  }

  if (loading) {
    return (
      <div className="space-y-8">
        <h1 className="text-3xl font-bold text-neutral-800">{t('dashboard:title')}</h1>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white p-6 rounded-lg shadow-card animate-shimmer h-32" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-bold text-neutral-800">{t('dashboard:title')}</h1>
        <p className="text-neutral-600 mt-2">{t('dashboard:subtitle')}</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {kpiCards.map((card) => {
          const Icon = card.icon
          return (
            <div key={card.title} className="bg-white p-6 rounded-lg shadow-card hover:shadow-card-hover transition-shadow duration-base">
              <div className="flex items-center justify-between mb-4">
                <div className={`p-3 rounded-lg ${card.bg}`}>
                  <Icon className={`w-6 h-6 ${card.color}`} />
                </div>
              </div>
              <h3 className="text-sm font-medium text-neutral-600 mb-2">{card.title}</h3>
              <p className="text-4xl font-bold text-neutral-800">{card.value}</p>
            </div>
          )
        })}
      </div>

      {/* Charts and Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Transaction Trend Chart */}
        <div className="lg:col-span-2 bg-white p-6 rounded-lg shadow-card">
          <h2 className="text-xl font-semibold text-neutral-800 mb-6">{t('dashboard:charts.transactionTrend24h')}</h2>
          <ResponsiveContainer width="100%" height={300}>
            {/* @ts-ignore - Recharts types issue */}
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
              {/* @ts-expect-error */}
              <XAxis 
                dataKey="time" 
                stroke="#9CA3AF" 
                style={{ fontSize: '12px' }}
              />
              {/* @ts-expect-error */}
              <YAxis 
                stroke="#9CA3AF" 
                style={{ fontSize: '12px' }}
              />
              {/* @ts-expect-error */}
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: 'white', 
                  border: '1px solid #E5E7EB',
                  borderRadius: '8px',
                  fontSize: '14px'
                }}
              />
              {/* @ts-expect-error */}
              <Line 
                type="monotone" 
                dataKey="transactions" 
                stroke="#6366F1" 
                strokeWidth={2}
                dot={{ fill: '#6366F1', r: 4 }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Quick Actions */}
        <div className="bg-white p-6 rounded-lg shadow-card">
          <h2 className="text-xl font-semibold text-neutral-800 mb-6">{t('dashboard:quickActions.title')}</h2>
          <div className="space-y-3">
            {quickActions.map((action) => {
              const Icon = action.icon
              if (action.action) {
                return (
                  <button
                    key={action.name}
                    onClick={action.action}
                    className={`w-full flex items-center justify-between p-4 border rounded-lg transition-all duration-base group ${
                      action.primary
                        ? 'bg-primary-500 border-primary-500 text-white hover:bg-primary-700'
                        : 'border-neutral-200 hover:bg-primary-50 hover:border-primary-500'
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <Icon className={`w-5 h-5 ${action.primary ? 'text-white' : 'text-neutral-600 group-hover:text-primary-500'}`} />
                      <span className={`font-medium ${action.primary ? 'text-white' : 'text-neutral-800'}`}>{action.name}</span>
                    </div>
                    <ArrowRight className={`w-5 h-5 ${action.primary ? 'text-white' : 'text-neutral-400 group-hover:text-primary-500'}`} />
                  </button>
                )
              }
              return (
                <Link
                  key={action.name}
                  to={action.href!}
                  className="flex items-center justify-between p-4 border border-neutral-200 rounded-lg hover:bg-primary-50 hover:border-primary-500 transition-all duration-base group"
                >
                  <div className="flex items-center space-x-3">
                    <Icon className="w-5 h-5 text-neutral-600 group-hover:text-primary-500" />
                    <span className="font-medium text-neutral-800">{action.name}</span>
                  </div>
                  <ArrowRight className="w-5 h-5 text-neutral-400 group-hover:text-primary-500" />
                </Link>
              )
            })}
          </div>

          {/* System Status */}
          <div className="mt-6 pt-6 border-t border-neutral-200">
            <h3 className="text-sm font-medium text-neutral-700 mb-3">{t('dashboard:systemStatus.title')}</h3>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-neutral-600">{t('dashboard:systemStatus.facilitator')}</span>
                <span className="flex items-center space-x-2">
                  <Activity className="w-4 h-4 text-success-500" />
                  <span className="text-sm font-medium text-success-500">{t('dashboard:systemStatus.normal')}</span>
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-neutral-600">{t('dashboard:systemStatus.networkConnection')}</span>
                <span className="flex items-center space-x-2">
                  <Activity className="w-4 h-4 text-success-500" />
                  <span className="text-sm font-medium text-success-500">{t('dashboard:systemStatus.connected')}</span>
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-neutral-600">{t('dashboard:systemStatus.syncStatus')}</span>
                <span className="flex items-center space-x-2">
                  <Activity className="w-4 h-4 text-success-500" />
                  <span className="text-sm font-medium text-success-500">{t('dashboard:systemStatus.syncing')}</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="bg-white rounded-lg shadow-card overflow-hidden">
        <div className="p-6 border-b border-neutral-200">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-neutral-800">{t('dashboard:recentTransactions.title')}</h2>
            <Link 
              to="/transactions" 
              className="text-sm font-medium text-primary-500 hover:text-primary-700 flex items-center space-x-1"
            >
              <span>{t('dashboard:recentTransactions.viewAll')}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-neutral-100">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 uppercase tracking-wider">
                  {t('dashboard:recentTransactions.transactionId')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 uppercase tracking-wider">
                  {t('dashboard:recentTransactions.time')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 uppercase tracking-wider">
                  {t('dashboard:recentTransactions.amount')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 uppercase tracking-wider">
                  {t('dashboard:recentTransactions.asset')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 uppercase tracking-wider">
                  {t('dashboard:recentTransactions.network')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 uppercase tracking-wider">
                  {t('dashboard:recentTransactions.status')}
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-neutral-200">
              {recentTransactions.length > 0 ? (
                recentTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-primary-50 transition-colors duration-fast">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-mono text-neutral-800">
                      {tx.transaction_id.substring(0, 12)}...
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral-600">
                      {new Date(tx.created_at).toLocaleString('zh-CN')}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-neutral-800">
                      ${tx.amount}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral-600">
                      {tx.asset_type}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral-600">
                      {tx.network}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-3 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusBadge(tx.status)}`}>
                        {getStatusText(tx.status)}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-sm text-neutral-500">
                    {t('dashboard:recentTransactions.noTransactions')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 支付创建对话框 */}
      <CreatePaymentDialog
        isOpen={showPaymentDialog}
        onClose={() => setShowPaymentDialog(false)}
        onSuccess={() => {
          loadDashboardData() // 刷新数据
          setShowPaymentDialog(false)
        }}
      />
    </div>
  )
}
