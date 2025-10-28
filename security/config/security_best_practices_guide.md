# X402支付系统安全配置与最佳实践指南

## 目录
1. [环境安全配置](#环境安全配置)
2. [网络安全配置](#网络安全配置)
3. [应用安全配置](#应用安全配置)
4. [数据库安全配置](#数据库安全配置)
5. [区块链安全配置](#区块链安全配置)
6. [监控和告警配置](#监控和告警配置)
7. [备份和恢复配置](#备份和恢复配置)
8. [合规性配置](#合规性配置)

---

## 环境安全配置

### 1.1 服务器安全配置

#### Ubuntu/Debian服务器加固
```bash
#!/bin/bash
# 服务器安全加固脚本

echo "开始服务器安全加固..."

# 1. 更新系统包
apt update && apt upgrade -y

# 2. 配置防火墙
ufw --force reset
ufw default deny incoming
ufw default allow outgoing
ufw allow ssh
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

# 3. 禁用root SSH登录
sed -i 's/PermitRootLogin yes/PermitRootLogin no/' /etc/ssh/sshd_config
systemctl restart sshd

# 4. 配置fail2ban
apt install fail2ban -y
cp /etc/fail2ban/jail.conf /etc/fail2ban/jail.local

# 配置fail2ban
cat > /etc/fail2ban/jail.local << EOF
[DEFAULT]
bantime = 3600
findtime = 600
maxretry = 5
ignoreip = 127.0.0.1/8 ::1

[sshd]
enabled = true
port = ssh
filter = sshd
logpath = /var/log/auth.log
maxretry = 3

[nginx-http-auth]
enabled = true
filter = nginx-http-auth
logpath = /var/log/nginx/error.log
maxretry = 3

[nginx-limit-req]
enabled = true
filter = nginx-limit-req
logpath = /var/log/nginx/error.log
maxretry = 10
EOF

systemctl enable fail2ban
systemctl start fail2ban

# 5. 安装和配置入侵检测系统
apt install aide -y
aideinit
mv /var/lib/aide/aide.db.new /var/lib/aide/aide.db

# 6. 配置日志轮转
cat > /etc/logrotate.d/x402-security << EOF
/var/log/x402/*.log {
    daily
    missingok
    rotate 52
    compress
    delaycompress
    notifempty
    create 640 root adm
    postrotate
        systemctl reload x402-service
    endscript
}
EOF

# 7. 配置系统限制
cat >> /etc/security/limits.conf << EOF
# X402 Security Limits
* soft nofile 65536
* hard nofile 65536
* soft nproc 32768
* hard nproc 32768
EOF

echo "服务器安全加固完成"
```

#### Docker安全配置
```dockerfile
# Dockerfile安全配置示例
FROM node:18-alpine AS builder

# 创建非root用户
RUN addgroup -g 1001 -S nodejs
RUN adduser -S nextjs -u 1001

# 设置工作目录
WORKDIR /app

# 复制package文件
COPY package*.json ./

# 安装依赖
RUN npm ci --only=production && npm cache clean --force

# 生产阶段
FROM node:18-alpine AS runner

# 创建非root用户
RUN addgroup -g 1001 -S nodejs
RUN adduser -S nextjs -u 1001

# 安装安全更新
RUN apk update && apk upgrade

# 设置工作目录
WORKDIR /app

# 复制构建产物
COPY --from=builder --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nextjs:nodejs /app/package.json ./package.json
COPY --chown=nextjs:nodejs . .

# 设置文件权限
USER nextjs

# 健康检查
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:3000/health || exit 1

# 暴露端口
EXPOSE 3000

# 启动应用
CMD ["npm", "start"]
```

#### Docker Compose安全配置
```yaml
# docker-compose.yml安全配置
version: '3.8'

services:
  x402-app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - DATABASE_URL=postgresql://user:pass@postgres:5432/x402
      - REDIS_URL=redis://redis:6379
    volumes:
      - ./logs:/app/logs
    networks:
      - x402-network
    restart: unless-stopped
    security_opt:
      - no-new-privileges:true
    cap_drop:
      - ALL
    cap_add:
      - CHOWN
      - SETGID
      - SETUID
    read_only: true
    tmpfs:
      - /tmp:noexec,nosuid,size=100m

  postgres:
    image: postgres:15-alpine
    environment:
      - POSTGRES_DB=x402
      - POSTGRES_USER=x402user
      - POSTGRES_PASSWORD_FILE=/run/secrets/postgres_password
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./init.sql:/docker-entrypoint-initdb.d/init.sql
    networks:
      - x402-network
    restart: unless-stopped
    security_opt:
      - no-new-privileges:true
    cap_drop:
      - ALL
    cap_add:
      - CHOWN
      - SETGID
      - SETUID
      - FOWNER

  redis:
    image: redis:7-alpine
    command: redis-server --requirepass $(cat /run/secrets/redis_password)
    volumes:
      - redis_data:/data
    networks:
      - x402-network
    restart: unless-stopped
    security_opt:
      - no-new-privileges:true
    cap_drop:
      - ALL
    cap_add:
      - SETUID
      - SETGID

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
      - ./ssl:/etc/nginx/ssl:ro
      - ./logs:/var/log/nginx
    depends_on:
      - x402-app
    networks:
      - x402-network
    restart: unless-stopped
    security_opt:
      - no-new-privileges:true
    cap_drop:
      - ALL
    cap_add:
      - CHOWN
      - SETGID
      - SETUID
      - NET_BIND_SERVICE

secrets:
  postgres_password:
    file: ./secrets/postgres_password.txt
  redis_password:
    file: ./secrets/redis_password.txt
  jwt_secret:
    file: ./secrets/jwt_secret.txt

volumes:
  postgres_data:
  redis_data:

networks:
  x402-network:
    driver: bridge
    driver_opts:
      com.docker.network.bridge.name: x402-br0
```

---

## 网络安全配置

### 2.1 Nginx安全配置

#### 主配置文件
```nginx
# /etc/nginx/nginx.conf
user nginx;
worker_processes auto;
worker_rlimit_nofile 65535;

error_log /var/log/nginx/error.log warn;
pid /var/run/nginx.pid;

events {
    worker_connections 1024;
    use epoll;
    multi_accept on;
}

http {
    include /etc/nginx/mime.types;
    default_type application/octet-stream;

    # 日志格式
    log_format main '$remote_addr - $remote_user [$time_local] "$request" '
                    '$status $body_bytes_sent "$http_referer" '
                    '"$http_user_agent" "$http_x_forwarded_for" '
                    'rt=$request_time uct="$upstream_connect_time" '
                    'uht="$upstream_header_time" urt="$upstream_response_time"';

    access_log /var/log/nginx/access.log main;

    # 基础安全配置
    sendfile on;
    tcp_nopush on;
    tcp_nodelay on;
    keepalive_timeout 65;
    types_hash_max_size 2048;
    server_tokens off;

    # 隐藏Nginx版本
    server_tokens off;

    # Gzip压缩
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_proxied any;
    gzip_comp_level 6;
    gzip_types
        text/plain
        text/css
        text/xml
        text/javascript
        application/json
        application/javascript
        application/xml+rss
        application/atom+xml
        image/svg+xml;

    # 速率限制
    limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
    limit_req_zone $binary_remote_addr zone=login:10m rate=1r/s;
    limit_conn_zone $binary_remote_addr zone=conn_limit_per_ip:10m;

    # 上游服务器
    upstream x402_backend {
        least_conn;
        server x402-app:3000 max_fails=3 fail_timeout=30s;
        keepalive 32;
    }

    # HTTP服务器重定向到HTTPS
    server {
        listen 80;
        server_name x402.example.com;
        
        # 安全头
        add_header X-Frame-Options DENY always;
        add_header X-Content-Type-Options nosniff always;
        add_header X-XSS-Protection "1; mode=block" always;
        add_header Referrer-Policy "strict-origin-when-cross-origin" always;
        
        # HSTS
        add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;
        
        # 重定向到HTTPS
        return 301 https://$server_name$request_uri;
    }

    # HTTPS主服务器
    server {
        listen 443 ssl http2;
        server_name x402.example.com;

        # SSL配置
        ssl_certificate /etc/nginx/ssl/x402.crt;
        ssl_certificate_key /etc/nginx/ssl/x402.key;
        ssl_session_timeout 1d;
        ssl_session_cache shared:SSL:50m;
        ssl_session_tickets off;

        # 现代SSL配置
        ssl_protocols TLSv1.2 TLSv1.3;
        ssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384;
        ssl_prefer_server_ciphers off;

        # HSTS
        add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;

        # 安全头
        add_header X-Frame-Options DENY always;
        add_header X-Content-Type-Options nosniff always;
        add_header X-XSS-Protection "1; mode=block" always;
        add_header Referrer-Policy "strict-origin-when-cross-origin" always;
        add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' https://api.supabase.co wss://realtime.supabase.co; frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests" always;

        # 访问日志
        access_log /var/log/nginx/x402-access.log main;

        # 限制连接数
        limit_conn conn_limit_per_ip 20;

        # API接口
        location /api/ {
            limit_req zone=api burst=20 nodelay;
            
            proxy_pass http://x402_backend;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_cache_bypass $http_upgrade;
            
            # 超时设置
            proxy_connect_timeout 30s;
            proxy_send_timeout 30s;
            proxy_read_timeout 30s;
        }

        # 登录接口特殊限制
        location /api/auth/login {
            limit_req zone=login burst=5 nodelay;
            
            proxy_pass http://x402_backend;
            proxy_http_version 1.1;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        # 静态文件
        location /static/ {
            expires 1y;
            add_header Cache-Control "public, immutable";
            add_header X-Content-Type-Options nosniff always;
        }

        # 健康检查
        location /health {
            access_log off;
            proxy_pass http://x402_backend;
        }

        # 拒绝访问隐藏文件
        location ~ /\. {
            deny all;
            access_log off;
            log_not_found off;
        }

        # 拒绝访问备份文件
        location ~ ~$ {
            deny all;
            access_log off;
            log_not_found off;
        }
    }
}
```

#### SSL证书配置
```bash
#!/bin/bash
# SSL证书生成脚本

echo "生成SSL证书..."

# 创建证书目录
mkdir -p /etc/nginx/ssl

# 生成私钥
openssl genrsa -out /etc/nginx/ssl/x402.key 2048

# 生成证书签名请求
openssl req -new -key /etc/nginx/ssl/x402.key -out /etc/nginx/ssl/x402.csr -subj "/C=CN/ST=Beijing/L=Beijing/O=X402/OU=Security/CN=x402.example.com"

# 生成自签名证书 (生产环境应使用Let's Encrypt)
openssl x509 -req -days 365 -in /etc/nginx/ssl/x402.csr -signkey /etc/nginx/ssl/x402.key -out /etc/nginx/ssl/x402.crt

# 设置文件权限
chmod 600 /etc/nginx/ssl/x402.key
chmod 644 /etc/nginx/ssl/x402.crt

# 清理临时文件
rm /etc/nginx/ssl/x402.csr

echo "SSL证书生成完成"
```

### 2.2 防火墙配置

#### iptables规则
```bash
#!/bin/bash
# iptables安全配置脚本

# 清除现有规则
iptables -F
iptables -X
iptables -Z

# 设置默认策略
iptables -P INPUT DROP
iptables -P FORWARD DROP
iptables -P OUTPUT ACCEPT

# 允许回环接口
iptables -A INPUT -i lo -j ACCEPT

# 允许已建立的连接
iptables -A INPUT -m state --state ESTABLISHED,RELATED -j ACCEPT

# 允许SSH (限制连接频率)
iptables -A INPUT -p tcp --dport 22 -m limit --limit 3/min --limit-burst 3 -j ACCEPT

# 允许HTTP/HTTPS
iptables -A INPUT -p tcp --dport 80 -j ACCEPT
iptables -A INPUT -p tcp --dport 443 -j ACCEPT

# 防止端口扫描
iptables -A INPUT -m recent --name portscan --rcheck --seconds 86400 -j DROP

# 防止ping攻击
iptables -A INPUT -p icmp --icmp-type echo-request -m limit --limit 1/s --limit-burst 2 -j ACCEPT

# 防止SYN洪水攻击
iptables -A INPUT -p tcp --syn -m limit --limit 2/s --limit-burst 30 -j ACCEPT

# 防止碎片攻击
iptables -A INPUT -f -j DROP

# 记录被拒绝的连接
iptables -A INPUT -j LOG --log-prefix "iptables denied: " --log-level 7

# 保存规则
iptables-save > /etc/iptables/rules.v4

echo "防火墙配置完成"
```

---

## 应用安全配置

### 3.1 Node.js应用安全配置

#### 环境变量配置
```bash
# .env.production
NODE_ENV=production

# 数据库配置
DATABASE_URL=postgresql://x402user:secure_password@localhost:5432/x402_prod
DATABASE_SSL=true

# Redis配置
REDIS_URL=redis://:secure_redis_password@localhost:6379/0
REDIS_TLS=true

# JWT配置
JWT_SECRET=your-super-secure-jwt-secret-key-here
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# API密钥
API_KEY_ENCRYPTION_KEY=your-api-key-encryption-key
ENCRYPTION_SALT=your-encryption-salt

# 邮件配置
SMTP_HOST=smtp.your-provider.com
SMTP_PORT=587
SMTP_USER=noreply@x402.com
SMTP_PASS=your-smtp-password

# 第三方服务
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

# 安全配置
CORS_ORIGIN=https://x402.example.com
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
SESSION_SECRET=your-session-secret

# 监控配置
SENTRY_DSN=your-sentry-dsn
LOG_LEVEL=info
```

#### 安全中间件配置
```javascript
// src/middleware/security.js
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const slowDown = require('express-slow-down');
const cors = require('cors');
const hpp = require('hpp');
const xss = require('xss-clean');
const mongoSanitize = require('express-mongo-sanitize');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const RedisStore = require('connect-redis').default;
const redis = require('redis');

// Redis客户端
const redisClient = redis.createClient({
    url: process.env.REDIS_URL,
    tls: process.env.NODE_ENV === 'production' ? {} : undefined
});

redisClient.connect().catch(console.error);

// 安全头配置
const securityHeaders = helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
            fontSrc: ["'self'", "https://fonts.gstatic.com"],
            imgSrc: ["'self'", "data:", "https:"],
            connectSrc: ["'self'", "https://api.supabase.co", "wss://realtime.supabase.co"],
            frameSrc: ["'none'"],
            objectSrc: ["'none'"],
            baseUri: ["'self'"],
            formAction: ["'self'"],
            upgradeInsecureRequests: []
        }
    },
    hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true
    },
    noSniff: true,
    xssFilter: true,
    referrerPolicy: { policy: "strict-origin-when-cross-origin" }
});

// CORS配置
const corsOptions = {
    origin: function (origin, callback) {
        const allowedOrigins = [
            'https://x402.example.com',
            'https://admin.x402.example.com'
        ];
        
        if (!origin) return callback(null, true);
        
        if (allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    allowedHeaders: [
        'Origin',
        'X-Requested-With',
        'Content-Type',
        'Accept',
        'Authorization',
        'X-API-Key',
        'X-CSRF-Token'
    ],
    exposedHeaders: [
        'X-Payment-Required',
        'X-RateLimit-Limit',
        'X-RateLimit-Remaining',
        'X-RateLimit-Reset'
    ],
    maxAge: 86400
};

// 速率限制配置
const createRateLimiter = (options = {}) => {
    return rateLimit({
        windowMs: options.windowMs || 15 * 60 * 1000, // 15分钟
        max: options.max || 100, // 限制每个IP 100个请求
        message: {
            error: 'Too many requests',
            retry_after: options.windowMs ? options.windowMs / 1000 : 900
        },
        standardHeaders: true,
        legacyHeaders: false,
        store: new RedisStore({
            client: redisClient,
            prefix: 'rl:'
        }),
        keyGenerator: (req) => {
            // 基于用户ID或IP
            return req.user?.id || req.ip;
        },
        handler: (req, res) => {
            // 记录速率限制事件
            console.warn(`Rate limit exceeded for ${req.ip}`);
            res.status(429).json({
                error: 'Too many requests',
                retry_after: Math.ceil(options.windowMs / 1000) || 900
            });
        }
    });
};

// 减速器配置
const createSpeedLimiter = (options = {}) => {
    return slowDown({
        windowMs: options.windowMs || 15 * 60 * 1000,
        delayAfter: options.delayAfter || 50,
        delayMs: options.delayMs || 500,
        maxDelayMs: options.maxDelayMs || 2000,
        store: new RedisStore({
            client: redisClient,
            prefix: 'sl:'
        })
    });
};

// 会话配置
const sessionConfig = {
    store: new RedisStore({
        client: redisClient,
        prefix: 'sess:'
    }),
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    name: 'x402.sid',
    cookie: {
        secure: process.env.NODE_ENV === 'production',
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000, // 24小时
        sameSite: 'strict'
    }
};

// 导出安全中间件
module.exports = {
    securityHeaders,
    corsOptions,
    createRateLimiter,
    createSpeedLimiter,
    sessionConfig,
    mongoSanitize,
    xss,
    hpp,
    cookieParser
};
```

#### 应用启动配置
```javascript
// src/app.js
const express = require('express');
const {
    securityHeaders,
    corsOptions,
    createRateLimiter,
    createSpeedLimiter,
    mongoSanitize,
    xss,
    hpp,
    cookieParser,
    sessionConfig
} = require('./middleware/security');

const app = express();

// 信任代理 (用于获取真实IP)
app.set('trust proxy', 1);

// 安全中间件
app.use(securityHeaders);
app.use(cors(corsOptions));
app.use(hpp());
app.use(xss());
app.use(mongoSanitize());
app.use(cookieParser());

// 速率限制
const generalLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 100
});

const loginLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 5
});

const paymentLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 10
});

// 应用速率限制
app.use('/api', generalLimiter);
app.use('/api/auth/login', loginLimiter);
app.use('/api/payment', paymentLimiter);

// 减速器
const speedLimiter = createSpeedLimiter();
app.use('/api', speedLimiter);

// 请求解析
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 会话
app.use(session(sessionConfig));

// 健康检查
app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        memory: process.memoryUsage()
    });
});

module.exports = app;
```

### 3.2 React应用安全配置

#### Vite安全配置
```javascript
// vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
    plugins: [react()],
    
    // 安全配置
    server: {
        host: true,
        port: 3000,
        https: false, // 生产环境使用Nginx处理HTTPS
        cors: false, // 使用Nginx CORS配置
        hmr: {
            port: 3001
        }
    },
    
    build: {
        outDir: 'dist',
        sourcemap: false, // 生产环境关闭源码映射
        minify: 'terser',
        terserOptions: {
            compress: {
                drop_console: true,
                drop_debugger: true
            }
        },
        rollupOptions: {
            output: {
                manualChunks: {
                    vendor: ['react', 'react-dom'],
                    ui: ['@headlessui/react', '@heroicons/react']
                }
            }
        }
    },
    
    // 环境变量安全
    define: {
        __DEV__: JSON.stringify(false)
    },
    
    // 依赖优化
    optimizeDeps: {
        include: ['react', 'react-dom']
    }
});
```

#### CSP配置
```javascript
// src/security/csp.js
export const cspConfig = {
    'default-src': ["'self'"],
    'script-src': [
        "'self'",
        "'unsafe-inline'", // 仅开发环境，生产环境应移除
        "https://cdn.jsdelivr.net",
        "https://js.stripe.com"
    ],
    'style-src': [
        "'self'",
        "'unsafe-inline'",
        "https://fonts.googleapis.com"
    ],
    'font-src': [
        "'self'",
        "https://fonts.gstatic.com"
    ],
    'img-src': [
        "'self'",
        "data:",
        "https:",
        "blob:"
    ],
    'connect-src': [
        "'self'",
        "https://api.supabase.co",
        "wss://realtime.supabase.co",
        "https://api.stripe.com"
    ],
    'frame-src': [
        "https://js.stripe.com",
        "https://hooks.stripe.com"
    ],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
    'upgrade-insecure-requests': []
};

export const generateCSPHeader = (config = cspConfig) => {
    return Object.entries(config)
        .map(([key, values]) => {
            if (Array.isArray(values)) {
                return `${key} ${values.join(' ')}`;
            }
            return `${key} ${values}`;
        })
        .join('; ');
};
```

---

## 数据库安全配置

### 4.1 PostgreSQL安全配置

#### postgresql.conf安全配置
```ini
# /etc/postgresql/15/main/postgresql.conf

# 连接配置
listen_addresses = 'localhost'
port = 5432
max_connections = 100
superuser_reserved_connections = 3

# 认证配置
password_encryption = scram-sha-256
pg_hba.conf配置将单独配置

# 内存配置
shared_buffers = 256MB
effective_cache_size = 1GB
maintenance_work_mem = 64MB
work_mem = 4MB

# WAL配置
wal_level = replica
max_wal_size = 1GB
min_wal_size = 80MB
checkpoint_completion_target = 0.9
wal_compression = on

# 日志配置
logging_collector = on
log_directory = 'log'
log_filename = 'postgresql-%Y-%m-%d_%H%M%S.log'
log_rotation_age = 1d
log_rotation_size = 100MB
log_min_duration_statement = 1000
log_line_prefix = '%t [%p]: [%l-1] user=%u,db=%d,app=%a,client=%h '
log_checkpoints = on
log_connections = on
log_disconnections = on
log_lock_waits = on
log_temp_files = 0

# 安全配置
ssl = on
ssl_cert_file = 'server.crt'
ssl_key_file = 'server.key'
ssl_ca_file = 'root.crt'
ssl_ciphers = 'ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-ECDSA-CHACHA20-POLY1305:ECDHE-RSA-CHACHA20-POLY1305:ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256'
ssl_prefer_server_ciphers = on
ssl_min_protocol_version = 'TLSv1.2'
ssl_max_protocol_version = 'TLSv1.3'

# RLS配置
row_security = on

# 其他安全设置
enable_seqscan = on
enable_indexscan = on
enable_bitmapscan = on
enable_hashjoin = on
enable_nestloop = on
enable_mergejoin = on

# 资源限制
max_worker_processes = 8
max_parallel_workers_per_gather = 2
max_parallel_workers = 8
max_parallel_maintenance_workers = 2
```

#### pg_hba.conf认证配置
```conf
# /etc/postgresql/15/main/pg_hba.conf

# 本地连接
local   all             postgres                                peer
local   all             all                                     peer

# IPv4本地连接
host    all             postgres        127.0.0.1/32            scram-sha-256
host    all             all             127.0.0.1/32            scram-sha-256

# IPv6本地连接
host    all             postgres        ::1/128                 scram-sha-256
host    all             all             ::1/128                 scram-sha-256

# 应用连接 (限制IP范围)
host    x402_prod       x402user        192.168.1.0/24          scram-sha-256
host    x402_prod       x402user        10.0.0.0/8              scram-sha-256

# 复制连接
host    replication     replicator      192.168.1.0/24          scram-sha-256

# 拒绝所有其他连接
host    all             all             0.0.0.0/0               reject
host    all             all             ::/0                    reject
```

#### 数据库安全初始化脚本
```sql
-- init_security.sql
-- 数据库安全初始化脚本

-- 创建应用用户
CREATE USER x402user WITH PASSWORD 'secure_password_here';

-- 创建只读用户
CREATE USER x402_readonly WITH PASSWORD 'readonly_password_here';

-- 创建管理员用户
CREATE USER x402_admin WITH PASSWORD 'admin_password_here';

-- 限制用户连接
ALTER USER x402user CONNECTION LIMIT 50;
ALTER USER x402_readonly CONNECTION LIMIT 10;
ALTER USER x402_admin CONNECTION LIMIT 5;

-- 设置默认权限
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO x402_readonly;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE ON SCHEMAS TO x402_readonly;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON SEQUENCES TO x402_readonly;

-- 创建加密函数
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 创建审计函数
CREATE OR REPLACE FUNCTION audit_trigger_function()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO audit_log (
        table_name,
        operation,
        old_values,
        new_values,
        user_name,
        timestamp
    ) VALUES (
        TG_TABLE_NAME,
        TG_OP,
        row_to_json(OLD),
        row_to_json(NEW),
        current_user,
        NOW()
    );
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 创建审计日志表
CREATE TABLE IF NOT EXISTS audit_log (
    id SERIAL PRIMARY KEY,
    table_name TEXT NOT NULL,
    operation TEXT NOT NULL,
    old_values JSONB,
    new_values JSONB,
    user_name TEXT NOT NULL,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 为敏感表添加审计触发器
CREATE TRIGGER audit_profiles
    AFTER INSERT OR UPDATE OR DELETE ON profiles
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_function();

CREATE TRIGGER audit_api_keys
    AFTER INSERT OR UPDATE OR DELETE ON api_keys
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_function();

CREATE TRIGGER audit_transactions
    AFTER INSERT OR UPDATE OR DELETE ON transactions
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_function();

-- 创建安全配置表
CREATE TABLE IF NOT EXISTS security_config (
    id SERIAL PRIMARY KEY,
    config_key TEXT UNIQUE NOT NULL,
    config_value JSONB NOT NULL,
    updated_by TEXT NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 插入安全配置
INSERT INTO security_config (config_key, config_value, updated_by) VALUES
('password_policy', '{"min_length": 12, "require_uppercase": true, "require_lowercase": true, "require_numbers": true, "require_symbols": true}', 'system'),
('session_timeout', '{"timeout_minutes": 30, "max_concurrent_sessions": 3}', 'system'),
('rate_limits', '{"api_calls_per_hour": 1000, "login_attempts_per_hour": 10}', 'system')
ON CONFLICT (config_key) DO NOTHING;

-- 设置行级安全策略
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;

-- 强化RLS策略
CREATE POLICY "profiles_isolation" ON profiles
    FOR ALL USING (auth.uid() = id);

CREATE POLICY "transactions_isolation" ON transactions
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "api_keys_isolation" ON api_keys
    FOR ALL USING (auth.uid() = user_id);

-- 创建安全视图
CREATE OR REPLACE VIEW security_summary AS
SELECT 
    'active_users' as metric,
    COUNT(*) as value
FROM profiles 
WHERE created_at > NOW() - INTERVAL '24 hours'
UNION ALL
SELECT 
    'failed_logins' as metric,
    COUNT(*) as value
FROM audit_log 
WHERE operation = 'LOGIN_FAILED' 
AND timestamp > NOW() - INTERVAL '1 hour'
UNION ALL
SELECT 
    'api_calls_last_hour' as metric,
    COUNT(*) as value
FROM audit_log 
WHERE table_name = 'api_calls' 
AND timestamp > NOW() - INTERVAL '1 hour';

-- 授予权限
GRANT SELECT ON security_summary TO x402_admin;
GRANT USAGE ON SCHEMA public TO x402user;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO x402user;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO x402user;
```

### 4.2 Redis安全配置

#### redis.conf安全配置
```conf
# /etc/redis/redis.conf

# 网络配置
bind 127.0.0.1
port 6379
tcp-backlog 511
timeout 300
tcp-keepalive 300

# 通用配置
daemonize yes
supervised no
pidfile /var/run/redis/redis-server.pid
loglevel notice
logfile /var/log/redis/redis-server.log
databases 16

# 安全配置
requirepass your_redis_password_here
rename-command FLUSHDB ""
rename-command FLUSHALL ""
rename-command DEBUG ""
rename-command CONFIG "CONFIG_b840fc02d524045429941cc15f59e41cb7be6c52"
rename-command SHUTDOWN "SHUTDOWN_a7c3e8f9b2d1e4c6"

# 内存配置
maxmemory 256mb
maxmemory-policy allkeys-lru
maxmemory-samples 5

# AOF配置
appendonly yes
appendfilename "appendonly.aof"
appendfsync everysec
no-appendfsync-on-rewrite no
auto-aof-rewrite-percentage 100
auto-aof-rewrite-min-size 64mb
aof-load-truncated yes
aof-use-rdb-preamble yes

# 慢日志配置
slowlog-log-slower-than 10000
slowlog-max-len 128

# 延迟监控
latency-monitor-threshold 100

# 通知配置
notify-keyspace-events Ex

# TLS配置 (生产环境)
tls-port 6380
tls-cert-file /etc/redis/tls/redis.crt
tls-key-file /etc/redis/tls/redis.key
tls-ca-cert-file /etc/redis/tls/ca.crt
tls-protocols "TLSv1.2 TLSv1.3"
tls-ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384
tls-ciphersuites TLS_AES_128_GCM_SHA256:TLS_AES_256_GCM_SHA384
tls-prefer-server-ciphers yes
```

---

## 区块链安全配置

### 5.1 智能合约安全配置

#### 合约部署配置
```json
// deployment-config.json
{
  "networks": {
    "development": {
      "url": "http://localhost:9933",
      "chainId": 42,
      "accounts": ["0x..."],
      "gasPrice": 1000000000,
      "gasLimit": 5000000
    },
    "testnet": {
      "url": "wss://westend-rpc.polkadot.io",
      "chainId": 42,
      "accounts": ["0x..."],
      "gasPrice": 1000000000,
      "gasLimit": 5000000,
      "verify": true,
      "explorerUrl": "https://westend.subscan.io"
    },
    "mainnet": {
      "url": "wss://rpc.polkadot.io",
      "chainId": 0,
      "accounts": ["0x..."],
      "gasPrice": 1000000000,
      "gasLimit": 10000000,
      "verify": true,
      "explorerUrl": "https://polkadot.subscan.io",
      "multisig": {
        "requiredSignatures": 3,
        "signatories": [
          "0x...",
          "0x...",
          "0x...",
          "0x...",
          "0x..."
        ]
      }
    }
  },
  "contracts": {
    "X402Payment": {
      "address": "0x...",
      "verified": true,
      "sourceCode": "verified",
      "abi": "verified"
    },
    "X402PaymentV2": {
      "address": "0x...",
      "verified": true,
      "sourceCode": "verified",
      "abi": "verified",
      "upgradeable": true,
      "proxyAdmin": "0x..."
    }
  },
  "security": {
    "pausable": true,
    "upgradeable": true,
    "multisigRequired": true,
    "timeLock": {
      "delay": 172800,
      "gracePeriod": 432000
    },
    "rateLimits": {
      "maxTransfersPerDay": 1000,
      "maxTransferAmount": "1000000000000000000",
      "cooldownPeriod": 3600
    },
    "accessControl": {
      "adminRole": "DEFAULT_ADMIN_ROLE",
      "pauserRole": "PAUSER_ROLE",
      "upgraderRole": "UPGRADER_ROLE"
    }
  }
}
```

#### 合约安全检查脚本
```javascript
// scripts/security-check.js
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

class ContractSecurityChecker {
    constructor() {
        this.issues = [];
        this.warnings = [];
    }

    async runSecurityChecks() {
        console.log('🔍 开始智能合约安全检查...\n');

        await this.checkSlitherAnalysis();
        await this.checkMythrilAnalysis();
        await this.checkManualReview();
        await this.checkTestCoverage();
        await this.checkGasOptimization();

        this.generateReport();
    }

    async checkSlitherAnalysis() {
        console.log('📊 运行Slither分析...');
        try {
            const result = execSync('slither . --print human-summary', { 
                encoding: 'utf8',
                stdio: 'pipe'
            });
            console.log('✅ Slither分析完成');
            console.log(result);
        } catch (error) {
            console.log('⚠️ Slither分析失败:', error.message);
            this.warnings.push('Slither analysis failed');
        }
    }

    async checkMythrilAnalysis() {
        console.log('🔬 运行Mythril分析...');
        try {
            const contracts = this.getContractFiles();
            for (const contract of contracts) {
                const result = execSync(`myth analyze ${contract}`, { 
                    encoding: 'utf8',
                    stdio: 'pipe'
                });
                console.log(`✅ ${contract} Mythril分析完成`);
            }
        } catch (error) {
            console.log('⚠️ Mythril分析失败:', error.message);
            this.warnings.push('Mythril analysis failed');
        }
    }

    async checkManualReview() {
        console.log('👀 进行手动安全审查...');
        
        // 检查重入攻击
        this.checkReentrancy();
        
        // 检查整数溢出
        this.checkIntegerOverflow();
        
        // 检查访问控制
        this.checkAccessControl();
        
        // 检查时间戳依赖
        this.checkTimestampDependence();
    }

    checkReentrancy() {
        const contracts = this.getContractFiles();
        
        contracts.forEach(contract => {
            const content = fs.readFileSync(contract, 'utf8');
            
            // 检查外部调用后状态修改
            const externalCallPattern = /\.call|\.callcode|\.delegatecall/i;
            const stateChangeAfterExternal = /(?:\.(?:balances|amounts|status)\s*=\s*[^;]*;\s*){2,}/i;
            
            if (externalCallPattern.test(content) && stateChangeAfterExternal.test(content)) {
                this.issues.push({
                    type: 'reentrancy',
                    file: contract,
                    severity: 'high',
                    description: 'Potential reentrancy vulnerability detected'
                });
            }
        });
    }

    checkIntegerOverflow() {
        const contracts = this.getContractFiles();
        
        contracts.forEach(contract => {
            const content = fs.readFileSync(contract, 'utf8');
            
            // 检查未使用SafeMath的数学运算
            const mathOperations = /[+\-*/]\s*=|balance\s*[+\-]/i;
            const hasSafeMath = /SafeMath|checked{|overflow/i;
            
            if (mathOperations.test(content) && !hasSafeMath.test(content)) {
                this.warnings.push({
                    type: 'integer_overflow',
                    file: contract,
                    severity: 'medium',
                    description: 'Potential integer overflow vulnerability'
                });
            }
        });
    }

    checkAccessControl() {
        const contracts = this.getContractFiles();
        
        contracts.forEach(contract => {
            const content = fs.readFileSync(contract, 'utf8');
            
            // 检查缺少访问控制修饰符的函数
            const publicFunctions = /function\s+\w+\s*\([^)]*\)\s*public/i;
            const hasAccessControl = /onlyOwner|require|modifier/i;
            
            if (publicFunctions.test(content) && !hasAccessControl.test(content)) {
                this.issues.push({
                    type: 'access_control',
                    file: contract,
                    severity: 'high',
                    description: 'Public function without access control'
                });
            }
        });
    }

    checkTimestampDependence() {
        const contracts = this.getContractFiles();
        
        contracts.forEach(contract => {
            const content = fs.readFileSync(contract, 'utf8');
            
            // 检查时间戳依赖
            const timestampUsage = /block\.timestamp|now\s*[<>]/i;
            const criticalLogic = /transfer|balance|random/i;
            
            if (timestampUsage.test(content) && criticalLogic.test(content)) {
                this.warnings.push({
                    type: 'timestamp_dependence',
                    file: contract,
                    severity: 'medium',
                    description: 'Critical logic depends on timestamp'
                });
            }
        });
    }

    async checkTestCoverage() {
        console.log('🧪 检查测试覆盖率...');
        
        try {
            const result = execSync('npm run test:coverage', { 
                encoding: 'utf8',
                stdio: 'pipe'
            });
            
            // 解析覆盖率报告
            const coverageMatch = result.match(/All files[^|]*\|[^|]*\|[^|]*\|[^|]*\|[^|]*\|\s*([\d.]+)%/);
            if (coverageMatch) {
                const coverage = parseFloat(coverageMatch[1]);
                if (coverage < 90) {
                    this.warnings.push({
                        type: 'test_coverage',
                        severity: 'medium',
                        description: `Test coverage is ${coverage}%, should be at least 90%`
                    });
                }
            }
        } catch (error) {
            console.log('⚠️ 测试覆盖率检查失败:', error.message);
        }
    }

    async checkGasOptimization() {
        console.log('⛽ 检查Gas优化...');
        
        const contracts = this.getContractFiles();
        
        contracts.forEach(contract => {
            const content = fs.readFileSync(contract, 'utf8');
            
            // 检查未优化的循环
            const unboundedLoop = /for\s*\(\s*\w+\s*=\s*0\s*;\s*\w+\s*<\s*\w+\.length/i;
            
            if (unboundedLoop.test(content)) {
                this.warnings.push({
                    type: 'gas_optimization',
                    file: contract,
                    severity: 'low',
                    description: 'Unbounded loop may cause high gas costs'
                });
            }
        });
    }

    getContractFiles() {
        const contractsDir = path.join(__dirname, '../contracts');
        return fs.readdirSync(contractsDir)
            .filter(file => file.endsWith('.sol'))
            .map(file => path.join(contractsDir, file));
    }

    generateReport() {
        console.log('\n📋 安全检查报告');
        console.log('='.repeat(50));

        if (this.issues.length > 0) {
            console.log('\n🔴 发现的安全问题:');
            this.issues.forEach(issue => {
                console.log(`  - ${issue.type} (${issue.severity}): ${issue.description}`);
                if (issue.file) console.log(`    文件: ${issue.file}`);
            });
        }

        if (this.warnings.length > 0) {
            console.log('\n🟡 安全警告:');
            this.warnings.forEach(warning => {
                console.log(`  - ${warning.type} (${warning.severity}): ${warning.description}`);
                if (warning.file) console.log(`    文件: ${warning.file}`);
            });
        }

        if (this.issues.length === 0 && this.warnings.length === 0) {
            console.log('\n✅ 未发现安全问题');
        }

        // 保存报告
        const report = {
            timestamp: new Date().toISOString(),
            issues: this.issues,
            warnings: this.warnings,
            summary: {
                totalIssues: this.issues.length,
                totalWarnings: this.warnings.length,
                severity: this.calculateOverallSeverity()
            }
        };

        fs.writeFileSync(
            path.join(__dirname, '../security-report.json'),
            JSON.stringify(report, null, 2)
        );

        console.log('\n📄 详细报告已保存到 security-report.json');
    }

    calculateOverallSeverity() {
        if (this.issues.some(i => i.severity === 'critical')) return 'critical';
        if (this.issues.some(i => i.severity === 'high')) return 'high';
        if (this.warnings.some(w => w.severity === 'high')) return 'medium';
        return 'low';
    }
}

// 运行安全检查
if (require.main === module) {
    const checker = new ContractSecurityChecker();
    checker.runSecurityChecks().catch(console.error);
}

module.exports = ContractSecurityChecker;
```

### 5.2 跨链安全配置

#### 跨链验证配置
```javascript
// cross-chain-security-config.js
module.exports = {
    validation: {
        messageValidation: {
            enabled: true,
            maxAge: 3600, // 1小时
            maxFuture: 300, // 5分钟
            requiredFields: [
                'messageId',
                'sourceChain',
                'targetChain',
                'sender',
                'recipient',
                'amount',
                'timestamp',
                'signature',
                'nonce'
            ]
        },
        
        signatureValidation: {
            enabled: true,
            algorithms: ['secp256k1', 'ed25519'],
            minConfirmations: 12,
            keyRotationInterval: 86400 * 30 // 30天
        },
        
        stateValidation: {
            enabled: true,
            proofTypes: ['merkle', 'light-client'],
            maxDepth: 64,
            requiredProofs: 1
        },
        
        rateLimiting: {
            enabled: true,
            limits: {
                messagesPerHour: 1000,
                amountPerHour: '1000000000000000000000000', // 1M tokens
                uniqueSendersPerHour: 100
            },
            whitelist: {
                enabled: true,
                addresses: [
                    '0x...', // 信任的跨链桥
                    '0x...'  // 官方服务
                ]
            },
            blacklist: {
                enabled: true,
                addresses: []
            }
        }
    },
    
    security: {
        encryption: {
            algorithm: 'AES-256-GCM',
            keyDerivation: 'PBKDF2',
            iterations: 100000
        },
        
        monitoring: {
            enabled: true,
            alertThresholds: {
                suspiciousActivity: 0.8,
                highValueTransactions: 1000000,
                frequentMessages: 100,
                failedValidations: 10
            },
            responseActions: [
                'rate_limit',
                'temp_block',
                'alert_admin'
            ]
        },
        
        backup: {
            enabled: true,
            interval: 3600, // 1小时
            retention: 7 * 24 * 3600, // 7天
            encryption: true
        }
    },
    
    chains: {
        ethereum: {
            chainId: 1,
            rpcUrl: 'https://mainnet.infura.io/v3/YOUR_PROJECT_ID',
            wsUrl: 'wss://mainnet.infura.io/ws/v3/YOUR_PROJECT_ID',
            confirmations: 12,
            gasPrice: '20000000000', // 20 gwei
            contracts: {
                bridge: '0x...',
                token: '0x...'
            }
        },
        
        polkadot: {
            chainId: 0,
            rpcUrl: 'wss://rpc.polkadot.io',
            wsUrl: 'wss://rpc.polkadot.io',
            confirmations: 2,
            contracts: {
                bridge: '5...',
                token: '5...'
            }
        },
        
        kusama: {
            chainId: 2,
            rpcUrl: 'wss://kusama-rpc.polkadot.io',
            wsUrl: 'wss://kusama-rpc.polkadot.io',
            confirmations: 1,
            contracts: {
                bridge: '5...',
                token: '5...'
            }
        }
    }
};
```

---

## 监控和告警配置

### 6.1 Prometheus监控配置

#### prometheus.yml配置
```yaml
# prometheus.yml
global:
  scrape_interval: 15s
  evaluation_interval: 15s
  external_labels:
    cluster: 'x402-production'
    region: 'us-east-1'

rule_files:
  - "alert_rules.yml"
  - "recording_rules.yml"

alerting:
  alertmanagers:
    - static_configs:
        - targets:
          - alertmanager:9093

scrape_configs:
  # 应用指标
  - job_name: 'x402-app'
    static_configs:
      - targets: ['x402-app:3000']
    metrics_path: '/metrics'
    scrape_interval: 10s
    scrape_timeout: 5s
    
  # 数据库指标
  - job_name: 'postgres-exporter'
    static_configs:
      - targets: ['postgres-exporter:9187']
    scrape_interval: 30s
    
  # Redis指标
  - job_name: 'redis-exporter'
    static_configs:
      - targets: ['redis-exporter:9121']
    scrape_interval: 30s
    
  # Nginx指标
  - job_name: 'nginx-exporter'
    static_configs:
      - targets: ['nginx-exporter:9113']
    scrape_interval: 30s
    
  # 区块链节点指标
  - job_name: 'polkadot-node'
    static_configs:
      - targets: ['polkadot-node:9615']
    scrape_interval: 30s
    
  # 系统指标
  - job_name: 'node-exporter'
    static_configs:
      - targets: ['node-exporter:9100']
    scrape_interval: 30s
    
  # 黑盒监控
  - job_name: 'blackbox'
    metrics_path: /probe
    params:
      module: [http_2xx]
    static_configs:
      - targets:
        - https://x402.example.com/health
        - https://x402.example.com/api/health
    relabel_configs:
      - source_labels: [__address__]
        target_label: __param_target
      - source_labels: [__param_target]
        target_label: instance
      - target_label: __address__
        replacement: blackbox-exporter:9115
```

#### 告警规则配置
```yaml
# alert_rules.yml
groups:
  - name: x402-security
    rules:
      # 安全相关告警
      - alert: HighFailedLoginRate
        expr: rate(failed_login_attempts_total[5m]) > 0.1
        for: 2m
        labels:
          severity: warning
          category: security
        annotations:
          summary: "High failed login rate detected"
          description: "Failed login rate is {{ $value }} per second"
          
      - alert: SuspiciousAPIActivity
        expr: rate(api_requests_total{status=~"4.."}[5m]) > 0.05
        for: 1m
        labels:
          severity: warning
          category: security
        annotations:
          summary: "Suspicious API activity detected"
          description: "High 4xx error rate: {{ $value }}"
          
      - alert: UnusualTransactionVolume
        expr: rate(transaction_amount_total[1h]) > 1000000
        for: 5m
        labels:
          severity: critical
          category: security
        annotations:
          summary: "Unusual transaction volume"
          description: "Transaction volume is {{ $value }} which is above normal"
          
      - alert: BlockchainNodeDown
        expr: up{job="polkadot-node"} == 0
        for: 1m
        labels:
          severity: critical
          category: infrastructure
        annotations:
          summary: "Blockchain node is down"
          description: "Polkadot node has been down for more than 1 minute"
          
  - name: x402-infrastructure
    rules:
      # 基础设施告警
      - alert: HighCPUUsage
        expr: 100 - (avg by(instance) (irate(node_cpu_seconds_total{mode="idle"}[5m])) * 100) > 80
        for: 5m
        labels:
          severity: warning
          category: infrastructure
        annotations:
          summary: "High CPU usage"
          description: "CPU usage is above 80% on {{ $labels.instance }}"
          
      - alert: HighMemoryUsage
        expr: (1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)) * 100 > 85
        for: 5m
        labels:
          severity: warning
          category: infrastructure
        annotations:
          summary: "High memory usage"
          description: "Memory usage is above 85% on {{ $labels.instance }}"
          
      - alert: DiskSpaceLow
        expr: (node_filesystem_avail_bytes / node_filesystem_size_bytes) * 100 < 10
        for: 5m
        labels:
          severity: critical
          category: infrastructure
        annotations:
          summary: "Disk space is low"
          description: "Disk space is below 10% on {{ $labels.instance }}"
          
      - alert: DatabaseConnectionsHigh
        expr: pg_stat_database_numbackends / pg_settings_max_connections * 100 > 80
        for: 5m
        labels:
          severity: warning
          category: database
        annotations:
          summary: "High database connections"
          description: "Database connections are above 80% of maximum"
          
  - name: x402-application
    rules:
      # 应用告警
      - alert: ApplicationDown
        expr: up{job="x402-app"} == 0
        for: 1m
        labels:
          severity: critical
          category: application
        annotations:
          summary: "Application is down"
          description: "X402 application has been down for more than 1 minute"
          
      - alert: HighResponseTime
        expr: histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m])) > 0.5
        for: 5m
        labels:
          severity: warning
          category: application
        annotations:
          summary: "High response time"
          description: "95th percentile response time is {{ $value }}s"
          
      - alert: ErrorRateHigh
        expr: rate(http_requests_total{status=~"5.."}[5m]) / rate(http_requests_total[5m]) > 0.05
        for: 5m
        labels:
          severity: critical
          category: application
        annotations:
          summary: "High error rate"
          description: "Error rate is above 5%"
```

### 6.2 Grafana仪表板配置

#### 安全监控仪表板
```json
{
  "dashboard": {
    "id": null,
    "title": "X402 Security Monitoring",
    "tags": ["security", "x402"],
    "timezone": "browser",
    "panels": [
      {
        "id": 1,
        "title": "Failed Login Attempts",
        "type": "graph",
        "targets": [
          {
            "expr": "rate(failed_login_attempts_total[5m])",
            "legendFormat": "Failed logins/sec"
          }
        ],
        "gridPos": {"h": 8, "w": 12, "x": 0, "y": 0}
      },
      {
        "id": 2,
        "title": "API Error Rate",
        "type": "graph",
        "targets": [
          {
            "expr": "rate(api_requests_total{status=~\"4..|5..\"}[5m]) / rate(api_requests_total[5m]) * 100",
            "legendFormat": "Error rate %"
          }
        ],
        "gridPos": {"h": 8, "w": 12, "x": 12, "y": 0}
      },
      {
        "id": 3,
        "title": "Transaction Volume",
        "type": "graph",
        "targets": [
          {
            "expr": "rate(transaction_amount_total[1h])",
            "legendFormat": "Amount/hour"
          }
        ],
        "gridPos": {"h": 8, "w": 12, "x": 0, "y": 8}
      },
      {
        "id": 4,
        "title": "Active Sessions",
        "type": "stat",
        "targets": [
          {
            "expr": "active_sessions_total",
            "legendFormat": "Active Sessions"
          }
        ],
        "gridPos": {"h": 8, "w": 12, "x": 12, "y": 8}
      },
      {
        "id": 5,
        "title": "Security Alerts",
        "type": "table",
        "targets": [
          {
            "expr": "ALERTS{alertstate=\"firing\"}",
            "format": "table"
          }
        ],
        "gridPos": {"h": 8, "w": 24, "x": 0, "y": 16}
      }
    ],
    "time": {"from": "now-1h", "to": "now"},
    "refresh": "30s"
  }
}
```

### 6.3 ELK日志分析配置

#### Logstash配置
```ruby
# logstash.conf
input {
  beats {
    port => 5044
  }
  
  tcp {
    port => 5000
    codec => json
  }
  
  udp {
    port => 5000
    codec => json
  }
}

filter {
  # 解析Nginx访问日志
  if [fields][log_type] == "nginx_access" {
    grok {
      match => { "message" => "%{COMBINEDAPACHELOG}" }
    }
    
    date {
      match => [ "timestamp", "dd/MMM/yyyy:HH:mm:ss Z" ]
    }
    
    mutate {
      convert => { "response" => "integer" }
      convert => { "bytes" => "integer" }
      convert => { "responsetime" => "float" }
    }
  }
  
  # 解析应用日志
  if [fields][log_type] == "application" {
    json {
      source => "message"
    }
    
    # 安全事件检测
    if [level] == "WARN" and [message] =~ /security|Security|attack|hack/ {
      mutate {
        add_tag => [ "security_event", "warning" ]
      }
    }
    
    if [level] == "ERROR" and [message] =~ /security|Security|attack|hack/ {
      mutate {
        add_tag => [ "security_event", "error" ]
      }
    }
  }
  
  # 解析数据库日志
  if [fields][log_type] == "database" {
    grok {
      match => { 
        "message" => "%{TIMESTAMP_ISO8601:timestamp} \[%{WORD:level}\] %{GREEDYDATA:message}" 
      }
    }
    
    # 检测SQL注入尝试
    if [message] =~ /('|(\\x27)|(\\x2D)|(\\x2D))/i or 
       [message] =~ /(\\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION|SCRIPT)\\b)/i {
      mutate {
        add_tag => [ "sql_injection_attempt", "security_event" ]
      }
    }
  }
  
  # 解析区块链日志
  if [fields][log_type] == "blockchain" {
    json {
      source => "message"
    }
    
    # 检测跨链异常
    if [event_type] == "cross_chain_transfer" and [status] == "failed" {
      mutate {
        add_tag => [ "cross_chain_failure", "security_event" ]
      }
    }
  }
  
  # 添加地理位置信息
  if [clientip] {
    geoip {
      source => "clientip"
      target => "geoip"
    }
  }
  
  # 添加威胁情报
  if [clientip] {
    http {
      url => "https://api.abuseipdb.com/api/v2/check"
      query_params => {
        "ip" => "%{clientip}"
        "maxAgeInDays" => "30"
      }
      headers => {
        "Key" => "YOUR_ABUSEIPDB_API_KEY"
        "Accept" => "application/json"
      }
      target => "abuseipdb"
    }
    
    # 如果IP在黑名单中，添加标签
    if [abuseipdb][data][abuseConfidencePercentage] > 50 {
      mutate {
        add_tag => [ "malicious_ip", "security_event" ]
      }
    }
  }
}

output {
  elasticsearch {
    hosts => ["elasticsearch:9200"]
    index => "x402-logs-%{+YYYY.MM.dd}"
    
    # 安全事件单独索引
    if "security_event" in [tags] {
      index => "x402-security-%{+YYYY.MM.dd}"
    }
  }
  
  # 实时告警
  if "security_event" in [tags] {
    http {
      url => "http://alertmanager:9093/api/v1/alerts"
      http_method => "post"
      content_type => "application/json"
      mapping => {
        "alerts" => [{
          "labels" => {
            "alertname" => "SecurityEvent"
            "severity" => "%{tags[1]}"
            "service" => "x402"
            "instance" => "%{host}"
          }
          "annotations" => {
            "summary" => "Security event detected"
            "description" => "%{message}"
          }
          "startsAt" => "%{@timestamp}"
        }]
      }
    }
  }
  
  # 调试输出
  stdout {
    codec => rubydebug
  }
}
```

---

## 备份和恢复配置

### 7.1 数据库备份配置

#### 自动备份脚本
```bash
#!/bin/bash
# backup-database.sh

set -e

# 配置变量
DB_HOST="localhost"
DB_PORT="5432"
DB_NAME="x402_prod"
DB_USER="x402user"
BACKUP_DIR="/backup/postgresql"
RETENTION_DAYS=30
S3_BUCKET="x402-backups"
S3_PREFIX="database"

# 创建备份目录
mkdir -p $BACKUP_DIR

# 生成备份文件名
BACKUP_FILE="x402_prod_$(date +%Y%m%d_%H%M%S).sql"
BACKUP_PATH="$BACKUP_DIR/$BACKUP_FILE"

echo "开始数据库备份: $BACKUP_FILE"

# 创建数据库备份
pg_dump -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME \
    --verbose --clean --create --format=custom \
    --file="$BACKUP_PATH.custom"

# 创建纯SQL备份
pg_dump -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME \
    --verbose --clean --create --format=plain \
    --file="$BACKUP_PATH.sql"

# 压缩备份文件
gzip "$BACKUP_PATH.sql"

# 计算校验和
sha256sum "$BACKUP_PATH.sql.gz" > "$BACKUP_PATH.sql.gz.sha256"

# 上传到S3
echo "上传备份到S3..."
aws s3 cp "$BACKUP_PATH.sql.gz" "s3://$S3_BUCKET/$S3_PREFIX/$(date +%Y/%m/%d)/"
aws s3 cp "$BACKUP_PATH.sql.gz.sha256" "s3://$S3_BUCKET/$S3_PREFIX/$(date +%Y/%m/%d)/"

# 上传自定义格式备份
aws s3 cp "$BACKUP_PATH.custom" "s3://$S3_BUCKET/$S3_PREFIX/custom/$(date +%Y/%m/%d)/"

# 清理本地文件
rm -f "$BACKUP_PATH.custom" "$BACKUP_PATH.sql.gz" "$BACKUP_PATH.sql.gz.sha256"

# 清理过期备份
echo "清理过期备份..."
find $BACKUP_DIR -name "x402_prod_*.sql.gz" -mtime +$RETENTION_DAYS -delete

# 清理S3过期备份
echo "清理S3过期备份..."
aws s3 ls "s3://$S3_BUCKET/$S3_PREFIX/" --recursive | \
    awk '{print $4}' | \
    while read key; do
        if [[ $key == *".sql.gz" ]]; then
            file_date=$(echo $key | grep -o '[0-9]\{4\}/[0-9]\{2\}/[0-9]\{2\}/')
            if [[ $file_date ]]; then
                file_timestamp=$(date -d "${file_date%/}" +%s 2>/dev/null || echo 0)
                cutoff_timestamp=$(date -d "$RETENTION_DAYS days ago" +%s)
                if [[ $file_timestamp -lt $cutoff_timestamp ]]; then
                    echo "Deleting old backup: s3://$S3_BUCKET/$key"
                    aws s3 rm "s3://$S3_BUCKET/$key"
                fi
            fi
        fi
    done

# 验证备份
echo "验证备份完整性..."
aws s3 ls "s3://$S3_BUCKET/$S3_PREFIX/$(date +%Y/%m/%d)/" --recursive

# 发送通知
if [ $? -eq 0 ]; then
    echo "数据库备份完成: $BACKUP_FILE"
    # 发送成功通知
else
    echo "数据库备份失败"
    # 发送失败通知
    exit 1
fi
```

#### 恢复脚本
```bash
#!/bin/bash
# restore-database.sh

set -e

# 检查参数
if [ $# -ne 1 ]; then
    echo "用法: $0 <backup_file>"
    echo "示例: $0 s3://x402-backups/database/2024/01/15/x402_prod_20240115_120000.sql.gz"
    exit 1
fi

BACKUP_SOURCE=$1
TEMP_DIR="/tmp/restore_$$"
DB_HOST="localhost"
DB_PORT="5432"
DB_NAME="x402_prod"
DB_USER="x402user"

echo "开始数据库恢复: $BACKUP_SOURCE"

# 创建临时目录
mkdir -p $TEMP_DIR

# 下载备份文件
echo "下载备份文件..."
aws s3 cp "$BACKUP_SOURCE" "$TEMP_DIR/"

# 获取文件名
BACKUP_FILE=$(basename "$BACKUP_SOURCE")

# 解压文件
if [[ $BACKUP_FILE == *.gz ]]; then
    echo "解压备份文件..."
    gunzip "$TEMP_DIR/$BACKUP_FILE"
    BACKUP_FILE=${BACKUP_FILE%.gz}
fi

# 验证备份文件
echo "验证备份文件..."
if [ ! -f "$TEMP_DIR/$BACKUP_FILE" ]; then
    echo "错误: 备份文件不存在"
    exit 1
fi

# 备份当前数据库 (如果存在)
echo "备份当前数据库..."
pg_dump -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME \
    --format=custom --file="$TEMP_DIR/pre_restore_backup.custom"

# 停止应用服务
echo "停止应用服务..."
systemctl stop x402-app

# 恢复数据库
echo "恢复数据库..."
psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d postgres \
    -c "DROP DATABASE IF EXISTS ${DB_NAME}_restore;"
psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d postgres \
    -c "CREATE DATABASE ${DB_NAME}_restore;"

psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d "${DB_NAME}_restore" \
    -f "$TEMP_DIR/$BACKUP_FILE"

# 验证恢复
echo "验证数据恢复..."
psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d "${DB_NAME}_restore" \
    -c "SELECT COUNT(*) FROM profiles;"

# 如果验证成功，替换原数据库
echo "替换原数据库..."
psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d postgres \
    -c "DROP DATABASE $DB_NAME;"
psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d postgres \
    -c "ALTER DATABASE ${DB_NAME}_restore RENAME TO $DB_NAME;"

# 启动应用服务
echo "启动应用服务..."
systemctl start x402-app

# 清理临时文件
rm -rf $TEMP_DIR

echo "数据库恢复完成"
```

### 7.2 文件系统备份配置

#### 备份配置文件
```bash
#!/bin/bash
# backup-files.sh

set -e

# 配置变量
SOURCE_DIRS=(
    "/etc/nginx"
    "/etc/ssl"
    "/etc/postgresql"
    "/etc/redis"
    "/var/log/x402"
    "/opt/x402"
)

BACKUP_DIR="/backup/files"
RETENTION_DAYS=7
S3_BUCKET="x402-backups"
S3_PREFIX="files"

# 创建备份目录
mkdir -p $BACKUP_DIR

# 生成备份文件名
BACKUP_FILE="x402_files_$(date +%Y%m%d_%H%M%S).tar.gz"
BACKUP_PATH="$BACKUP_DIR/$BACKUP_FILE"

echo "开始文件系统备份: $BACKUP_FILE"

# 创建备份
tar -czf "$BACKUP_PATH" "${SOURCE_DIRS[@]}"

# 计算校验和
sha256sum "$BACKUP_PATH" > "$BACKUP_PATH.sha256"

# 上传到S3
echo "上传备份到S3..."
aws s3 cp "$BACKUP_PATH" "s3://$S3_BUCKET/$S3_PREFIX/$(date +%Y/%m/%d)/"
aws s3 cp "$BACKUP_PATH.sha256" "s3://$S3_BUCKET/$S3_PREFIX/$(date +%Y/%m/%d)/"

# 清理本地文件
rm -f "$BACKUP_PATH" "$BACKUP_PATH.sha256"

# 清理过期备份
echo "清理过期备份..."
find $BACKUP_DIR -name "x402_files_*.tar.gz" -mtime +$RETENTION_DAYS -delete

# 清理S3过期备份
echo "清理S3过期备份..."
aws s3 ls "s3://$S3_BUCKET/$S3_PREFIX/" --recursive | \
    awk '{print $4}' | \
    while read key; do
        if [[ $key == *".tar.gz" ]]; then
            file_date=$(echo $key | grep -o '[0-9]\{4\}/[0-9]\{2\}/[0-9]\{2\}/')
            if [[ $file_date ]]; then
                file_timestamp=$(date -d "${file_date%/}" +%s 2>/dev/null || echo 0)
                cutoff_timestamp=$(date -d "$RETENTION_DAYS days ago" +%s)
                if [[ $file_timestamp -lt $cutoff_timestamp ]]; then
                    echo "Deleting old backup: s3://$S3_BUCKET/$key"
                    aws s3 rm "s3://$S3_BUCKET/$key"
                fi
            fi
        fi
    done

echo "文件系统备份完成: $BACKUP_FILE"
```

### 7.3 区块链数据备份

#### 区块链节点备份脚本
```bash
#!/bin/bash
# backup-blockchain.sh

set -e

# 配置变量
CHAIN_DATA_DIR="/var/lib/polkadot/chains"
BACKUP_DIR="/backup/blockchain"
RETENTION_DAYS=14
S3_BUCKET="x402-backups"
S3_PREFIX="blockchain"

# 创建备份目录
mkdir -p $BACKUP_DIR

# 生成备份文件名
BACKUP_FILE="polkadot_$(date +%Y%m%d_%H%M%S).tar.gz"
BACKUP_PATH="$BACKUP_DIR/$BACKUP_FILE"

echo "开始区块链数据备份: $BACKUP_FILE"

# 停止Polkadot节点 (可选，用于一致性备份)
echo "停止Polkadot节点..."
systemctl stop polkadot

# 等待节点完全停止
sleep 10

# 创建备份
echo "创建区块链数据备份..."
tar -czf "$BACKUP_PATH" "$CHAIN_DATA_DIR"

# 重新启动Polkadot节点
echo "启动Polkadot节点..."
systemctl start polkadot

# 计算校验和
sha256sum "$BACKUP_PATH" > "$BACKUP_PATH.sha256"

# 上传到S3 (分块上传大文件)
echo "上传备份到S3..."
aws s3 cp "$BACKUP_PATH" "s3://$S3_BUCKET/$S3_PREFIX/$(date +%Y/%m/%d)/" \
    --storage-class STANDARD_IA \
    --metadata-directive REPLACE

aws s3 cp "$BACKUP_PATH.sha256" "s3://$S3_BUCKET/$S3_PREFIX/$(date +%Y/%m/%d)/"

# 清理本地文件
rm -f "$BACKUP_PATH" "$BACKUP_PATH.sha256"

# 清理过期备份
echo "清理过期备份..."
find $BACKUP_DIR -name "polkadot_*.tar.gz" -mtime +$RETENTION_DAYS -delete

# 清理S3过期备份
echo "清理S3过期备份..."
aws s3 ls "s3://$S3_BUCKET/$S3_PREFIX/" --recursive | \
    awk '{print $4}' | \
    while read key; do
        if [[ $key == *".tar.gz" ]]; then
            file_date=$(echo $key | grep -o '[0-9]\{4\}/[0-9]\{2\}/[0-9]\{2\}/')
            if [[ $file_date ]]; then
                file_timestamp=$(date -d "${file_date%/}" +%s 2>/dev/null || echo 0)
                cutoff_timestamp=$(date -d "$RETENTION_DAYS days ago" +%s)
                if [[ $file_timestamp -lt $cutoff_timestamp ]]; then
                    echo "Deleting old backup: s3://$S3_BUCKET/$key"
                    aws s3 rm "s3://$S3_BUCKET/$key"
                fi
            fi
        fi
    done

echo "区块链数据备份完成: $BACKUP_FILE"
```

---

## 合规性配置

### 8.1 GDPR合规配置

#### 数据保护配置
```javascript
// src/config/gdpr-config.js
module.exports = {
  dataProtection: {
    // 数据最小化原则
    dataMinimization: {
      enabled: true,
      retentionPeriods: {
        userProfiles: '7 years',
        transactions: '10 years',
        auditLogs: '6 years',
        apiLogs: '1 year',
        sessionData: '30 days'
      },
      automaticDeletion: {
        enabled: true,
        checkInterval: '24 hours',
        batchSize: 1000
      }
    },
    
    // 同意管理
    consentManagement: {
      enabled: true,
      consentTypes: [
        'essential',      // 必要功能
        'analytics',      // 分析
        'marketing',      // 营销
        'personalization' // 个性化
      ],
      withdrawalMethods: [
        'user_dashboard',
        'email_request',
        'api_endpoint'
      ]
    },
    
    // 数据主体权利
    dataSubjectRights: {
      access: {
        enabled: true,
        responseTime: '30 days',
        format: 'json'
      },
      rectification: {
        enabled: true,
        responseTime: '30 days',
        verificationRequired: true
      },
      erasure: {
        enabled: true,
        responseTime: '30 days',
        legalBasisRequired: true,
        exceptions: [
          'legal_obligation',
          'public_interest',
          'legal_claims'
        ]
      },
      portability: {
        enabled: true,
        responseTime: '30 days',
        format: 'json',
        machineReadable: true
      },
      restriction: {
        enabled: true,
        responseTime: '30 days'
      },
      objection: {
        enabled: true,
        responseTime: '30 days'
      }
    },
    
    // 数据保护影响评估
    dataProtectionImpactAssessment: {
      required: true,
      threshold: 'high_risk_processing',
      template: 'DPIA_TEMPLATE',
      reviewCycle: 'annual'
    },
    
    // 数据泄露通知
    breachNotification: {
      enabled: true,
      authorityNotification: {
        timeframe: '72 hours',
        template: 'BREACH_NOTIFICATION_TEMPLATE'
      },
      dataSubjectNotification: {
        enabled: true,
        timeframe: 'without_undue_delay',
        threshold: 'high_risk',
        template: 'DATA_SUBJECT_BREACH_NOTICE'
      }
    }
  },
  
  // 隐私设置
  privacySettings: {
    cookiePolicy: {
      essential: {
        enabled: true,
        required: true,
        description: 'Required for basic website functionality'
      },
      analytics: {
        enabled: false,
        required: false,
        description: 'Helps us understand how you use our website'
      },
      marketing: {
        enabled: false,
        required: false,
        description: 'Used to show you relevant advertisements'
      },
      personalization: {
        enabled: false,
        required: false,
        description: 'Personalizes your experience'
      }
    },
    
    dataProcessingPurposes: [
      'service_provision',
      'fraud_prevention',
      'security_monitoring',
      'legal_compliance',
      'service_improvement'
    ],
    
    thirdPartyProcessors: [
      {
        name: 'Supabase',
        purpose: 'Database hosting and authentication',
        location: 'EU',
        safeguards: 'Standard Contractual Clauses'
      },
      {
        name: 'AWS',
        purpose: 'Cloud infrastructure',
        location: 'EU',
        safeguards: 'Standard Contractual Clauses'
      }
    ]
  }
};
```

#### GDPR API端点
```javascript
// src/routes/gdpr.js
const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const rateLimit = require('express-rate-limit');

// 速率限制
const gdprLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1小时
  max: 10, // 最多10个请求
  message: 'Too many GDPR requests'
});

// 数据访问请求
router.post('/data-access', 
  gdprLimiter,
  body('email').isEmail(),
  body('verification_method').isIn(['email', 'sms', 'mfa']),
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { email, verification_method } = req.body;
      
      // 验证用户身份
      const user = await verifyUserIdentity(email, verification_method);
      if (!user) {
        return res.status(401).json({ error: 'Identity verification failed' });
      }

      // 收集用户数据
      const userData = await collectUserData(user.id);
      
      // 生成数据导出
      const dataExport = {
        profile: userData.profile,
        transactions: userData.transactions,
        apiKeys: userData.apiKeys.map(key => ({
          ...key,
          key: key.key.substring(0, 8) + '...' // 脱敏
        })),
        auditLogs: userData.auditLogs,
        consentRecords: userData.consentRecords,
        generatedAt: new Date().toISOString(),
        format: 'json',
        version: '1.0'
      };

      // 记录请求
      await logGDPRRequest('data_access', user.id, req);

      res.json({
        message: 'Data export generated successfully',
        downloadUrl: `/api/gdpr/download/${generateDownloadToken(user.id)}`,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      });

    } catch (error) {
      console.error('Data access request error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// 数据删除请求
router.post('/data-deletion',
  gdprLimiter,
  body('email').isEmail(),
  body('verification_method').isIn(['email', 'sms', 'mfa']),
  body('reason').optional().isString(),
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { email, verification_method, reason } = req.body;
      
      // 验证用户身份
      const user = await verifyUserIdentity(email, verification_method);
      if (!user) {
        return res.status(401).json({ error: 'Identity verification failed' });
      }

      // 检查删除例外
      const exceptions = await checkDeletionExceptions(user.id);
      if (exceptions.length > 0) {
        return res.status(400).json({
          error: 'Data deletion not possible',
          reasons: exceptions
        });
      }

      // 创建删除任务
      const deletionTask = await createDeletionTask(user.id, reason);
      
      // 记录请求
      await logGDPRRequest('data_deletion', user.id, req);

      res.json({
        message: 'Data deletion request received',
        taskId: deletionTask.id,
        estimatedCompletion: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
      });

    } catch (error) {
      console.error('Data deletion request error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// 同意撤回
router.post('/consent-withdrawal',
  gdprLimiter,
  body('email').isEmail(),
  body('consent_types').isArray(),
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { email, consent_types } = req.body;
      
      // 验证用户
      const user = await findUserByEmail(email);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      // 撤回同意
      await withdrawConsent(user.id, consent_types);
      
      // 记录请求
      await logGDPRRequest('consent_withdrawal', user.id, req);

      res.json({
        message: 'Consent withdrawn successfully',
        withdrawnConsents: consent_types,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      console.error('Consent withdrawal error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// 数据处理活动记录
router.get('/processing-activities', async (req, res) => {
  try {
    const activities = [
      {
        id: 'PA001',
        name: 'User Account Management',
        purpose: 'Provide user registration and authentication services',
        legalBasis: 'contract',
        dataCategories: ['personal_identifiers', 'contact_information'],
        recipients: ['internal_team'],
        retentionPeriod: '7 years after account closure',
        safeguards: ['encryption', 'access_controls'],
        createdAt: '2024-01-01',
        updatedAt: '2024-01-01'
      },
      {
        id: 'PA002',
        name: 'Payment Processing',
        purpose: 'Process cryptocurrency payments',
        legalBasis: 'contract',
        dataCategories: ['transaction_data', 'blockchain_addresses'],
        recipients: ['payment_processors', 'blockchain_networks'],
        retentionPeriod: '10 years for financial records',
        safeguards: ['encryption', 'audit_logging'],
        createdAt: '2024-01-01',
        updatedAt: '2024-01-01'
      },
      {
        id: 'PA003',
        name: 'Security Monitoring',
        purpose: 'Detect and prevent fraudulent activities',
        legalBasis: 'legitimate_interest',
        dataCategories: ['ip_addresses', 'access_logs', 'device_information'],
        recipients: ['security_team'],
        retentionPeriod: '2 years',
        safeguards: ['anonymization', 'access_controls'],
        createdAt: '2024-01-01',
        updatedAt: '2024-01-01'
      }
    ];

    res.json({ activities });

  } catch (error) {
    console.error('Processing activities error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
```

### 8.2 SOX合规配置

#### 财务数据完整性配置
```javascript
// src/config/sox-compliance.js
module.exports = {
  financialControls: {
    // 交易完整性检查
    transactionIntegrity: {
      enabled: true,
      validationRules: [
        {
          name: 'amount_validation',
          rule: 'amount > 0',
          severity: 'error'
        },
        {
          name: 'currency_validation',
          rule: 'currency in [\"USD\", \"EUR\", \"BTC\", \"ETH\"]',
          severity: 'error'
        },
        {
          name: 'timestamp_validation',
          rule: 'timestamp within business_hours',
          severity: 'warning'
        }
      ],
      auditTrail: {
        enabled: true,
        retention: '7 years',
        immutable: true
      }
    },
    
    // 权限分离
    segregationOfDuties: {
      enabled: true,
      roles: {
        'transaction_creator': {
          canCreate: true,
          canApprove: false,
          canReconcile: false
        },
        'transaction_approver': {
          canCreate: false,
          canApprove: true,
          canReconcile: false
        },
        'financial_reconciler': {
          canCreate: false,
          canApprove: false,
          canReconcile: true
        }
      },
      conflictDetection: {
        enabled: true,
        checkInterval: '1 hour'
      }
    },
    
    // 变更管理
    changeManagement: {
      enabled: true,
      approvalWorkflow: {
        required: true,
        approvers: ['cfo', 'cto', 'compliance_officer'],
        emergencyChanges: {
          allowed: true,
          postApprovalRequired: true,
          timeframe: '24 hours'
        }
      },
      testing: {
        required: true,
        environments: ['development', 'staging', 'production'],
        testCoverage: '90%'
      }
    },
    
    // 访问控制
    accessControl: {
      enabled: true,
      principle: 'least_privilege',
      reviewCycle: 'quarterly',
      termination: {
        immediate: true,
        notificationTime: '0 hours'
      },
      privilegedAccess: {
        monitoring: true,
        sessionRecording: true,
        approvalRequired: true
      }
    }
  },
  
  // 监控和告警
  monitoring: {
    realTimeMonitoring: {
      enabled: true,
      metrics: [
        'transaction_volume',
        'error_rates',
        'system_performance',
        'user_activity'
      ],
      thresholds: {
        transaction_volume: {
          warning: '2x normal',
          critical: '5x normal'
        },
        error_rate: {
          warning: '1%',
          critical: '5%'
        }
      }
    },
    
    anomalyDetection: {
      enabled: true,
      algorithms: [
        'statistical_outlier_detection',
        'machine_learning_patterns',
        'rule_based_detection'
      ],
      responseTime: '15 minutes'
    },
    
    auditLogging: {
      enabled: true,
      coverage: 'comprehensive',
      retention: '7 years',
      tamperProof: true,
      realTimeAlerts: true
    }
  },
  
  // 报告和文档
  reporting: {
    financialReports: {
      frequency: 'monthly',
      deadline: '5 business days',
      approvalRequired: true,
      distribution: ['cfo', 'ceo', 'board', 'auditors']
    },
    
    internalControls: {
      frequency: 'quarterly',
      selfAssessment: true,
      externalValidation: true
    },
    
    complianceStatus: {
      frequency: 'monthly',
      metrics: [
        'control_effectiveness',
        'exception_rates',
        'remediation_status'
      ]
    }
  }
};
```

#### SOX审计接口
```javascript
// src/routes/sox-audit.js
const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');

// 获取财务控制状态
router.get('/controls/status', async (req, res) => {
  try {
    const controls = await getFinancialControlsStatus();
    
    res.json({
      timestamp: new Date().toISOString(),
      controls: controls.map(control => ({
        id: control.id,
        name: control.name,
        status: control.status, // 'effective', 'ineffective', 'not_tested'
        lastTested: control.last_tested,
        nextTestDate: control.next_test_date,
        owner: control.owner,
        exceptions: control.exceptions
      }))
    });
  } catch (error) {
    console.error('SOX controls status error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 提交控制测试结果
router.post('/controls/test',
  body('control_id').isUUID(),
  body('test_result').isIn(['pass', 'fail', 'not_applicable']),
  body('test_date').isISO8601(),
  body('tester').isString(),
  body('evidence').isArray(),
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { control_id, test_result, test_date, tester, evidence } = req.body;
      
      // 验证用户权限
      const user = await authenticateUser(req);
      if (!user.hasPermission('sox_control_testing')) {
        return res.status(403).json({ error: 'Insufficient permissions' });
      }

      // 提交测试结果
      const testRecord = await submitControlTest({
        controlId: control_id,
        testResult: test_result,
        testDate: test_date,
        tester: tester,
        evidence: evidence,
        submittedBy: user.id,
        submittedAt: new Date().toISOString()
      });

      // 如果测试失败，创建异常记录
      if (test_result === 'fail') {
        await createException({
          controlId: control_id,
          exceptionType: 'control_failure',
          severity: 'high',
          identifiedBy: user.id,
          identifiedAt: new Date().toISOString(),
          remediationRequired: true
        });
      }

      res.json({
        message: 'Control test submitted successfully',
        testId: testRecord.id,
        status: test_result
      });

    } catch (error) {
      console.error('SOX control test error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// 获取异常记录
router.get('/exceptions', async (req, res) => {
  try {
    const { status, severity, dateFrom, dateTo } = req.query;
    
    const exceptions = await getExceptions({
      status: status || 'all',
      severity: severity || 'all',
      dateFrom: dateFrom,
      dateTo: dateTo
    });

    res.json({
      exceptions: exceptions.map(exception => ({
        id: exception.id,
        controlId: exception.control_id,
        exceptionType: exception.exception_type,
        severity: exception.severity,
        status: exception.status, // 'open', 'in_progress', 'resolved'
        identifiedAt: exception.identified_at,
        identifiedBy: exception.identified_by,
        remediationPlan: exception.remediation_plan,
        targetResolutionDate: exception.target_resolution_date,
        actualResolutionDate: exception.actual_resolution_date
      }))
    });
  } catch (error) {
    console.error('SOX exceptions error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 生成合规报告
router.post('/reports/generate',
  body('report_type').isIn(['monthly', 'quarterly', 'annual']),
  body('period_start').isISO8601(),
  body('period_end').isISO8601(),
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { report_type, period_start, period_end } = req.body;
      
      // 验证用户权限
      const user = await authenticateUser(req);
      if (!user.hasPermission('sox_reporting')) {
        return res.status(403).json({ error: 'Insufficient permissions' });
      }

      // 生成报告
      const report = await generateSOXReport({
        type: report_type,
        periodStart: period_start,
        periodEnd: period_end,
        generatedBy: user.id,
        generatedAt: new Date().toISOString()
      });

      res.json({
        message: 'SOX compliance report generated successfully',
        reportId: report.id,
        downloadUrl: `/api/sox/reports/download/${report.id}`,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
      });

    } catch (error) {
      console.error('SOX report generation error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

module.exports = router;
```

---

## 总结

本指南提供了X402支付系统的全面安全配置和最佳实践，涵盖了：

1. **环境安全配置** - 服务器、Docker、网络安全
2. **网络安全配置** - Nginx、SSL、防火墙
3. **应用安全配置** - Node.js、React、安全中间件
4. **数据库安全配置** - PostgreSQL、Redis安全设置
5. **区块链安全配置** - 智能合约、跨链安全
6. **监控和告警配置** - Prometheus、Grafana、ELK
7. **备份和恢复配置** - 数据库、文件系统、区块链数据
8. **合规性配置** - GDPR、SOX等法规要求

这些配置应该根据实际环境进行调整和定制化，确保系统安全性和合规性。

**重要提醒**：
- 定期更新安全配置和依赖
- 定期进行安全审计和渗透测试
- 建立完善的安全事件响应流程
- 保持团队安全意识培训

通过实施这些安全配置和最佳实践，可以显著提高X402支付系统的安全性和可靠性。
