Deno.serve(async (req) => {
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-application-name, x-request-id, x-user-agent, x-forwarded-for',
        'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE, PATCH',
        'Access-Control-Max-Age': '86400',
        'Access-Control-Allow-Credentials': 'false'
    };

    if (req.method === 'OPTIONS') {
        return new Response(null, {
            status: 200,
            headers: corsHeaders
        });
    }

    try {
        const requestData = await req.json();
        const { action, user_id, amount, currency = 'USD', metadata = {} } = requestData;

        // Get environment variables
        const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
        const supabaseUrl = Deno.env.get('SUPABASE_URL');

        if (!serviceRoleKey || !supabaseUrl) {
            return new Response(JSON.stringify({
                error: { code: 'CONFIG_ERROR', message: 'Missing Supabase configuration' }
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 500,
            });
        }

        const now = new Date().toISOString();

        // Generate transaction ID as UUID
        const generateTransactionId = () => {
            return crypto.randomUUID();
        };

        if (action === 'create_payment') {
            // Create payment transaction
            if (!user_id || !amount) {
                return new Response(JSON.stringify({
                    error: { code: 'MISSING_PARAMS', message: 'user_id and amount are required' }
                }), {
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                    status: 400,
                });
            }

            const transactionId = generateTransactionId();
            
            const paymentData = {
                transaction_id: transactionId,
                user_id: user_id,
                amount: parseFloat(amount),
                asset_type: currency,
                network: metadata.network || 'ethereum',
                status: 'pending',
                payment_payload: metadata || {},
                blockchain_hash: metadata.blockchain_hash || null,
                facilitator_url: metadata.facilitator_url || null,
                signature: metadata.signature || null,
                verified: false
            };

            const response = await fetch(`${supabaseUrl}/rest/v1/transactions`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(paymentData)
            });

            if (!response.ok) {
                const errorText = await response.text();
                return new Response(JSON.stringify({
                    error: { code: 'PAYMENT_CREATION_FAILED', message: `Failed to create payment: ${errorText}` }
                }), {
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                    status: 500,
                });
            }

            // Log payment creation
            await fetch(`${supabaseUrl}/rest/v1/audit_logs`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    user_id: user_id,
                    action: 'payment_created',
                    resource: 'transactions',
                    metadata: {
                        transaction_id: transactionId,
                        amount: amount,
                        asset_type: currency
                    },
                    created_at: now
                })
            });

            return new Response(JSON.stringify({
                success: true,
                message: 'Payment created successfully',
                transaction: {
                    id: transactionId,
                    amount: amount,
                    asset_type: currency,
                    status: 'pending',
                    created_at: now
                }
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });

        } else if (action === 'update_payment_status') {
            // Update payment status
            const { transaction_id, status, reason } = requestData;
            
            if (!transaction_id || !status) {
                return new Response(JSON.stringify({
                    error: { code: 'MISSING_PARAMS', message: 'transaction_id and status are required' }
                }), {
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                    status: 400,
                });
            }

            const validStatuses = ['pending', 'processing', 'completed', 'failed', 'refunded'];
            if (!validStatuses.includes(status)) {
                return new Response(JSON.stringify({
                    error: { code: 'INVALID_STATUS', message: `Invalid status. Must be one of: ${validStatuses.join(', ')}` }
                }), {
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                    status: 400,
                });
            }

            const updateData = {
                status: status,
                updated_at: now
            };

            if (reason) {
                updateData.metadata = { reason: reason };
            }

            const response = await fetch(`${supabaseUrl}/rest/v1/transactions?id=eq.${transaction_id}`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(updateData)
            });

            if (!response.ok) {
                const errorText = await response.text();
                return new Response(JSON.stringify({
                    error: { code: 'UPDATE_FAILED', message: `Failed to update payment status: ${errorText}` }
                }), {
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                    status: 500,
                });
            }

            // Log status update
            await fetch(`${supabaseUrl}/rest/v1/audit_logs`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    user_id: user_id,
                    action: 'payment_status_updated',
                    resource: 'transactions',
                    metadata: {
                        transaction_id: transaction_id,
                        new_status: status,
                        reason: reason
                    },
                    created_at: now
                })
            });

            return new Response(JSON.stringify({
                success: true,
                message: 'Payment status updated successfully',
                transaction_id: transaction_id,
                new_status: status,
                updated_at: now
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });

        } else if (action === 'get_transactions') {
            // Get user's transactions
            if (!user_id) {
                return new Response(JSON.stringify({
                    error: { code: 'MISSING_USER_ID', message: 'user_id is required' }
                }), {
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                    status: 400,
                });
            }

            const { status, limit = 50, offset = 0 } = requestData;
            
            let url = `${supabaseUrl}/rest/v1/transactions?user_id=eq.${user_id}&order=created_at.desc&limit=${limit}&offset=${offset}`;
            
            if (status) {
                url += `&status=eq.${status}`;
            }

            const response = await fetch(url, {
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json',
                }
            });

            if (!response.ok) {
                const errorText = await response.text();
                return new Response(JSON.stringify({
                    error: { code: 'FETCH_FAILED', message: `Failed to fetch transactions: ${errorText}` }
                }), {
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                    status: 500,
                });
            }

            const transactions = await response.json();

            return new Response(JSON.stringify({
                success: true,
                transactions: transactions,
                count: transactions.length,
                pagination: {
                    limit: limit,
                    offset: offset,
                    has_more: transactions.length === limit
                }
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });

        } else {
            return new Response(JSON.stringify({
                error: { code: 'INVALID_ACTION', message: 'Invalid action. Use: create_payment, update_payment_status, or get_transactions' }
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 400,
            });
        }

    } catch (error) {
        console.error('Payment Processor error:', error);
        
        // Log error
        try {
            const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
            const supabaseUrl = Deno.env.get('SUPABASE_URL');
            
            if (serviceRoleKey && supabaseUrl) {
                await fetch(`${supabaseUrl}/rest/v1/audit_logs`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${serviceRoleKey}`,
                        'apikey': serviceRoleKey,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        user_id: 'system',
                        action: 'payment_processor_error',
                        resource: 'payment_processor',
                        metadata: {
                            level: 'error',
                            error_message: error.message,
                            error_stack: error.stack,
                            timestamp: new Date().toISOString()
                        },
                        created_at: new Date().toISOString()
                    })
                });
            }
        } catch (logError) {
            console.error('Failed to log payment processor error:', logError);
        }

        return new Response(JSON.stringify({
            error: { code: 'FUNCTION_ERROR', message: error.message }
        }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 500,
        });
    }
});
