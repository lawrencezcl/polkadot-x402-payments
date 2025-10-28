/**
 * X402支付系统安全修复代码示例
 * 
 * 本文件包含针对发现的安全漏洞的具体修复代码
 * 适用于开发团队参考和实施
 */

// ===========================================
// 1. 智能合约安全修复
// ===========================================

/**
 * 修复重入攻击 - 使用检查-效果-交互模式
 */
export const reentrancyFixExample = `
// 修复前 (存在重入攻击风险)
pub fn execute_payment(&mut self, payment_id: Hash) -> Result<(), Error> {
    let mut payment = self.payments.get(payment_id)
        .ok_or(Error::InvalidRecipient)?;
    
    // 检查余额
    let payer_balance = self.balances.get(caller).unwrap_or(0);
    if payer_balance < payment.amount {
        return Err(Error::InsufficientBalance);
    }
    
    // 执行转账 (外部调用)
    self.transfer_funds(caller, payment.recipient, payment.amount)?;  // 重入风险点
    
    // 更新状态 (在外部调用之后)
    payment.status = PaymentStatus::Completed;
    self.payments.insert(payment_id, &payment);
    
    Ok(())
}

// 修复后 (安全的检查-效果-交互模式)
pub fn execute_payment(&mut self, payment_id: Hash) -> Result<(), Error> {
    // 1. 检查阶段
    let mut payment = self.payments.get(payment_id)
        .ok_or(Error::InvalidRecipient)?;
    
    let caller = Self::env().caller();
    
    // 状态检查
    if payment.status != PaymentStatus::Pending {
        return Err(Error::PaymentCompleted);
    }
    
    // 权限检查
    if caller != payment.payer {
        return Err(Error::Unauthorized);
    }
    
    // 余额检查
    let payer_balance = self.balances.get(caller).unwrap_or(0);
    if payer_balance < payment.amount {
        return Err(Error::InsufficientBalance);
    }
    
    // 2. 效果阶段 - 先更新状态
    payment.status = PaymentStatus::Completed;
    self.payments.insert(payment_id, &payment);
    
    // 3. 交互阶段 - 后执行外部调用
    self.transfer_funds(caller, payment.recipient, payment.amount)?;
    
    // 4. 发送事件
    Self::env().emit_event(PaymentCompleted {
        payment_id,
        payer: caller,
        recipient: payment.recipient,
        amount: payment.amount,
        timestamp: Self::env().block_timestamp(),
    });
    
    Ok(())
}
`;

/**
 * 修复整数溢出 - 使用SafeMath
 */
export const integerOverflowFixExample = `
// 修复前 (存在溢出风险)
fn calculate_fee(&self, amount: Balance) -> Balance {
    (amount * self.fee_rate as Balance) / 10000
}

// 修复后 (安全的数学运算)
fn calculate_fee(&self, amount: Balance) -> Result<Balance, Error> {
    let fee_rate = self.fee_rate as Balance;
    
    // 使用checked_*方法防止溢出
    let multiplied = amount.checked_mul(fee_rate)
        .ok_or(Error::FeeCalculationOverflow)?;
    
    let fee = multiplied.checked_div(10000)
        .ok_or(Error::FeeCalculationOverflow)?;
    
    // 验证计算结果
    if fee > amount {
        return Err(Error::InvalidFeeCalculation);
    }
    
    Ok(fee)
}

// 安全的余额更新
fn safe_add_balance(&mut self, account: AccountId, amount: Balance) -> Result<(), Error> {
    let current_balance = self.balances.get(account).unwrap_or(0);
    
    let new_balance = current_balance.checked_add(amount)
        .ok_or(Error::BalanceOverflow)?;
    
    self.balances.insert(account, &new_balance);
    Ok(())
}

fn safe_subtract_balance(&mut self, account: AccountId, amount: Balance) -> Result<(), Error> {
    let current_balance = self.balances.get(account).unwrap_or(0);
    
    if current_balance < amount {
        return Err(Error::InsufficientBalance);
    }
    
    let new_balance = current_balance.checked_sub(amount)
        .ok_or(Error::BalanceUnderflow)?;
    
    self.balances.insert(account, &new_balance);
    Ok(())
}
`;

/**
 * 修复访问控制 - 实施多签机制
 */
export const accessControlFixExample = `
// 添加多签管理
pub struct MultiSigManager {
    pub required_signatures: u32,
    pub pending_upgrades: Mapping<Hash, UpgradeProposal>,
    pub administrators: Vec<AccountId>,
}

impl MultiSigManager {
    // 提议升级
    #[ink(message)]
    pub fn propose_upgrade(&mut self, new_version: u32) -> Result<(), Error> {
        let caller = Self::env().caller();
        
        // 检查是否为管理员
        if !self.is_admin(caller) {
            return Err(Error::Unauthorized);
        }
        
        // 创建升级提议
        let proposal_id = self.generate_proposal_id();
        let proposal = UpgradeProposal {
            proposal_id,
            new_version,
            proposed_by: caller,
            proposed_at: Self::env().block_timestamp(),
            required_signatures: self.required_signatures,
            signatures: vec![caller],
            status: ProposalStatus::Pending,
        };
        
        self.pending_upgrades.insert(proposal_id, &proposal);
        
        Self::env().emit_event(UpgradeProposed {
            proposal_id,
            new_version,
            proposed_by: caller,
            required_signatures: self.required_signatures,
            timestamp: Self::env().block_timestamp(),
        });
        
        Ok(())
    }
    
    // 确认升级
    #[ink(message)]
    pub fn confirm_upgrade(&mut self, proposal_id: Hash) -> Result<(), Error> {
        let caller = Self::env().caller();
        
        let mut proposal = self.pending_upgrades.get(proposal_id)
            .ok_or(Error::ProposalNotFound)?;
        
        // 检查提议状态
        if proposal.status != ProposalStatus::Pending {
            return Err(Error::InvalidProposalStatus);
        }
        
        // 检查是否已经确认过
        if proposal.signatures.contains(&caller) {
            return Err(Error::AlreadyConfirmed);
        }
        
        // 添加签名
        proposal.signatures.push(caller);
        
        // 检查是否达到确认数量
        if proposal.signatures.len() >= proposal.required_signatures {
            // 执行升级
            self.version = proposal.new_version;
            proposal.status = ProposalStatus::Executed;
            
            Self::env().emit_event(UpgradeExecuted {
                proposal_id,
                new_version: proposal.new_version,
                executed_by: proposal.signatures.len(),
                timestamp: Self::env().block_timestamp(),
            });
        } else {
            // 更新提议
            self.pending_upgrades.insert(proposal_id, &proposal);
            
            Self::env().emit_event(UpgradeConfirmed {
                proposal_id,
                confirmed_by: caller,
                signature_count: proposal.signatures.len() as u32,
                required_signatures: proposal.required_signatures,
                timestamp: Self::env().block_timestamp(),
            });
        }
        
        Ok(())
    }
    
    // 检查是否为管理员
    fn is_admin(&self, account: AccountId) -> bool {
        self.administrators.contains(&account)
    }
    
    // 生成提议ID
    fn generate_proposal_id(&self) -> Hash {
        let mut data = Vec::new();
        data.extend_from_slice(&Self::env().caller().as_ref());
        data.extend_from_slice(&Self::env().block_timestamp().to_le_bytes());
        data.extend_from_slice(&self.pending_upgrades.len().to_le_bytes());
        
        Self::env().hash::<ink::env::hash::Blake2x256>(&data)
    }
}
`;

// ===========================================
// 2. API安全修复
// ===========================================

/**
 * SQL注入防护 - 参数化查询
 */
