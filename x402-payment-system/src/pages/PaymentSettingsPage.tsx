import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { Save } from 'lucide-react'

export function PaymentSettingsPage() {
  const { user } = useAuth()
  const [settings, setSettings] = useState({
    chain_id: 'ethereum-1',
    usdc_address: '',
    rpc_endpoint: '',
    authorization_mode: 'TransferWithAuthorization',
    payment_timeout: 30,
    gas_limit: 21000,
    facilitator_endpoint: '',
    facilitator_api_key: '',
    nonce_management: true,
    valid_after: 0,
    valid_before: 3600,
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    loadSettings()
  }, [])

  async function loadSettings() {
    if (!user) return
    
    try {
      const { data } = await supabase
        .from('payment_settings')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle()

      if (data) {
        setSettings(data)
      }
    } catch (error) {
      console.error('Error loading settings:', error)
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!user) return

    setSaving(true)
    setMessage('')

    try {
      const { data: existing } = await supabase
        .from('payment_settings')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle()

      if (existing) {
        await supabase
          .from('payment_settings')
          .update(settings)
          .eq('user_id', user.id)
      } else {
        await supabase
          .from('payment_settings')
          .insert([{ ...settings, user_id: user.id }])
      }

      setMessage('配置保存成功')
    } catch (error: any) {
      setMessage('保存失败: ' + error.message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="text-center py-8">加载中...</div>
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-neutral-800">支付配置</h1>
        <p className="text-neutral-600 mt-2">配置X402协议支付参数和网络设置</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Network Configuration */}
        <div className="bg-white p-6 rounded-lg shadow-card">
          <h2 className="text-xl font-semibold text-neutral-800 mb-6">网络配置</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-2">链ID</label>
              <input
                type="text"
                value={settings.chain_id}
                onChange={(e) => setSettings({ ...settings, chain_id: e.target.value })}
                className="w-full px-4 py-3 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-2">USDC合约地址</label>
              <input
                type="text"
                value={settings.usdc_address}
                onChange={(e) => setSettings({ ...settings, usdc_address: e.target.value })}
                className="w-full px-4 py-3 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                placeholder="0x..."
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-neutral-700 mb-2">RPC端点</label>
              <input
                type="text"
                value={settings.rpc_endpoint}
                onChange={(e) => setSettings({ ...settings, rpc_endpoint: e.target.value })}
                className="w-full px-4 py-3 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                placeholder="https://..."
              />
            </div>
          </div>
        </div>

        {/* Authorization Configuration */}
        <div className="bg-white p-6 rounded-lg shadow-card">
          <h2 className="text-xl font-semibold text-neutral-800 mb-6">授权方案设置</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-2">授权模式</label>
              <div className="space-y-2">
                <label className="flex items-center space-x-3">
                  <input
                    type="radio"
                    value="TransferWithAuthorization"
                    checked={settings.authorization_mode === 'TransferWithAuthorization'}
                    onChange={(e) => setSettings({ ...settings, authorization_mode: e.target.value })}
                    className="w-4 h-4 text-primary-500 focus:ring-primary-500"
                  />
                  <span className="text-sm text-neutral-700">TransferWithAuthorization（推荐）</span>
                </label>
                <label className="flex items-center space-x-3">
                  <input
                    type="radio"
                    value="permit"
                    checked={settings.authorization_mode === 'permit'}
                    onChange={(e) => setSettings({ ...settings, authorization_mode: e.target.value })}
                    className="w-4 h-4 text-primary-500 focus:ring-primary-500"
                  />
                  <span className="text-sm text-neutral-700">Permit</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Payment Parameters */}
        <div className="bg-white p-6 rounded-lg shadow-card">
          <h2 className="text-xl font-semibold text-neutral-800 mb-6">支付参数</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-2">支付超时（秒）</label>
              <input
                type="number"
                value={settings.payment_timeout}
                onChange={(e) => setSettings({ ...settings, payment_timeout: parseInt(e.target.value) })}
                className="w-full px-4 py-3 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-2">Gas限制</label>
              <input
                type="number"
                value={settings.gas_limit}
                onChange={(e) => setSettings({ ...settings, gas_limit: parseInt(e.target.value) })}
                className="w-full px-4 py-3 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>
        </div>

        {/* Facilitator Configuration */}
        <div className="bg-white p-6 rounded-lg shadow-card">
          <h2 className="text-xl font-semibold text-neutral-800 mb-6">促进器配置</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-2">促进器端点URL</label>
              <input
                type="text"
                value={settings.facilitator_endpoint}
                onChange={(e) => setSettings({ ...settings, facilitator_endpoint: e.target.value })}
                className="w-full px-4 py-3 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                placeholder="https://facilitator.example.com"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-2">促进器API密钥</label>
              <input
                type="password"
                value={settings.facilitator_api_key}
                onChange={(e) => setSettings({ ...settings, facilitator_api_key: e.target.value })}
                className="w-full px-4 py-3 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                placeholder="••••••••"
              />
            </div>
          </div>
        </div>

        {message && (
          <div className={`p-4 rounded-md ${message.includes('成功') ? 'bg-success-50 text-success-500' : 'bg-error-50 text-error-500'}`}>
            {message}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="flex items-center space-x-2 px-6 py-3 bg-primary-500 text-white font-semibold rounded-md hover:bg-primary-700 transition-colors disabled:bg-neutral-400"
        >
          <Save className="w-5 h-5" />
          <span>{saving ? '保存中...' : '保存配置'}</span>
        </button>
      </form>
    </div>
  )
}
