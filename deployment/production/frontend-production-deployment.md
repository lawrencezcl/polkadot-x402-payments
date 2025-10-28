# X402 Payment System - 前端生产环境部署指南

## 概述

本文档详细介绍了X402 Payment System前端应用的生产环境构建、配置和部署流程。本系统基于React + TypeScript + Vite构建，采用现代化的前端工程化实践，支持国际化、多主题和响应式设计。

## 目录结构

```
x402-payment-system/
├── src/                    # 源代码目录
│   ├── components/         # React组件
│   ├── pages/             # 页面组件
│   ├── contexts/          # React Context
│   ├── hooks/             # 自定义Hooks
│   ├── lib/               # 工具库
│   ├── locales/           # 国际化文件
│   └── utils/             # 工具函数
├── public/                # 静态资源
├── dist/                  # 构建产物
├── deployment/            # 部署配置
├── nginx.prod.conf        # Nginx生产配置
├── Dockerfile.prod        # 生产环境Docker配置
├── docker-compose.prod.yml # Docker Compose配置
├── .env.production        # 生产环境变量
├── build.prod.sh          # 生产构建脚本
└── deploy.prod.sh         # 生产部署脚本
```

## 1. 生产环境构建配置

### 1.1 Vite配置优化

**文件位置**: `vite.config.ts`

```typescript
export default defineConfig({
  // 生产环境构建配置
  build: {
    // 目标环境
    target: 'es2020',
    // 输出目录
    outDir: 'dist',
    // 静态资源目录
    assetsDir: 'assets',
    // 资源文件命名模式
    rollupOptions: {
      output: {
        // 手动分块策略
        manualChunks: {
          vendor: ['react', 'react-dom'],
          router: ['react-router-dom'],
          ui: ['@radix-ui/react-dialog', '@radix-ui/react-dropdown-menu'],
          supabase: ['@supabase/supabase-js'],
          i18n: ['i18next', 'react-i18next'],
          utils: ['clsx', 'tailwind-merge', 'date-fns']
        }
      }
    },
    // 资源压缩
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
        pure_funcs: ['console.log', 'console.info']
      }
    },
    // CSS代码分割
    cssCodeSplit: true,
    cssMinify: true,
    // 资源内联限制
    assetsInlineLimit: 4096,
    // 源码映射（生产环境关闭）
    sourcemap: false,
    // 文件大小警告限制
    chunkSizeWarningLimit: 1000
  }
})
```

### 1.2 构建脚本

**文件位置**: `build.prod.sh`

```bash
#!/bin/bash
# 生产环境构建脚本

# 设置环境变量
export BUILD_MODE=prod
export NODE_ENV=production

# 清理构建目录
rm -rf dist

# 安装依赖
pnpm install --frozen-lockfile

# 类型检查
npx tsc --noEmit

# ESLint检查
npx eslint src --ext .ts,.tsx --max-warnings 0

# 构建应用
BUILD_MODE=prod vite build

# 生成构建报告
cat > dist/build-report.json << EOF
{
  "buildTime": "$(date -Iseconds)",
  "buildMode": "production",
  "version": "$(node -p "require('./package.json').version")",
  "nodeVersion": "$(node --version)",
  "pnpmVersion": "$(pnpm --version)"
}
EOF
```

## 2. 静态资源打包和压缩优化

### 2.1 资源分块策略

系统采用智能分块策略，将代码按功能模块分割：

- **vendor.js**: React核心库 (140KB)
- **supabase.js**: Supabase SDK (156KB) 
- **i18n.js**: 国际化库 (46KB)
- **router.js**: 路由库 (20KB)
- **ui.js**: UI组件库 (11KB)
- **utils.js**: 工具函数 (0.4KB)

### 2.2 压缩配置

#### JavaScript压缩
- 使用Terser进行深度压缩
- 移除生产环境的console语句
- 启用死代码消除
- 启用变量名压缩

#### CSS压缩
- CSS代码自动分割
- 移除未使用的CSS规则
- 合并重复样式
- 压缩选择器

#### 资源优化
- 图片自动压缩
- 字体文件子集化
- SVG图标优化
- 资源内联策略（<4KB）

### 2.3 构建结果分析

```
构建统计:
├── 总大小: 1.1MB
├── JS文件: 7个 (总计1.1MB)
│   ├── index-BbipR4lU.js: 716KB (主包)
│   ├── supabase-ck7IKA9a.js: 156KB
│   ├── vendor-D2RBMdQ0.js: 140KB
│   ├── i18n-CkgW5ZLJ.js: 46KB
│   ├── router-enusuZCR.js: 20KB
│   ├── ui-QcWd3Tga.js: 11KB
│   └── utils-BeLtu-UY.js: 0.4KB
├── CSS文件: 1个 (19KB)
│   └── index-CqxCv_4u.css: 19KB
└── HTML文件: 1个 (1.2KB)
```