export const sqlInjectionFixExample = `
// 修复前 (存在SQL注入风险)
export async function handler(req: Request) {
    const { userId } = await req.json();
    
    // 危险的字符串拼接
    const query = \`SELECT * FROM transactions WHERE user_id = '\${userId}'\`;
    const { data } = await supabase.rpc('execute_sql', { query });
    
    return new Response(JSON.stringify(data));
}

// 修复后 (安全的参数化查询)
export async function handler(req: Request) {
    try {
        const { userId } = await req.json();
        
        // 输入验证
        if (!userId || !isValidUUID(userId)) {
            return new Response(JSON.stringify({ 
                error: 'Invalid user ID format' 
            }), { 
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }
        
        // 参数化查询
        const { data, error } = await supabase
            .from('transactions')
            .select(\`
                id,
                amount,
                status,
                created_at,
                recipient:profiles!transactions_recipient_id_fkey(full_name),
                payer:profiles!transactions_payer_id_fkey(full_name)
            \`)
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .limit(100);
        
        if (error) {
            console.error('Database error:', error);
            return new Response(JSON.stringify({ 
                error: 'Database query failed' 
            }), { 
                status: 500,
                headers: { 'Content-Type': 'application/json' }
            });
        }
        
        // 响应数据脱敏
        const sanitizedData = data?.map(transaction => ({
            id: transaction.id,
            amount: transaction.amount,
            status: transaction.status,
            created_at: transaction.created_at,
            recipient_name: transaction.recipient?.full_name,
            payer_name: transaction.payer?.full_name
        }));
        
        return new Response(JSON.stringify({ 
            data: sanitizedData,
            count: sanitizedData?.length || 0
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
        
    } catch (error) {
        console.error('Handler error:', error);
        return new Response(JSON.stringify({ 
            error: 'Internal server error' 
        }), { 
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// 输入验证函数
function isValidUUID(uuid: string): boolean {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidRegex.test(uuid);
}

// SQL注入防护中间件
export function sqlInjectionProtection(req: Request, res: Response, next: NextFunction) {
    const suspiciousPatterns = [
        /('|(\\x27)|(\\x2D)|(\\x2D))/i,  // 单引号或--
        /(\\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION|SCRIPT)\\b)/i,  // SQL关键字
        /(\\b(OR|AND)\\s+\\d+\\s*=\\s*\\d+)/i,  // OR/AND条件
        /(UNION\\s+SELECT)/i,  // UNION SELECT
        /('\\s*OR\\s*'1'='1)/i,  // ' OR '1'='1
    ];
    
    const checkObject = (obj: any, path: string = ''): boolean => {
        for (const [key, value] of Object.entries(obj)) {
            const currentPath = path ? \`\${path}.\${key}\` : key;
            
            if (typeof value === 'string') {
                for (const pattern of suspiciousPatterns) {
                    if (pattern.test(value)) {
                        console.warn(\`SQL injection attempt detected at \${currentPath}: \${value}\`);
                        return true;
                    }
                }
            } else if (typeof value === 'object' && value !== null) {
                if (checkObject(value, currentPath)) {
                    return true;
                }
            }
        }
        return false;
    };
    
    if (checkObject(req.body) || checkObject(req.query) || checkObject(req.params)) {
        return res.status(400).json({
            error: 'Invalid input detected',
            timestamp: new Date().toISOString()
        });
    }
    
    next();
}
`;

/**
 * 认证和授权修复
 */
export const authFixExample = `
// 统一的认证中间件
interface AuthenticatedRequest extends Request {
    user?: {
        id: string;
        email: string;
        role: string;
        permissions: string[];
        mfaVerified: boolean;
    };
}

async function authenticateRequest(req: AuthenticatedRequest): Promise<boolean> {
    try {
        const authHeader = req.headers.get('Authorization');
        if (!authHeader?.startsWith('Bearer ')) {
            return false;
        }

        const token = authHeader.substring(7);
        
        // 验证JWT token
        const { data: { user }, error } = await supabase.auth.getUser(token);
        
        if (error || !user) {
            console.warn('Token validation failed:', error?.message);
            return false;
        }

        // 检查token是否过期
        if (user.exp && user.exp * 1000 < Date.now()) {
            console.warn('Token expired');
            return false;
        }

        // 获取用户详细信息
        const { data: profile } = await supabase
            .from('profiles')
            .select('role, permissions, mfa_verified')
            .eq('id', user.id)
            .single();

        if (!profile) {
            console.warn('User profile not found');
            return false;
        }

        // 检查MFA状态 (如果启用)
        if (profile.mfa_enabled && !profile.mfa_verified) {
            console.warn('MFA verification required');
            return false;
        }

        req.user = {
            id: user.id,
            email: user.email!,
            role: profile.role || 'user',
            permissions: profile.permissions || [],
            mfaVerified: profile.mfa_verified || false
        };

        // 记录认证事件
        await logAuthEvent('login_success', user.id, req);

        return true;
    } catch (error) {
        console.error('Authentication error:', error);
        return false;
    }
}

// 权限检查装饰器
function requirePermission(permission: string, requireMFA: boolean = false) {
    return function(target: any, propertyName: string, descriptor: PropertyDescriptor) {
        const method = descriptor.value;
        
        descriptor.value = async function(req: AuthenticatedRequest, ...args: any[]) {
            // 认证检查
            const isAuthenticated = await authenticateRequest(req);
            if (!isAuthenticated) {
                await logAuthEvent('auth_failed', null, req, 'Invalid token');
                return new Response(JSON.stringify({ 
                    error: 'Unauthorized',
                    code: 'INVALID_TOKEN'
                }), { 
                    status: 401,
                    headers: { 'Content-Type': 'application/json' }
                });
            }

            // MFA检查
            if (requireMFA && !req.user?.mfaVerified) {
                await logAuthEvent('mfa_required', req.user.id, req);
                return new Response(JSON.stringify({ 
                    error: 'MFA verification required',
                    code: 'MFA_REQUIRED'
                }), { 
                    status: 403,
                    headers: { 'Content-Type': 'application/json' }
                });
            }

            // 权限检查
            if (!req.user?.permissions.includes(permission)) {
                await logAuthEvent('permission_denied', req.user.id, req, \`Missing permission: \${permission}\`);
                return new Response(JSON.stringify({ 
                    error: 'Forbidden',
                    code: 'INSUFFICIENT_PERMISSIONS'
                }), { 
                    status: 403,
                    headers: { 'Content-Type': 'application/json' }
                });
            }

            // 记录API访问
            await logApiAccess(req, propertyName);

            return method.apply(this, [req, ...args]);
        };
    };
}

// 审计日志记录
async function logAuthEvent(event: string, userId: string | null, req: Request, details?: string) {
    try {
        await supabase
            .from('audit_logs')
            .insert({
                user_id: userId,
                action_type: event,
                resource_type: 'authentication',
                ip_address: req.ip,
                user_agent: req.headers.get('user-agent'),
                changes: {
                    event,
                    details,
                    timestamp: new Date().toISOString()
                }
            });
    } catch (error) {
        console.error('Failed to log auth event:', error);
    }
}

async function logApiAccess(req: AuthenticatedRequest, endpoint: string) {
    try {
        await supabase
            .from('api_access_logs')
            .insert({
                user_id: req.user?.id,
                endpoint,
                method: req.method,
                ip_address: req.ip,
                user_agent: req.headers.get('user-agent'),
                timestamp: new Date().toISOString()
            });
    } catch (error) {
        console.error('Failed to log API access:', error);
    }
}
`;

/**
 * 速率限制修复
 */
