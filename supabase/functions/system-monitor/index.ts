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
        const { action, metric_type, metric_value, metadata } = requestData;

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

        if (action === 'record_metric') {
            // Record a new metric
            if (!metric_type) {
                return new Response(JSON.stringify({
                    error: { code: 'MISSING_METRIC_TYPE', message: 'metric_type is required' }
                }), {
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                    status: 400,
                });
            }

            const response = await fetch(`${supabaseUrl}/rest/v1/system_metrics`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    metric_type: metric_type,
                    metric_value: metric_value || 0,
                    metadata: metadata || {},
                    recorded_at: now
                })
            });

            if (!response.ok) {
                const errorText = await response.text();
                return new Response(JSON.stringify({
                    error: { code: 'RECORD_FAILED', message: `Failed to record metric: ${errorText}` }
                }), {
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                    status: 500,
                });
            }

            return new Response(JSON.stringify({
                success: true,
                message: 'Metric recorded successfully',
                recorded_at: now
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });

        } else if (action === 'get_metrics') {
            // Get recent metrics
            const { metric_type: filterType, limit = 50 } = requestData;
            
            let url = `${supabaseUrl}/rest/v1/system_metrics?order=recorded_at.desc&limit=${limit}`;
            if (filterType) {
                url += `&metric_type=eq.${filterType}`;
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
                    error: { code: 'FETCH_FAILED', message: `Failed to fetch metrics: ${errorText}` }
                }), {
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                    status: 500,
                });
            }

            const metrics = await response.json();

            return new Response(JSON.stringify({
                success: true,
                metrics: metrics,
                count: metrics.length
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });

        } else if (action === 'health_check') {
            // Perform health check
            const healthData = {
                timestamp: now,
                status: 'healthy',
                services: {
                    database: 'unknown',
                    auth: 'unknown',
                    storage: 'unknown'
                },
                uptime: process.uptime ? process.uptime() : 'unknown',
                memory: process.memoryUsage ? {
                    used: process.memoryUsage().heapUsed,
                    total: process.memoryUsage().heapTotal,
                    external: process.memoryUsage().external
                } : 'unknown'
            };

            // Test database connection
            try {
                const dbResponse = await fetch(`${supabaseUrl}/rest/v1/profiles?limit=1`, {
                    headers: {
                        'Authorization': `Bearer ${serviceRoleKey}`,
                        'apikey': serviceRoleKey,
                    }
                });
                healthData.services.database = dbResponse.ok ? 'healthy' : 'unhealthy';
            } catch (e) {
                healthData.services.database = 'unhealthy';
            }

            // Record health check metric
            await fetch(`${supabaseUrl}/rest/v1/system_metrics`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    metric_type: 'health_check',
                    metric_value: healthData.services.database === 'healthy' ? 1 : 0,
                    metadata: healthData,
                    recorded_at: now
                })
            });

            return new Response(JSON.stringify({
                success: true,
                health: healthData
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });

        } else {
            return new Response(JSON.stringify({
                error: { code: 'INVALID_ACTION', message: 'Invalid action. Use: record_metric, get_metrics, or health_check' }
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 400,
            });
        }

    } catch (error) {
        console.error('System Monitor error:', error);
        return new Response(JSON.stringify({
            error: { code: 'FUNCTION_ERROR', message: error.message }
        }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 500,
        });
    }
});
