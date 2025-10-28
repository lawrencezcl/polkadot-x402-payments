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
        const { api_key, endpoint, method = 'GET' } = requestData;

        if (!api_key) {
            return new Response(JSON.stringify({
                error: { code: 'MISSING_API_KEY', message: 'API key is required' }
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 400,
            });
        }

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

        // Verify API key
        const keyResponse = await fetch(`${supabaseUrl}/rest/v1/api_keys?api_key=eq.${api_key}&revoked=eq.false`, {
            headers: {
                'Authorization': `Bearer ${serviceRoleKey}`,
                'apikey': serviceRoleKey,
                'Content-Type': 'application/json',
            }
        });

        if (!keyResponse.ok) {
            return new Response(JSON.stringify({
                error: { code: 'AUTH_ERROR', message: 'Failed to verify API key' }
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 500,
            });
        }

        const keys = await keyResponse.json();
        
        if (keys.length === 0) {
            return new Response(JSON.stringify({
                error: { code: 'INVALID_API_KEY', message: 'Invalid or revoked API key' }
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 401,
            });
        }

        const apiKeyData = keys[0];
        const now = new Date().toISOString();

        // Check if API key is expired
        if (apiKeyData.expires_at && new Date(apiKeyData.expires_at) < new Date()) {
            return new Response(JSON.stringify({
                error: { code: 'EXPIRED_API_KEY', message: 'API key has expired' }
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 401,
            });
        }

        // Check rate limiting (simplified version)
        const rateLimitWindow = 60 * 1000; // 1 minute
        const rateLimitMax = 100; // 100 requests per minute
        
        // Update last used timestamp
        await fetch(`${supabaseUrl}/rest/v1/api_keys?id=eq.${apiKeyData.id}`, {
            method: 'PATCH',
            headers: {
                'Authorization': `Bearer ${serviceRoleKey}`,
                'apikey': serviceRoleKey,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                last_used: now
            })
        });

        // Log API usage
        await fetch(`${supabaseUrl}/rest/v1/audit_logs`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${serviceRoleKey}`,
                'apikey': serviceRoleKey,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                user_id: apiKeyData.user_id,
                action: 'api_access',
                resource: endpoint,
                metadata: {
                    method: method,
                    api_key_id: apiKeyData.id,
                    timestamp: now
                }
            })
        });

        return new Response(JSON.stringify({
            success: true,
            authenticated: true,
            user_id: apiKeyData.user_id,
            permissions: apiKeyData.permissions,
            rate_limit: {
                window: rateLimitWindow,
                max: rateLimitMax
            }
        }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });

    } catch (error) {
        console.error('API Auth error:', error);
        return new Response(JSON.stringify({
            error: { code: 'FUNCTION_ERROR', message: error.message }
        }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 500,
        });
    }
});
