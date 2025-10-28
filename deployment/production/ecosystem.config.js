module.exports = {
  apps: [
    {
      name: 'bridge-mainnet',
      script: './src/main.js',
      instances: 'max',
      exec_mode: 'cluster',
      env: {
        NODE_ENV: 'development',
        PORT: 3000
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 3000,
        BRIDGE_CONFIG: './config/mainnet-config.json'
      },
      // 性能配置
      max_memory_restart: '2G',
      node_args: '--max-old-space-size=4096',
      
      // 日志配置
      log_file: './logs/bridge-mainnet.log',
      out_file: './logs/bridge-mainnet-out.log',
      error_file: './logs/bridge-mainnet-error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      
      // 重启配置
      watch: false,
      ignore_watch: ['node_modules', 'logs'],
      max_restarts: 10,
      min_uptime: '10s',
      
      // 健康检查
      health_check_grace_period: 3000,
      
      // 监控配置
      monitoring: false
    },
    
    {
      name: 'bridge-monitor',
      script: './src/monitoring/system-monitor.js',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'development',
        MONITOR_PORT: 3001
      },
      env_production: {
        NODE_ENV: 'production',
        MONITOR_PORT: 3001,
        MONITOR_CONFIG: './config/monitoring-config.json'
      },
      
      // 性能配置
      max_memory_restart: '512M',
      
      // 日志配置
      log_file: './logs/bridge-monitor.log',
      out_file: './logs/bridge-monitor-out.log',
      error_file: './logs/bridge-monitor-error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      
      // 重启配置
      watch: false,
      max_restarts: 5,
      min_uptime: '10s'
    },
    
    {
      name: 'bridge-alerts',
      script: './src/monitoring/alert-manager.js',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'development',
        ALERT_PORT: 3002
      },
      env_production: {
        NODE_ENV: 'production',
        ALERT_PORT: 3002,
        ALERT_CONFIG: './config/alert-config.json'
      },
      
      // 性能配置
      max_memory_restart: '256M',
      
      // 日志配置
      log_file: './logs/bridge-alerts.log',
      out_file: './logs/bridge-alerts-out.log',
      error_file: './logs/bridge-alerts-error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      
      // 重启配置
      watch: false,
      max_restarts: 5,
      min_uptime: '10s'
    },
    
    {
      name: 'bridge-xcm-processor',
      script: './src/xcm/message-processor.js',
      instances: 'max',
      exec_mode: 'cluster',
      env: {
        NODE_ENV: 'development',
        XCM_PORT: 3003
      },
      env_production: {
        NODE_ENV: 'production',
        XCM_PORT: 3003,
        XCM_CONFIG: './config/xcm-config.json'
      },
      
      // 性能配置
      max_memory_restart: '1G',
      node_args: '--max-old-space-size=2048',
      
      // 日志配置
      log_file: './logs/bridge-xcm-processor.log',
      out_file: './logs/bridge-xcm-processor-out.log',
      error_file: './logs/bridge-xcm-processor-error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      
      // 重启配置
      watch: false,
      max_restarts: 10,
      min_uptime: '10s'
    },
    
    {
      name: 'bridge-security',
      script: './src/security/security-validator.js',
      instances: 2,
      exec_mode: 'cluster',
      env: {
        NODE_ENV: 'development',
        SECURITY_PORT: 3004
      },
      env_production: {
        NODE_ENV: 'production',
        SECURITY_PORT: 3004,
        SECURITY_CONFIG: './config/security-config.json'
      },
      
      // 性能配置
      max_memory_restart: '512M',
      
      // 日志配置
      log_file: './logs/bridge-security.log',
      out_file: './logs/bridge-security-out.log',
      error_file: './logs/bridge-security-error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      
      // 重启配置
      watch: false,
      max_restarts: 5,
      min_uptime: '10s'
    },
    
    {
      name: 'bridge-router',
      script: './src/routing/smart-router.js',
      instances: 2,
      exec_mode: 'cluster',
      env: {
        NODE_ENV: 'development',
        ROUTER_PORT: 3005
      },
      env_production: {
        NODE_ENV: 'production',
        ROUTER_PORT: 3005,
        ROUTER_CONFIG: './config/router-config.json'
      },
      
      // 性能配置
      max_memory_restart: '1G',
      node_args: '--max-old-space-size=2048',
      
      // 日志配置
      log_file: './logs/bridge-router.log',
      out_file: './logs/bridge-router-out.log',
      error_file: './logs/bridge-router-error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      
      // 重启配置
      watch: false,
      max_restarts: 10,
      min_uptime: '10s'
    }
  ],
  
  // 部署配置
  deploy: {
    production: {
      user: 'deploy',
      host: ['mainnet-bridge-01.example.com', 'mainnet-bridge-02.example.com'],
      ref: 'origin/main',
      repo: 'git@github.com:your-org/bridge-mainnet.git',
      path: '/var/www/bridge-mainnet',
      'pre-deploy-local': '',
      'post-deploy': 'npm install && pm2 reload ecosystem.config.js --env production',
      'pre-setup': '',
      'ssh_options': 'StrictHostKeyChecking=no'
    }
  }
};
