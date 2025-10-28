#!/bin/bash

# 基础软件依赖安装脚本
# 支持 Ubuntu/Debian 系统
# 版本要求: Docker 20.10+, Docker Compose 2.0+, Node.js 18+, Git, OpenSSL, curl, jq

set -e

# 颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 日志函数
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 检查是否为root用户
check_root() {
    if [[ $EUID -eq 0 ]]; then
        log_warning "检测到以root用户运行，建议使用sudo权限运行"
    fi
}

# 更新系统包
update_system() {
    log_info "更新系统包列表..."
    sudo apt update
    sudo apt upgrade -y
    log_success "系统包更新完成"
}

# 安装基础工具
install_basic_tools() {
    log_info "安装基础工具..."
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
    log_success "基础工具安装完成"
}

# 安装Docker
install_docker() {
    log_info "安装Docker..."
    
    # 检查Docker是否已安装
    if command -v docker &> /dev/null; then
        DOCKER_VERSION=$(docker --version | grep -oP '\d+\.\d+\.\d+' | head -1)
        log_warning "Docker已安装，版本: $DOCKER_VERSION"
        
        # 检查版本是否满足要求
        if [[ $(echo "$DOCKER_VERSION >= 20.10" | bc -l) -eq 1 ]]; then
            log_success "Docker版本满足要求"
            return 0
        else
            log_warning "Docker版本过低，将进行升级"
        fi
    fi
    
    # 移除旧版本Docker
    sudo apt remove -y docker docker-engine docker.io containerd runc 2>/dev/null || true
    
    # 添加Docker官方GPG密钥
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /usr/share/keyrings/docker-archive-keyring.gpg
    
    # 添加Docker官方软件源
    echo "deb [arch=amd64 signed-by=/usr/share/keyrings/docker-archive-keyring.gpg] https://download.docker.com/linux/ubuntu $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
    
    # 更新包列表
    sudo apt update
    
    # 安装Docker
    sudo apt install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
    
    # 添加当前用户到docker组
    sudo usermod -aG docker $USER
    
    # 启动Docker服务
    sudo systemctl start docker
    sudo systemctl enable docker
    
    log_success "Docker安装完成"
}

# 安装Docker Compose
install_docker_compose() {
    log_info "安装Docker Compose..."
    
    # 检查Docker Compose是否已安装
    if command -v docker compose &> /dev/null; then
        COMPOSE_VERSION=$(docker compose version --short)
        log_warning "Docker Compose已安装，版本: $COMPOSE_VERSION"
        
        # 检查版本是否满足要求
        if [[ $(echo "$COMPOSE_VERSION >= 2.0" | bc -l) -eq 1 ]]; then
            log_success "Docker Compose版本满足要求"
            return 0
        else
            log_warning "Docker Compose版本过低，将进行升级"
        fi
    fi
    
    # 获取最新版本
    COMPOSE_VERSION=$(curl -s https://api.github.com/repos/docker/compose/releases/latest | jq -r '.tag_name')
    sudo curl -L "https://github.com/docker/compose/releases/download/${COMPOSE_VERSION}/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
    
    # 添加执行权限
    sudo chmod +x /usr/local/bin/docker-compose
    
    # 创建符号链接
    sudo ln -sf /usr/local/bin/docker-compose /usr/bin/docker-compose
    
    log_success "Docker Compose安装完成，版本: $COMPOSE_VERSION"
}

# 安装Node.js 18+
install_nodejs() {
    log_info "安装Node.js..."
    
    # 检查Node.js是否已安装
    if command -v node &> /dev/null; then
        NODE_VERSION=$(node --version | sed 's/v//')
        log_warning "Node.js已安装，版本: $NODE_VERSION"
        
        # 检查版本是否满足要求
        if [[ $(echo "$NODE_VERSION >= 18.0.0" | bc -l) -eq 1 ]]; then
            log_success "Node.js版本满足要求"
            return 0
        else
            log_warning "Node.js版本过低，将进行升级"
        fi
    fi
    
    # 添加NodeSource仓库
    curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
    
    # 安装Node.js
    sudo apt install -y nodejs
    
    # 验证安装
    NODE_VERSION=$(node --version)
    NPM_VERSION=$(npm --version)
    log_success "Node.js安装完成，版本: $NODE_VERSION，npm版本: $NPM_VERSION"
}

# 安装OpenSSL
install_openssl() {
    log_info "检查OpenSSL..."
    
    if command -v openssl &> /dev/null; then
        OPENSSL_VERSION=$(openssl version | awk '{print $2}')
        log_success "OpenSSL已安装，版本: $OPENSSL_VERSION"
    else
        log_info "安装OpenSSL..."
        sudo apt install -y openssl
        OPENSSL_VERSION=$(openssl version | awk '{print $2}')
        log_success "OpenSSL安装完成，版本: $OPENSSL_VERSION"
    fi
}

# 验证安装
verify_installation() {
    log_info "验证软件依赖安装..."
    
    # 检查Docker
    if command -v docker &> /dev/null; then
        DOCKER_VERSION=$(docker --version)
        log_success "Docker: $DOCKER_VERSION"
    else
        log_error "Docker未安装"
    fi
    
    # 检查Docker Compose
    if command -v docker compose &> /dev/null; then
        COMPOSE_VERSION=$(docker compose version)
        log_success "Docker Compose: $COMPOSE_VERSION"
    else
        log_error "Docker Compose未安装"
    fi
    
    # 检查Node.js
    if command -v node &> /dev/null; then
        NODE_VERSION=$(node --version)
        NPM_VERSION=$(npm --version)
        log_success "Node.js: $NODE_VERSION, npm: $NPM_VERSION"
    else
        log_error "Node.js未安装"
    fi
    
    # 检查Git
    if command -v git &> /dev/null; then
        GIT_VERSION=$(git --version)
        log_success "Git: $GIT_VERSION"
    else
        log_error "Git未安装"
    fi
    
    # 检查OpenSSL
    if command -v openssl &> /dev/null; then
        OPENSSL_VERSION=$(openssl version)
        log_success "OpenSSL: $OPENSSL_VERSION"
    else
        log_error "OpenSSL未安装"
    fi
    
    # 检查curl
    if command -v curl &> /dev/null; then
        CURL_VERSION=$(curl --version | head -n1)
        log_success "curl: $CURL_VERSION"
    else
        log_error "curl未安装"
    fi
    
    # 检查jq
    if command -v jq &> /dev/null; then
        JQ_VERSION=$(jq --version)
        log_success "jq: $JQ_VERSION"
    else
        log_error "jq未安装"
    fi
}

# 主函数
main() {
    log_info "开始安装基础软件依赖..."
    
    # 检查系统
    if ! command -v apt &> /dev/null; then
        log_error "此脚本仅支持Ubuntu/Debian系统"
        exit 1
    fi
    
    check_root
    update_system
    install_basic_tools
    install_docker
    install_docker_compose
    install_nodejs
    install_openssl
    
    log_info "请重新登录以使Docker组权限生效"
    log_info "运行 'newgrp docker' 或重新启动终端"
    
    verify_installation
    
    log_success "基础软件依赖安装完成！"
}

# 执行主函数
main "$@"