export const rateLimitFixExample = `
// Redis连接配置
import Redis from 'ioredis';

const redis = new Redis(process.env.REDIS_URL, {
    retryDelayOnFailover: 100,
    maxRetriesPerRequest: 3,
    lazyConnect: true,
});

// 多级速率限制器
class AdvancedRateLimiter {
    private redis: Redis;

    constructor(redis: Redis) {
        this.redis = redis;
    }

    async checkLimit(
        identifier: string, 
        limits: Array<{
            window: number; // 秒
            max: number;    // 最大请求数
            cost?: number;  // 请求成本
        }>,
        options: {
            skipSuccessfulRequests?: boolean;
            skipFailedRequests?: boolean;
            keyGenerator?: (req: Request) => string;
        } = {}
    ): Promise<{
        allowed: boolean;
        remaining: number;
        resetTime: number;
        totalHits: number;
    }> {
        const currentTime = Math.floor(Date.now() / 1000);
        const results = [];

        for (const limit of limits) {
            const key = \`rate_limit:\${identifier}:\${limit.window}\`;
            const cost = limit.cost || 1;
            
            // 使用Redis事务确保原子性
            const multi = this.redis.multi();
            multi.incrby(key, cost);
            multi.pttl(key);
            
            const [hits, ttl] = await multi.exec() as [number, number][];
            
            const currentHits = hits[1] as number;
            const timeToLive = ttl[1] as number;
            
            // 如果是新键，设置过期时间
            if (timeToLive === -1) {
                await this.redis.pexpire(key, limit.window * 1000);
            }
            
            results.push({
                window: limit.window,
                max: limit.max,
                hits: currentHits,
                resetTime: currentTime + (timeToLive / 1000),
                allowed: currentHits <= limit.max
            });
        }

        // 检查所有限制
        const allAllowed = results.every(r => r.allowed);
        const mostRestrictive = results.reduce((prev, current) => 
            current.remaining < prev.remaining ? current : prev
        );

        return {
            allowed: allAllowed,
            remaining: Math.max(0, mostRestrictive.max - mostRestrictive.hits),
            resetTime: mostRestrictive.resetTime,
            totalHits: results.reduce((sum, r) => sum + r.hits, 0)
        };
    }

    // 滑动窗口速率限制
    async slidingWindowLimit(
        identifier: string,
        windowSize: number,
        maxRequests: number
    ): Promise<boolean> {
        const key = \`sliding_window:\${identifier}\`;
        const currentTime = Date.now();
        const windowStart = currentTime - (windowSize * 1000);

        // 移除窗口外的请求
        await this.redis.zremrangebyscore(key, 0, windowStart);
        
        // 获取当前窗口内的请求数
        const currentRequests = await this.redis.zcard(key);
        
        if (currentRequests >= maxRequests) {
            return false;
        }

        // 添加当前请求
        await this.redis.zadd(key, currentTime, currentTime);
        await this.redis.expire(key, windowSize);

        return true;
    }

    // 分布式令牌桶算法
    async tokenBucketLimit(
        identifier: string,
        capacity: number,
        refillRate: number, // tokens per second
    ): Promise<boolean> {
        const key = \`token_bucket:\${identifier}\`;
        const now = Date.now();
        
        // 获取当前令牌数和时间戳
        const bucketData = await this.redis.hmget(key, 'tokens', 'timestamp');
        let tokens = parseFloat(bucketData[0]) || capacity;
        let lastRefill = parseFloat(bucketData[1]) || now;
        
        // 计算需要补充的令牌数
        const timePassed = (now - lastRefill) / 1000;
        tokens = Math.min(capacity, tokens + (timePassed * refillRate));
        
        // 检查是否有足够令牌
        if (tokens < 1) {
            await this.redis.hmset(key, {
                tokens: tokens.toString(),
                timestamp: now.toString()
            });
            return false;
        }
        
        // 消耗一个令牌
        tokens -= 1;
        
        // 更新桶状态
        await this.redis.hmset(key, {
            tokens: tokens.toString(),
            timestamp: now.toString()
        });
        
        return true;
    }
}

// 速率限制中间件
function advancedRateLimit(options: {
    limits: Array<{
        window: number;
        max: number;
        cost?: number;
        message?: string;
    }>;
    identifier?: (req: Request) => string;
    skip?: (req: Request) => boolean;
    onLimitReached?: (req: Request, identifier: string, limits: any) => void;
}) {
    const limiter = new AdvancedRateLimiter(redis);

    return async function(req: Request, res: Response, next: NextFunction) {
        try {
            // 检查是否跳过限制
            if (options.skip && options.skip(req)) {
                return next();
            }

            const identifier = options.identifier 
                ? options.identifier(req)
                : req.ip || 'unknown';

            // 获取用户ID (如果已认证)
            const authHeader = req.headers.get('Authorization');
            if (authHeader) {
                const userId = extractUserIdFromToken(authHeader);
                if (userId) {
                    identifier = \`user:\${userId}\`;
                }
            }

            const result = await limiter.checkLimit(identifier, options.limits);

            // 设置响应头
            res.setHeader('X-RateLimit-Limit', options.limits[0].max.toString());
            res.setHeader('X-RateLimit-Remaining', result.remaining.toString());
            res.setHeader('X-RateLimit-Reset', result.resetTime.toString());
            res.setHeader('X-RateLimit-Total', result.totalHits.toString());

            if (!result.allowed) {
                // 记录速率限制事件
                await logRateLimitEvent(identifier, req, options.limits);
                
                // 调用限制到达回调
                if (options.onLimitReached) {
                    options.onLimitReached(req, identifier, options.limits);
                }

                return res.status(429).json({
                    error: 'Too many requests',
                    code: 'RATE_LIMIT_EXCEEDED',
                    retry_after: result.resetTime - Math.floor(Date.now() / 1000),
                    limits: {
                        window: options.limits[0].window,
                        max: options.limits[0].max,
                        remaining: result.remaining
                    }
                });
            }

            next();
        } catch (error) {
            console.error('Rate limit error:', error);
            next(); // 在错误情况下继续处理请求
        }
    };
}

// 使用示例
const paymentRateLimit = advancedRateLimit({
    limits: [
        { window: 60, max: 10, cost: 1, message: '支付请求过于频繁' },
        { window: 3600, max: 100, cost: 1, message: '每小时支付次数超限' },
        { window: 86400, max: 1000, cost: 1, message: '每日支付次数超限' }
    ],
    identifier: (req) => {
        const authHeader = req.headers.get('Authorization');
        if (authHeader) {
            const userId = extractUserIdFromToken(authHeader);
            if (userId) return \`user:\${userId}\`;
        }
        return \`ip:\${req.ip}\`;
    },
    onLimitReached: async (req, identifier, limits) => {
        // 发送告警
        await sendSecurityAlert('rate_limit_exceeded', {
            identifier,
            ip: req.ip,
            userAgent: req.headers.get('user-agent'),
            limits
        });
    }
});

// 辅助函数
function extractUserIdFromToken(authHeader: string): string | null {
    try {
        const token = authHeader.replace('Bearer ', '');
        const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
        return payload.sub || null;
    } catch {
        return null;
    }
}

async function logRateLimitEvent(identifier: string, req: Request, limits: any[]) {
    try {
        await supabase
            .from('rate_limit_events')
            .insert({
                identifier,
                ip_address: req.ip,
                user_agent: req.headers.get('user-agent'),
                limits,
                timestamp: new Date().toISOString()
            });
    } catch (error) {
        console.error('Failed to log rate limit event:', error);
    }
}
`;

// ===========================================
// 3. 前端安全修复
// ===========================================

/**
 * XSS防护修复
 */
