# 软件依赖安装文档

## 概述

本文档描述了生产环境所需的基础软件依赖的安装、配置和验证过程。所有软件版本均基于 2025-10-28 的最新稳定版本。

## 目录

- [系统要求](#系统要求)
- [软件依赖列表](#软件依赖列表)
- [安装脚本](#安装脚本)
- [验证安装](#验证安装)
- [版本检查工具](#版本检查工具)
- [故障排除](#故障排除)
- [维护和更新](#维护和更新)

## 系统要求

### 支持的操作系统

- Ubuntu 18.04 LTS 及以上版本
- Ubuntu 20.04 LTS (推荐)
- Ubuntu 22.04 LTS (推荐)
- Debian 9 及以上版本

### 硬件要求

- **CPU**: 2核心及以上
- **内存**: 4GB RAM 及以上
- **存储**: 20GB 可用空间及以上
- **网络**: 稳定的互联网连接

### 权限要求

- 具有 sudo 权限的用户账户
- 非 root 用户（推荐）

## 软件依赖列表

| 软件名称 | 最低版本 | 推荐版本 | 用途 |
|---------|---------|---------|------|
| Docker | 20.10+ | 24.0+ | 容器化平台 |
| Docker Compose | 2.0+ | 2.20+ | 容器编排工具 |
| Node.js | 18+ | 18.17+ | JavaScript 运行时 |
| Git | 2.0+ | 2.40+ | 版本控制系统 |
| OpenSSL | 1.1.0+ | 3.0+ | 加密库 |
| curl | 7.0+ | 7.81+ | HTTP 客户端工具 |
| jq | 1.5+ | 1.6+ | JSON 处理工具 |

### 软件依赖详细说明

#### Docker 20.10+
- **用途**: 容器化平台，用于应用打包和部署
- **关键特性**: 
  - 支持 BuildKit 构建优化
  - 改进的安全功能
  - 更好的资源管理
- **配置文件**: `/etc/docker/daemon.json`

#### Docker Compose 2.0+
- **用途**: 多容器应用编排和管理
- **关键特性**:
  - 支持 Compose V2 语法
  - 更好的性能
  - 增强的网络功能
- **安装方式**: 作为 Docker 插件安装

#### Node.js 18+
- **用途**: JavaScript 运行时，用于构建和运行前端应用
- **关键特性**:
  - 支持 ES2022 标准
  - 改进的性能
  - 长期支持版本 (LTS)
- **包管理器**: npm (随 Node.js 一起安装)

#### Git 2.0+
- **用途**: 分布式版本控制系统
- **关键特性**:
  - 支持大型项目
  - 改进的安全功能
  - 更好的性能

#### OpenSSL 1.1.0+
- **用途**: 加密库，用于 SSL/TLS 通信
- **关键特性**:
  - 支持现代加密算法
  - FIPS 合规性
  - 改进的安全功能

#### curl 7.0+
- **用途**: 命令行工具，用于 HTTP/HTTPS 请求
- **关键特性**:
  - 支持多种协议
  - 代理支持
  - SSL/TLS 支持

#### jq 1.5+
- **用途**: 命令行 JSON 处理工具
- **关键特性**:
  - 强大的 JSON 查询功能
  - 流式处理支持
  - 丰富的操作符

## 安装脚本

### 快速安装

使用提供的自动化安装脚本：

```bash
# 克隆项目或下载安装脚本
git clone <repository-url>
cd deployment/production

# 赋予执行权限
chmod +x install-dependencies.sh

# 运行安装脚本
./install-dependencies.sh
```

### 手动安装步骤

如果需要手动安装或自定义安装过程，请按照以下步骤操作：

#### 1. 更新系统包

```bash
sudo apt update
sudo apt upgrade -y
```

#### 2. 安装基础工具

```bash
sudo apt install -y \
    curl \
    wget \
    git \
    jq \
    software-properties-common \
    apt-transport-https \
    ca-certificates \
    gnupg \
    lsb-release
```

#### 3. 安装 Docker

```bash
# 移除旧版本
sudo apt remove -y docker docker-engine docker.io containerd runc

# 添加 Docker 官方 GPG 密钥
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /usr/share/keyrings/docker-archive-keyring.gpg

# 添加 Docker 官方软件源
echo "deb [arch=amd64 signed-by=/usr/share/keyrings/docker-archive-keyring.gpg] https://download.docker.com/linux/ubuntu $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

# 安装 Docker
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin

# 添加用户到 docker 组
sudo usermod -aG docker $USER

# 启动 Docker 服务
sudo systemctl start docker
sudo systemctl enable docker
```

#### 4. 安装 Docker Compose

```bash
# Docker Compose V2 作为 Docker 插件安装
# 如果需要独立版本：
COMPOSE_VERSION=$(curl -s https://api.github.com/repos/docker/compose/releases/latest | jq -r '.tag_name')
sudo curl -L "https://github.com/docker/compose/releases/download/${COMPOSE_VERSION}/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose
sudo ln -sf /usr/local/bin/docker-compose /usr/bin/docker-compose
```

#### 5. 安装 Node.js 18+

```bash
# 添加 NodeSource 仓库
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -

# 安装 Node.js
sudo apt install -y nodejs
```

#### 6. 验证安装

```bash
# 重新登录以使 Docker 组权限生效
newgrp docker

# 验证安装
docker --version
docker compose version
node --version
npm --version
git --version
openssl version
curl --version
jq --version
```

## 验证安装

### 自动验证

使用安装脚本中的验证功能：

```bash
./install-dependencies.sh
```

脚本会自动检查所有依赖的安装状态和版本。

### 手动验证

#### 检查 Docker

```bash
# 检查 Docker 版本
docker --version

# 检查 Docker 服务状态
sudo systemctl status docker

# 测试 Docker 运行
docker run hello-world
```

#### 检查 Docker Compose

```bash
# 检查 Docker Compose 版本
docker compose version

# 测试 Docker Compose
docker compose version --short
```

#### 检查 Node.js

```bash
# 检查 Node.js 版本
node --version

# 检查 npm 版本
npm --version

# 测试 Node.js
node -e "console.log('Node.js is working!')"
```

#### 检查其他工具

```bash
# 检查 Git
git --version

# 检查 OpenSSL
openssl version

# 检查 curl
curl --version

# 检查 jq
jq --version
```

## 版本检查工具

### 使用检查脚本

```bash
# 赋予执行权限
chmod +x check-dependencies.sh

# 运行完整检查
./check-dependencies.sh

# 生成检查报告
./check-dependencies.sh --report

# 检查特定组件
./check-dependencies.sh --docker
./check-dependencies.sh --node
./check-dependencies.sh --git
```

### 检查脚本功能

- **版本验证**: 检查所有软件版本是否满足最低要求
- **服务状态**: 验证 Docker 服务运行状态
- **权限检查**: 验证 Docker 权限配置
- **报告生成**: 生成详细的检查报告

### 检查报告示例

```
========================================
软件依赖版本检查报告
检查时间: 2025-10-28 18:44:48
========================================

[INFO] 检查Docker...
[SUCCESS] Docker 24.0.7 (>= 20.10.0) ✓

[INFO] 检查Docker Compose...
[SUCCESS] Docker Compose 2.20.3 (>= 2.0.0) ✓

[INFO] 检查Node.js...
[SUCCESS] Node.js 18.17.0 (>= 18.0.0) ✓
npm版本: 9.6.7

[INFO] 检查Git...
[SUCCESS] Git 2.40.0 (>= 2.0.0) ✓

[INFO] 检查OpenSSL...
[SUCCESS] OpenSSL 3.0.2 (>= 1.1.0) ✓

[INFO] 检查curl...
[SUCCESS] curl 7.81.0 (>= 7.0.0) ✓

[INFO] 检查jq...
[SUCCESS] jq 1.6 (>= 1.5) ✓

[INFO] 检查Docker服务状态...
[SUCCESS] Docker服务运行中 ✓

[INFO] 检查Docker权限...
[SUCCESS] Docker权限正常 ✓

========================================
检查结果汇总
通过: 9/9
========================================
✓ 所有依赖检查通过！
```

## 故障排除

### 常见问题

#### 1. Docker 权限问题

**问题**: `Got permission denied while trying to connect to the Docker daemon socket`

**解决方案**:
```bash
# 将用户添加到 docker 组
sudo usermod -aG docker $USER

# 重新登录或运行
newgrp docker

# 或者使用 sudo 运行 Docker 命令
sudo docker <command>
```

#### 2. Docker 服务未启动

**问题**: Docker 服务未运行

**解决方案**:
```bash
# 启动 Docker 服务
sudo systemctl start docker

# 设置开机自启
sudo systemctl enable docker

# 检查服务状态
sudo systemctl status docker
```

#### 3. Node.js 版本过低

**问题**: Node.js 版本不满足要求

**解决方案**:
```bash
# 使用 NodeSource 仓库安装最新版本
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# 或者使用 nvm 管理多个 Node.js 版本
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
source ~/.bashrc
nvm install 18
nvm use 18
```

#### 4. Docker Compose 版本问题

**问题**: Docker Compose 版本过低或无法找到

**解决方案**:
```bash
# 重新安装 Docker Compose
sudo apt remove docker-compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# 或者使用 Docker 插件形式
sudo apt install docker-compose-plugin
```

#### 5. 网络连接问题

**问题**: 安装过程中网络超时或连接失败

**解决方案**:
```bash
# 检查网络连接
ping google.com

# 更换软件源（针对中国用户）
sudo sed -i 's/archive.ubuntu.com/mirrors.aliyun.com/g' /etc/apt/sources.list
sudo apt update

# 使用代理（如果需要）
export http_proxy=http://proxy:port
export https_proxy=http://proxy:port
```

### 日志和调试

#### 查看 Docker 日志

```bash
# 查看 Docker 服务日志
sudo journalctl -u docker.service

# 查看 Docker 容器日志
docker logs <container-name>
```

#### 查看系统日志

```bash
# 查看系统日志
sudo tail -f /var/log/syslog

# 查看认证日志
sudo tail -f /var/log/auth.log
```

## 维护和更新

### 定期更新

建议定期更新软件依赖以获得最新的安全补丁和功能：

```bash
# 更新系统包
sudo apt update && sudo apt upgrade -y

# 更新 Docker
sudo apt update
sudo apt install docker-ce docker-ce-cli containerd.io

# 更新 Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# 更新其他工具
sudo apt install -y git curl jq
```

### 版本锁定

为了避免意外更新导致的兼容性问题，可以锁定特定版本：

```bash
# 锁定 Docker 版本
sudo apt-mark hold docker-ce

# 解锁版本
sudo apt-mark unhold docker-ce
```

### 备份配置

定期备份重要的配置文件：

```bash
# 备份 Docker 配置
sudo cp /etc/docker/daemon.json /etc/docker/daemon.json.backup

# 备份 Git 配置
cp ~/.gitconfig ~/.gitconfig.backup

# 备份 npm 配置
cp ~/.npmrc ~/.npmrc.backup
```

### 监控和健康检查

定期运行健康检查：

```bash
# 运行依赖检查
./check-dependencies.sh --report

# 检查 Docker 资源使用
docker system df

# 清理 Docker 资源
docker system prune -a
```

## 安全考虑

### 1. 定期安全更新

- 启用自动安全更新
- 订阅安全公告
- 定期运行安全扫描

### 2. 最小权限原则

- 使用非 root 用户运行应用
- 限制 Docker 容器权限
- 配置防火墙规则

### 3. 证书管理

- 定期更新 SSL 证书
- 使用强加密算法
- 监控证书过期时间

### 4. 访问控制

- 配置 SSH 密钥认证
- 实施多因素认证
- 定期审查用户权限

## 性能优化

### Docker 优化

```json
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  },
  "storage-driver": "overlay2",
  "live-restore": true
}
```

### Node.js 优化

```bash
# 设置 Node.js 环境变量
export NODE_ENV=production
export NODE_OPTIONS="--max-old-space-size=4096"
```

## 支持和联系

如果在安装或使用过程中遇到问题，请：

1. 查看本文档的故障排除部分
2. 运行版本检查工具获取详细信息
3. 查看相关软件的官方文档
4. 联系技术支持团队

## 变更日志

| 日期 | 版本 | 变更内容 |
|------|------|----------|
| 2025-10-28 | 1.0.0 | 初始版本，支持 Docker 20.10+、Docker Compose 2.0+、Node.js 18+ |

---

**注意**: 本文档基于 2025-10-28 的软件版本和配置要求。软件版本可能会更新，请定期检查最新版本要求。