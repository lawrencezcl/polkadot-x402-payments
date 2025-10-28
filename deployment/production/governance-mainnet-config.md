# 主网合约权限和治理配置

## 概述

本文档定义了 X402 支付系统主网的完整权限管理和治理配置，包括多签治理系统、提案投票机制、紧急暂停功能、权限管理和访问控制等核心组件。

## 目录

1. [多签治理系统配置](#多签治理系统配置)
2. [提案投票执行机制](#提案投票执行机制)
3. [紧急暂停和恢复功能](#紧急暂停和恢复功能)
4. [权限管理和访问控制](#权限管理和访问控制)
5. [网络配置](#网络配置)
6. [安全策略](#安全策略)
7. [监控和审计](#监控和审计)
8. [部署配置](#部署配置)

---

## 多签治理系统配置

### 基础多签配置

```typescript
const MAINNET_MULTISIG_CONFIG = {
  // 基础配置
  threshold: 3,                    // 需要 3 个签名
  totalOwners: 5,                  // 总共 5 个拥有者
  executionDelay: 86400,           // 执行延迟 24 小时
  maxOwners: 7,                    // 最大拥有者数量
  minOwners: 3,                    // 最小拥有者数量
  allowExecutionAfterDelay: true,  // 允许延迟后执行
  
  // 安全配置
  requireConfirmation: true,       // 需要确认
  allowOwnerRemoval: false,        // 不允许移除拥有者（主网初期）
  allowThresholdChange: false,     // 不允许变更阈值（主网初期）
  
  // 运营配置
  autoExecutionEnabled: true,      // 启用自动执行
  notificationEnabled: true,       // 启用通知
  backupEnabled: true              // 启用备份
};
```

### 多签拥有者列表

```typescript
const MAINNET_MULTISIG_OWNERS = [
  {
    address: "0x742d35Cc6634C0532925a3b8D4B8F2B2B2B2B2B2", // 主管理员
    role: "PRIMARY_ADMIN",
    description: "主要管理员账户",
    addedAt: "2025-01-01T00:00:00Z",
    isActive: true,
    permissions: ["ALL"]
  },
  {
    address: "0x8ba1f109551bD432803012645Hac136c23",       // 技术负责人
    role: "TECH_LEAD",
    description: "技术负责人",
    addedAt: "2025-01-01T00:00:00Z",
    isActive: true,
    permissions: ["CONTRACT_UPGRADE", "EMERGENCY_STOP"]
  },
  {
    address: "0x1234567890123456789012345678901234567890", // 安全负责人
    role: "SECURITY_LEAD",
    description: "安全负责人",
    addedAt: "2025-01-01T00:00:00Z",
    isActive: true,
    permissions: ["EMERGENCY_STOP", "SECURITY_AUDIT"]
  },
  {
    address: "0xabcdefabcdefabcdefabcdefabcdefabcdefabcd", // 运营负责人
    role: "OPERATIONS_LEAD",
    description: "运营负责人",
    addedAt: "2025-01-01T00:00:00Z",
    isActive: true,
    permissions: ["PARAMETER_CHANGE", "PAUSE_UNPAUSE"]
  },
  {
    address: "0x9876543210987654321098765432109876543210", // 社区代表
    role: "COMMUNITY_REP",
    description: "社区代表",
    addedAt: "2025-01-01T00:00:00Z",
    isActive: true,
    permissions: ["VOTE", "PROPOSAL_CREATE"]
  }
];
```

### 多签权限矩阵

| 操作类型 | 主管理员 | 技术负责人 | 安全负责人 | 运营负责人 | 社区代表 |
|---------|---------|-----------|-----------|-----------|---------|
| 合约升级 | ✅ | ✅ | ❌ | ❌ | ❌ |
| 紧急停止 | ✅ | ✅ | ✅ | ✅ | ❌ |
| 参数变更 | ✅ | ❌ | ❌ | ✅ | ❌ |
| 提案创建 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 投票 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 执行提案 | ✅ | ✅ | ❌ | ❌ | ❌ |
| 权限管理 | ✅ | ❌ | ❌ | ❌ | ❌ |
| 财务操作 | ✅ | ❌ | ❌ | ❌ | ❌ |

---

## 提案投票执行机制

### 治理配置

```typescript
const MAINNET_GOVERNANCE_CONFIG = {
  // 投票参数
  votingPeriod: 172800,           // 投票期 48 小时
  quorumThreshold: 0.15,          // 法定人数 15%
  majorityThreshold: 0.60,        // 多数阈值 60%
  minProposalWeight: 1000,        // 最小提案权重
  
  // 执行参数
  executionDelay: 86400,          // 执行延迟 24 小时
  emergencyQuorum: 0.30,          // 紧急提案法定人数 30%
  maxActionsPerProposal: 10,      // 每个提案最大操作数
  
  // 安全参数
  proposalValidityPeriod: 604800, // 提案有效期 7 天
  maxProposalsPerDay: 5,          // 每天最大提案数
  requireTimelock: true           // 需要时间锁
};
```

### 提案类型和权限

```typescript
const PROPOSAL_TYPES = {
  PARAMETER_CHANGE: {
    name: "参数变更",
    description: "修改系统参数",
    requiredQuorum: 0.15,
    requiredMajority: 0.60,
    executionDelay: 86400, // 24小时
    allowedActions: ["SET_PARAMETER", "UPDATE_CONFIG"],
    minWeight: 1000
  },
  
  CONTRACT_UPGRADE: {
    name: "合约升级",
    description: "升级智能合约",
    requiredQuorum: 0.20,
    requiredMajority: 0.70,
    executionDelay: 172800, // 48小时
    allowedActions: ["UPGRADE_CONTRACT", "MIGRATE_DATA"],
    minWeight: 5000
  },
  
  EMERGENCY_ACTION: {
    name: "紧急操作",
    description: "紧急系统操作",
    requiredQuorum: 0.30,
    requiredMajority: 0.80,
    executionDelay: 3600, // 1小时
    allowedActions: ["EMERGENCY_STOP", "PAUSE_CONTRACT", "TRANSFER_FUNDS"],
    minWeight: 100
  },
  
  TREASURY_MANAGEMENT: {
    name: "财务管理",
    description: "资金管理操作",
    requiredQuorum: 0.25,
    requiredMajority: 0.75,
    executionDelay: 259200, // 72小时
    allowedActions: ["TRANSFER_TREASURY", "SET_ALLOCATION"],
    minWeight: 10000
  },
  
  GOVERNANCE_CHANGE: {
    name: "治理变更",
    description: "修改治理参数",
    requiredQuorum: 0.40,
    requiredMajority: 0.80,
    executionDelay: 345600, // 96小时
    allowedActions: ["CHANGE_THRESHOLD", "ADD_OWNER", "REMOVE_OWNER"],
    minWeight: 50000
  }
};
```

### 投票权重分配

```typescript
const VOTING_WEIGHTS = {
  // 基于持币量的权重（示例）
  TOKEN_BASED: {
    description: "基于代币持有量",
    formula: "sqrt(token_balance)",
    minWeight: 1,
    maxWeight: 100000
  },
  
  // 基于角色的权重
  ROLE_BASED: {
    PRIMARY_ADMIN: 10000,
    TECH_LEAD: 5000,
    SECURITY_LEAD: 3000,
    OPERATIONS_LEAD: 2000,
    COMMUNITY_REP: 1000
  },
  
  // 组合权重
  COMBINED: {
    description: "代币权重 + 角色权重",
    calculation: "token_weight + role_weight"
  }
};
```

---

## 紧急暂停和恢复功能

### 紧急停止配置

```typescript
const EMERGENCY_STOP_CONFIG = {
  // 基础配置
  autoResumeEnabled: false,        // 不启用自动恢复
  autoResumeDelay: 0,              // 手动恢复
  requireConfirmation: true,       // 需要确认
  maxEmergencyLevel: "CRITICAL",   // 最大紧急级别
  
  // 通知配置
  notificationChannels: [
    "email",
    "telegram",
    "discord",
    "slack"
  ],
  
  // 允许触发者
  allowedTriggers: [
    "0x742d35Cc6634C0532925a3b8D4F8B2B2B2B2B2B2", // 主管理员
    "0x8ba1f109551bD432803012645Hac136c23",       // 技术负责人
    "0x1234567890123456789012345678901234567890", // 安全负责人
    "0xabcdefabcdefabcdefabcdefabcdefabcdefabcd"  // 运营负责人
  ],
  
  // 紧急级别配置
  levels: {
    LOW: {
      description: "低级别 - 轻微异常",
      affectedContracts: ["governance_contract"],
      actions: ["NOTIFY", "LOG"],
      autoResumeDelay: 3600 // 1小时
    },
    
    MEDIUM: {
      description: "中级别 - 功能异常",
      affectedContracts: ["governance_contract", "payment_contract"],
      actions: ["PAUSE_GOVERNANCE", "PAUSE_PAYMENTS"],
      autoResumeDelay: 0 // 手动恢复
    },
    
    HIGH: {
      description: "高级别 - 安全威胁",
      affectedContracts: ["all_contracts"],
      actions: ["PAUSE_ALL", "FREEZE_TREASURY"],
      autoResumeDelay: 0 // 手动恢复
    },
    
    CRITICAL: {
      description: "严重级别 - 重大安全事件",
      affectedContracts: ["all_contracts", "treasury"],
      actions: ["EMERGENCY_STOP", "EMERGENCY_WITHDRAWAL", "CONTRACT_UPGRADE"],
      autoResumeDelay: 0 // 手动恢复
    }
  }
};
```

### 紧急操作流程

```typescript
const EMERGENCY_PROCEDURES = {
  // 触发流程
  trigger: {
    step1: "验证触发者权限",
    step2: "确定紧急级别",
    step3: "执行相应操作",
    step4: "通知相关方",
    step5: "记录事件日志"
  },
  
  // 恢复流程
  recovery: {
    step1: "评估安全状况",
    step2: "多签确认恢复",
    step3: "逐步恢复功能",
    step4: "验证系统状态",
    step5: "发布恢复公告"
  },
  
  // 升级流程
  upgrade: {
    step1: "创建紧急升级提案",
    step2: "快速投票确认",
    step3: "执行合约升级",
    step4: "验证升级结果",
    step5: "恢复正常运营"
  }
};
```

---

## 权限管理和访问控制

### 权限级别定义

```typescript
const PERMISSION_LEVELS = {
  NONE: 0,        // 无权限
  READ: 1,        // 只读权限
  WRITE: 2,       // 写入权限
  ADMIN: 3,       // 管理员权限
  SUPER_ADMIN: 4  // 超级管理员权限
};
```

### 权限操作枚举

```typescript
const PERMISSION_ACTIONS = {
  READ_CONTRACT: "read_contract",
  WRITE_CONTRACT: "write_contract", 
  UPGRADE_CONTRACT: "upgrade_contract",
  EMERGENCY_STOP: "emergency_stop",
  GRANT_PERMISSION: "grant_permission",
  REVOKE_PERMISSION: "revoke_permission",
  CREATE_PROPOSAL: "create_proposal",
  VOTE: "vote",
  EXECUTE: "execute",
  PAUSE_CONTRACT: "pause_contract",
  UNPAUSE_CONTRACT: "unpause_contract",
  TRANSFER_FUNDS: "transfer_funds",
  MANAGE_TREASURY: "manage_treasury"
};
```

### 网络权限配置

```typescript
const NETWORK_PERMISSIONS = {
  ethereum: {
    chainId: 1,
    permissions: [
      {
        address: "0x742d35Cc6634C0532925a3b8D4F8B2B2B2B2B2B2",
        level: PERMISSION_LEVELS.SUPER_ADMIN,
        actions: Object.values(PERMISSION_ACTIONS),
        expiresAt: null // 永不过期
      },
      {
        address: "0x8ba1f109551bD432803012645Hac136c23",
        level: PERMISSION_LEVELS.ADMIN,
        actions: [
          "UPGRADE_CONTRACT",
          "EMERGENCY_STOP",
          "CREATE_PROPOSAL",
          "VOTE"
        ],
        expiresAt: null
      }
    ]
  },
  
  polkadot: {
    chainId: 0,
    permissions: [
      {
        address: "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY",
        level: PERMISSION_LEVELS.SUPER_ADMIN,
        actions: Object.values(PERMISSION_ACTIONS),
        expiresAt: null
      }
    ]
  }
};
```

### 跨网络权限同步

```typescript
const CROSS_NETWORK_SYNC = {
  enabled: true,
  networks: [1, 0], // Ethereum, Polkadot
  syncInterval: 30000, // 30秒
  conflictResolution: "majority", // 多数决定
  syncRules: {
    permissionUpdates: "immediate",
    roleChanges: "require_confirmation",
    emergencyActions: "immediate"
  }
};
```

---

## 网络配置

### 主网网络配置

```typescript
const MAINNET_NETWORKS = {
  ethereum: {
    rpc: "https://mainnet.infura.io/v3/YOUR_INFURA_KEY",
    chainId: 1,
    contracts: {
      governance: "0x1234567890123456789012345678901234567890",
      multisig: "0xabcdefabcdefabcdefabcdefabcdefabcdefabcd",
      emergency: "0x9876543210987654321098765432109876543210",
      permission: "0x5555555555555555555555555555555555555555"
    },
    metadata: {
      name: "Ethereum Mainnet",
      symbol: "ETH",
      decimals: 18,
      explorer: "https://etherscan.io"
    }
  },
  
  polkadot: {
    rpc: "wss://rpc.polkadot.io",
    chainId: 0,
    contracts: {
      governance: "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY",
      multisig: "5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty",
      emergency: "5FLSigC9HGRKVhB9SDAEQx8uFKWFRQDMZP4y5S1GN9jawpR",
      permission: "5DAAnrj7VHTznn2RWBemYBwudg2VfiVe6yDbFFd7HokJgKuc"
    },
    metadata: {
      name: "Polkadot Mainnet",
      symbol: "DOT",
      decimals: 10,
      explorer: "https://polkascan.io"
    }
  }
};
```

### 网络状态监控

```typescript
const NETWORK_MONITORING = {
  ethereum: {
    blockTime: 15000,     // 15秒
    finalityTime: 780000, // 13分钟
    gasPriceThreshold: 100, // Gwei
    connectionTimeout: 30000, // 30秒
    healthCheckInterval: 60000 // 1分钟
  },
  
  polkadot: {
    blockTime: 6000,      // 6秒
    finalityTime: 36000,  // 1分钟
    connectionTimeout: 30000,
    healthCheckInterval: 30000 // 30秒
  }
};
```

---

## 安全策略

### 安全配置

```typescript
const SECURITY_CONFIG = {
  // 访问控制
  accessControl: {
    maxFailedAttempts: 3,
    lockoutDuration: 3600, // 1小时
    sessionTimeout: 1800,  // 30分钟
    requireMFA: true,
    allowedIPs: [
      "192.168.1.0/24",
      "10.0.0.0/8"
    ]
  },
  
  // 加密配置
  encryption: {
    algorithm: "AES-256-GCM",
    keyRotationInterval: 2592000, // 30天
    minKeyLength: 32,
    secureRandom: true
  },
  
  // 审计配置
  audit: {
    logLevel: "INFO",
    logRetention: 7776000, // 90天
    logToBlockchain: true,
    logToDatabase: true,
    logToFile: true,
    logEvents: [
      "PROPOSAL_CREATED",
      "VOTE_CAST",
      "PROPOSAL_EXECUTED",
      "EMERGENCY_TRIGGERED",
      "PERMISSION_GRANTED",
      "PERMISSION_REVOKED"
    ]
  }
};
```

### 安全检查清单

```typescript
const SECURITY_CHECKLIST = {
  deployment: [
    "验证所有合约地址",
    "确认多签配置正确",
    "检查权限设置",
    "验证紧急停止功能",
    "测试网络连接"
  ],
  
  runtime: [
    "监控异常活动",
    "检查权限变更",
    "验证提案执行",
    "监控网络状态",
    "检查审计日志"
  ],
  
  maintenance: [
    "定期安全审计",
    "更新依赖项",
    "备份重要数据",
    "测试恢复流程",
    "更新文档"
  ]
};
```

---

## 监控和审计

### 监控配置

```typescript
const MONITORING_CONFIG = {
  // 指标监控
  metrics: {
    proposalCount: { threshold: 100, period: "24h" },
    voteParticipation: { threshold: 0.5, period: "24h" },
    executionTime: { threshold: 3600, period: "1h" },
    errorRate: { threshold: 0.01, period: "1h" }
  },
  
  // 告警配置
  alerts: [
    {
      name: "High Proposal Volume",
      condition: "proposalCount > 50",
      severity: "WARNING",
      channels: ["email", "slack"]
    },
    {
      name: "Low Vote Participation",
      condition: "voteParticipation < 0.3",
      severity: "WARNING",
      channels: ["email", "telegram"]
    },
    {
      name: "Emergency Stop Triggered",
      condition: "emergency_stop == true",
      severity: "CRITICAL",
      channels: ["email", "sms", "slack", "discord"]
    }
  ],
  
  // 性能监控
  performance: {
    responseTime: { threshold: 1000, unit: "ms" },
    throughput: { threshold: 100, unit: "ops/sec" },
    errorRate: { threshold: 0.001, unit: "percentage" }
  }
};
```

### 审计日志配置

```typescript
const AUDIT_LOG_CONFIG = {
  // 记录级别
  levels: {
    ERROR: 0,
    WARN: 1,
    INFO: 2,
    DEBUG: 3
  },
  
  // 日志格式
  format: {
    timestamp: "ISO8601",
    level: "string",
    component: "string",
    action: "string",
    actor: "address",
    details: "object",
    signature: "optional"
  },
  
  // 存储配置
  storage: {
    blockchain: {
      enabled: true,
      network: "ethereum",
      contract: "0xAuditLogContract"
    },
    database: {
      enabled: true,
      type: "postgresql",
      retention: "2y"
    },
    file: {
      enabled: true,
      path: "/var/log/governance",
      rotation: "daily",
      compression: true
    }
  }
};
```

---

## 部署配置

### 环境配置

```typescript
const DEPLOYMENT_CONFIG = {
  // 环境信息
  environment: "production",
  version: "1.0.0",
  deploymentDate: "2025-10-28T18:50:32Z",
  
  // 合约配置
  contracts: {
    governance: {
      address: "0x1234567890123456789012345678901234567890",
      abi: "governance_abi.json",
      bytecode: "governance_bytecode.bin"
    },
    multisig: {
      address: "0xabcdefabcdefabcdefabcdefabcdefabcdefabcd",
      abi: "multisig_abi.json", 
      bytecode: "multisig_bytecode.bin"
    },
    emergency: {
      address: "0x9876543210987654321098765432109876543210",
      abi: "emergency_abi.json",
      bytecode: "emergency_bytecode.bin"
    }
  },
  
  // 数据库配置
  database: {
    type: "postgresql",
    host: "governance-db.internal",
    port: 5432,
    name: "governance_mainnet",
    user: "governance_user",
    ssl: true,
    connectionPool: {
      min: 5,
      max: 20
    }
  },
  
  // 缓存配置
  cache: {
    type: "redis",
    host: "governance-cache.internal",
    port: 6379,
    ttl: 3600, // 1小时
    compression: true
  },
  
  // 消息队列配置
  messageQueue: {
    type: "rabbitmq",
    host: "governance-mq.internal",
    port: 5672,
    exchange: "governance_events",
    queue: "governance_processing"
  }
};
```

### 部署脚本

```bash
#!/bin/bash

# 主网治理系统部署脚本
set -e

echo "开始部署主网治理系统..."

# 1. 验证配置
echo "验证配置..."
node scripts/validate-config.js --network mainnet

# 2. 部署合约
echo "部署智能合约..."
node scripts/deploy-contracts.js --network mainnet

# 3. 初始化多签
echo "初始化多签系统..."
node scripts/init-multisig.js --network mainnet

# 4. 设置权限
echo "配置权限管理..."
node scripts/setup-permissions.js --network mainnet

# 5. 启动服务
echo "启动治理服务..."
docker-compose -f docker-compose.mainnet.yml up -d

# 6. 验证部署
echo "验证部署状态..."
node scripts/verify-deployment.js --network mainnet

echo "主网治理系统部署完成！"
```

### 验证清单

```typescript
const DEPLOYMENT_VERIFICATION = {
  preDeployment: [
    "配置文件验证",
    "网络连接测试",
    "私钥安全检查",
    "依赖项检查"
  ],
  
  postDeployment: [
    "合约部署验证",
    "多签功能测试",
    "权限系统测试",
    "紧急停止测试",
    "监控告警测试"
  ],
  
  monitoring: [
    "系统健康检查",
    "性能指标监控",
    "错误日志监控",
    "安全事件监控"
  ]
};
```

---

## 维护和更新

### 定期维护任务

```typescript
const MAINTENANCE_TASKS = {
  daily: [
    "检查系统健康状态",
    "验证备份完整性",
    "监控异常活动",
    "更新安全补丁"
  ],
  
  weekly: [
    "审计权限变更",
    "检查提案执行",
    "更新监控规则",
    "性能优化调整"
  ],
  
  monthly: [
    "完整安全审计",
    "更新依赖项",
    "检查文档更新",
    "备份策略审查"
  ],
  
  quarterly: [
    "治理参数评估",
    "安全策略更新",
    "应急响应演练",
    "系统架构审查"
  ]
};
```

### 更新流程

```typescript
const UPDATE_PROCEDURE = {
  preparation: [
    "创建更新提案",
    "技术风险评估",
    "回滚计划制定",
    "通知相关方"
  ],
  
  approval: [
    "多签投票确认",
    "技术团队批准",
    "安全团队批准",
    "社区公告"
  ],
  
  execution: [
    "备份当前状态",
    "执行更新程序",
    "验证更新结果",
    "监控系统状态"
  ],
  
  validation: [
    "功能测试验证",
    "安全测试验证",
    "性能测试验证",
    "文档更新"
  ]
};
```

---

## 应急响应

### 应急联系信息

```typescript
const EMERGENCY_CONTACTS = {
  primary: {
    name: "主管理员",
    address: "0x742d35Cc6634C0532925a3b8D4F8B2B2B2B2B2B2",
    phone: "+1-XXX-XXX-XXXX",
    email: "admin@x402.com"
  },
  
  technical: {
    name: "技术负责人", 
    address: "0x8ba1f109551bD432803012645Hac136c23",
    phone: "+1-XXX-XXX-XXXX",
    email: "tech@x402.com"
  },
  
  security: {
    name: "安全负责人",
    address: "0x1234567890123456789012345678901234567890", 
    phone: "+1-XXX-XXX-XXXX",
    email: "security@x402.com"
  }
};
```

### 事件响应流程

```typescript
const INCIDENT_RESPONSE = {
  detection: {
    automated: "监控系统自动检测",
    manual: "人工报告",
    external: "第三方报告"
  },
  
  assessment: {
    severity: "评估严重程度",
    impact: "评估影响范围",
    urgency: "确定响应紧急程度"
  },
  
  response: {
    immediate: "立即响应措施",
    shortTerm: "短期解决方案",
    longTerm: "长期修复方案"
  },
  
  recovery: {
    restoration: "服务恢复",
    verification: "功能验证",
    monitoring: "持续监控"
  }
};
```

---

## 附录

### A. 配置参数参考

| 参数名称 | 类型 | 默认值 | 描述 |
|---------|------|--------|------|
| votingPeriod | number | 172800 | 投票期（秒） |
| quorumThreshold | number | 0.15 | 法定人数阈值 |
| majorityThreshold | number | 0.60 | 多数阈值 |
| executionDelay | number | 86400 | 执行延迟（秒） |
| threshold | number | 3 | 多签阈值 |
| totalOwners | number | 5 | 多签拥有者数量 |

### B. 错误代码参考

| 错误代码 | 描述 | 解决方案 |
|---------|------|---------|
| ERR_GOV_001 | 提案创建失败 | 检查权限和参数 |
| ERR_GOV_002 | 投票失败 | 验证投票资格 |
| ERR_GOV_003 | 执行失败 | 检查执行条件 |
| ERR_MULTI_001 | 多签确认失败 | 验证签名 |
| ERR_PERM_001 | 权限不足 | 检查权限级别 |
| ERR_EMERG_001 | 紧急停止失败 | 验证触发权限 |

### C. API 接口参考

```typescript
// 治理相关 API
interface GovernanceAPI {
  createProposal(data: ProposalData): Promise<string>;
  vote(proposalId: string, support: boolean, weight: number): Promise<string>;
  executeProposal(proposalId: string): Promise<string>;
  getProposal(proposalId: string): Promise<Proposal>;
  getProposals(status?: ProposalStatus): Promise<Proposal[]>;
}

// 多签相关 API
interface MultisigAPI {
  submitTransaction(to: string, value: string, data: string): Promise<string>;
  confirmTransaction(txId: string): Promise<string>;
  executeTransaction(txId: string): Promise<string>;
  getTransaction(txId: string): Promise<Transaction>;
  getPendingTransactions(): Promise<Transaction[]>;
}

// 权限相关 API
interface PermissionAPI {
  checkPermission(address: string, action: string): Promise<boolean>;
  grantPermission(address: string, action: string, expiresAt?: number): Promise<void>;
  revokePermission(address: string, action: string): Promise<void>;
  getPermissions(address: string): Promise<Permission[]>;
}

// 紧急停止相关 API
interface EmergencyAPI {
  trigger(reason: string, level: EmergencyLevel): Promise<string>;
  resume(authorization: string): Promise<string>;
  getStatus(): Promise<EmergencyStatus>;
  getHistory(): Promise<EmergencyRecord[]>;
}
```

---

## 版本历史

| 版本 | 日期 | 修改内容 | 作者 |
|------|------|---------|------|
| 1.0.0 | 2025-10-28 | 初始版本 | X402 Team |
| 1.1.0 | TBD | 待定 | TBD |

## 联系信息

- **项目主页**: https://x402.com
- **技术文档**: https://docs.x402.com
- **GitHub**: https://github.com/x402/governance
- **社区论坛**: https://community.x402.com
- **技术支持**: support@x402.com

---

*本文档最后更新于 2025-10-28 18:50:32*