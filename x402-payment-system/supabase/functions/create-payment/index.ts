// X402支付创建Edge Function
// 处理支付请求的创建和402响应生成

Deno.serve(async (req) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Max-Age': '86400',
  }

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders })
  }

  try {
    const { amount, recipient_address, asset_type, network, description, user_id } = await req.json()

    if (!amount || !recipient_address || !asset_type || !network || !user_id) {
      throw new Error('缺少必需参数: amount, recipient_address, asset_type, network, user_id')
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

    // 生成唯一交易ID
    const transactionId = `tx_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`

    // 创建支付要约（Payment Offer）
    const paymentOffer = {
      transaction_id: transactionId,
      amount: amount.toString(),
      asset: asset_type,
      network: network,
      payee: recipient_address,
      validBefore: Math.floor(Date.now() / 1000) + 300, // 5分钟有效期
      validAfter: Math.floor(Date.now() / 1000),
      nonce: Math.random().toString(36).substring(2, 15),
      chainId: network === 'ethereum' ? '1' : network === 'base' ? '8453' : '137',
    }

    // 在数据库中创建待处理交易记录
    const insertResponse = await fetch(`${supabaseUrl}/rest/v1/transactions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${serviceRoleKey}`,
        'apikey': serviceRoleKey,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation',
      },
      body: JSON.stringify({
        transaction_id: transactionId,
        user_id: user_id,
        amount: amount,
        asset_type: asset_type,
        network: network,
        status: 'pending',
        payment_payload: paymentOffer,
        created_at: new Date().toISOString(),
      }),
    })

    if (!insertResponse.ok) {
      const errorText = await insertResponse.text()
      throw new Error(`数据库插入失败: ${errorText}`)
    }

    const transactionData = await insertResponse.json()

    // 返回402 Payment Required响应（符合X402协议）
    return new Response(
      JSON.stringify({
        message: '需要支付',
        payment_offer: paymentOffer,
        transaction: transactionData[0],
      }),
      {
        status: 402,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
          'WWW-Authenticate': `X402 realm="payment", amount="${amount}", asset="${asset_type}", network="${network}"`,
        },
      }
    )
  } catch (error) {
    console.error('创建支付错误:', error)

    return new Response(
      JSON.stringify({
        error: {
          code: 'PAYMENT_CREATION_FAILED',
          message: error.message,
        },
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  }
})
