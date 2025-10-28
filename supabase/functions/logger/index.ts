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
        const { action, user_id, action_type, resource, metadata, level = 'info' } = requestData;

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

        if (action === 'log') {
            // Create audit log entry
            if (!user_id || !action_type) {
                return new Response(JSON.stringify({
                    error: { code: 'MISSING_PARAMS', message: 'user_id and action_type are required' }
                }), {
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                    status: 400,
                });
            }

            const response = await fetch(`${supabaseUrl}/rest/v1/audit_logs`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    user_id: user_id,
                    action_type: action_type,
                    resource_type: resource || 'unknown',
                    action: action_type,
                    resource: resource || 'unknown',
                    metadata: {
                        ...metadata,
                        level: level,
                        timestamp: now,
                        user_agent: req.headers.get('user-agent'),
                        ip_address: req.headers.get('x-forwarded-for') || 'unknown'
                    },
                    created_at: now
                })
            });

            if (!response.ok) {
                const errorText = await response.text();
                return new Response(JSON.stringify({
                    error: { code: 'LOG_FAILED', message: `Failed to create log entry: ${errorText}` }
                }), {
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                    status: 500,
                });
            }

            return new Response(JSON.stringify({
                success: true,
                message: 'Log entry created successfully',
                logged_at: now
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });

        } else if (action === 'get_logs') {
            // Get audit logs
            const { 
                user_id: filterUserId, 
                action_type: filterAction, 
                resource: filterResource,
                start_date,
                end_date,
                limit = 100,
                offset = 0 
            } = requestData;

            let url = `${supabaseUrl}/rest/v1/audit_logs?order=created_at.desc&limit=${limit}&offset=${offset}`;
            
            if (filterUserId) {
                url += `&user_id=eq.${filterUserId}`;
            }
            if (filterAction) {
                url += `&action=eq.${filterAction}`;
            }
            if (filterResource) {
                url += `&resource=eq.${filterResource}`;
            }
            if (start_date) {
                url += `&created_at=gte.${start_date}`;
            }
            if (end_date) {
                url += `&created_at=lte.${end_date}`;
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
                    error: { code: 'FETCH_FAILED', message: `Failed to fetch logs: ${errorText}` }
                }), {
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                    status: 500,
                });
            }

            const logs = await response.json();

            return new Response(JSON.stringify({
                success: true,
                logs: logs,
                count: logs.length,
                pagination: {
                    limit: limit,
                    offset: offset,
                    has_more: logs.length === limit
                }
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });

        } else if (action === 'log_error') {
            // Special error logging with enhanced metadata
            const { error_message, error_stack, context } = requestData;
            
            if (!error_message) {
                return new Response(JSON.stringify({
                    error: { code: 'MISSING_ERROR_MESSAGE', message: 'error_message is required' }
                }), {
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                    status: 400,
                });
            }

            const errorLog = {
                user_id: user_id || 'system',
                action_type: 'error_logged',
                resource_type: 'system',
                action: 'error_logged',
                resource: 'system',
                metadata: {
                    level: 'error',
                    error_message: error_message,
                    error_stack: error_stack,
                    context: context || {},
                    timestamp: now,
                    user_agent: req.headers.get('user-agent'),
                    ip_address: req.headers.get('x-forwarded-for') || 'unknown',
                    request_id: req.headers.get('x-request-id') || crypto.randomUUID()
                },
                created_at: now
            };

            const response = await fetch(`${supabaseUrl}/rest/v1/audit_logs`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(errorLog)
            });

            if (!response.ok) {
                console.error('Failed to log error to database:', await response.text());
                // Don't return error here as this is error logging
            }

            return new Response(JSON.stringify({
                success: true,
                message: 'Error logged successfully',
                request_id: errorLog.metadata.request_id,
                logged_at: now
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });

        } else {
            return new Response(JSON.stringify({
                error: { code: 'INVALID_ACTION', message: 'Invalid action. Use: log, get_logs, or log_error' }
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 400,
            });
        }

    } catch (error) {
        console.error('Logger error:', error);
        
        // Try to log the error to database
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
                        action: 'logger_function_error',
                        resource: 'logger',
                        metadata: {
                            level: 'critical',
                            error_message: error.message,
                            error_stack: error.stack,
                            timestamp: new Date().toISOString()
                        },
                        created_at: new Date().toISOString()
                    })
                });
            }
        } catch (logError) {
            console.error('Failed to log function error:', logError);
        }

        return new Response(JSON.stringify({
            error: { code: 'FUNCTION_ERROR', message: error.message }
        }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 500,
        });
    }
});
