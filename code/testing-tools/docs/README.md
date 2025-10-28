# X402支付系统测试和调试工具套件

本项目提供了一套完整的X402支付系统测试和调试工具，包括本地开发服务器、API测试工具、区块链模拟器、性能测试工具、调试助手和自动化测试套件。

## 📋 目录结构

```
code/testing-tools/
├── local-dev-server/          # 本地开发服务器
│   ├── server.js             # 主服务器文件
│   ├── package.json          # 依赖配置
│   ├── test.js               # 测试脚本
│   └── .env.example          # 环境变量示例
├── api-testing/              # API测试工具
│   ├── postman-collection.json  # Postman测试集合
│   ├── insomnia-workspace.json  # Insomnia工作区
│   └── README.md             # 使用说明
├── blockchain-simulator/     # 区块链网络模拟器
│   ├── blockchain-simulator.js  # 区块链模拟器
│   ├── package.json          # 依赖配置
│   └── blockchain-simulator.test.js  # 测试文件
├── performance-tools/        # 性能测试工具
│   ├── performance-tester.js # 性能测试主文件
│   ├── load-test.js          # 负载测试
│   └── package.json          # 依赖配置
├── debugging-tools/          # 调试助手
│   ├── debug-assistant.js    # 调试助手主文件
│   ├── transaction-tracer.js # 交易跟踪器
│   └── package.json          # 依赖配置
├── automated-testing/        # 自动化测试套件
│   ├── test-runner.js        # 测试运行器
│   ├── package.json          # 依赖配置
│   └── jest.config.js        # Jest配置
├── docker/                   # Docker配置
│   ├── docker-compose.yml    # Docker Compose配置
│   └── Dockerfile            # 各组件Dockerfile
├── scripts/                  # 部署和启动脚本
│   ├── deploy.sh             # 部署脚本
│   └── quick-start.sh        # 快速启动脚本
└── docs/                     # 文档
    └── README.md             # 本文档
```

## 🚀 快速开始

### 方法1: 使用快速启动脚本（推荐）

```bash
# 克隆项目后进入目录
cd code/testing-tools/scripts

# 赋予执行权限
chmod +x quick-start.sh

# 启动开发环境
./quick-start.sh

# 运行API测试
./quick-start.sh test

# 运行性能测试
./quick-start.sh performance

# 启动调试工具
./quick-start.sh debug

# 停止所有服务
./quick-start.sh stop
```

### 方法2: 使用Docker部署

```bash
# 进入docker目录
cd code/testing-tools/docker

# 赋予部署脚本执行权限
chmod +x ../scripts/deploy.sh

# 安装和构建所有组件
../scripts/deploy.sh install

# 启动所有服务
../scripts/deploy.sh start

# 查看服务状态
../scripts/deploy.sh status

# 运行自动化测试
../scripts/deploy.sh test

# 运行性能测试
../scripts/deploy.sh performance

# 停止所有服务
../scripts/deploy.sh stop
```

### 方法3: 手动启动

```bash
# 1. 启动本地开发服务器
cd local-dev-server
npm install
npm start
# 服务器运行在 http://localhost:3001

# 2. 启动区块链模拟器（新终端）
cd blockchain-simulator
npm install
npm start
# 模拟器运行在 http://localhost:3002

# 3. 运行性能测试（新终端）
cd performance-tools
npm install
node performance-tester.js

# 4. 启动调试工具（新终端）
cd debugging-tools
npm install
node debug-assistant.js interactive
```

## 🛠️ 工具详解

### 1. 本地开发服务器

模拟X402支付系统的完整API，包括：
- 钱包管理（创建、查询、余额）
- 交易处理（创建、确认、区块打包）
- X402支付流程（支付创建、状态查询）
- WebSocket实时通信
- 区块链数据模拟

**主要端点：**
- `GET /api/health` - 健康检查
- `GET /api/wallets` - 获取钱包列表
- `POST /api/wallets` - 创建新钱包
- `GET /api/transactions` - 获取交易列表
- `POST /api/transactions` - 创建交易
- `POST /api/x402/pay` - 创建X402支付
- `GET /api/blockchain` - 获取区块链信息

### 2. API测试工具

提供完整的API测试解决方案：

**Postman集合：**
- 预配置的测试用例
- 自动验证响应格式
- 环境变量管理
- 测试报告生成

