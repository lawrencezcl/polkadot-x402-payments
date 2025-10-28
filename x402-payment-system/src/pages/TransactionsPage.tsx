import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { supabase } from '@/lib/supabase'
import { Search, Filter, Download } from 'lucide-react'

export function TransactionsPage() {
  const { t } = useTranslation(['transactions', 'common'])
  const [transactions, setTransactions] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  useEffect(() => {
    loadTransactions()
  }, [statusFilter])

  async function loadTransactions() {
    setLoading(true)
    try {
      let query = supabase
        .from('transactions')
        .select('*')
        .order('created_at', { ascending: false })

      if (statusFilter !== 'all') {
        query = query.eq('status', statusFilter)
      }

      const { data } = await query
      if (data) {
        setTransactions(data)
      }
    } catch (error) {
      console.error('Error loading transactions:', error)
    } finally {
      setLoading(false)
    }
  }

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
    const statusKey = status as keyof typeof statusMap
    const statusMap = {
      completed: t('transactions:status.completed'),
      pending: t('transactions:status.pending'),
      failed: t('transactions:status.failed'),
      processing: t('transactions:status.processing'),
    }
    return statusMap[statusKey] || status
  }

  const filteredTransactions = transactions.filter(tx => 
    tx.transaction_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
    tx.asset_type.toLowerCase().includes(searchTerm.toLowerCase()) ||
    tx.network.toLowerCase().includes(searchTerm.toLowerCase())
  )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-neutral-800">{t('transactions:title')}</h1>
        <p className="text-neutral-600 mt-2">{t('transactions:subtitle')}</p>
      </div>

      {/* Filters */}
      <div className="bg-white p-6 rounded-lg shadow-card">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-neutral-400" />
            <input
              type="text"
              placeholder={t('transactions:search.placeholder')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            />
          </div>
          
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-3 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          >
            <option value="all">{t('transactions:status.all')}</option>
            <option value="completed">{t('transactions:status.completed')}</option>
            <option value="pending">{t('transactions:status.pending')}</option>
            <option value="processing">{t('transactions:status.processing')}</option>
            <option value="failed">{t('transactions:status.failed')}</option>
          </select>

          <button className="flex items-center justify-center space-x-2 px-4 py-3 bg-primary-500 text-white font-semibold rounded-md hover:bg-primary-700 transition-colors">
            <Download className="w-5 h-5" />
            <span>{t('transactions:export.button')}</span>
          </button>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="bg-white rounded-lg shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-neutral-100">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 uppercase">{t('transactions:table.id')}</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 uppercase">{t('transactions:table.time')}</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 uppercase">{t('transactions:table.amount')}</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 uppercase">{t('transactions:table.asset')}</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 uppercase">{t('transactions:table.network')}</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 uppercase">{t('transactions:table.status')}</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 uppercase">{t('transactions:table.blockchainHash')}</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-neutral-200">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center">
                    <div className="animate-pulse">{t('common:actions.loading')}</div>
                  </td>
                </tr>
              ) : filteredTransactions.length > 0 ? (
                filteredTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-primary-50 transition-colors">
                    <td className="px-6 py-4 text-sm font-mono text-neutral-800">
                      {tx.transaction_id.substring(0, 16)}...
                    </td>
                    <td className="px-6 py-4 text-sm text-neutral-600">
                      {new Date(tx.created_at).toLocaleString('zh-CN')}
                    </td>
                    <td className="px-6 py-4 text-sm font-semibold text-neutral-800">
                      ${tx.amount}
                    </td>
                    <td className="px-6 py-4 text-sm text-neutral-600">{tx.asset_type}</td>
                    <td className="px-6 py-4 text-sm text-neutral-600">{tx.network}</td>
                    <td className="px-6 py-4">
                      <span className={`px-3 py-1 inline-flex text-xs font-semibold rounded-full ${getStatusBadge(tx.status)}`}>
                        {getStatusText(tx.status)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm font-mono text-neutral-600">
                      {tx.blockchain_hash ? `${tx.blockchain_hash.substring(0, 12)}...` : '-'}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-sm text-neutral-500">
                    {t('transactions:empty')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