## 3. CDN和缓存策略配置

### 3.1 Nginx缓存策略

**文件位置**: `nginx.prod.conf`

#### 静态资源缓存
```nginx
# 静态资源缓存策略 (1年)
location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
    expires 1y;
    add_header Cache-Control "public, immutable";
    add_header Vary "Accept-Encoding";
}
```

#### HTML文件缓存
```nginx
# HTML文件缓存策略 (1小时)
location ~* \.html$ {
    expires 1h;
    add_header Cache-Control "public, must-revalidate";
}
```

#### API代理缓存
```nginx
# API代理配置
location /api/ {
    proxy_pass http://backend-service:3001;
    proxy_cache_bypass $http_upgrade;
    proxy_connect_timeout 30s;
    proxy_send_timeout 30s;
    proxy_read_timeout 30s;
}
```

### 3.2 CDN配置

#### 压缩配置
```nginx
# Gzip压缩
gzip on;
gzip_vary on;
gzip_min_length 1024;
gzip_comp_level 6;
gzip_types
    text/plain text/css text/xml text/javascript
    application/javascript application/xml+rss application/json;

# Brotli压缩
brotli on;
brotli_comp_level 6;
```

#### 安全头配置
```nginx
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header X-Frame-Options DENY always;
add_header X-Content-Type-Options nosniff always;
add_header X-XSS-Protection "1; mode=block" always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline';" always;
```

### 3.3 缓存失效策略

- **版本化文件名**: 使用内容哈希作为文件名
- **缓存版本控制**: 通过文件名变更触发缓存更新
- **渐进式部署**: 新旧版本并存，平滑切换
- **缓存预热**: 部署后主动访问关键页面

## 4. 生产环境部署

### 4.1 Docker容器化部署

#### Dockerfile配置
```dockerfile
# 多阶段构建
FROM node:18-alpine AS builder
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
ENV BUILD_MODE=prod
RUN pnpm run build:prod

FROM nginx:alpine AS production
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.prod.conf /etc/nginx/conf.d/default.conf
EXPOSE 80 443
CMD ["nginx", "-g", "daemon off;"]
```

#### Docker Compose配置
```yaml
version: '3.8'
services:
  frontend:
    build:
      context: .
      dockerfile: Dockerfile.prod
    container_name: x402-frontend
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    environment:
      - NODE_ENV=production
      - BUILD_MODE=prod
    volumes:
      - ./nginx.prod.conf:/etc/nginx/conf.d/default.conf:ro
      - ./ssl:/etc/ssl/certs:ro
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost/health"]
      interval: 30s
      timeout: 10s
      retries: 3
```

### 4.2 自动化部署流程

#### 部署脚本功能
```bash
# 完整部署流程
./deploy.prod.sh deploy

# 仅构建应用
./deploy.prod.sh build

# 健康检查
./deploy.prod.sh health

# 版本回滚
./deploy.prod.sh rollback
```

#### 部署步骤
1. **依赖检查**: 验证Docker、Docker Compose等工具
2. **版本备份**: 自动备份当前版本
3. **应用构建**: 执行生产环境构建
4. **容器部署**: 构建并启动Docker容器
5. **健康检查**: 验证服务可用性
6. **性能测试**: 检查响应时间和资源加载
7. **清理**: 清理临时文件和旧镜像

### 4.3 环境变量配置

**文件位置**: `.env.production`

```env
# 应用配置
NODE_ENV=production
BUILD_MODE=prod
APP_NAME=X402 Payment System
APP_VERSION=1.0.0

# Supabase配置
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# CDN配置
CDN_URL=https://cdn.x402-payment-system.com
STATIC_ASSETS_URL=https://static.x402-payment-system.com

# 安全配置
JWT_SECRET=your-jwt-secret-key
SESSION_SECRET=your-session-secret
ENCRYPTION_KEY=your-encryption-key
```

## 5. 监控和性能优化

### 5.1 性能监控指标

#### 前端性能指标
- **首屏渲染时间 (FCP)**: < 1.5s
- **最大内容绘制 (LCP)**: < 2.5s
- **累积布局偏移 (CLS)**: < 0.1
- **首次输入延迟 (FID)**: < 100ms

#### 资源加载优化
- **JavaScript包大小**: < 500KB (gzipped)
- **CSS文件大小**: < 50KB (gzipped)
- **图片优化**: WebP格式，响应式加载
- **字体优化**: 子集化，懒加载

### 5.2 监控配置

