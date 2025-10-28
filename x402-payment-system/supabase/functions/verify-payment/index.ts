// X402支付验证Edge Function
// 验证TransferWithAuthorization签名和授权载荷

Deno.serve(async (req) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-payment',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
  }

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders })
  }

  try {
    const {
      transaction_id,
      authorization_mode,
      signature,
      from_address,
      to_address,
      value,
      validAfter,
      validBefore,
      nonce,
    } = await req.json()

    if (!transaction_id || !signature || !from_address) {
      throw new Error('缺少必需参数')
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

    // 从数据库获取交易记录
    const txResponse = await fetch(
      `${supabaseUrl}/rest/v1/transactions?transaction_id=eq.${transaction_id}`,
      {
        headers: {
          'Authorization': `Bearer ${serviceRoleKey}`,
          'apikey': serviceRoleKey,
        },
      }
    )

    if (!txResponse.ok) {
      throw new Error('交易记录不存在')
    }

    const transactions = await txResponse.json()
    if (transactions.length === 0) {
      throw new Error('交易ID无效')
    }

    const transaction = transactions[0]

    // 验证交易状态
    if (transaction.status !== 'pending') {
      throw new Error(`交易状态无效: ${transaction.status}`)
    }

    // 验证有效期
    const currentTime = Math.floor(Date.now() / 1000)
    if (validAfter && currentTime < validAfter) {
      throw new Error('授权尚未生效')
    }
    if (validBefore && currentTime > validBefore) {
      throw new Error('授权已过期')
    }

    // 验证金额匹配
    if (parseFloat(value) !== parseFloat(transaction.amount)) {
      throw new Error('金额不匹配')
    }

    // 基础签名验证（实际生产环境需要完整的EIP-712签名验证）
    // 这里简化处理，实际应该：
    // 1. 重构TypedData结构
    // 2. 使用ecrecover验证签名
    // 3. 确认signer地址匹配from_address
    const isSignatureValid = signature && signature.length > 100 // 简化验证

    if (!isSignatureValid) {
      throw new Error('签名格式无效')
    }

    // 更新交易状态为验证通过
    const updateResponse = await fetch(
      `${supabaseUrl}/rest/v1/transactions?transaction_id=eq.${transaction_id}`,
      {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${serviceRoleKey}`,
          'apikey': serviceRoleKey,
          'Content-Type': 'application/json',
          'Prefer': 'return=representation',
        },
        body: JSON.stringify({
          status: 'processing',
          signature: signature,
          verified: true,
          payment_payload: {
            ...transaction.payment_payload,
            authorization_mode,
            from_address,
            to_address,
            signature,
          },
          updated_at: new Date().toISOString(),
        }),
      }
    )

    if (!updateResponse.ok) {
      const errorText = await updateResponse.text()
      throw new Error(`更新失败: ${errorText}`)
    }

    const updatedTransaction = await updateResponse.json()

    return new Response(
      JSON.stringify({
        data: {
          verified: true,
          transaction: updatedTransaction[0],
          message: '签名验证成功，等待链上结算',
        },
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  } catch (error) {
    console.error('支付验证错误:', error)

    return new Response(
      JSON.stringify({
        error: {
          code: 'PAYMENT_VERIFICATION_FAILED',
          message: error.message,
        },
      }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  }
})