export const xssFixExample = `
// XSS防护工具
import DOMPurify from 'dompurify';

// 安全输入处理
export class SecureInputHandler {
    private sanitizer: typeof DOMPurify;

    constructor() {
        this.sanitizer = DOMPurify;
    }

    // 清理用户输入
    sanitizeInput(input: string, options?: {
        allowedTags?: string[];
        allowedAttributes?: string[];
        allowedSchemes?: string[];
    }): string {
        const defaultOptions = {
            ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'br', 'p', 'ul', 'ol', 'li'],
            ALLOWED_ATTR: [],
            ALLOWED_SCHEMES: ['http', 'https', 'mailto'],
            ...options
        };

        return this.sanitizer.sanitize(input, defaultOptions);
    }

    // 验证URL
    validateUrl(url: string): boolean {
        try {
            const urlObj = new URL(url);
            return ['http:', 'https:'].includes(urlObj.protocol);
        } catch {
            return false;
        }
    }

    // 安全的HTML渲染组件
    createSafeHTML(html: string): { __html: string } {
        const sanitized = this.sanitizeInput(html);
        return { __html: sanitized };
    }
}

// 使用示例
const secureHandler = new SecureInputHandler();

// 安全的文本输入组件
export const SecureTextInput: React.FC<{
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    maxLength?: number;
}> = ({ value, onChange, placeholder, maxLength = 1000 }) => {
    const [error, setError] = React.useState<string | null>(null);

    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const input = e.target.value;
        
        // 长度检查
        if (input.length > maxLength) {
            setError(\`输入内容过长，最大允许\${maxLength}个字符\`);
            return;
        }

        // XSS检查
        const suspiciousPatterns = [
            /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
            /<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi,
            /javascript:/gi,
            /on\\w+\\s*=/gi
        ];

        const isSuspicious = suspiciousPatterns.some(pattern => pattern.test(input));
        if (isSuspicious) {
            setError('输入内容包含可疑脚本');
            return;
        }

        setError(null);
        onChange(input);
    };

    return (
        <div>
            <textarea
                value={value}
                onChange={handleChange}
                placeholder={placeholder}
                className={\`w-full p-2 border rounded \${
                    error ? 'border-red-500' : 'border-gray-300'
                }\`}
                maxLength={maxLength}
            />
            {error && (
                <p className="text-red-500 text-sm mt-1">{error}</p>
            )}
            <p className="text-gray-500 text-xs mt-1">
                {value.length}/{maxLength} 字符
            </p>
        </div>
    );
};

// 安全的富文本编辑器
export const SecureRichTextEditor: React.FC<{
    value: string;
    onChange: (value: string) => void;
}> = ({ value, onChange }) => {
    const editorRef = React.useRef<HTMLDivElement>(null);
    const secureHandler = new SecureInputHandler();

    const handleInput = () => {
        if (editorRef.current) {
            const content = editorRef.current.innerHTML;
            const sanitized = secureHandler.sanitizeInput(content);
            
            if (sanitized !== content) {
                // 如果内容被修改，更新编辑器
                editorRef.current.innerHTML = sanitized;
                // 移动光标到末尾
                const range = document.createRange();
                const selection = window.getSelection();
                range.selectNodeContents(editorRef.current);
                range.collapse(false);
                selection?.removeAllRanges();
                selection?.addRange(range);
            }
            
            onChange(sanitized);
        }
    };

    return (
        <div
            ref={editorRef}
            contentEditable
            onInput={handleInput}
            className="min-h-[100px] p-3 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            style={{ wordBreak: 'break-word' }}
            data-testid="rich-text-editor"
        />
    );
};

// CSP头部配置
export const cspHeaders = {
    'Content-Security-Policy': [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com",
        "img-src 'self' data: https:",
        "connect-src 'self' https://api.supabase.co wss://realtime.supabase.co",
        "frame-src 'none'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "upgrade-insecure-requests"
    ].join('; ')
};
`;

/**
 * CSRF防护修复
 */
export const csrfFixExample = `
// CSRF令牌管理
export class CSRFManager {
    private static instance: CSRFManager;
    private token: string | null = null;
    private tokenExpiry: number = 0;

    static getInstance(): CSRFManager {
        if (!CSRFManager.instance) {
            CSRFManager.instance = new CSRFManager();
        }
        return CSRFManager.instance;
    }

    // 获取CSRF令牌
    async getToken(): Promise<string> {
        // 检查令牌是否过期
        if (this.token && Date.now() < this.tokenExpiry) {
            return this.token;
        }

        try {
            const response = await fetch('/api/csrf-token', {
                method: 'GET',
                credentials: 'include',
                headers: {
                    'Accept': 'application/json'
                }
            });

            if (!response.ok) {
                throw new Error('Failed to get CSRF token');
            }

            const data = await response.json();
            this.token = data.token;
            this.tokenExpiry = Date.now() + (data.expiresIn * 1000);

            return this.token;
        } catch (error) {
            console.error('Error getting CSRF token:', error);
            throw error;
        }
    }

    // 验证CSRF令牌
    validateToken(token: string, sessionToken: string): boolean {
        // 令牌格式验证
        if (!token || token.length !== 43) { // 32字节base64 + '='
            return false;
        }

        // 令牌内容验证
        const base64Regex = /^[A-Za-z0-9+/]+=*$/;
        if (!base64Regex.test(token)) {
            return false;
        }

        // 时间戳验证
        const tokenData = JSON.parse(atob(token));
        if (tokenData.exp && tokenData.exp < Date.now()) {
            return false;
        }

        // 会话验证
        if (tokenData.sessionId !== sessionToken) {
            return false;
        }

        return true;
    }

    // 创建安全的请求
    async makeSecureRequest(
        url: string, 
        options: RequestInit = {}
    ): Promise<Response> {
        const token = await this.getToken();
        const sessionToken = this.getSessionToken();

        const headers = new Headers(options.headers || {});
        headers.set('X-CSRF-Token', token);
        headers.set('X-Requested-With', 'XMLHttpRequest');

        // 对于非GET请求，设置Content-Type
        if (options.method && options.method !== 'GET') {
            if (!headers.has('Content-Type')) {
                headers.set('Content-Type', 'application/json');
            }
        }

        return fetch(url, {
            ...options,
            credentials: 'include',
            headers
        });
    }

    private getSessionToken(): string {
        // 从cookie或localStorage获取会话令牌
        const cookies = document.cookie.split(';');
        const sessionCookie = cookies.find(c => c.trim().startsWith('session='));
        return sessionCookie ? sessionCookie.split('=')[1] : '';
    }
}

// CSRF防护中间件
export function withCSRFProtection<T extends Record<string, any>>(
    apiFunction: (data: T, csrfToken: string) => Promise<any>
) {
    return async (data: T) => {
        const csrfManager = CSRFManager.getInstance();
        const csrfToken = await csrfManager.getToken();
        
        try {
            return await apiFunction(data, csrfToken);
        } catch (error) {
            if (error.status === 403) {
                // CSRF令牌无效，重新获取
                csrfManager.token = null;
                csrfManager.tokenExpiry = 0;
                throw new Error('CSRF token invalid, please try again');
            }
            throw error;
        }
    };
}

// 使用示例
export const securePaymentAPI = withCSRFProtection(async (paymentData: any, csrfToken: string) => {
    const response = await fetch('/api/payment/create', {
        method: 'POST',
        credentials: 'include',
        headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': csrfToken
        },
        body: JSON.stringify(paymentData)
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Payment failed');
    }

    return response.json();
});

// React Hook for CSRF
export function useCSRF() {
    const [csrfToken, setCsrfToken] = React.useState<string | null>(null);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState<string | null>(null);

    React.useEffect(() => {
        const loadToken = async () => {
            try {
                setLoading(true);
                const csrfManager = CSRFManager.getInstance();
                const token = await csrfManager.getToken();
                setCsrfToken(token);
                setError(null);
            } catch (err) {
                setError('Failed to load CSRF token');
                console.error('CSRF token loading error:', err);
            } finally {
                setLoading(false);
            }
        };

        loadToken();
    }, []);

    return { csrfToken, loading, error };
}
`;