**Insomnia工作区：**
- 直观的API调试界面
- 实时请求监控
- 多种认证方式支持
- 团队协作功能

**使用说明：**
1. 导入 `postman-collection.json` 到Postman
2. 导入 `insomnia-workspace.json` 到Insomnia
3. 配置环境变量（baseUrl: http://localhost:3001）
4. 运行测试集合

### 3. 区块链网络模拟器

完整的区块链网络模拟，包括：
- 区块创建和挖矿
- 交易池管理
- 数字签名验证
- 共识算法模拟
- 网络节点管理

**主要功能：**
- 创世区块创建
- 交易验证和打包
- 工作量证明（PoW）
- 钱包余额管理
- 区块链完整性验证

### 4. 性能测试工具

全面的性能测试解决方案：

**负载测试：**
- 并发请求测试
- 响应时间统计
- 吞吐量测量
- 错误率监控

**压力测试：**
- 逐步增加并发数
- 性能瓶颈识别
- 系统极限测试
- 稳定性评估

**持久性测试：**
- 长时间运行测试
- 内存泄漏检测
- 资源使用监控
- 性能趋势分析

**使用示例：**
```bash
# 运行负载测试
node performance-tester.js

# 运行自定义负载测试
node load-test.js

# 运行梯度负载测试
node load-test.js --gradient
```

### 5. 调试助手

实时调试和监控工具：

**调试助手功能：**
- WebSocket实时监控
- 交易状态跟踪
- 性能指标收集
- 错误日志分析
- 交互式调试模式

**交易跟踪器功能：**
- 交易生命周期跟踪
- 依赖关系分析
- 交易流可视化
- 实时状态更新

**使用示例：**
```bash
# 交互式调试模式
node debug-assistant.js interactive

# 监控特定交易
node debug-assistant.js monitor <transaction_id>

# 跟踪交易
node transaction-tracer.js track <transaction_id>

# 跟踪交易流
node transaction-tracer.js flow <transaction_id> 3
```

### 6. 自动化测试套件

完整的自动化测试框架：

**测试类型：**
- 单元测试：测试单个组件和函数
- 集成测试：测试组件间的交互
- 端到端测试：测试完整的用户流程

**测试运行器功能：**
- 多种测试模式（CI、监视、覆盖率）
- 测试报告生成
- 并行测试执行
- 持续集成支持

**使用示例：**
```bash
# 运行所有测试
npm run test:all

# 运行单元测试
npm run test:unit

# 运行集成测试
npm run test:integration

# 运行端到端测试
npm run test:e2e

# 生成覆盖率报告
npm run test:coverage

# CI模式测试
npm run test:ci
```

## 🐳 Docker部署

### 环境要求

- Docker 20.10+
- Docker Compose 2.0+
- 至少4GB可用内存
- 至少10GB可用磁盘空间

### Docker服务

| 服务 | 端口 | 描述 |
|------|------|------|
| x402-dev-server | 3001 | 本地开发服务器 |
| x402-blockchain-sim | 3002 | 区块链模拟器 |
| redis | 6379 | Redis缓存 |
| postgres | 5432 | PostgreSQL数据库 |
| nginx | 80, 443 | 反向代理 |
| prometheus | 9090 | 监控指标收集 |
| grafana | 3000 | 监控面板 |

### Docker Compose Profiles

- `testing`: 启用自动化测试服务
- `performance`: 启用性能测试服务
- `debugging`: 启用调试工具服务
- `monitoring`: 启用监控服务
- `production`: 启用生产环境配置

### 使用示例

```bash
# 启动开发环境
docker-compose up -d

# 启动测试环境
docker-compose --profile testing up -d

# 启动监控环境
docker-compose --profile monitoring up -d

# 查看服务状态
docker-compose ps

# 查看服务日志
docker-compose logs -f x402-dev-server

# 停止所有服务
docker-compose down

# 清理所有资源
docker-compose down --volumes --remove-orphans
```

## 📊 监控和日志

### Grafana监控面板

访问 http://localhost:3000 查看监控面板：
- 默认用户名: admin
- 默认密码: admin

监控指标包括：
- API响应时间
- 交易处理速度
- 内存和CPU使用率
- 错误率统计
- 并发连接数

### 日志管理

日志文件位置：
- 应用日志: `logs/`
- 测试结果: `test-results/`
- 性能测试结果: `performance-results/`
- 调试日志: `debug-logs/`

### Prometheus指标