#### 健康检查端点
```nginx
location /health {
    access_log off;
    return 200 "healthy\n";
    add_header Content-Type text/plain;
}
```

#### 错误监控
- **前端错误捕获**: window.onerror, unhandledrejection
- **性能监控**: Web Vitals API
- **资源监控**: Resource Timing API
- **用户行为**: 自定义事件追踪

### 5.3 告警配置

#### 性能告警阈值
- 页面加载时间 > 3s
- JavaScript错误率 > 1%
- API响应时间 > 1s
- 内存使用率 > 80%

## 6. 安全配置

### 6.1 HTTPS配置

#### SSL证书配置
```nginx
ssl_certificate /etc/ssl/certs/x402-payment-system.crt;
ssl_certificate_key /etc/ssl/private/x402-payment-system.key;
ssl_protocols TLSv1.2 TLSv1.3;
ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512;
```

#### 安全头配置
```nginx
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header X-Frame-Options DENY always;
add_header X-Content-Type-Options nosniff always;
add_header X-XSS-Protection "1; mode=block" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
```

### 6.2 内容安全策略 (CSP)

```nginx
add_header Content-Security-Policy "
    default-src 'self';
    script-src 'self' 'unsafe-inline' 'unsafe-eval';
    style-src 'self' 'unsafe-inline';
    img-src 'self' data: https:;
    font-src 'self' data:;
    connect-src 'self' https: wss:;
    frame-src 'none';
" always;
```

### 6.3 访问控制

#### IP白名单
```nginx
location /admin {
    allow 192.168.1.0/24;
    allow 10.0.0.0/8;
    deny all;
}
```

#### 速率限制
```nginx
limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
location /api/ {
    limit_req zone=api burst=20 nodelay;
}
```

## 7. 故障排除和运维

### 7.1 常见问题

#### 构建失败
```bash
# 清理缓存重新构建
rm -rf node_modules dist .vite
pnpm install
pnpm run build
```

#### 容器启动失败
```bash
# 检查容器日志
docker logs x402-frontend

# 检查端口占用
netstat -tlnp | grep :80
```

#### 缓存问题
```bash
# 清理浏览器缓存
Ctrl+Shift+R (强制刷新)

# 清理Nginx缓存
rm -rf /var/cache/nginx/*
systemctl reload nginx
```

### 7.2 日志分析

#### Nginx访问日志
```bash
# 实时查看访问日志
tail -f /var/log/nginx/x402-payment-system.access.log

# 分析访问统计
awk '{print $1}' /var/log/nginx/x402-payment-system.access.log | sort | uniq -c | sort -nr
```

#### 错误日志分析
```bash
# 查看错误日志
tail -f /var/log/nginx/x402-payment-system.error.log

# 分析错误类型
grep "error" /var/log/nginx/x402-payment-system.error.log | cut -d' ' -f6-
```

### 7.3 性能调优

#### Nginx调优
```nginx
# 增加worker连接数
worker_connections 4096;

# 启用文件缓存
open_file_cache max=1000 inactive=20s;
open_file_cache_valid 30s;
```

#### 应用调优
- 启用Gzip/Brotli压缩
- 优化图片格式和大小
- 使用CDN加速静态资源
- 实施懒加载策略

## 8. 部署检查清单

### 8.1 部署前检查
- [ ] 代码已通过所有测试
- [ ] 环境变量已正确配置
- [ ] SSL证书已准备就绪
- [ ] 域名DNS已解析
- [ ] 备份策略已制定
- [ ] 监控告警已配置

### 8.2 部署过程检查
- [ ] 构建过程无错误
- [ ] Docker镜像构建成功
- [ ] 容器启动正常
- [ ] 健康检查通过
- [ ] SSL证书验证成功
- [ ] CDN配置生效

### 8.3 部署后验证
- [ ] 网站可正常访问
- [ ] 所有功能正常工作
- [ ] 性能指标符合要求
- [ ] 错误日志无异常
- [ ] 监控数据正常
- [ ] 回滚方案已测试

## 9. 总结

本部署指南涵盖了X402 Payment System前端应用的生产环境部署全流程，包括：

1. **构建优化**: 智能分块、资源压缩、代码优化
2. **缓存策略**: 多层缓存、版本控制、CDN加速
3. **容器化部署**: Docker化、编排管理、健康检查
4. **安全加固**: HTTPS、安全头、访问控制
5. **监控运维**: 性能监控、错误追踪、日志分析

通过遵循本指南，可以确保前端应用在生产环境中稳定、高效、安全地运行。

---

**文档版本**: v1.0  
**最后更新**: 2025-10-28  
**维护团队**: X402 Payment System开发团队