// ===========================================
// 4. 数据库安全修复
// ===========================================

/**
 * RLS策略强化
 */
export const rlsFixExample = `
// 强化RLS策略SQL
export const strongRLSPolicies = \`
-- 删除弱策略
DROP POLICY IF EXISTS "weak_user_isolation" ON profiles;
DROP POLICY IF EXISTS "weak_transaction_access" ON transactions;
DROP POLICY IF EXISTS "weak_api_key_access" ON api_keys;

-- 强化用户资料策略
CREATE POLICY "strong_user_isolation" ON profiles
FOR ALL USING (
    auth.uid() IS NOT NULL 
    AND auth.uid() = id 
    AND auth.role() = 'authenticated'
    AND auth.jwt() ->> 'email_verified' = 'true'
    AND auth.jwt() ->> 'aud' = 'authenticated'
    AND auth.jwt() ->> 'iss' = 'supabase'
);

-- 强化交易策略
CREATE POLICY "strong_transaction_access" ON transactions
FOR SELECT USING (
    auth.uid() IS NOT NULL
    AND auth.uid() = user_id
    AND auth.role() = 'authenticated'
    AND (
        auth.jwt() ->> 'email_verified' = 'true'
        OR user_id = auth.uid() -- 允许用户查看自己的交易
    )
);

CREATE POLICY "strong_transaction_insert" ON transactions
FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL
    AND auth.uid() = user_id
    AND auth.role() = 'authenticated'
    AND auth.jwt() ->> 'email_verified' = 'true'
    AND amount > 0
    AND amount <= 1000000 -- 设置金额上限
);

-- 强化API密钥策略
CREATE POLICY "strong_api_key_access" ON api_keys
FOR ALL USING (
    auth.uid() IS NOT NULL
    AND auth.uid() = user_id
    AND auth.role() = 'authenticated'
    AND revoked = false
    AND (expires_at IS NULL OR expires_at > NOW())
);

-- 管理员访问策略
CREATE POLICY "admin_full_access" ON profiles
FOR ALL USING (
    EXISTS (
        SELECT 1 FROM profiles admin_profile 
        WHERE admin_profile.id = auth.uid() 
        AND admin_profile.role = 'admin'
    )
);

-- 审计员只读策略
CREATE POLICY "auditor_read_only" ON transactions
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM profiles auditor_profile 
        WHERE auditor_profile.id = auth.uid() 
        AND auditor_profile.role IN ('admin', 'auditor')
    )
);
\`;


// RLS策略测试函数
export const testRLSPolicies = \`
-- 创建测试函数
CREATE OR REPLACE FUNCTION test_rls_policies()
RETURNS TABLE(test_name text, passed boolean, details text, execution_time interval) AS $$
DECLARE
    start_time timestamptz;
    end_time timestamptz;
    test_result record;
BEGIN
    -- 测试1: 未认证用户访问
    start_time := clock_timestamp();
    PERFORM set_config('request.jwt.claim.sub', '', true);
    PERFORM set_config('request.jwt.claim.role', 'anon', true);
    
    IF EXISTS (SELECT 1 FROM profiles WHERE id = 'test-user-id') THEN
        RETURN QUERY SELECT '未认证用户访问测试' as test_name, false as passed, 
                           '未认证用户能够访问数据' as details, 
                           clock_timestamp() - start_time as execution_time;
    ELSE
        RETURN QUERY SELECT '未认证用户访问测试' as test_name, true as passed, 
                           '未认证用户被正确阻止' as details,
                           clock_timestamp() - start_time as execution_time;
    END IF;
    
    -- 测试2: 认证用户访问自己的数据
    start_time := clock_timestamp();
    PERFORM set_config('request.jwt.claim.sub', 'test-user-id', true);
    PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
    
    IF EXISTS (SELECT 1 FROM profiles WHERE id = 'test-user-id') THEN
        RETURN QUERY SELECT '用户访问自己数据测试' as test_name, true as passed,
                           '用户能够访问自己的数据' as details,
                           clock_timestamp() - start_time as execution_time;
    ELSE
        RETURN QUERY SELECT '用户访问自己数据测试' as test_name, false as passed,
                           '用户无法访问自己的数据' as details,
                           clock_timestamp() - start_time as execution_time;
    END IF;
    
    -- 测试3: 用户访问他人数据
    start_time := clock_timestamp();
    PERFORM set_config('request.jwt.claim.sub', 'user-a', true);
    PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
    
    IF EXISTS (SELECT 1 FROM profiles WHERE id = 'user-b') THEN
        RETURN QUERY SELECT '用户访问他人数据测试' as test_name, false as passed,
                           '用户能够访问他人数据' as details,
                           clock_timestamp() - start_time as execution_time;
    ELSE
        RETURN QUERY SELECT '用户访问他人数据测试' as test_name, true as passed,
                           '用户无法访问他人数据' as details,
                           clock_timestamp() - start_time as execution_time;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
\`;
`;

/**
 * 数据加密实现
 */
