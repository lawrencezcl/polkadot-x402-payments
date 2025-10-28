# 生产环境安全组规则配置
# 配置时间: 2025-10-28 18:44:48
# 版本: 1.0

# ==============================================
# AWS安全组规则配置
# ==============================================

# 基础安全组 - 适用于Web服务器
resource "aws_security_group" "web_server" {
  name_prefix = "prod-web-server-"
  description = "生产环境Web服务器安全组"
  vpc_id      = var.vpc_id

  # 入站规则
  ingress {
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
    description = "HTTP访问"
  }

  ingress {
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
    description = "HTTPS访问"
  }

  ingress {
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = var.admin_ip_blocks
    description = "SSH管理访问"
  }

  # 出站规则
  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
    description = "允许所有出站流量"
  }

  tags = {
    Name        = "prod-web-server"
    Environment = "production"
    Component   = "web"
  }
}

# Traefik代理安全组
resource "aws_security_group" "traefik_proxy" {
  name_prefix = "prod-traefik-"
  description = "生产环境Traefik代理安全组"
  vpc_id      = var.vpc_id

  # 入站规则
  ingress {
    from_port   = 8080
    to_port     = 8080
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
    description = "Traefik管理界面"
  }

  ingress {
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
    description = "HTTP流量转发"
  }

  ingress {
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
    description = "HTTPS流量转发"
  }

  # 出站规则
  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
    description = "允许所有出站流量"
  }

  tags = {
    Name        = "prod-traefik-proxy"
    Environment = "production"
    Component   = "proxy"
  }
}

# 监控服务安全组
resource "aws_security_group" "monitoring" {
  name_prefix = "prod-monitoring-"
  description = "生产环境监控服务安全组"
  vpc_id      = var.vpc_id

  # 入站规则
  ingress {
    from_port   = 3000
    to_port     = 3000
    protocol    = "tcp"
    cidr_blocks = var.monitoring_ip_blocks
    description = "Grafana监控面板"
  }

  ingress {
    from_port   = 9090
    to_port     = 9090
    protocol    = "tcp"
    cidr_blocks = var.monitoring_ip_blocks
    description = "Prometheus监控"
  }

  ingress {
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = var.admin_ip_blocks
    description = "SSH管理访问"
  }

  # 出站规则
  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
    description = "允许所有出站流量"
  }

  tags = {
    Name        = "prod-monitoring"
    Environment = "production"
    Component   = "monitoring"
  }
}

# 数据库安全组
resource "aws_security_group" "database" {
  name_prefix = "prod-database-"
  description = "生产环境数据库安全组"
  vpc_id      = var.vpc_id

  # 入站规则
  ingress {
    from_port   = 5432
    to_port     = 5432
    protocol    = "tcp"
    security_groups = [aws_security_group.web_server.id]
    description = "PostgreSQL数据库连接"
  }

  ingress {
    from_port   = 3306
    to_port     = 3306
    protocol    = "tcp"
    security_groups = [aws_security_group.web_server.id]
    description = "MySQL数据库连接"
  }

  ingress {
    from_port   = 6379
    to_port     = 6379
    protocol    = "tcp"
    security_groups = [aws_security_group.web_server.id]
    description = "Redis缓存连接"
  }

  # 出站规则
  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
    description = "允许所有出站流量"
  }

  tags = {
    Name        = "prod-database"
    Environment = "production"
    Component   = "database"
  }
}

# ==============================================
# 云服务商安全组规则配置
# ==============================================

# 阿里云安全组规则
# ECS安全组配置示例

# 基础Web服务安全组
resource "alicloud_security_group" "web_sg" {
  name_regex = "prod-web-sg"
  description = "生产环境Web服务安全组"
  vpc_id = var.vpc_id
}

# HTTP访问规则
resource "alicloud_security_group_rule" "http_ingress" {
  type              = "ingress"
  ip_protocol       = "tcp"
  port_range        = "80/80"
  security_group_id = alicloud_security_group.web_sg.id
  cidr_ip           = "0.0.0.0/0"
  description       = "HTTP访问"
}

# HTTPS访问规则
resource "alicloud_security_group_rule" "https_ingress" {
  type              = "ingress"
  ip_protocol       = "tcp"
  port_range        = "443/443"
  security_group_id = alicloud_security_group.web_sg.id
  cidr_ip           = "0.0.0.0/0"
  description       = "HTTPS访问"
}

# SSH管理访问规则
resource "alicloud_security_group_rule" "ssh_ingress" {
  type              = "ingress"
  ip_protocol       = "tcp"
  port_range        = "22/22"
  security_group_id = alicloud_security_group.web_sg.id
  cidr_ip           = var.admin_ip_blocks
  description       = "SSH管理访问"
}

# Traefik管理界面规则
resource "alicloud_security_group_rule" "traefik_ingress" {
  type              = "ingress"
  ip_protocol       = "tcp"
  port_range        = "8080/8080"
  security_group_id = alicloud_security_group.web_sg.id
  cidr_ip           = "0.0.0.0/0"
  description       = "Traefik管理界面"
}

# Grafana监控规则
resource "alicloud_security_group_rule" "grafana_ingress" {
  type              = "ingress"
  ip_protocol       = "tcp"
  port_range        = "3000/3000"
  security_group_id = alicloud_security_group.web_sg.id
  cidr_ip           = var.monitoring_ip_blocks
  description       = "Grafana监控面板"
}

