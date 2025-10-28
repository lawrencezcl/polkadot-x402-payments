import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { Copy, Plus, Trash2, Key } from 'lucide-react'

export function DeveloperPage() {
  const { t } = useTranslation(['developer', 'common'])
  const { user } = useAuth()
  const [apiKeys, setApiKeys] = useState<any[]>([])
  const [webhooks, setWebhooks] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [showNewKeyForm, setShowNewKeyForm] = useState(false)
  const [newKeyName, setNewKeyName] = useState('')

  useEffect(() => {
    loadDeveloperData()
  }, [])

  async function loadDeveloperData() {
    if (!user) return

    try {
      const { data: keys } = await supabase
        .from('api_keys')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (keys) setApiKeys(keys)

      const { data: hooks } = await supabase
        .from('webhooks')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (hooks) setWebhooks(hooks)
    } catch (error) {
      console.error('Error loading developer data:', error)
    } finally {
      setLoading(false)
    }
  }

  async function createApiKey() {
    if (!user || !newKeyName.trim()) return

    const newKey = `x402_${Math.random().toString(36).substring(2, 15)}${Math.random().toString(36).substring(2, 15)}`

    try {
      await supabase
        .from('api_keys')
        .insert([{
          user_id: user.id,
          key_name: newKeyName,
          api_key: newKey,
          permissions: { read: true, write: true },
        }])

      setNewKeyName('')
      setShowNewKeyForm(false)
      loadDeveloperData()
    } catch (error) {
      console.error('Error creating API key:', error)
    }
  }

  async function revokeApiKey(keyId: string) {
    try {
      await supabase
        .from('api_keys')
        .update({ revoked: true })
        .eq('id', keyId)

      loadDeveloperData()
    } catch (error) {
      console.error('Error revoking API key:', error)
    }
  }

  function copyToClipboard(text: string) {
    navigator.clipboard.writeText(text)
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-neutral-800">{t('developer:title')}</h1>
        <p className="text-neutral-600 mt-2">{t('developer:subtitle')}</p>
      </div>

      {/* API Keys */}
      <div className="bg-white p-6 rounded-lg shadow-card">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-neutral-800">{t('developer:apiKeys.title')}</h2>
          <button
            onClick={() => setShowNewKeyForm(!showNewKeyForm)}
            className="flex items-center space-x-2 px-4 py-2 bg-primary-500 text-white font-semibold rounded-md hover:bg-primary-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{t('developer:apiKeys.create')}</span>
          </button>
        </div>

        {showNewKeyForm && (
          <div className="mb-6 p-4 bg-neutral-50 rounded-lg">
            <div className="flex items-center space-x-4">
              <input
                type="text"
                value={newKeyName}
                onChange={(e) => setNewKeyName(e.target.value)}
                placeholder={t('developer:apiKeys.keyNamePlaceholder')}
                className="flex-1 px-4 py-2 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
              <button
                onClick={createApiKey}
                className="px-4 py-2 bg-primary-500 text-white font-semibold rounded-md hover:bg-primary-700"
              >
                {t('developer:apiKeys.createButton')}
              </button>
              <button
                onClick={() => setShowNewKeyForm(false)}
                className="px-4 py-2 border border-neutral-300 text-neutral-700 rounded-md hover:bg-neutral-100"
              >
                {t('developer:apiKeys.cancel')}
              </button>
            </div>
          </div>
        )}

        <div className="space-y-4">
          {apiKeys.filter(k => !k.revoked).map((key) => (
            <div key={key.id} className="flex items-center justify-between p-4 border border-neutral-200 rounded-lg">
              <div className="flex-1">
                <h3 className="font-medium text-neutral-800">{key.key_name}</h3>
                <div className="flex items-center space-x-2 mt-2">
                  <code className="text-sm font-mono text-neutral-600 bg-neutral-100 px-3 py-1 rounded">
                    {key.api_key.substring(0, 20)}...
                  </code>
                  <button
                    onClick={() => copyToClipboard(key.api_key)}
                    className="p-1 hover:bg-neutral-100 rounded"
                  >
                    <Copy className="w-4 h-4 text-neutral-600" />
                  </button>
                </div>
                <p className="text-xs text-neutral-500 mt-2">
                  {t('developer:apiKeys.created')} {new Date(key.created_at).toLocaleDateString()}
                </p>
              </div>
              <button
                onClick={() => revokeApiKey(key.id)}
                className="flex items-center space-x-2 px-3 py-2 text-error-500 hover:bg-error-50 rounded-md transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>{t('developer:apiKeys.revoke')}</span>
              </button>
            </div>
          ))}
          {apiKeys.filter(k => !k.revoked).length === 0 && (
            <div className="text-center py-8 text-neutral-500">
              {t('developer:apiKeys.noKeys')}
            </div>
          )}
        </div>
      </div>

      {/* SDK Quick Start */}
      <div className="bg-white p-6 rounded-lg shadow-card">
        <h2 className="text-xl font-semibold text-neutral-800 mb-6">{t('developer:sdkQuickStart.title')}</h2>
        <div className="space-y-6">
          {/* Python */}
          <div>
            <h3 className="text-sm font-semibold text-neutral-700 mb-3">{t('developer:sdkQuickStart.python')}</h3>
            <pre className="bg-neutral-900 text-neutral-100 p-4 rounded-md overflow-x-auto">
              <code>{`pip install x402-sdk

from x402 import PaymentClient

client = PaymentClient(api_key='your_api_key')
payment = client.create_payment(
    amount=100.0,
    asset='USDC',
    network='ethereum'
)`}</code>
            </pre>
          </div>

          {/* Node.js */}
          <div>
            <h3 className="text-sm font-semibold text-neutral-700 mb-3">{t('developer:sdkQuickStart.nodejs')}</h3>
            <pre className="bg-neutral-900 text-neutral-100 p-4 rounded-md overflow-x-auto">
              <code>{`npm install @x402/sdk

const { PaymentClient } = require('@x402/sdk');

const client = new PaymentClient({ apiKey: 'your_api_key' });
const payment = await client.createPayment({
  amount: 100.0,
  asset: 'USDC',
  network: 'ethereum'
});`}</code>
            </pre>
          </div>
        </div>
      </div>

      {/* API Documentation */}
      <div className="bg-white p-6 rounded-lg shadow-card">
        <h2 className="text-xl font-semibold text-neutral-800 mb-6">{t('developer:apiEndpoints.title')}</h2>
        <div className="space-y-4">
          <div className="border-l-4 border-primary-500 pl-4">
            <div className="flex items-center space-x-2 mb-2">
              <span className="px-2 py-1 bg-success-100 text-success-700 text-xs font-semibold rounded">POST</span>
              <code className="text-sm font-mono">/api/v1/payments</code>
            </div>
            <p className="text-sm text-neutral-600">{t('developer:apiEndpoints.createPayment')}</p>
          </div>

          <div className="border-l-4 border-info-500 pl-4">
            <div className="flex items-center space-x-2 mb-2">
              <span className="px-2 py-1 bg-info-100 text-info-700 text-xs font-semibold rounded">GET</span>
              <code className="text-sm font-mono">/api/v1/payments/:id</code>
            </div>
            <p className="text-sm text-neutral-600">{t('developer:apiEndpoints.queryPayment')}</p>
          </div>

          <div className="border-l-4 border-warning-500 pl-4">
            <div className="flex items-center space-x-2 mb-2">
              <span className="px-2 py-1 bg-warning-100 text-warning-700 text-xs font-semibold rounded">PUT</span>
              <code className="text-sm font-mono">/api/v1/payments/:id</code>
            </div>
            <p className="text-sm text-neutral-600">{t('developer:apiEndpoints.updatePayment')}</p>
          </div>
        </div>
      </div>

      {/* Webhook Configuration */}
      <div className="bg-white p-6 rounded-lg shadow-card">
        <h2 className="text-xl font-semibold text-neutral-800 mb-6">{t('developer:webhooks.title')}</h2>
        <div className="space-y-4">
          {webhooks.filter(w => w.is_active).map((webhook) => (
            <div key={webhook.id} className="p-4 border border-neutral-200 rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <code className="text-sm font-mono text-neutral-800">{webhook.webhook_url}</code>
                  <div className="flex items-center space-x-2 mt-2">
                    {webhook.event_types.map((event: string) => (
                      <span key={event} className="px-2 py-1 bg-primary-100 text-primary-700 text-xs rounded">
                        {event}
                      </span>
                    ))}
                  </div>
                </div>
                <span className="px-3 py-1 bg-success-50 text-success-500 text-xs font-semibold rounded-full">
                  {t('developer:webhooks.active')}
                </span>
              </div>
            </div>
          ))}
          {webhooks.filter(w => w.is_active).length === 0 && (
            <div className="text-center py-8 text-neutral-500">
              {t('developer:webhooks.noWebhooks')}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