export const encryptionFixExample = `
// 数据加密函数
export const encryptionFunctions = \`
-- 启用pgcrypto扩展
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 加密函数
CREATE OR REPLACE FUNCTION encrypt_sensitive_data(data text, key text)
RETURNS text AS \$\$
BEGIN
    RETURN pgp_sym_encrypt(data, key);
END;
\$\$ LANGUAGE plpgsql SECURITY DEFINER;

-- 解密函数
CREATE OR REPLACE FUNCTION decrypt_sensitive_data(encrypted_data text, key text)
RETURNS text AS \$\$
BEGIN
    RETURN pgp_sym_decrypt(encrypted_data, key);
END;
\$\$ LANGUAGE plpgsql SECURITY DEFINER;

-- 生成安全密钥哈希
CREATE OR REPLACE FUNCTION generate_secure_hash(data text)
RETURNS text AS \$\$
BEGIN
    RETURN encode(digest(data, 'sha256'), 'hex');
END;
\$\$ LANGUAGE plpgsql SECURITY DEFINER;

-- 密钥派生函数 (PBKDF2)
CREATE OR REPLACE FUNCTION derive_key(password text, salt text, iterations integer DEFAULT 100000)
RETURNS text AS \$\$
BEGIN
    RETURN encode(
        pbkdf2(
            password::bytea, 
            salt::bytea, 
            iterations, 
            32
        ), 
        'hex'
    );
END;
\$\$ LANGUAGE plpgsql SECURITY DEFINER;
\`;


// 自动加密触发器
export const encryptionTriggers = \`
-- API密钥加密触发器
CREATE OR REPLACE FUNCTION encrypt_api_keys()
RETURNS TRIGGER AS \$\$
DECLARE
    encryption_key text;
BEGIN
    -- 获取加密密钥 (应该从安全配置中获取)
    encryption_key := current_setting('app.encryption_key', true);
    
    -- 如果是新插入或API密钥被更新
    IF TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND OLD.api_key IS DISTINCT FROM NEW.api_key) THEN
        -- 生成密钥哈希 (用于查找，不包含原始密钥)
        NEW.key_hash := generate_secure_hash(NEW.api_key);
        
        -- 加密API密钥
        NEW.encrypted_key := encrypt_sensitive_data(NEW.api_key, encryption_key);
        
        -- 清除明文密钥
        NEW.api_key := NULL;
    END IF;
    
    RETURN NEW;
END;
\$\$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_encrypt_api_keys
    BEFORE INSERT OR UPDATE ON api_keys
    FOR EACH ROW
    EXECUTE FUNCTION encrypt_api_keys();

-- 用户敏感信息加密触发器
CREATE OR REPLACE FUNCTION encrypt_user_sensitive_data()
RETURNS TRIGGER AS \$\$
DECLARE
    encryption_key text;
BEGIN
    encryption_key := current_setting('app.encryption_key', true);
    
    -- 加密敏感字段
    IF TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND (
        OLD.ssn IS DISTINCT FROM NEW.ssn OR
        OLD.bank_account IS DISTINCT FROM NEW.bank_account OR
        OLD.tax_id IS DISTINCT FROM NEW.tax_id
    )) THEN
        IF NEW.ssn IS NOT NULL THEN
            NEW.ssn_encrypted := encrypt_sensitive_data(NEW.ssn, encryption_key);
            NEW.ssn := NULL;
        END IF;
        
        IF NEW.bank_account IS NOT NULL THEN
            NEW.bank_account_encrypted := encrypt_sensitive_data(NEW.bank_account, encryption_key);
            NEW.bank_account := NULL;
        END IF;
        
        IF NEW.tax_id IS NOT NULL THEN
            NEW.tax_id_encrypted := encrypt_sensitive_data(NEW.tax_id, encryption_key);
            NEW.tax_id := NULL;
        END IF;
    END IF;
    
    RETURN NEW;
END;
\$\$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_encrypt_user_sensitive_data
    BEFORE INSERT OR UPDATE ON profiles
    FOR EACH ROW
    EXECUTE FUNCTION encrypt_user_sensitive_data();
\`;


// 安全的API密钥访问视图
export const secureApiKeyView = \`
-- 创建安全的API密钥视图
CREATE VIEW api_keys_secure AS
SELECT 
    id,
    user_id,
    key_name,
    -- 显示密钥预览 (仅最后4位)
    CASE 
        WHEN encrypted_key IS NOT NULL THEN
            '****' || substr(
                decrypt_sensitive_data(encrypted_key, current_setting('app.encryption_key', true)), 
                -4
            )
        ELSE NULL
    END as key_preview,
    permissions,
    last_used,
    created_at,
    expires_at,
    revoked,
    -- 密钥哈希用于查找
    key_hash
FROM api_keys
WHERE revoked = false;

-- 只允许通过视图访问API密钥
REVOKE ALL ON api_keys FROM PUBLIC;
GRANT SELECT ON api_keys_secure TO authenticated;
\`;
`;

// ===========================================
// 5. 区块链安全修复
// ===========================================

/**
 * 跨链消息验证修复
 */
