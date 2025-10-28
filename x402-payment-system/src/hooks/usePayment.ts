// 支付处理相关的Hooks和工具函数
import { useState } from 'react'
import { supabase } from '@/lib/supabase'

export interface PaymentRequest {
  amount: number
  recipient_address: string
  asset_type: string
  network: string
  description?: string
}

export interface PaymentOffer {
  transaction_id: string
  amount: string
  asset: string
  network: string
  payee: string
  validBefore: number
  validAfter: number
  nonce: string
  chainId: string
}

export function usePayment() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // 创建支付请求
  const createPayment = async (request: PaymentRequest) => {
    setLoading(true)
    setError(null)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('用户未登录')

      const { data, error: funcError } = await supabase.functions.invoke('create-payment', {
        body: {
          ...request,
          user_id: user.id,
        },
      })

      if (funcError) throw funcError

      // 处理402响应
      return {
        success: true,
        paymentOffer: data.payment_offer as PaymentOffer,
        transaction: data.transaction,
      }
    } catch (err: any) {
      setError(err.message || '创建支付失败')
      return { success: false, error: err.message }
    } finally {
      setLoading(false)
    }
  }

  // 模拟签名授权（实际应该使用钱包SDK）
  const signPayment = async (paymentOffer: PaymentOffer) => {
    // 在实际生产环境中，这里应该：
    // 1. 调用MetaMask或其他钱包进行签名
    // 2. 使用EIP-712标准构造TypedData
    // 3. 获取真实的签名结果
    
    // 这里返回模拟的签名数据
    const mockSignature = `0x${Array.from({ length: 130 }, () =>
      Math.floor(Math.random() * 16).toString(16)
    ).join('')}`

    return {
      signature: mockSignature,
      from_address: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
      to_address: paymentOffer.payee,
      value: paymentOffer.amount,
      validAfter: paymentOffer.validAfter,
      validBefore: paymentOffer.validBefore,
      nonce: paymentOffer.nonce,
      authorization_mode: 'TransferWithAuthorization',
    }
  }

  // 验证支付签名
  const verifyPayment = async (transactionId: string, signatureData: any) => {
    setLoading(true)
    setError(null)

    try {
      const { data, error: funcError } = await supabase.functions.invoke('verify-payment', {
        body: {
          transaction_id: transactionId,
          ...signatureData,
        },
      })

      if (funcError) throw funcError

      return {
        success: true,
        data: data.data,
      }
    } catch (err: any) {
      setError(err.message || '验证支付失败')
      return { success: false, error: err.message }
    } finally {
      setLoading(false)
    }
  }

  // 处理支付（链上结算）
  const processPayment = async (transactionId: string, facilitatorUrl?: string) => {
    setLoading(true)
    setError(null)

    try {
      const { data, error: funcError } = await supabase.functions.invoke('process-payment', {
        body: {
          transaction_id: transactionId,
          facilitator_url: facilitatorUrl,
        },
      })

      if (funcError) throw funcError

      return {
        success: true,
        data: data.data,
      }
    } catch (err: any) {
      setError(err.message || '处理支付失败')
      return { success: false, error: err.message }
    } finally {
      setLoading(false)
    }
  }

  // 完整的支付流程
  const executePayment = async (request: PaymentRequest) => {
    try {
      // 步骤1: 创建支付
      const createResult = await createPayment(request)
      if (!createResult.success || !createResult.paymentOffer) {
        throw new Error(createResult.error || '创建支付失败')
      }

      const { paymentOffer, transaction } = createResult

      // 步骤2: 签名授权
      const signatureData = await signPayment(paymentOffer)

      // 步骤3: 验证签名
      const verifyResult = await verifyPayment(transaction.transaction_id, signatureData)
      if (!verifyResult.success) {
        throw new Error(verifyResult.error || '验证签名失败')
      }

      // 步骤4: 链上结算
      const processResult = await processPayment(transaction.transaction_id)
      if (!processResult.success) {
        throw new Error(processResult.error || '链上结算失败')
      }

      return {
        success: true,
        transaction: processResult.data.transaction,
        blockchainHash: processResult.data.blockchain_hash,
        settlementTime: processResult.data.settlement_time,
      }
    } catch (err: any) {
      return {
        success: false,
        error: err.message,
      }
    }
  }

  return {
    loading,
    error,
    createPayment,
    signPayment,
    verifyPayment,
    processPayment,
    executePayment,
  }
}

// 实时订阅交易状态变化
export function useTransactionSubscription(transactionId: string, callback: (transaction: any) => void) {
  const subscription = supabase
    .channel(`transaction:${transactionId}`)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'transactions',
        filter: `transaction_id=eq.${transactionId}`,
      },
      (payload) => {
        callback(payload.new)
      }
    )
    .subscribe()

  return () => {
    subscription.unsubscribe()
  }
}
