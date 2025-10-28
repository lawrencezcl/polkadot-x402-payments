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
        const { action, user_id, key_name, permissions, expires_in_days = 30 } = requestData;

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

        if (action === 'create_key') {
            // Create new API key
            if (!user_id || !key_name) {
                return new Response(JSON.stringify({
                    error: { code: 'MISSING_PARAMS', message: 'user_id and key_name are required' }
                }), {
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                    status: 400,
                });
            }

            // Generate API key
            const keyId = crypto.randomUUID();
            const apiKey = `sk_${keyId.replace(/-/g, '').substring(0, 32)}`;
            
            // Calculate expiry date
            const expiresAt = new Date();
            expiresAt.setDate(expiresAt.getDate() + expires_in_days);

            const response = await fetch(`${supabaseUrl}/rest/v1/api_keys`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    id: keyId,
                    user_id: user_id,
                    key_name: key_name,
                    api_key: apiKey,
                    permissions: permissions || { read: true, write: false },
                    expires_at: expiresAt.toISOString(),
                    created_at: now,
                    revoked: false
                })
            });

            if (!response.ok) {
                const errorText = await response.text();
                return new Response(JSON.stringify({
                    error: { code: 'KEY_CREATION_FAILED', message: `Failed to create API key: ${errorText}` }
                }), {
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                    status: 500,
                });
            }

            // Log key creation
            await fetch(`${supabaseUrl}/rest/v1/audit_logs`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    user_id: user_id,
                    action: 'api_key_created',
                    resource: 'api_keys',
                    metadata: {
                        key_name: key_name,
                        key_id: keyId,
                        expires_at: expiresAt.toISOString()
                    },
                    created_at: now
                })
            });

            return new Response(JSON.stringify({
                success: true,
                message: 'API key created successfully',
                api_key: {
                    id: keyId,
                    key_name: key_name,
                    api_key: apiKey,
                    permissions: permissions || { read: true, write: false },
                    expires_at: expiresAt.toISOString(),
                    created_at: now
                }
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });

        } else if (action === 'list_keys') {
            // List user's API keys
            if (!user_id) {
                return new Response(JSON.stringify({
                    error: { code: 'MISSING_USER_ID', message: 'user_id is required' }
                }), {
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                    status: 400,
                });
            }

            const response = await fetch(`${supabaseUrl}/rest/v1/api_keys?user_id=eq.${user_id}&order=created_at.desc`, {
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json',
                }
            });

            if (!response.ok) {
                const errorText = await response.text();
                return new Response(JSON.stringify({
                    error: { code: 'FETCH_FAILED', message: `Failed to fetch API keys: ${errorText}` }
                }), {
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                    status: 500,
                });
            }

            const keys = await response.json();
            
            // Remove sensitive data
            const sanitizedKeys = keys.map(key => ({
                id: key.id,
                key_name: key.key_name,
                permissions: key.permissions,
                last_used: key.last_used,
                created_at: key.created_at,
                expires_at: key.expires_at,
                revoked: key.revoked,
                // Don't expose the actual API key in list
                has_key: !!key.api_key
            }));

            return new Response(JSON.stringify({
                success: true,
                keys: sanitizedKeys,
                count: sanitizedKeys.length
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });

        } else if (action === 'revoke_key') {
            // Revoke API key
            const { key_id } = requestData;
            
            if (!key_id) {
                return new Response(JSON.stringify({
                    error: { code: 'MISSING_KEY_ID', message: 'key_id is required' }
                }), {
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                    status: 400,
                });
            }

            const response = await fetch(`${supabaseUrl}/rest/v1/api_keys?id=eq.${key_id}`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    revoked: true
                })
            });

            if (!response.ok) {
                const errorText = await response.text();
                return new Response(JSON.stringify({
                    error: { code: 'REVOKE_FAILED', message: `Failed to revoke API key: ${errorText}` }
                }), {
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                    status: 500,
                });
            }

            // Log key revocation
            await fetch(`${supabaseUrl}/rest/v1/audit_logs`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    user_id: user_id,
                    action: 'api_key_revoked',
                    resource: 'api_keys',
                    metadata: {
                        key_id: key_id
                    },
                    created_at: now
                })
            });

            return new Response(JSON.stringify({
                success: true,
                message: 'API key revoked successfully'
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });

        } else {
            return new Response(JSON.stringify({
                error: { code: 'INVALID_ACTION', message: 'Invalid action. Use: create_key, list_keys, or revoke_key' }
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 400,
            });
        }

    } catch (error) {
        console.error('API Key Manager error:', error);
        return new Response(JSON.stringify({
            error: { code: 'FUNCTION_ERROR', message: error.message }
        }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 500,
        });
    }
});