export const crossChainFixExample = `
// 跨链消息验证实现
export class CrossChainMessageValidator {
    private chainConfigs: Map<string, ChainConfig>;
    private verificationCache: Map<string, VerificationResult>;

    constructor() {
        this.chainConfigs = new Map();
        this.verificationCache = new Map();
        this.initializeChainConfigs();
    }

    // 验证跨链消息
    async validateCrossChainMessage(message: CrossChainMessage): Promise<ValidationResult> {
        const cacheKey = this.generateCacheKey(message);
        
        // 检查缓存
        if (this.verificationCache.has(cacheKey)) {
            return this.verificationCache.get(cacheKey)!;
        }

        const validationSteps = [
            this.validateMessageFormat(message),
            this.validateSourceChain(message),
            this.validateMessageSignature(message),
            this.validateMessageTimestamp(message),
            this.validateStateProof(message),
            this.validateNonceUniqueness(message)
        ];

        const results = await Promise.all(validationSteps);
        const isValid = results.every(r => r.isValid);
        
        const validationResult: ValidationResult = {
            isValid,
            steps: results,
            timestamp: Date.now(),
            cacheKey
        };

        // 缓存结果 (5分钟)
        this.verificationCache.set(cacheKey, validationResult);
        setTimeout(() => {
            this.verificationCache.delete(cacheKey);
        }, 5 * 60 * 1000);

        return validationResult;
    }

    // 验证消息格式
    private async validateMessageFormat(message: CrossChainMessage): Promise<ValidationStep> {
        const requiredFields = [
            'messageId', 'sourceChain', 'targetChain', 
            'sender', 'recipient', 'amount', 'timestamp', 'signature'
        ];

        const missingFields = requiredFields.filter(field => !(field in message));
        const hasInvalidFields = Object.keys(message).some(
            key => !requiredFields.includes(key) && !key.startsWith('metadata')
        );

        return {
            stepName: 'message_format',
            isValid: missingFields.length === 0 && !hasInvalidFields,
            details: missingFields.length > 0 
                ? \`Missing fields: \${missingFields.join(', ')}\`
                : hasInvalidFields 
                ? 'Invalid additional fields found'
                : 'Message format is valid'
        };
    }

    // 验证源链
    private async validateSourceChain(message: CrossChainMessage): Promise<ValidationStep> {
        const sourceConfig = this.chainConfigs.get(message.sourceChain);
        
        if (!sourceConfig) {
            return {
                stepName: 'source_chain',
                isValid: false,
                details: \`Unknown source chain: \${message.sourceChain}\`
            };
        }

        // 验证链状态
        const chainState = await this.getChainState(message.sourceChain);
        if (!chainState.isActive) {
            return {
                stepName: 'source_chain',
                isValid: false,
                details: \`Source chain is not active: \${message.sourceChain}\`
            };
        }

        // 验证链版本兼容性
        if (chainState.version !== sourceConfig.expectedVersion) {
            return {
                stepName: 'source_chain',
                isValid: false,
                details: \`Chain version mismatch: expected \${sourceConfig.expectedVersion}, got \${chainState.version}\`
            };
        }

        return {
            stepName: 'source_chain',
            isValid: true,
            details: 'Source chain validation passed'
        };
    }

    // 验证消息签名
    private async validateMessageSignature(message: CrossChainMessage): Promise<ValidationStep> {
        try {
            const sourceConfig = this.chainConfigs.get(message.sourceChain);
            if (!sourceConfig) {
                throw new Error('Source chain configuration not found');
            }

            // 重建签名消息
            const messageToVerify = this.rebuildSignMessage(message);
            
            // 验证签名
            const isValidSignature = await this.verifySignature(
                messageToVerify,
                message.signature,
                message.sender,
                sourceConfig.chainType
            );

            return {
                stepName: 'message_signature',
                isValid: isValidSignature,
                details: isValidSignature 
                    ? 'Message signature is valid'
                    : 'Message signature verification failed'
            };
        } catch (error) {
            return {
                stepName: 'message_signature',
                isValid: false,
                details: \`Signature validation error: \${error}\`
            };
        }
    }

    // 验证时间戳
    private async validateMessageTimestamp(message: CrossChainMessage): Promise<ValidationStep> {
        const currentTime = Date.now();
        const messageTime = message.timestamp;
        const timeDiff = Math.abs(currentTime - messageTime);
        
        // 消息不能超过1小时 old
        const maxAge = 60 * 60 * 1000;
        if (timeDiff > maxAge) {
            return {
                stepName: 'message_timestamp',
                isValid: false,
                details: \`Message is too old: \${Math.floor(timeDiff / 1000 / 60)} minutes\`
            };
        }

        // 消息不能超过5分钟 in the future
        const maxFuture = 5 * 60 * 1000;
        if (messageTime > currentTime + maxFuture) {
            return {
                stepName: 'message_timestamp',
                isValid: false,
                details: 'Message timestamp is too far in the future'
            };
        }

        return {
            stepName: 'message_timestamp',
            isValid: true,
            details: 'Message timestamp is valid'
        };
    }

    // 验证状态证明
    private async validateStateProof(message: CrossChainMessage): Promise<ValidationStep> {
        if (!message.stateProof) {
            return {
                stepName: 'state_proof',
                isValid: false,
                details: 'State proof is required for cross-chain validation'
            };
        }

        try {
            // 验证Merkle证明
            const isValidMerkleProof = await this.verifyMerkleProof(
                message.stateProof.merkleRoot,
                message.stateProof.merkleProof,
                message.stateProof.data
            );

            if (!isValidMerkleProof) {
                return {
                    stepName: 'state_proof',
                    isValid: false,
                    details: 'Merkle proof verification failed'
                };
            }

            // 验证状态根
            const sourceConfig = this.chainConfigs.get(message.sourceChain);
            const expectedStateRoot = await this.getExpectedStateRoot(message.sourceChain);
            
            if (message.stateProof.merkleRoot !== expectedStateRoot) {
                return {
                    stepName: 'state_proof',
                    isValid: false,
                    details: 'State root does not match expected value'
                };
            }

            return {
                stepName: 'state_proof',
                isValid: true,
                details: 'State proof validation passed'
            };
        } catch (error) {
            return {
                stepName: 'state_proof',
                isValid: false,
                details: \`State proof validation error: \${error}\`
            };
        }
    }

    // 验证nonce唯一性
    private async validateNonceUniqueness(message: CrossChainMessage): Promise<ValidationStep> {
        const nonceKey = \`\${message.sourceChain}:\${message.sender}:\${message.nonce}\`;
        
        // 检查nonce是否已使用 (使用Redis)
        const nonceExists = await this.checkNonceExists(nonceKey);
        
        if (nonceExists) {
            return {
                stepName: 'nonce_uniqueness',
                isValid: false,
                details: 'Nonce has already been used'
            };
        }

        // 标记nonce为已使用 (24小时过期)
        await this.markNonceAsUsed(nonceKey);

        return {
            stepName: 'nonce_uniqueness',
            isValid: true,
            details: 'Nonce uniqueness validation passed'
        };
    }

    // 辅助方法
    private rebuildSignMessage(message: CrossChainMessage): string {
        return JSON.stringify({
            messageId: message.messageId,
            sourceChain: message.sourceChain,
            targetChain: message.targetChain,
            sender: message.sender,
            recipient: message.recipient,
            amount: message.amount,
            timestamp: message.timestamp,
            nonce: message.nonce
        });
    }

    private generateCacheKey(message: CrossChainMessage): string {
        return \`\${message.messageId}:\${message.timestamp}\`;
    }

    private async verifySignature(
        message: string, 
        signature: string, 
        publicKey: string, 
        chainType: string
    ): Promise<boolean> {
        // 根据链类型选择验证算法
        switch (chainType) {
            case 'ethereum':
                return this.verifyEthereumSignature(message, signature, publicKey);
            case 'polkadot':
                return this.verifyPolkadotSignature(message, signature, publicKey);
            default:
                throw new Error(\`Unsupported chain type: \${chainType}\`);
        }
    }

    private async verifyEthereumSignature(message: string, signature: string, publicKey: string): Promise<boolean> {
        try {
            const { ethers } = require('ethers');
            const recoveredAddress = ethers.utils.verifyMessage(message, signature);
            return recoveredAddress.toLowerCase() === publicKey.toLowerCase();
        } catch (error) {
            console.error('Ethereum signature verification error:', error);
            return false;
        }
    }

    private async verifyPolkadotSignature(message: string, signature: string, publicKey: string): Promise<boolean> {
        try {
            const { decode, verify } = require('@polkadot/util-crypto');
            const messageBytes = new TextEncoder().encode(message);
            const signatureBytes = decode(signature, 'hex');
            const publicKeyBytes = decode(publicKey, 'hex');
            
            return verify(messageBytes, signatureBytes, publicKeyBytes);
        } catch (error) {
            console.error('Polkadot signature verification error:', error);
            return false;
        }
    }

    private async checkNonceExists(nonceKey: string): Promise<boolean> {
        // Redis检查
        const redis = new Redis(process.env.REDIS_URL);
        const exists = await redis.exists(\`nonce:\${nonceKey}\`);
        return exists === 1;
    }

    private async markNonceAsUsed(nonceKey: string): Promise<void> {
        const redis = new Redis(process.env.REDIS_URL);
        await redis.setex(\`nonce:\${nonceKey}\`, 24 * 60 * 60, '1'); // 24小时过期
    }

    private initializeChainConfigs(): void {
        // 初始化支持的链配置
        this.chainConfigs.set('ethereum', {
            chainType: 'ethereum',
            expectedVersion: '1.0.0',
            isActive: true,
            verificationEndpoint: 'https://api.etherscan.io'
        });

        this.chainConfigs.set('polkadot', {
            chainType: 'polkadot',
            expectedVersion: '1.0.0',
            isActive: true,
            verificationEndpoint: 'https://api.subscan.io'
        });
    }
}
`;

// ===========================================
// 6. 监控和告警
// ===========================================

/**
 * 安全监控实现
 */
