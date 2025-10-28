import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { supabase } from '@/lib/supabase'
import { AlertTriangle, Bell, CheckCircle, XCircle, Activity } from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts'

export function MonitoringPage() {
  const { t } = useTranslation(['monitoring', 'common'])
  const [alerts, setAlerts] = useState<any[]>([])
  const [metrics, setMetrics] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadMonitoringData()
    const interval = setInterval(loadMonitoringData, 30000) // Refresh every 30s
    return () => clearInterval(interval)
  }, [])

  async function loadMonitoringData() {
    try {
      const { data: alertData } = await supabase
        .from('monitoring_alerts')
        .select('*')
        .order('triggered_at', { ascending: false })
        .limit(20)

      if (alertData) setAlerts(alertData)

      const { data: metricsData } = await supabase
        .from('system_metrics')
        .select('*')
        .order('recorded_at', { ascending: false })
        .limit(100)

      if (metricsData) setMetrics(metricsData)
    } catch (error) {
      console.error('Error loading monitoring data:', error)
    } finally {
      setLoading(false)
    }
  }

  async function acknowledgeAlert(alertId: string, userId: string) {
    try {
      await supabase
        .from('monitoring_alerts')
        .update({ 
          acknowledged: true,
          acknowledged_by: userId,
          acknowledged_at: new Date().toISOString()
        })
        .eq('id', alertId)

      loadMonitoringData()
    } catch (error) {
      console.error('Error acknowledging alert:', error)
    }
  }

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'critical':
        return <XCircle className="w-5 h-5 text-error-500" />
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-warning-500" />
      default:
        return <Bell className="w-5 h-5 text-info-500" />
    }
  }

  const getSeverityBadge = (severity: string) => {
    const styles = {
      critical: 'bg-error-50 text-error-500',
      warning: 'bg-warning-50 text-warning-500',
      info: 'bg-info-50 text-info-500',
    }
    return styles[severity as keyof typeof styles] || styles.info
  }

  // Prepare chart data
  const tpsData = metrics
    .filter(m => m.metric_type === 'tps')
    .slice(0, 20)
    .reverse()
    .map(m => ({
      time: new Date(m.recorded_at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      value: m.metric_value,
    }))

  const successRateData = metrics
    .filter(m => m.metric_type === 'success_rate')
    .slice(0, 20)
    .reverse()
    .map(m => ({
      time: new Date(m.recorded_at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      value: m.metric_value,
    }))

  const currentMetrics = {
    tps: metrics.find(m => m.metric_type === 'tps')?.metric_value || 0,
    successRate: metrics.find(m => m.metric_type === 'success_rate')?.metric_value || 0,
    avgLatency: metrics.find(m => m.metric_type === 'avg_latency')?.metric_value || 0,
    queueLength: metrics.find(m => m.metric_type === 'queue_length')?.metric_value || 0,
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-neutral-800">{t('monitoring:title')}</h1>
        <p className="text-neutral-600 mt-2">{t('monitoring:subtitle')}</p>
      </div>

      {/* Real-time Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-lg shadow-card">
          <div className="flex items-center justify-between mb-4">
            <Activity className="w-6 h-6 text-primary-500" />
            <span className="px-2 py-1 bg-success-50 text-success-500 text-xs font-semibold rounded-full">
              {t('monitoring:realtime')}
            </span>
          </div>
          <h3 className="text-sm font-medium text-neutral-600 mb-2">{t('monitoring:tps')}</h3>
          <p className="text-3xl font-bold text-neutral-800">{currentMetrics.tps.toFixed(1)}</p>
          <p className="text-xs text-neutral-500 mt-2">{t('monitoring:tpsUnit')}</p>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-card">
          <div className="flex items-center justify-between mb-4">
            <CheckCircle className="w-6 h-6 text-success-500" />
            <span className="px-2 py-1 bg-success-50 text-success-500 text-xs font-semibold rounded-full">
              {t('monitoring:realtime')}
            </span>
          </div>
          <h3 className="text-sm font-medium text-neutral-600 mb-2">{t('monitoring:successRate')}</h3>
          <p className="text-3xl font-bold text-neutral-800">{currentMetrics.successRate.toFixed(1)}%</p>
          <p className="text-xs text-neutral-500 mt-2">{t('monitoring:recentHour')}</p>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-card">
          <div className="flex items-center justify-between mb-4">
            <Activity className="w-6 h-6 text-info-500" />
            <span className="px-2 py-1 bg-info-50 text-info-500 text-xs font-semibold rounded-full">
              {t('monitoring:realtime')}
            </span>
          </div>
          <h3 className="text-sm font-medium text-neutral-600 mb-2">{t('monitoring:avgLatency')}</h3>
          <p className="text-3xl font-bold text-neutral-800">{currentMetrics.avgLatency.toFixed(2)}s</p>
          <p className="text-xs text-neutral-500 mt-2">{t('monitoring:recentHour')}</p>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-card">
          <div className="flex items-center justify-between mb-4">
            <AlertTriangle className="w-6 h-6 text-warning-500" />
            <span className="px-2 py-1 bg-warning-50 text-warning-500 text-xs font-semibold rounded-full">
              {t('monitoring:realtime')}
            </span>
          </div>
          <h3 className="text-sm font-medium text-neutral-600 mb-2">{t('monitoring:queueLength')}</h3>
          <p className="text-3xl font-bold text-neutral-800">{currentMetrics.queueLength}</p>
          <p className="text-xs text-neutral-500 mt-2">{t('monitoring:pendingTransactions')}</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow-card">
          <h2 className="text-xl font-semibold text-neutral-800 mb-6">{t('monitoring:tpsTrend')}</h2>
          <ResponsiveContainer width="100%" height={250}>
            {/* @ts-ignore - Recharts types issue */}
            <LineChart data={tpsData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
              {/* @ts-ignore */}
              <XAxis dataKey="time" stroke="#9CA3AF" style={{ fontSize: '12px' }} />
              {/* @ts-ignore */}
              <YAxis stroke="#9CA3AF" style={{ fontSize: '12px' }} />
              {/* @ts-ignore */}
              <Tooltip />
              {/* @ts-ignore */}
              <Line type="monotone" dataKey="value" stroke="#6366F1" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-card">
          <h2 className="text-xl font-semibold text-neutral-800 mb-6">{t('monitoring:successRateTrend')}</h2>
          <ResponsiveContainer width="100%" height={250}>
            {/* @ts-ignore - Recharts types issue */}
            <LineChart data={successRateData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
              {/* @ts-ignore */}
              <XAxis dataKey="time" stroke="#9CA3AF" style={{ fontSize: '12px' }} />
              {/* @ts-ignore */}
              <YAxis stroke="#9CA3AF" style={{ fontSize: '12px' }} domain={[90, 100]} />
              {/* @ts-ignore */}
              <Tooltip />
              {/* @ts-ignore */}
              <Line type="monotone" dataKey="value" stroke="#10B981" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Active Alerts */}
      <div className="bg-white p-6 rounded-lg shadow-card">
        <h2 className="text-xl font-semibold text-neutral-800 mb-6">{t('monitoring:activeAlerts.title')}</h2>
        <div className="space-y-4">
          {alerts.filter(a => !a.acknowledged).length > 0 ? (
            alerts.filter(a => !a.acknowledged).map((alert) => (
              <div key={alert.id} className="flex items-start space-x-4 p-4 border border-neutral-200 rounded-lg">
                <div className="flex-shrink-0 mt-1">
                  {getSeverityIcon(alert.severity)}
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-3">
                      <span className="text-sm font-semibold text-neutral-800">{alert.alert_type}</span>
                      <span className={`px-2 py-1 text-xs font-semibold rounded-full ${getSeverityBadge(alert.severity)}`}>
                        {alert.severity}
                      </span>
                    </div>
                    <span className="text-xs text-neutral-500">
                      {new Date(alert.triggered_at).toLocaleString('zh-CN')}
                    </span>
                  </div>
                  <p className="text-sm text-neutral-600 mb-3">{alert.message}</p>
                  <button
                    onClick={() => acknowledgeAlert(alert.id, 'current_user_id')}
                    className="px-3 py-1 text-sm bg-primary-500 text-white rounded-md hover:bg-primary-700 transition-colors"
                  >
                    {t('monitoring:activeAlerts.acknowledge')}
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-8 text-neutral-500">
              {t('monitoring:activeAlerts.noAlerts')}
            </div>
          )}
        </div>
      </div>

      {/* Alert History */}
      <div className="bg-white p-6 rounded-lg shadow-card">
        <h2 className="text-xl font-semibold text-neutral-800 mb-6">{t('monitoring:alertHistory.title')}</h2>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-neutral-100">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 uppercase">{t('monitoring:alertHistory.time')}</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 uppercase">{t('monitoring:alertHistory.type')}</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 uppercase">{t('monitoring:alertHistory.severity')}</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 uppercase">{t('monitoring:alertHistory.message')}</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 uppercase">{t('monitoring:alertHistory.status')}</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-neutral-200">
              {alerts.slice(0, 10).map((alert) => (
                <tr key={alert.id} className="hover:bg-neutral-50">
                  <td className="px-6 py-4 text-sm text-neutral-600">
                    {new Date(alert.triggered_at).toLocaleString('zh-CN')}
                  </td>
                  <td className="px-6 py-4 text-sm text-neutral-800">{alert.alert_type}</td>
                  <td className="px-6 py-4">
                    <span className={`px-3 py-1 inline-flex text-xs font-semibold rounded-full ${getSeverityBadge(alert.severity)}`}>
                      {alert.severity}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-neutral-600">{alert.message}</td>
                  <td className="px-6 py-4">
                    {alert.acknowledged ? (
                      <span className="px-3 py-1 bg-success-50 text-success-500 text-xs font-semibold rounded-full">
                        {t('monitoring:alertHistory.acknowledged')}
                      </span>
                    ) : (
                      <span className="px-3 py-1 bg-warning-50 text-warning-500 text-xs font-semibold rounded-full">
                        {t('monitoring:alertHistory.pending')}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