# Prometheus监控规则
resource "alicloud_security_group_rule" "prometheus_ingress" {
  type              = "ingress"
  ip_protocol       = "tcp"
  port_range        = "9090/9090"
  security_group_id = alicloud_security_group.web_sg.id
  cidr_ip           = var.monitoring_ip_blocks
  description       = "Prometheus监控"
}

# ==============================================
# 腾讯云安全组规则配置
# ==============================================

# 腾讯云CVM安全组配置示例

# Web服务安全组
resource "tencentcloud_security_group" "web_sg" {
  name        = "prod-web-security-group"
  description = "生产环境Web服务安全组"
  project_id  = 0
}

# HTTP访问规则
resource "tencentcloud_security_group_lite_rule" "http_rule" {
  security_group_id = tencentcloud_security_group.web_sg.id
  protocol          = "TCP"
  port              = "80"
  cidr_ip           = "0.0.0.0/0"
  action            = "ACCEPT"
  description       = "HTTP访问"
}

# HTTPS访问规则
resource "tencentcloud_security_group_lite_rule" "https_rule" {
  security_group_id = tencentcloud_security_group.web_sg.id
  protocol          = "TCP"
  port              = "443"
  cidr_ip           = "0.0.0.0/0"
  action            = "ACCEPT"
  description       = "HTTPS访问"
}

# SSH管理访问规则
resource "tencentcloud_security_group_lite_rule" "ssh_rule" {
  security_group_id = tencentcloud_security_group.web_sg.id
  protocol          = "TCP"
  port              = "22"
  cidr_ip           = var.admin_ip_blocks
  action            = "ACCEPT"
  description       = "SSH管理访问"
}

# Traefik管理界面规则
resource "tencentcloud_security_group_lite_rule" "traefik_rule" {
  security_group_id = tencentcloud_security_group.web_sg.id
  protocol          = "TCP"
  port              = "8080"
  cidr_ip           = "0.0.0.0/0"
  action            = "ACCEPT"
  description       = "Traefik管理界面"
}

# Grafana监控规则
resource "tencentcloud_security_group_lite_rule" "grafana_rule" {
  security_group_id = tencentcloud_security_group.web_sg.id
  protocol          = "TCP"
  port              = "3000"
  cidr_ip           = var.monitoring_ip_blocks
  action            = "ACCEPT"
  description       = "Grafana监控面板"
}

# Prometheus监控规则
resource "tencentcloud_security_group_lite_rule" "prometheus_rule" {
  security_group_id = tencentcloud_security_group.web_sg.id
  protocol          = "TCP"
  port              = "9090"
  cidr_ip           = var.monitoring_ip_blocks
  action            = "ACCEPT"
  description       = "Prometheus监控"
}

# ==============================================
# 华为云安全组规则配置
# ==============================================

# 华为云ECS安全组配置示例

# Web服务安全组
resource "huaweicloud_networking_secgroup" "web_sg" {
  name        = "prod-web-security-group"
  description = "生产环境Web服务安全组"
}

# HTTP访问规则
resource "huaweicloud_networking_secgroup_rule" "http_rule" {
  security_group_id = huaweicloud_networking_secgroup.web_sg.id
  direction         = "ingress"
  ethertype         = "IPv4"
  protocol          = "tcp"
  port_range_min    = 80
  port_range_max    = 80
  remote_ip_prefix  = "0.0.0.0/0"
}

# HTTPS访问规则
resource "huaweicloud_networking_secgroup_rule" "https_rule" {
  security_group_id = huaweicloud_networking_secgroup.web_sg.id
  direction         = "ingress"
  ethertype         = "IPv4"
  protocol          = "tcp"
  port_range_min    = 443
  port_range_max    = 443
  remote_ip_prefix  = "0.0.0.0/0"
}

# SSH管理访问规则
resource "huaweicloud_networking_secgroup_rule" "ssh_rule" {
  security_group_id = huaweicloud_networking_secgroup.web_sg.id
  direction         = "ingress"
  ethertype         = "IPv4"
  protocol          = "tcp"
  port_range_min    = 22
  port_range_max    = 22
  remote_ip_prefix  = var.admin_ip_blocks
}

# Traefik管理界面规则
resource "huaweicloud_networking_secgroup_rule" "traefik_rule" {
  security_group_id = huaweicloud_networking_secgroup.web_sg.id
  direction         = "ingress"
  ethertype         = "IPv4"
  protocol          = "tcp"
  port_range_min    = 8080
  port_range_max    = 8080
  remote_ip_prefix  = "0.0.0.0/0"
}

# Grafana监控规则
resource "huaweicloud_networking_secgroup_rule" "grafana_rule" {
  security_group_id = huaweicloud_networking_secgroup.web_sg.id
  direction         = "ingress"
  ethertype         = "IPv4"
  protocol          = "tcp"
  port_range_min    = 3000
  port_range_max    = 3000
  remote_ip_prefix  = var.monitoring_ip_blocks
}

# Prometheus监控规则
resource "huaweicloud_networking_secgroup_rule" "prometheus_rule" {
  security_group_id = huaweicloud_networking_secgroup.web_sg.id
  direction         = "ingress"
  ethertype         = "IPv4"
  protocol          = "tcp"
  port_range_min    = 9090
  port_range_max    = 9090
  remote_ip_prefix  = var.monitoring_ip_blocks
}