export const monitoringFixExample = `
// 安全监控系统
export class SecurityMonitoringSystem {
    private alertThresholds: AlertThresholds;
    private monitoringRules: MonitoringRule[];
    private alertChannels: AlertChannel[];

    constructor() {
        this.alertThresholds = {
            failedLoginAttempts: 5,
            suspiciousTransactions: 3,
            rateLimitViolations: 10,
            errorRate: 0.05, // 5%
            responseTime: 5000 // 5 seconds
        };
        
        this.monitoringRules = [
            new FailedLoginRule(),
            new SuspiciousTransactionRule(),
            new RateLimitViolationRule(),
            new SystemErrorRule()
        ];
        
        this.alertChannels = [
            new EmailAlertChannel(),
            new SlackAlertChannel(),
            new WebhookAlertChannel()
        ];
    }

    // 启动监控
    async startMonitoring(): Promise<void> {
        console.log('Starting security monitoring system...');
        
        // 启动实时监控
        this.startRealTimeMonitoring();
        
        // 启动定期检查
        this.startPeriodicChecks();
        
        // 启动异常检测
        this.startAnomalyDetection();
    }

    // 实时监控
    private startRealTimeMonitoring(): void {
        // 监控API调用
        this.monitorAPICalls();
        
        // 监控数据库活动
        this.monitorDatabaseActivity();
        
        // 监控区块链活动
        this.monitorBlockchainActivity();
    }

    // 监控API调用
    private monitorAPICalls(): void {
        const originalFetch = global.fetch;
        
        global.fetch = async (...args) => {
            const startTime = Date.now();
            const [url, options] = args;
            
            try {
                const response = await originalFetch(...args);
                const duration = Date.now() - startTime;
                
                // 记录API调用
                await this.recordAPICall({
                    url: url.toString(),
                    method: options?.method || 'GET',
                    statusCode: response.status,
                    duration,
                    timestamp: Date.now(),
                    userAgent: options?.headers?.['user-agent']
                });
                
                // 检查异常
                await this.checkAPIAnomalies({
                    url: url.toString(),
                    statusCode: response.status,
                    duration,
                    timestamp: Date.now()
                });
                
                return response;
            } catch (error) {
                const duration = Date.now() - startTime;
                
                // 记录错误
                await this.recordAPIError({
                    url: url.toString(),
                    method: options?.method || 'GET',
                    error: error.message,
                    duration,
                    timestamp: Date.now()
                });
                
                throw error;
            }
        };
    }

    // 记录API调用
    private async recordAPICall(call: APICall): Promise<void> {
        try {
            await supabase
                .from('api_monitoring_logs')
                .insert({
                    url: call.url,
                    method: call.method,
                    status_code: call.statusCode,
                    duration_ms: call.duration,
                    user_agent: call.userAgent,
                    timestamp: new Date(call.timestamp)
                });
        } catch (error) {
            console.error('Failed to record API call:', error);
        }
    }

    // 检查API异常
    private async checkAPIAnomalies(call: APIAnomalyCheck): Promise<void> {
        const anomalies: SecurityAnomaly[] = [];

        // 检查响应时间异常
        if (call.duration > this.alertThresholds.responseTime) {
            anomalies.push({
                type: 'slow_response',
                severity: 'medium',
                details: {
                    url: call.url,
                    duration: call.duration,
                    threshold: this.alertThresholds.responseTime
                },
                timestamp: call.timestamp
            });
        }

        // 检查错误率
        if (call.statusCode >= 500) {
            const recentErrors = await this.getRecentErrorCount(call.url);
            if (recentErrors > 10) {
                anomalies.push({
                    type: 'high_error_rate',
                    severity: 'high',
                    details: {
                        url: call.url,
                        errorCount: recentErrors,
                        statusCode: call.statusCode
                    },
                    timestamp: call.timestamp
                });
            }
        }

        // 检查可疑模式
        if (this.isSuspiciousPattern(call.url)) {
            anomalies.push({
                type: 'suspicious_pattern',
                severity: 'high',
                details: {
                    url: call.url,
                    pattern: 'frequent_404_or_401'
                },
                timestamp: call.timestamp
            });
        }

        // 处理异常
        for (const anomaly of anomalies) {
            await this.handleSecurityAnomaly(anomaly);
        }
    }

    // 处理安全异常
    private async handleSecurityAnomaly(anomaly: SecurityAnomaly): Promise<void> {
        console.warn('Security anomaly detected:', anomaly);
        
        // 记录异常
        await this.logSecurityAnomaly(anomaly);
        
        // 发送告警
        await this.sendSecurityAlert(anomaly);
        
        // 执行自动响应
        await this.executeAutoResponse(anomaly);
    }

    // 发送安全告警
    private async sendSecurityAlert(anomaly: SecurityAnomaly): Promise<void> {
        const alert: SecurityAlert = {
            id: generateAlertId(),
            type: anomaly.type,
            severity: anomaly.severity,
            title: this.getAlertTitle(anomaly),
            message: this.getAlertMessage(anomaly),
            details: anomaly.details,
            timestamp: anomaly.timestamp,
            status: 'active'
        };

        // 发送到所有告警渠道
        await Promise.all(
            this.alertChannels.map(channel => channel.send(alert))
        );
    }

    // 自动响应
    private async executeAutoResponse(anomaly: SecurityAnomaly): Promise<void> {
        const responseActions = this.getResponseActions(anomaly);
        
        for (const action of responseActions) {
            try {
                await action.execute(anomaly);
            } catch (error) {
                console.error(\`Failed to execute response action \${action.name}:\`, error);
            }
        }
    }

    // 获取响应动作
    private getResponseActions(anomaly: SecurityAnomaly): ResponseAction[] {
        const actions: ResponseAction[] = [];

        switch (anomaly.type) {
            case 'high_error_rate':
                actions.push(new RateLimitAction());
                actions.push(new ServiceRestartAction());
                break;
                
            case 'suspicious_pattern':
                actions.push(new IPBlockAction());
                actions.push(new AccountReviewAction());
                break;
                
            case 'failed_login_attempts':
                actions.push(new AccountLockAction());
                actions.push(new IPBlockAction());
                break;
                
            case 'suspicious_transaction':
                actions.push(new TransactionReviewAction());
                actions.push(new AccountReviewAction());
                break;
        }

        return actions;
    }
}

// 告警渠道实现
class EmailAlertChannel implements AlertChannel {
    async send(alert: SecurityAlert): Promise<void> {
        const emailContent = this.formatEmailContent(alert);
        
        // 发送邮件 (使用实际的邮件服务)
        await sendEmail({
            to: 'security@x402.com',
            subject: \`[X402 Security Alert] \${alert.title}\`,
            html: emailContent
        });
    }

    private formatEmailContent(alert: SecurityAlert): string {
        return \`
            <h2>Security Alert - \${alert.severity.toUpperCase()}</h2>
            <p><strong>Type:</strong> \${alert.type}</p>
            <p><strong>Title:</strong> \${alert.title}</p>
            <p><strong>Message:</strong> \${alert.message}</p>
            <p><strong>Time:</strong> \${new Date(alert.timestamp).toISOString()}</p>
            <p><strong>Details:</strong></p>
            <pre>\${JSON.stringify(alert.details, null, 2)}</pre>
        \`;
    }
}

class SlackAlertChannel implements AlertChannel {
    async send(alert: SecurityAlert): Promise<void> {
        const slackMessage = this.formatSlackMessage(alert);
        
        // 发送到Slack
        await fetch(process.env.SLACK_WEBHOOK_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(slackMessage)
        });
    }

    private formatSlackMessage(alert: SecurityAlert): any {
        const color = this.getSeverityColor(alert.severity);
        
        return {
            attachments: [{
                color,
                title: \`🚨 Security Alert: \${alert.title}\`,
                text: alert.message,
                fields: [
                    {
                        title: 'Type',
                        value: alert.type,
                        short: true
                    },
                    {
                        title: 'Severity',
                        value: alert.severity.toUpperCase(),
                        short: true
                    },
                    {
                        title: 'Time',
                        value: new Date(alert.timestamp).toISOString(),
                        short: false
                    }
                ],
                footer: 'X402 Security Monitoring',
                ts: Math.floor(alert.timestamp / 1000)
            }]
        };
    }

    private getSeverityColor(severity: string): string {
        switch (severity) {
            case 'critical': return 'danger';
            case 'high': return 'warning';
            case 'medium': return '#ffeb3b';
            default: return 'good';
        }
    }
}

// 响应动作实现
class RateLimitAction implements ResponseAction {
    name = 'rate_limit';
    
    async execute(anomaly: SecurityAnomaly): Promise<void> {
        console.log('Executing rate limit action...');
        // 实施更严格的速率限制
        await updateRateLimitConfig({
            windowMs: 15 * 60 * 1000,
            max: 5, // 降低限制
            message: 'Rate limit temporarily reduced due to suspicious activity'
        });
    }
}

class IPBlockAction implements ResponseAction {
    name = 'ip_block';
    
    async execute(anomaly: SecurityAnomaly): Promise<void> {
        console.log('Executing IP block action...');
        const ip = anomaly.details.ip;
        if (ip) {
            await blockIPAddress(ip, '24 hours', 'Suspicious activity detected');
        }
    }
}

class AccountLockAction implements ResponseAction {
    name = 'account_lock';
    
    async execute(anomaly: SecurityAnomaly): Promise<void> {
        console.log('Executing account lock action...');
        const userId = anomaly.details.userId;
        if (userId) {
            await lockUserAccount(userId, '1 hour', 'Suspicious login activity');
        }
    }
}
`;

export default {
    reentrancyFixExample,
    integerOverflowFixExample,
    accessControlFixExample,
    sqlInjectionFixExample,
    authFixExample,
    rateLimitFixExample,
    xssFixExample,
    csrfFixExample,
    rlsFixExample,
    encryptionFixExample,
    crossChainFixExample,
    monitoringFixExample
};
