// 支付创建对话框组件
import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { X, CreditCard, CheckCircle, AlertCircle, Loader2 } from 'lucide-react'
import { usePayment } from '@/hooks/usePayment'

interface CreatePaymentDialogProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: (transaction: any) => void
}

export function CreatePaymentDialog({ isOpen, onClose, onSuccess }: CreatePaymentDialogProps) {
  const { t } = useTranslation(['payments', 'common'])
  const [amount, setAmount] = useState('')
  const [recipientAddress, setRecipientAddress] = useState('')
  const [assetType, setAssetType] = useState('USDC')
  const [network, setNetwork] = useState('base')
  const [description, setDescription] = useState('')
  const [step, setStep] = useState<'form' | 'processing' | 'success' | 'error'>('form')
  const [result, setResult] = useState<any>(null)

  const { executePayment, loading } = usePayment()

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setStep('processing')

    const paymentResult = await executePayment({
      amount: parseFloat(amount),
      recipient_address: recipientAddress,
      asset_type: assetType,
      network,
      description,
    })

    if (paymentResult.success) {
      setStep('success')
      setResult(paymentResult)
      if (onSuccess) {
        onSuccess(paymentResult.transaction)
      }
    } else {
      setStep('error')
      setResult(paymentResult)
    }
  }

  const handleClose = () => {
    setStep('form')
    setAmount('')
    setRecipientAddress('')
    setDescription('')
    setResult(null)
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-modal max-w-md w-full mx-4">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-neutral-200">
          <h2 className="text-xl font-semibold text-neutral-800 flex items-center space-x-2">
            <CreditCard className="w-6 h-6 text-primary-500" />
            <span>{t('payments:createPayment.title')}</span>
          </h2>
          <button
            onClick={handleClose}
            className="p-2 hover:bg-neutral-100 rounded-md transition-colors"
          >
            <X className="w-5 h-5 text-neutral-600" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {step === 'form' && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-2">
                  {t('payments:createPayment.recipientAddress')}
                </label>
                <input
                  type="text"
                  value={recipientAddress}
                  onChange={(e) => setRecipientAddress(e.target.value)}
                  required
                  placeholder="0x742d35Cc6634C0532925a3b844Bc454e4438f44e"
                  className="w-full px-4 py-3 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 font-mono text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-2">
                  {t('payments:createPayment.amount')}
                </label>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  className="w-full px-4 py-3 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-2">
                  {t('payments:createPayment.assetType')}
                </label>
                <select
                  value={assetType}
                  onChange={(e) => setAssetType(e.target.value)}
                  className="w-full px-4 py-3 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                >
                  <option value="USDC">USDC</option>
                  <option value="USDT">USDT</option>
                  <option value="DAI">DAI</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-2">
                  {t('payments:createPayment.network')}
                </label>
                <select
                  value={network}
                  onChange={(e) => setNetwork(e.target.value)}
                  className="w-full px-4 py-3 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                >
                  <option value="ethereum">Ethereum Mainnet</option>
                  <option value="base">Base</option>
                  <option value="polygon">Polygon</option>
                  <option value="arbitrum">Arbitrum</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-2">
                  {t('payments:createPayment.description')}
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  placeholder={t('payments:createPayment.descriptionPlaceholder')}
                  className="w-full px-4 py-3 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !amount || !recipientAddress}
                className="w-full py-3 bg-primary-500 text-white font-semibold rounded-md hover:bg-primary-700 transition-colors disabled:bg-neutral-400 disabled:cursor-not-allowed"
              >
                {loading ? t('common:actions.loading') : t('payments:createPayment.submit')}
              </button>
            </form>
          )}

          {step === 'processing' && (
            <div className="text-center py-8">
              <Loader2 className="w-16 h-16 text-primary-500 mx-auto mb-4 animate-spin" />
              <h3 className="text-lg font-semibold text-neutral-800 mb-2">{t('payments:createPayment.processing')}</h3>
              <p className="text-sm text-neutral-600">
                {t('payments:paymentProcess.step1')} → {t('payments:paymentProcess.step2')} → {t('payments:paymentProcess.step3')} → {t('payments:paymentProcess.step4')}
              </p>
              <div className="mt-4 space-y-2 text-left max-w-xs mx-auto">
                <div className="flex items-center space-x-2 text-sm text-neutral-700">
                  <div className="w-2 h-2 bg-primary-500 rounded-full animate-pulse"></div>
                  <span>{t('payments:paymentProcess.step1')}</span>
                </div>
                <div className="flex items-center space-x-2 text-sm text-neutral-700">
                  <div className="w-2 h-2 bg-primary-500 rounded-full animate-pulse"></div>
                  <span>{t('payments:paymentProcess.step2')}</span>
                </div>
                <div className="flex items-center space-x-2 text-sm text-neutral-700">
                  <div className="w-2 h-2 bg-primary-500 rounded-full animate-pulse"></div>
                  <span>{t('payments:paymentProcess.step3')}</span>
                </div>
                <div className="flex items-center space-x-2 text-sm text-neutral-700">
                  <div className="w-2 h-2 bg-primary-500 rounded-full animate-pulse"></div>
                  <span>{t('payments:paymentProcess.step4')}</span>
                </div>
              </div>
            </div>
          )}

          {step === 'success' && result && (
            <div className="text-center py-8">
              <CheckCircle className="w-16 h-16 text-success-500 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-neutral-800 mb-2">{t('payments:createPayment.success')}</h3>
              <p className="text-sm text-neutral-600 mb-6">
                {t('payments:createPayment.completedIn', { time: result.settlementTime })}
              </p>
              <div className="bg-neutral-50 rounded-lg p-4 space-y-2 text-left">
                <div className="flex justify-between text-sm">
                  <span className="text-neutral-600">{t('payments:paymentResult.transactionId')}:</span>
                  <code className="font-mono text-neutral-800">
                    {result.transaction?.transaction_id?.substring(0, 16)}...
                  </code>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-neutral-600">{t('payments:paymentResult.amount')}:</span>
                  <span className="font-semibold text-neutral-800">
                    {result.transaction?.amount} {result.transaction?.asset_type}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-neutral-600">{t('payments:paymentResult.network')}:</span>
                  <span className="text-neutral-800">{result.transaction?.network}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-neutral-600">{t('payments:paymentResult.blockchainHash')}:</span>
                  <code className="font-mono text-xs text-neutral-600">
                    {result.blockchainHash?.substring(0, 20)}...
                  </code>
                </div>
              </div>
              <button
                onClick={handleClose}
                className="mt-6 w-full py-3 bg-primary-500 text-white font-semibold rounded-md hover:bg-primary-700 transition-colors"
              >
                {t('payments:createPayment.close')}
              </button>
            </div>
          )}

          {step === 'error' && result && (
            <div className="text-center py-8">
              <AlertCircle className="w-16 h-16 text-error-500 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-neutral-800 mb-2">{t('payments:createPayment.failed')}</h3>
              <p className="text-sm text-error-500 mb-6">{result.error}</p>
              <button
                onClick={() => setStep('form')}
                className="w-full py-3 bg-primary-500 text-white font-semibold rounded-md hover:bg-primary-700 transition-colors"
              >
                {t('common:actions.retry')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
