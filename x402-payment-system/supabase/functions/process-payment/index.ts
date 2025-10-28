// X402支付处理Edge Function
// 模拟链上结算和状态更新（生产环境需集成真实的区块链RPC）

Deno.serve(async (req) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
  }

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders })
  }

  try {
    const { transaction_id, facilitator_url } = await req.json()

    if (!transaction_id) {
      throw new Error('缺少transaction_id参数')
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

    // 获取交易记录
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
    if (transaction.status !== 'processing') {
      throw new Error(`交易状态无效: ${transaction.status}，应为processing`)
    }

    // 模拟链上结算过程
    // 在实际生产环境中，这里应该：
    // 1. 调用区块链RPC节点
    // 2. 提交TransferWithAuthorization交易
    // 3. 等待交易确认
    // 4. 获取交易哈希和区块信息

    // 生成模拟的区块链哈希
    const blockchainHash = `0x${Array.from({ length: 64 }, () =>
      Math.floor(Math.random() * 16).toString(16)
    ).join('')}`

    // 模拟2秒的链上确认时间
    await new Promise((resolve) => setTimeout(resolve, 2000))

    // 更新交易状态为已完成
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
          status: 'completed',
          blockchain_hash: blockchainHash,
          facilitator_url: facilitator_url || null,
          updated_at: new Date().toISOString(),
        }),
      }
    )

    if (!updateResponse.ok) {
      const errorText = await updateResponse.text()
      throw new Error(`更新失败: ${errorText}`)
    }

    const updatedTransaction = await updateResponse.json()

    // 记录系统指标
    await fetch(`${supabaseUrl}/rest/v1/system_metrics`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${serviceRoleKey}`,
        'apikey': serviceRoleKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        metric_type: 'transaction_completed',
        metric_value: 1,
        metadata: {
          transaction_id: transaction_id,
          network: transaction.network,
          amount: transaction.amount,
        },
        recorded_at: new Date().toISOString(),
      }),
    })

    return new Response(
      JSON.stringify({
        data: {
          success: true,
          transaction: updatedTransaction[0],
          blockchain_hash: blockchainHash,
          message: '支付已成功处理',
          settlement_time: '2.0s',
        },
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
          'X-Payment-Response': `status=completed, hash=${blockchainHash}`,
        },
      }
    )
  } catch (error) {
    console.error('支付处理错误:', error)

    // 如果处理失败，更新交易状态为失败
    try {
      const { transaction_id } = await req.json()
      if (transaction_id) {
        const supabaseUrl = Deno.env.get('SUPABASE_URL')
        const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

        await fetch(
          `${supabaseUrl}/rest/v1/transactions?transaction_id=eq.${transaction_id}`,
          {
            method: 'PATCH',
            headers: {
              'Authorization': `Bearer ${serviceRoleKey}`,
              'apikey': serviceRoleKey,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              status: 'failed',
              updated_at: new Date().toISOString(),
            }),
          }
        )
      }
    } catch (e) {
      console.error('更新失败状态时出错:', e)
    }

    return new Response(
      JSON.stringify({
        error: {
          code: 'PAYMENT_PROCESSING_FAILED',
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