访问 http://localhost:9090 查看指标收集：
- HTTP请求指标
- 交易处理指标
- 区块链同步指标
- 系统资源指标

## 🧪 测试指南

### API测试

1. **使用Postman：**
   - 导入 `api-testing/postman-collection.json`
   - 配置环境变量
   - 运行测试集合

2. **使用Insomnia：**
   - 导入 `api-testing/insomnia-workspace.json`
   - 配置认证信息
   - 手动测试API端点

### 性能测试

1. **基础性能测试：**
   ```bash
   cd performance-tools
   node performance-tester.js
   ```

2. **自定义负载测试：**
   ```bash
   node load-test.js
   ```

3. **压力测试：**
   ```bash
   node load-test.js --stress
   ```

### 调试测试

1. **实时调试：**
   ```bash
   cd debugging-tools
   node debug-assistant.js interactive
   ```

2. **交易跟踪：**
   ```bash
   node transaction-tracer.js track <transaction_id>
   ```

3. **性能监控：**
   ```bash
   node debug-assistant.js stats
   ```

### 自动化测试

1. **运行所有测试：**
   ```bash
   cd automated-testing
   npm run test:all
   ```

2. **监视模式：**
   ```bash
   npm run test:watch
   ```

3. **覆盖率测试：**
   ```bash
   npm run test:coverage
   ```

## 🔧 配置说明

### 环境变量

主要环境变量配置：

```bash
# 服务器配置
PORT=3001
NODE_ENV=development

# 数据库配置
DB_HOST=localhost
DB_PORT=5432
DB_NAME=x402_test
DB_USER=test_user
DB_PASSWORD=test_password

# Redis配置
REDIS_HOST=localhost
REDIS_PORT=6379

# 日志配置
LOG_LEVEL=debug

# 测试配置
TEST_TIMEOUT=30000
MOCK_DELAY=1000
```

### 配置文件

- `jest.config.js` - Jest测试配置
- `docker-compose.yml` - Docker服务配置
- `nginx.conf` - Nginx反向代理配置
- `prometheus.yml` - Prometheus指标配置

## 🚨 故障排除

### 常见问题

1. **端口占用：**
   ```bash
   # 查看端口占用
   lsof -i :3001
   
   # 杀死占用进程
   kill -9 <PID>
   ```

2. **依赖安装失败：**
   ```bash
   # 清理npm缓存
   npm cache clean --force
   
   # 删除node_modules重新安装
   rm -rf node_modules package-lock.json
   npm install
   ```

3. **Docker构建失败：**
   ```bash
   # 清理Docker资源
   docker system prune -a
   
   # 重新构建镜像
   docker-compose build --no-cache
   ```

4. **测试失败：**
   ```bash
   # 检查服务是否运行
   curl http://localhost:3001/api/health
   
   # 查看详细错误日志
   npm run test:verbose
   ```

### 日志分析

```bash
# 查看应用日志
tail -f logs/debug.log

# 查看错误日志
tail -f logs/error.log

# 搜索特定错误
grep "ERROR" logs/debug.log
```

### 性能问题诊断

1. **检查系统资源：**
   ```bash
   # 查看CPU和内存使用
   top
   
   # 查看磁盘使用
   df -h
   ```

2. **网络诊断：**
   ```bash
   # 测试网络连接
   curl -v http://localhost:3001/api/health
   
   # 检查端口连通性
   telnet localhost 3001
   ```

## 🤝 贡献指南

### 开发环境设置

1. Fork项目
2. 创建功能分支
3. 提交代码更改
4. 创建Pull Request

### 代码规范

- 使用ESLint进行代码检查
- 遵循Prettier代码格式化
- 编写单元测试
- 更新相关文档

### 测试要求

- 所有新功能必须包含测试
- 测试覆盖率不低于80%
- 通过所有自动化测试
- 性能测试无明显退化

## 📝 更新日志

### v1.0.0 (2024-10-28)
- 初始版本发布
- 完整的测试工具套件
- Docker部署支持
- 监控和日志系统
- 自动化测试框架

## 📄 许可证

本项目采用MIT许可证。详见LICENSE文件。

## 📞 支持

如有问题或建议，请：

1. 查看本文档的故障排除部分
2. 搜索已有的GitHub Issues
3. 创建新的Issue描述问题
4. 联系开发团队

## 🙏 致谢

感谢所有为X402支付系统测试工具套件做出贡献的开发者！