# X402支付系统故障排除指南

## 目录
1. [故障排除概述](#故障排除概述)
2. [常见问题诊断](#常见问题诊断)
3. [系统级故障](#系统级故障)
4. [应用级故障](#应用级故障)
5. [数据库故障](#数据库故障)
6. [网络故障](#网络故障)
7. [性能问题](#性能问题)
8. [安全事件](#安全事件)
9. [区块链集成故障](#区块链集成故障)
10. [支付处理故障](#支付处理故障)
11. [监控告警故障](#监控告警故障)
12. [故障恢复流程](#故障恢复流程)
13. [预防措施](#预防措施)
14. [应急响应](#应急响应)

## 故障排除概述

### 故障分类
1. **系统级故障**: 硬件、网络、操作系统问题
2. **应用级故障**: 服务崩溃、配置错误、代码问题
3. **数据库故障**: 连接问题、查询性能、数据一致性
4. **网络故障**: DNS、负载均衡、SSL证书
5. **性能问题**: 响应时间、吞吐量、资源使用
6. **安全事件**: 入侵、攻击、数据泄露

### 故障排除原则
1. **快速定位**: 优先确定故障范围和影响
2. **最小影响**: 采取影响最小的解决方案
3. **数据优先**: 确保数据安全和完整性
4. **记录过程**: 详细记录故障处理过程
5. **预防为主**: 分析原因，制定预防措施

### 故障排除工具
```bash
# 系统监控
htop, top, iotop, netstat, ss

# 日志分析
journalctl, tail, grep, awk

# 网络诊断
ping, traceroute, curl, nslookup

# 性能分析
perf, strace, lsof, iostat

# Docker诊断
docker ps, docker logs, docker stats

# 数据库诊断
psql, pg_stat_activity, EXPLAIN ANALYZE
```

## 常见问题诊断

### 1. 服务无法启动

#### 症状识别
- 服务状态显示为down
- 启动命令报错
- 端口被占用
- 依赖服务未启动

#### 诊断步骤
```bash
# 1. 检查服务状态
docker-compose ps

# 2. 查看启动日志
docker-compose logs [service_name]

# 3. 检查端口占用
netstat -tlnp | grep [port]

# 4. 检查依赖服务
docker-compose ps | grep -E "(redis|postgres|nginx)"

# 5. 验证配置文件
docker-compose config
```

#### 解决方案
```bash
# 重启服务
docker-compose restart [service_name]

# 重新创建服务
docker-compose down
docker-compose up -d

# 清理并重建
docker system prune -f
docker-compose up -d --force-recreate

# 检查环境变量
cat .env | grep -E "(DB_|REDIS_|SUPABASE_)"

# 验证配置文件语法
nginx -t
```

### 2. 响应时间过长

#### 症状识别
- 页面加载缓慢
- API响应时间超过2秒
- 用户投诉性能问题

#### 诊断步骤
```bash
# 1. 检查系统资源
top
htop
free -h
df -h

# 2. 检查网络延迟
ping your-domain.com
mtr your-domain.com

# 3. 检查应用性能
curl -w "@curl-format.txt" -o /dev/null -s https://your-domain.com

# 4. 查看慢查询
psql $DATABASE_URL -c "
SELECT query, mean_time, calls 
FROM pg_stat_statements 
ORDER BY mean_time DESC 
LIMIT 10;
"

# 5. 检查缓存命中率
redis-cli info stats | grep keyspace
```

#### 解决方案
```bash
# 1. 重启服务释放资源
docker-compose restart

# 2. 清理缓存
redis-cli FLUSHALL

# 3. 优化数据库
psql $DATABASE_URL -c "VACUUM ANALYZE;"

# 4. 增加资源
# 编辑docker-compose.yml增加内存限制
# memory: 2g

# 5. 启用压缩
# 在nginx配置中添加gzip
```

### 3. 数据库连接失败

#### 症状识别
- 应用无法连接数据库
- 连接超时错误
- 认证失败

#### 诊断步骤
```bash
# 1. 检查数据库状态
psql $DATABASE_URL -c "SELECT version();"

# 2. 检查连接数
psql $DATABASE_URL -c "
SELECT count(*) as active_connections 
FROM pg_stat_activity 
WHERE state = 'active';
"

# 3. 检查最大连接数
psql $DATABASE_URL -c "SHOW max_connections;"

# 4. 查看连接错误日志
docker-compose logs postgres | grep ERROR

# 5. 测试网络连接
nc -zv $DB_HOST $DB_PORT
```

#### 解决方案
```bash
# 1. 重启数据库服务
docker-compose restart postgres

# 2. 清理空闲连接
psql $DATABASE_URL -c "
SELECT pg_terminate_backend(pid) 
FROM pg_stat_activity 
WHERE state = 'idle' 
AND state_change < now() - interval '1 hour';
"

# 3. 增加连接数限制
# 在postgresql.conf中设置
# max_connections = 200

# 4. 使用连接池
# 配置pgbouncer或类似工具

# 5. 优化慢查询
# 使用EXPLAIN ANALYZE分析查询计划
```

## 系统级故障

### 1. 服务器宕机

#### 应急响应
```bash
# 1. 立即检查服务器状态
ping [server_ip]
ssh [server_ip]

# 2. 检查硬件状态
ipmitool sel list
dmidecode | grep -A 5 "System Information"

# 3. 查看系统日志
journalctl -b --since "1 hour ago"
dmesg | tail -50

# 4. 检查磁盘状态
smartctl -a /dev/sda
fsck -f /dev/sda1
```

#### 恢复步骤
```bash
# 1. 重启服务器
sudo reboot

# 2. 验证服务恢复
docker-compose ps
curl -f https://your-domain.com/health

# 3. 检查数据完整性
./scripts/health-check.sh --database

# 4. 恢复服务
./scripts/restore-services.sh
```

### 2. 磁盘空间不足

#### 诊断命令
```bash
# 检查磁盘使用
df -h
du -sh /*

# 查找大文件
find / -type f -size +100M -exec ls -lh {} \; 2>/dev/null

# 检查日志文件
find /var/log -name "*.log" -size +100M

# 检查Docker空间
docker system df
docker system prune -a
```

#### 清理步骤
```bash
# 1. 清理系统日志
sudo journalctl --vacuum-time=7d

# 2. 清理Docker资源
docker system prune -f
docker volume prune -f

# 3. 清理临时文件
sudo find /tmp -type f -atime +7 -delete

# 4. 清理旧备份
find /backup -name "*.tar.gz" -mtime +30 -delete

# 5. 压缩日志
sudo logrotate -f /etc/logrotate.conf
```

### 3. 内存不足

#### 诊断命令
```bash
# 检查内存使用
free -h
cat /proc/meminfo

# 检查内存泄漏
ps aux --sort=-%mem | head -20

# 检查OOM日志
dmesg | grep -i "killed process"
journalctl | grep -i "out of memory"
```

#### 解决方案
```bash
# 1. 重启占用内存多的进程
docker-compose restart [service_name]

# 2. 清理页面缓存
sudo sync && sudo echo 3 > /proc/sys/vm/drop_caches

# 3. 调整交换空间
sudo swapon --show
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile

# 4. 优化应用配置
# 减少内存池大小
# 调整缓存策略
```

## 应用级故障

### 1. 前端应用问题

#### 症状识别
- 页面无法加载
- JavaScript错误
- 资源加载失败
- 样式显示异常

#### 诊断步骤
```bash
# 1. 检查构建状态
ls -la dist/
cat dist/index.html

# 2. 检查Nginx配置
nginx -t
cat /etc/nginx/sites-available/x402-payment-system

# 3. 查看Nginx日志
tail -f /var/log/nginx/error.log
tail -f /var/log/nginx/access.log

# 4. 检查静态资源
curl -I https://your-domain.com/static/js/main.js

# 5. 检查控制台错误
# 在浏览器开发者工具中查看Console标签
```

#### 解决方案
```bash
# 1. 重新构建前端
npm ci
npm run build
cp -r dist/* /var/www/html/

# 2. 重新加载Nginx
sudo nginx -s reload

# 3. 检查文件权限
sudo chown -R www-data:www-data /var/www/html/
sudo chmod -R 644 /var/www/html/

# 4. 清理浏览器缓存
# 指导用户清理缓存或使用无痕模式

# 5. 检查CDN配置
# 验证CDN是否正确缓存静态资源
```

### 2. API服务问题

#### 症状识别
- API返回500错误
- 请求超时
- 认证失败
- 数据格式错误

#### 诊断步骤
```bash
# 1. 检查Edge Functions状态
curl -X POST https://your-project.supabase.co/functions/v1/system-monitor \
  -H "Content-Type: application/json" \
  -d '{"action": "health_check"}'

# 2. 查看函数日志
# 在Supabase Dashboard中查看Functions > Logs

# 3. 测试API端点
curl -v https://your-project.supabase.co/functions/v1/api-auth \
  -H "Content-Type: application/json" \
  -d '{"test": "data"}'

# 4. 检查数据库连接
psql $DATABASE_URL -c "SELECT 1;"

# 5. 验证环境变量
echo $SUPABASE_URL
echo $SUPABASE_SERVICE_ROLE_KEY
```

#### 解决方案
```bash
# 1. 重新部署Edge Functions
supabase functions deploy [function_name]

# 2. 重新启动服务
docker-compose restart

# 3. 验证数据库模式
supabase db diff
supabase db push

# 4. 重新生成API密钥
./scripts/regenerate-api-keys.sh

# 5. 检查RLS策略
psql $DATABASE_URL -c "
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual 
FROM pg_policies;
"
```

## 数据库故障

### 1. 连接池耗尽

#### 诊断命令
```bash
# 检查当前连接
psql $DATABASE_URL -c "
SELECT count(*) as total_connections,
       count(*) FILTER (WHERE state = 'active') as active_connections,
       count(*) FILTER (WHERE state = 'idle') as idle_connections
FROM pg_stat_activity;
"

# 检查最大连接数
psql $DATABASE_URL -c "SHOW max_connections;"

# 查看连接详情
psql $DATABASE_URL -c "
SELECT pid, usename, application_name, client_addr, state, 
       query_start, query
FROM pg_stat_activity 
ORDER BY query_start DESC 
LIMIT 10;
"
```

#### 解决方案
```bash
# 1. 终止长时间运行的查询
psql $DATABASE_URL -c "
SELECT pg_terminate_backend(pid) 
FROM pg_stat_activity 
WHERE state = 'active' 
AND query_start < now() - interval '5 minutes';
"

# 2. 重启应用释放连接
docker-compose restart

# 3. 增加连接池大小
# 在应用配置中调整连接池参数

# 4. 使用连接池代理
# 部署pgbouncer

# 5. 优化慢查询
# 识别并优化长时间运行的查询
```

### 2. 死锁问题

#### 诊断命令
```bash
# 查看当前锁
psql $DATABASE_URL -c "
SELECT locktype, mode, granted, pid, relation::regclass, query
FROM pg_locks l
JOIN pg_stat_activity a ON l.pid = a.pid
WHERE NOT granted;
"

# 查看事务详情
psql $DATABASE_URL -c "
SELECT pid, usename, state, query_start, query
FROM pg_stat_activity 
WHERE state = 'active' 
AND query LIKE '%UPDATE%' OR query LIKE '%DELETE%';
"
```

#### 解决方案
```bash
# 1. 终止阻塞事务
psql $DATABASE_URL -c "
SELECT pg_terminate_backend(pid) 
FROM pg_locks 
WHERE NOT granted 
AND pid <> pg_backend_pid();
"

# 2. 重启应用
docker-compose restart

# 3. 优化事务逻辑
# 确保以相同顺序访问表
# 减少事务持续时间
# 使用SELECT ... FOR UPDATE谨慎

# 4. 添加索引
CREATE INDEX CONCURRENTLY idx_table_column ON table_name(column_name);
```

### 3. 数据不一致

#### 诊断命令
```bash
# 检查表统计信息
psql $DATABASE_URL -c "
SELECT schemaname, tablename, n_tup_ins, n_tup_upd, n_tup_del, n_live_tup, n_dead_tup
FROM pg_stat_user_tables 
ORDER BY n_dead_tup DESC;
"

# 检查外键约束
psql $DATABASE_URL -c "
SELECT conname, contype, confrelid::regclass, conrelid::regclass
FROM pg_constraint 
WHERE contype = 'f';
"

# 验证数据完整性
psql $DATABASE_URL -c "
SELECT COUNT(*) as orphaned_records
FROM transactions t
LEFT JOIN profiles p ON t.user_id = p.id
WHERE p.id IS NULL;
"
```

#### 解决方案
```bash
# 1. 清理死元组
psql $DATABASE_URL -c "VACUUM ANALYZE;"

# 2. 重建索引
psql $DATABASE_URL -c "REINDEX DATABASE your_database;"

# 3. 修复外键约束
# 删除孤立记录或创建缺失的父记录

# 4. 从备份恢复
./scripts/restore-db.sh backup_file.tar.gz

# 5. 重新同步数据
./scripts/sync-data.sh
```

## 网络故障

### 1. DNS解析问题

#### 诊断命令
```bash
# 检查DNS解析
nslookup your-domain.com
dig your-domain.com

# 检查本地DNS配置
cat /etc/resolv.conf

# 测试不同DNS服务器
nslookup your-domain.com 8.8.8.8
nslookup your-domain.com 1.1.1.1

# 检查域名状态
whois your-domain.com
```

#### 解决方案
```bash
# 1. 刷新DNS缓存
sudo systemctl flush-dns  # Ubuntu/Debian
sudo dscacheutil -flushcache  # macOS

# 2. 更换DNS服务器
echo "nameserver 8.8.8.8" | sudo tee /etc/resolv.conf

# 3. 检查域名配置
# 在域名注册商处验证DNS记录

# 4. 等待DNS传播
# DNS更改可能需要24-48小时生效

# 5. 使用备用域名
# 配置备用域名作为故障转移
```

### 2. SSL证书问题

#### 诊断命令
```bash
# 检查证书有效期
openssl x509 -in /etc/ssl/certs/your-domain.crt -text -noout | grep "Not After"

# 测试SSL连接
openssl s_client -connect your-domain.com:443 -servername your-domain.com

# 检查证书链
echo | openssl s_client -connect your-domain.com:443 2>/dev/null | openssl x509 -noout -text

# 验证证书配置
curl -vI https://your-domain.com
```

#### 解决方案
```bash
# 1. 续期Let's Encrypt证书
sudo certbot renew

# 2. 强制重新获取证书
sudo certbot delete --cert-name your-domain.com
sudo certbot --nginx -d your-domain.com

# 3. 检查证书权限
sudo chmod 644 /etc/ssl/certs/your-domain.crt
sudo chmod 600 /etc/ssl/private/your-domain.key

# 4. 重启Web服务器
sudo nginx -s reload

# 5. 使用临时证书
# 生成自签名证书用于紧急恢复
```

### 3. 负载均衡器故障

#### 诊断命令
```bash
# 检查Traefik状态
docker-compose ps traefik
docker-compose logs traefik

# 测试后端服务
curl -H "Host: your-domain.com" http://backend:80/health

# 检查路由规则
curl http://localhost:8080/api/http/routers

# 查看访问日志
tail -f /var/log/traefik/access.log
```

#### 解决方案
```bash
# 1. 重启Traefik
docker-compose restart traefik

# 2. 验证配置文件
traefik --configFile=/etc/traefik/traefik.yml --validate

# 3. 检查后端健康状态
docker-compose ps | grep -E "(backend|frontend)"

# 4. 手动添加路由
# 通过Traefik API添加临时路由

# 5. 故障转移到备用负载均衡器
# 配置备用Nginx作为负载均衡器
```

## 性能问题

### 1. 响应时间过长

#### 诊断工具
```bash
# 1. 使用curl测试响应时间
curl -w "@curl-format.txt" -o /dev/null -s https://your-domain.com

# 2. 使用ab进行压力测试
ab -n 1000 -c 10 https://your-domain.com/

# 3. 使用wrk进行性能测试
wrk -t12 -c400 -d30s https://your-domain.com/

# 4. 检查慢查询
psql $DATABASE_URL -c "
SELECT query, calls, total_time, mean_time, stddev_time
FROM pg_stat_statements 
ORDER BY total_time DESC 
LIMIT 10;
"

# 5. 分析应用性能
docker stats
```

#### curl-format.txt内容
```
     time_namelookup:  %{time_namelookup}\n
        time_connect:  %{time_connect}\n
     time_appconnect:  %{time_appconnect}\n
    time_pretransfer:  %{time_pretransfer}\n
       time_redirect:  %{time_redirect}\n
  time_starttransfer:  %{time_starttransfer}\n
                     ----------\n
          time_total:  %{time_total}\n
```

#### 解决方案
```bash
# 1. 启用缓存
# 在Nginx中添加缓存配置
# 在应用中添加Redis缓存

# 2. 优化数据库查询
# 添加适当索引
# 重写慢查询

# 3. 启用压缩
# 在Nginx中启用gzip压缩

# 4. 使用CDN
# 配置CDN加速静态资源

# 5. 水平扩展
# 增加应用实例
# 使用负载均衡器分发请求
```

### 2. 吞吐量下降

#### 诊断命令
```bash
# 检查当前QPS
tail -f /var/log/nginx/access.log | awk '{print $4}' | sort | uniq -c | sort -nr

# 检查系统负载
uptime
top
htop

# 检查网络连接
netstat -an | grep :80 | wc -l
ss -s

# 检查磁盘I/O
iostat -x 1
iotop
```

#### 解决方案
```bash
# 1. 增加工作进程数
# 在Nginx配置中增加worker_processes

# 2. 调整连接池大小
# 在应用中增加数据库连接池

# 3. 优化代码
# 减少不必要的计算
# 优化算法复杂度

# 4. 硬件升级
# 增加CPU核心数
# 增加内存
# 使用SSD

# 5. 架构优化
# 微服务拆分
# 异步处理
# 消息队列
```

## 安全事件

### 1. 入侵检测

#### 告警信号
- 异常登录活动
- 未授权的文件修改
- 大量失败的网络请求
- 异常的系统调用
- 可疑的网络流量

#### 诊断步骤
```bash
# 1. 检查登录日志
last -n 50
lastlog
grep "Failed password" /var/log/auth.log

# 2. 检查系统调用
auditctl -l
ausearch -m LOGIN -ts recent

# 3. 检查网络连接
netstat -an | grep ESTABLISHED
ss -tuln

# 4. 检查文件完整性
aide --check
find /etc -type f -mtime -1

# 5. 检查进程
ps aux --sort=-%mem | head -20
lsof -i
```

#### 应急响应
```bash
# 1. 立即隔离系统
# 断开网络连接或启用防火墙

# 2. 收集证据
./scripts/collect-forensics.sh

# 3. 更改所有密码
# 数据库密码
# API密钥
# SSL证书

# 4. 更新安全补丁
sudo apt update && sudo apt upgrade

# 5. 重启服务
docker-compose down
docker-compose up -d
```

### 2. 数据泄露

#### 检测方法
- 异常的数据导出活动
- 未授权的数据库访问
- 敏感文件被访问
- 大量数据传输

#### 响应流程
```bash
# 1. 立即停止数据访问
# 禁用可疑账户
# 关闭相关服务

# 2. 评估泄露范围
./scripts/assess-data-breach.sh

# 3. 通知相关方
# 内部安全团队
# 法律团队
# 受影响的用户

# 4. 修复漏洞
# 修复安全漏洞
# 更新访问控制
# 加强监控

# 5. 恢复服务
# 在安全评估完成后
```

## 区块链集成故障

### 1. 跨链桥连接失败

#### 诊断命令
```bash
# 检查RPC连接
curl -X POST -H "Content-Type: application/json" \
  --data '{"jsonrpc":"2.0","method":"net_version","params":[],"id":1}' \
  https://mainnet.infura.io/v3/YOUR_PROJECT_ID

# 检查网络状态
curl -X POST -H "Content-Type: application/json" \
  --data '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}' \
  https://mainnet.infura.io/v3/YOUR_PROJECT_ID

# 查看区块链日志
docker-compose logs -f bridge-service
```

#### 解决方案
```bash
# 1. 检查API密钥
# 验证Infura/Alchemy API密钥是否有效

# 2. 切换备用节点
# 配置多个RPC节点

# 3. 增加超时设置
# 调整请求超时时间

# 4. 实现重试机制
# 添加指数退避重试

# 5. 监控网络状态
# 实时监控区块链网络状态
```

### 2. 交易确认延迟

#### 诊断方法
```bash
# 检查交易状态
curl -X POST -H "Content-Type: application/json" \
  --data '{"jsonrpc":"2.0","method":"eth_getTransactionReceipt","params":["tx_hash"],"id":1}' \
  https://mainnet.infura.io/v3/YOUR_PROJECT_ID

# 检查Gas价格
curl -X POST -H "Content-Type: application/json" \
  --data '{"jsonrpc":"2.0","method":"eth_gasPrice","params":[],"id":1}' \
  https://mainnet.infura.io/v3/YOUR_PROJECT_ID

# 查看交易池
curl -X POST -H "Content-Type: application/json" \
  --data '{"jsonrpc":"2.0","method":"txpool_status","params":[],"id":1}' \
  https://mainnet.infura.io/v3/YOUR_PROJECT_ID
```

#### 解决方案
```bash
# 1. 调整Gas价格
# 根据网络拥堵情况调整

# 2. 使用快速RPC节点
# 选择延迟更低的节点

# 3. 实现交易加速
# 重新发送交易并增加Gas价格

# 4. 优化交易池管理
# 清理过期交易

# 5. 增加确认等待时间
# 等待更多确认后标记交易完成
```

## 支付处理故障

### 1. 支付状态异常

#### 诊断步骤
```bash
# 1. 检查支付记录
psql $DATABASE_URL -c "
SELECT id, transaction_id, status, amount, created_at 
FROM transactions 
WHERE created_at > now() - interval '1 hour'
ORDER BY created_at DESC 
LIMIT 10;
"

# 2. 检查区块链交易
curl -X POST -H "Content-Type: application/json" \
  --data '{"jsonrpc":"2.0","method":"eth_getTransactionByHash","params":["tx_hash"],"id":1}' \
  https://mainnet.infura.io/v3/YOUR_PROJECT_ID

# 3. 查看支付处理日志
docker-compose logs -f payment-processor
```

#### 解决方案
```bash
# 1. 手动更新支付状态
psql $DATABASE_URL -c "
UPDATE transactions 
SET status = 'completed', updated_at = now() 
WHERE transaction_id = 'tx_hash';
"

# 2. 重新处理交易
./scripts/reprocess-payment.sh tx_hash

# 3. 检查智能合约
# 验证合约状态和逻辑

# 4. 同步区块链状态
./scripts/sync-blockchain-status.sh

# 5. 通知用户
# 向用户发送状态更新通知
```

### 2. 手续费计算错误

#### 诊断方法
```bash
# 1. 检查手续费配置
cat config/gas-fees.json

# 2. 计算当前网络费用
curl -X POST -H "Content-Type: application/json" \
  --data '{"jsonrpc":"2.0","method":"eth_gasPrice","params":[],"id":1}' \
  https://mainnet.infura.io/v3/YOUR_PROJECT_ID

# 3. 检查历史交易费用
psql $DATABASE_URL -c "
SELECT AVG(gas_price::numeric) as avg_gas_price
FROM transactions 
WHERE created_at > now() - interval '24 hours';
"
```

#### 解决方案
```bash
# 1. 更新手续费配置
# 根据当前网络状况调整

# 2. 重新计算待处理交易
./scripts/recalculate-fees.sh

# 3. 补偿用户
# 对多收费用的用户进行退款

# 4. 优化算法
# 改进手续费预测算法

# 5. 增加监控
# 实时监控手续费计算准确性
```

## 监控告警故障

### 1. 告警未触发

#### 诊断步骤
```bash
# 1. 检查告警规则
curl -X GET "http://localhost:9090/api/v1/rules"

# 2. 检查Prometheus状态
curl -X GET "http://localhost:9090/api/v1/status/config"

# 3. 查看告警管理器状态
curl -X GET "http://localhost:9093/api/v1/status"

# 4. 检查指标数据
curl -X GET "http://localhost:9090/api/v1/query?query=up"
```

#### 解决方案
```bash
# 1. 重新加载告警规则
curl -X POST "http://localhost:9090/-/reload"

# 2. 重启Prometheus
docker-compose restart prometheus

# 3. 验证告警配置
# 检查alertmanager.yml语法

# 4. 测试告警
curl -X POST "http://localhost:9093/api/v1/alerts" \
  -H "Content-Type: application/json" \
  -d '[{"labels":{"alertname":"TestAlert"}}]'

# 5. 检查通知渠道
# 验证邮件、Slack等配置
```

### 2. 告警风暴

#### 识别方法
- 短时间内收到大量告警
- 相同类型的告警重复触发
- 告警数量超过正常范围

#### 解决方案
```bash
# 1. 配置告警抑制
# 在alertmanager.yml中配置inhibition规则

# 2. 增加告警阈值
# 调整告警触发条件

# 3. 使用告警分组
# 将相关告警分组处理

# 4. 设置告警静默
# 临时静默已知告警

# 5. 优化告警规则
# 减少误报和重复告警
```

## 故障恢复流程

### 标准恢复流程
```bash
#!/bin/bash
# standard-recovery.sh

echo "开始标准故障恢复流程..."

# 1. 评估故障影响
./scripts/assess-impact.sh

# 2. 启动应急响应
./scripts/start-incident-response.sh

# 3. 收集诊断信息
./scripts/collect-diagnostics.sh

# 4. 实施临时修复
./scripts/apply-temporary-fix.sh

# 5. 验证服务恢复
./scripts/verify-recovery.sh

# 6. 清理和总结
./scripts/cleanup-and-summarize.sh

echo "故障恢复流程完成"
```

### 紧急恢复流程
```bash
#!/bin/bash
# emergency-recovery.sh

echo "启动紧急恢复流程..."

# 1. 立即停止所有服务
docker-compose down

# 2. 从最新备份恢复
./scripts/restore-from-backup.sh latest

# 3. 重新启动服务
docker-compose up -d

# 4. 验证核心功能
./scripts/verify-core-functions.sh

# 5. 通知相关方
./scripts/notify-stakeholders.sh

echo "紧急恢复完成"
```

## 预防措施

### 1. 定期健康检查
```bash
#!/bin/bash
# daily-health-check.sh

# 检查服务状态
docker-compose ps | grep -v "Up" && echo "有服务异常"

# 检查磁盘空间
df -h | awk '$5 > 80 {print "磁盘使用率过高: " $0}'

# 检查内存使用
free | awk 'NR==2{printf "内存使用率: %.2f%\n", $3*100/$2}'

# 检查数据库连接
psql $DATABASE_URL -c "SELECT 1;" || echo "数据库连接异常"

# 检查SSL证书有效期
openssl x509 -in /etc/ssl/certs/your-domain.crt -noout -dates | grep notAfter
```

### 2. 性能基线监控
```bash
#!/bin/bash
# performance-baseline.sh

# 记录性能基线
{
  echo "=== $(date) ==="
  echo "CPU使用率: $(top -bn1 | grep "Cpu(s)" | awk '{print $2}' | awk -F'%' '{print $1}')"
  echo "内存使用率: $(free | grep Mem | awk '{printf "%.2f%%", $3/$2 * 100.0}')"
  echo "磁盘I/O: $(iostat -x 1 2 | tail -1 | awk '{print $10}')"
  echo "网络连接数: $(netstat -an | grep ESTABLISHED | wc -l)"
  echo "数据库连接数: $(psql $DATABASE_URL -t -c "SELECT count(*) FROM pg_stat_activity;")"
} >> /var/log/performance-baseline.log
```

### 3. 安全审计
```bash
#!/bin/bash
# security-audit.sh

# 检查失败的登录尝试
grep "Failed password" /var/log/auth.log | tail -20

# 检查文件完整性
aide --check

# 检查开放端口
nmap -sT localhost

# 检查SSL配置
sslscan your-domain.com

# 检查依赖漏洞
npm audit
```

## 应急响应

### 应急联系人
```
技术总监: +86-xxx-xxxx-xxxx
运维经理: +86-xxx-xxxx-xxxx
安全专家: +86-xxx-xxxx-xxxx
数据库管理员: +86-xxx-xxxx-xxxx
```

### 应急响应时间目标
- **P0 (严重)**: 15分钟内响应
- **P1 (高)**: 1小时内响应
- **P2 (中)**: 4小时内响应
- **P3 (低)**: 24小时内响应

### 应急恢复步骤
1. **立即响应** (0-15分钟)
   - 确认故障
   - 评估影响
   - 启动应急流程

2. **临时修复** (15-60分钟)
   - 实施临时解决方案
   - 恢复核心功能
   - 通知相关方

3. **根本修复** (1-4小时)
   - 分析根本原因
   - 实施永久修复
   - 验证修复效果

4. **事后总结** (24小时内)
   - 编写故障报告
   - 更新文档和流程
   - 制定预防措施

---

**文档版本**: 1.0  
**最后更新**: 2025-10-28 20:06:16  
**维护者**: X402 DevOps Team
