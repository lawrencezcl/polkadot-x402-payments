/**
 * 路由配置管理模块
 * 管理和维护路由系统的配置信息
 */

import {
  RoutingConfig,
  ChainConfig,
  RouteNode,
  RoutingAlgorithm,
  OptimizationParams,
  DynamicRoutingStrategy,
  ChainType,
  RouteStatus
} from '../types/index.js';

export interface ConfigValidationResult {
  valid: boolean;
  errors: ConfigError[];
  warnings: ConfigWarning[];
}

export interface ConfigError {
  field: string;
  message: string;
  code: string;
}

export interface ConfigWarning {
  field: string;
  message: string;
  suggestion: string;
}

export interface ConfigTemplate {
  name: string;
  description: string;
  config: Partial<RoutingConfig>;
  tags: string[];
  version: string;
}

export interface ConfigHistory {
  version: string;
  timestamp: Date;
  changes: ConfigChange[];
  author: string;
  comment: string;
}

export interface ConfigChange {
  field: string;
  oldValue: any;
  newValue: any;
  type: 'added' | 'modified' | 'removed';
}

export class RoutingConfigManager {
  private config: RoutingConfig;
  private configHistory: ConfigHistory[] = [];
  private templates: Map<string, ConfigTemplate> = new Map();
  private validators: Map<string, ConfigValidator> = new Map();
  private changeListeners: ConfigChangeListener[] = [];

  constructor(initialConfig: RoutingConfig) {
    this.config = { ...initialConfig };
    this.initializeValidators();
    this.loadDefaultTemplates();
  }

  /**
   * 初始化验证器
   */
  private initializeValidators(): void {
    this.validators.set('chain', new ChainConfigValidator());
    this.validators.set('node', new NodeConfigValidator());
    this.validators.set('algorithm', new AlgorithmConfigValidator());
    this.validators.set('strategy', new StrategyConfigValidator());
  }

  /**
   * 加载默认模板
   */
  private loadDefaultTemplates(): void {
    // 生产环境模板
    this.templates.set('production', {
      name: '生产环境配置',
      description: '适用于生产环境的路由配置',
      config: {
        optimization: {
          maxHops: 5,
          maxCost: 100,
          maxTime: 30000,
          minSuccessRate: 0.95,
          riskTolerance: 0.1,
          liquidityThreshold: 1000
        },
        monitoring: {
          enabled: true,
          interval: 5000,
          alerts: true,
          retentionDays: 30
        },
        fallback: {
          enabled: true,
          maxRetries: 3,
          retryDelay: 5000
        }
      },
      tags: ['production', 'high-availability'],
      version: '1.0.0'
    });

    // 开发环境模板
    this.templates.set('development', {
      name: '开发环境配置',
      description: '适用于开发环境的路由配置',
      config: {
        optimization: {
          maxHops: 3,
          maxCost: 50,
          maxTime: 60000,
          minSuccessRate: 0.8,
          riskTolerance: 0.2,
          liquidityThreshold: 500
        },
        monitoring: {
          enabled: true,
          interval: 10000,
          alerts: false,
          retentionDays: 7
        },
        fallback: {
          enabled: true,
          maxRetries: 2,
          retryDelay: 10000
        }
      },
      tags: ['development', 'testing'],
      version: '1.0.0'
    });

    // 高性能模板
    this.templates.set('high-performance', {
      name: '高性能配置',
      description: '优化性能的配置模板',
      config: {
        optimization: {
          maxHops: 3,
          maxCost: 200,
          maxTime: 10000,
          minSuccessRate: 0.99,
          riskTolerance: 0.05,
          liquidityThreshold: 5000
        },
        monitoring: {
          enabled: true,
          interval: 1000,
          alerts: true,
          retentionDays: 90
        },
        fallback: {
          enabled: true,
          maxRetries: 5,
          retryDelay: 1000
        }
      },
      tags: ['performance', 'low-latency'],
      version: '1.0.0'
    });

    // 成本优化模板
    this.templates.set('cost-optimized', {
      name: '成本优化配置',
      description: '最小化交易成本的配置模板',
      config: {
        optimization: {
          maxHops: 7,
          maxCost: 20,
          maxTime: 120000,
          minSuccessRate: 0.85,
          riskTolerance: 0.3,
          liquidityThreshold: 100
        },
        monitoring: {
          enabled: true,
          interval: 30000,
          alerts: false,
          retentionDays: 14
        },
        fallback: {
          enabled: true,
          maxRetries: 1,
          retryDelay: 30000
        }
      },
      tags: ['cost-optimization', 'budget'],
      version: '1.0.0'
    });
  }

  /**
   * 获取当前配置
   */
  getConfig(): RoutingConfig {
    return { ...this.config };
  }

  /**
   * 更新配置
   */
  async updateConfig(
    updates: Partial<RoutingConfig>,
    author: string = 'system',
    comment: string = ''
  ): Promise<ConfigValidationResult> {
    const oldConfig = { ...this.config };
    const newConfig = { ...this.config, ...updates };

    // 验证新配置
    const validation = await this.validateConfig(newConfig);
    if (!validation.valid) {
      return validation;
    }

    // 记录变更历史
    const changes = this.detectChanges(oldConfig, newConfig);
    this.configHistory.push({
      version: this.generateVersion(),
      timestamp: new Date(),
      changes,
      author,
      comment
    });

    // 应用配置
    this.config = newConfig;

    // 通知变更监听器
    await this.notifyChangeListeners(oldConfig, newConfig, changes);

    // 限制历史记录数量
    if (this.configHistory.length > 100) {
      this.configHistory.shift();
    }

    return validation;
  }

  /**
   * 验证配置
   */
  async validateConfig(config: RoutingConfig): Promise<ConfigValidationResult> {
    const errors: ConfigError[] = [];
    const warnings: ConfigWarning[] = [];

    // 验证区块链配置
    for (const [chainId, chainConfig] of Object.entries(config.chains)) {
      const chainValidation = this.validators.get('chain')!.validate(chainConfig);
      errors.push(...chainValidation.errors);
      warnings.push(...chainValidation.warnings);
    }

    // 验证节点配置
    for (const [nodeId, nodeConfig] of Object.entries(config.nodes)) {
      const nodeValidation = this.validators.get('node')!.validate(nodeConfig);
      errors.push(...nodeValidation.errors);
      warnings.push(...nodeValidation.warnings);
    }

    // 验证算法配置
    for (const algorithm of config.algorithms) {
      const algorithmValidation = this.validators.get('algorithm')!.validate(algorithm);
      errors.push(...algorithmValidation.errors);
      warnings.push(...algorithmValidation.warnings);
    }

    // 验证策略配置
    for (const strategy of config.strategies) {
      const strategyValidation = this.validators.get('strategy')!.validate(strategy);
      errors.push(...strategyValidation.errors);
      warnings.push(...strategyValidation.warnings);
    }

    // 验证优化参数
    const optimizationValidation = this.validateOptimizationParams(config.optimization);
    errors.push(...optimizationValidation.errors);
    warnings.push(...optimizationValidation.warnings);

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * 验证优化参数
   */
  private validateOptimizationParams(params: OptimizationParams): ConfigValidationResult {
    const errors: ConfigError[] = [];
    const warnings: ConfigWarning[] = [];

    if (params.maxHops <= 0 || params.maxHops > 10) {
      errors.push({
        field: 'optimization.maxHops',
        message: '最大跳数必须大于0且小于等于10',
        code: 'INVALID_MAX_HOPS'
      });
    }

    if (params.maxCost < 0) {
      errors.push({
        field: 'optimization.maxCost',
        message: '最大成本不能为负数',
        code: 'INVALID_MAX_COST'
      });
    }

    if (params.maxTime <= 0) {
      errors.push({
        field: 'optimization.maxTime',
        message: '最大时间必须大于0',
        code: 'INVALID_MAX_TIME'
      });
    }

    if (params.minSuccessRate < 0 || params.minSuccessRate > 1) {
      errors.push({
        field: 'optimization.minSuccessRate',
        message: '最小成功率必须在0到1之间',
        code: 'INVALID_MIN_SUCCESS_RATE'
      });
    }

    if (params.riskTolerance < 0 || params.riskTolerance > 1) {
      errors.push({
        field: 'optimization.riskTolerance',
        message: '风险容忍度必须在0到1之间',
        code: 'INVALID_RISK_TOLERANCE'
      });
    }

    if (params.liquidityThreshold < 0) {
      errors.push({
        field: 'optimization.liquidityThreshold',
        message: '流动性阈值不能为负数',
        code: 'INVALID_LIQUIDITY_THRESHOLD'
      });
    }

    // 警告检查
    if (params.maxHops > 7) {
      warnings.push({
        field: 'optimization.maxHops',
        message: '最大跳数较高，可能影响性能',
        suggestion: '考虑减少最大跳数以提高路由效率'
      });
    }

    if (params.minSuccessRate < 0.9) {
      warnings.push({
        field: 'optimization.minSuccessRate',
        message: '最小成功率较低，可能影响用户体验',
        suggestion: '建议提高最小成功率到90%以上'
      });
    }

    return { valid: errors.length === 0, errors, warnings };
  }

  /**
   * 检测配置变更
   */
  private detectChanges(oldConfig: RoutingConfig, newConfig: RoutingConfig): ConfigChange[] {
    const changes: ConfigChange[] = [];

    // 检测算法变更
    oldConfig.algorithms.forEach(oldAlg => {
      const newAlg = newConfig.algorithms.find(a => a.name === oldAlg.name);
      if (!newAlg) {
        changes.push({
          field: `algorithms.${oldAlg.name}`,
          oldValue: oldAlg,
          newValue: null,
          type: 'removed'
        });
      } else if (JSON.stringify(oldAlg) !== JSON.stringify(newAlg)) {
        changes.push({
          field: `algorithms.${oldAlg.name}`,
          oldValue: oldAlg,
          newValue: newAlg,
          type: 'modified'
        });
      }
    });

    newConfig.algorithms.forEach(newAlg => {
      const oldAlg = oldConfig.algorithms.find(a => a.name === newAlg.name);
      if (!oldAlg) {
        changes.push({
          field: `algorithms.${newAlg.name}`,
          oldValue: null,
          newValue: newAlg,
          type: 'added'
        });
      }
    });

    // 检测优化参数变更
    if (JSON.stringify(oldConfig.optimization) !== JSON.stringify(newConfig.optimization)) {
      changes.push({
        field: 'optimization',
        oldValue: oldConfig.optimization,
        newValue: newConfig.optimization,
        type: 'modified'
      });
    }

    // 检测监控配置变更
    if (JSON.stringify(oldConfig.monitoring) !== JSON.stringify(newConfig.monitoring)) {
      changes.push({
        field: 'monitoring',
        oldValue: oldConfig.monitoring,
        newValue: newConfig.monitoring,
        type: 'modified'
      });
    }

    return changes;
  }

  /**
   * 通知变更监听器
   */
  private async notifyChangeListeners(
    oldConfig: RoutingConfig,
    newConfig: RoutingConfig,
    changes: ConfigChange[]
  ): Promise<void> {
    for (const listener of this.changeListeners) {
      try {
        await listener.onConfigChanged(oldConfig, newConfig, changes);
      } catch (error) {
        console.error('Error in config change listener:', error);
      }
    }
  }

  /**
   * 添加变更监听器
   */
  addChangeListener(listener: ConfigChangeListener): void {
    this.changeListeners.push(listener);
  }

  /**
   * 移除变更监听器
   */
  removeChangeListener(listener: ConfigChangeListener): void {
    const index = this.changeListeners.indexOf(listener);
    if (index > -1) {
      this.changeListeners.splice(index, 1);
    }
  }

  /**
   * 获取配置模板
   */
  getTemplate(templateName: string): ConfigTemplate | null {
    return this.templates.get(templateName) || null;
  }

  /**
   * 获取所有模板
   */
  getAllTemplates(): ConfigTemplate[] {
    return Array.from(this.templates.values());
  }

  /**
   * 基于模板创建配置
   */
  async createConfigFromTemplate(
    templateName: string,
    customizations?: Partial<RoutingConfig>
  ): Promise<RoutingConfig> {
    const template = this.templates.get(templateName);
    if (!template) {
      throw new Error(`Template ${templateName} not found`);
    }

    const baseConfig = this.getDefaultConfig();
    const templateConfig = { ...baseConfig, ...template.config };
    
    if (customizations) {
      Object.assign(templateConfig, customizations);
    }

    // 验证生成的配置
    const validation = await this.validateConfig(templateConfig);
    if (!validation.valid) {
      throw new Error(`Template configuration is invalid: ${validation.errors.map(e => e.message).join(', ')}`);
    }

    return templateConfig;
  }

  /**
   * 获取配置历史
   */
  getConfigHistory(limit: number = 50): ConfigHistory[] {
    return this.configHistory.slice(-limit);
  }

  /**
   * 导出配置
   */
  exportConfig(format: 'json' | 'yaml' = 'json'): string {
    const exportData = {
      config: this.config,
      metadata: {
        version: this.generateVersion(),
        timestamp: new Date().toISOString(),
        exportedBy: 'routing-config-manager'
      }
    };

    if (format === 'json') {
      return JSON.stringify(exportData, null, 2);
    } else {
      // 简化的YAML导出
      return this.objectToYaml(exportData);
    }
  }

  /**
   * 导入配置
   */
  async importConfig(
    configData: string,
    format: 'json' | 'yaml' = 'json',
    author: string = 'import',
    comment: string = ''
  ): Promise<ConfigValidationResult> {
    let importedConfig: RoutingConfig;

    try {
      if (format === 'json') {
        const parsed = JSON.parse(configData);
        importedConfig = parsed.config;
      } else {
        importedConfig = this.yamlToObject(configData).config;
      }
    } catch (error) {
      return {
        valid: false,
        errors: [{
          field: 'import',
          message: 'Invalid configuration format',
          code: 'INVALID_FORMAT'
        }],
        warnings: []
      };
    }

    return await this.updateConfig(importedConfig, author, comment);
  }

  /**
   * 重置为默认配置
   */
  async resetToDefault(author: string = 'system', comment: string = ''): Promise<ConfigValidationResult> {
    const defaultConfig = this.getDefaultConfig();
    return await this.updateConfig(defaultConfig, author, comment);
  }

  /**
   * 获取默认配置
   */
  private getDefaultConfig(): RoutingConfig {
    return {
      algorithms: [
        {
          name: 'dijkstra',
          version: '1.0.0',
          parameters: { weightType: 'cost' },
          weightFactors: {
            cost: 1.0,
            time: 0.3,
            reliability: 0.5,
            liquidity: 0.2
          }
        }
      ],
      optimization: {
        maxHops: 5,
        maxCost: 100,
        maxTime: 30000,
        minSuccessRate: 0.9,
        riskTolerance: 0.1,
        liquidityThreshold: 1000
      },
      strategies: [
        {
          name: 'balanced',
          type: 'load_balancing',
          parameters: {},
          conditions: {
            loadThreshold: 0.8,
            costThreshold: 50,
            latencyThreshold: 1000,
            errorRateThreshold: 0.05
          }
        }
      ],
      chains: {},
      nodes: {},
      monitoring: {
        enabled: true,
        interval: 5000,
        alerts: true,
        retentionDays: 30
      },
      fallback: {
        enabled: true,
        maxRetries: 3,
        retryDelay: 5000
      }
    };
  }

  /**
   * 生成版本号
   */
  private generateVersion(): string {
    return `v${Date.now()}`;
  }

  /**
   * 对象转YAML（简化实现）
   */
  private objectToYaml(obj: any, indent: number = 0): string {
    const spaces = ' '.repeat(indent);
    let yaml = '';

    for (const [key, value] of Object.entries(obj)) {
      if (value === null || value === undefined) {
        yaml += `${spaces}${key}: null\n`;
      } else if (typeof value === 'object' && !Array.isArray(value)) {
        yaml += `${spaces}${key}:\n`;
        yaml += this.objectToYaml(value, indent + 2);
      } else if (Array.isArray(value)) {
        yaml += `${spaces}${key}:\n`;
        for (const item of value) {
          yaml += `${spaces}- ${JSON.stringify(item)}\n`;
        }
      } else {
        yaml += `${spaces}${key}: ${JSON.stringify(value)}\n`;
      }
    }

    return yaml;
  }

  /**
   * YAML转对象（简化实现）
   */
  private yamlToObject(yaml: string): any {
    // 简化的YAML解析，实际应该使用专业的YAML库
    try {
      return JSON.parse(yaml.replace(/:\s+/g, ':').replace(/\n/g, ','));
    } catch {
      throw new Error('Failed to parse YAML');
    }
  }
}

/**
 * 配置验证器接口
 */
interface ConfigValidator {
  validate(config: any): ConfigValidationResult;
}

/**
 * 区块链配置验证器
 */
class ChainConfigValidator implements ConfigValidator {
  validate(config: ChainConfig): ConfigValidationResult {
    const errors: ConfigError[] = [];
    const warnings: ConfigWarning[] = [];

    if (!config.chainId) {
      errors.push({
        field: 'chainId',
        message: 'Chain ID is required',
        code: 'MISSING_CHAIN_ID'
      });
    }

    if (!config.name) {
      errors.push({
        field: 'name',
        message: 'Chain name is required',
        code: 'MISSING_CHAIN_NAME'
      });
    }

    if (!config.rpcUrl) {
      errors.push({
        field: 'rpcUrl',
        message: 'RPC URL is required',
        code: 'MISSING_RPC_URL'
      });
    }

    if (!Object.values(ChainType).includes(config.chainType)) {
      errors.push({
        field: 'chainType',
        message: 'Invalid chain type',
        code: 'INVALID_CHAIN_TYPE'
      });
    }

    if (config.gasPrice < 0) {
      errors.push({
        field: 'gasPrice',
        message: 'Gas price cannot be negative',
        code: 'INVALID_GAS_PRICE'
      });
    }

    return { valid: errors.length === 0, errors, warnings };
  }
}

/**
 * 节点配置验证器
 */
class NodeConfigValidator implements ConfigValidator {
  validate(config: RouteNode): ConfigValidationResult {
    const errors: ConfigError[] = [];
    const warnings: ConfigWarning[] = [];

    if (!config.id) {
      errors.push({
        field: 'id',
        message: 'Node ID is required',
        code: 'MISSING_NODE_ID'
      });
    }

    if (!config.address) {
      errors.push({
        field: 'address',
        message: 'Node address is required',
        code: 'MISSING_NODE_ADDRESS'
      });
    }

    if (config.load < 0 || config.load > config.capacity) {
      errors.push({
        field: 'load',
        message: 'Node load must be between 0 and capacity',
        code: 'INVALID_NODE_LOAD'
      });
    }

    if (config.latency < 0) {
      errors.push({
        field: 'latency',
        message: 'Node latency cannot be negative',
        code: 'INVALID_NODE_LATENCY'
      });
    }

    if (config.successRate < 0 || config.successRate > 1) {
      errors.push({
        field: 'successRate',
        message: 'Node success rate must be between 0 and 1',
        code: 'INVALID_NODE_SUCCESS_RATE'
      });
    }

    return { valid: errors.length === 0, errors, warnings };
  }
}

/**
 * 算法配置验证器
 */
class AlgorithmConfigValidator implements ConfigValidator {
  validate(config: RoutingAlgorithm): ConfigValidationResult {
    const errors: ConfigError[] = [];
    const warnings: ConfigWarning[] = [];

    if (!config.name) {
      errors.push({
        field: 'name',
        message: 'Algorithm name is required',
        code: 'MISSING_ALGORITHM_NAME'
      });
    }

    if (!config.version) {
      errors.push({
        field: 'version',
        message: 'Algorithm version is required',
        code: 'MISSING_ALGORITHM_VERSION'
      });
    }

    const weightFactors = config.weightFactors;
    const totalWeight = weightFactors.cost + weightFactors.time + 
                       weightFactors.reliability + weightFactors.liquidity;

    if (Math.abs(totalWeight - 1.0) > 0.01) {
      warnings.push({
        field: 'weightFactors',
        message: 'Weight factors do not sum to 1.0',
        suggestion: 'Consider normalizing weight factors for better results'
      });
    }

    return { valid: errors.length === 0, errors, warnings };
  }
}

/**
 * 策略配置验证器
 */
class StrategyConfigValidator implements ConfigValidator {
  validate(config: DynamicRoutingStrategy): ConfigValidationResult {
    const errors: ConfigError[] = [];
    const warnings: ConfigWarning[] = [];

    if (!config.name) {
      errors.push({
        field: 'name',
        message: 'Strategy name is required',
        code: 'MISSING_STRATEGY_NAME'
      });
    }

    const validTypes = ['load_balancing', 'cost_optimization', 'speed_optimization', 'reliability_focus'];
    if (!validTypes.includes(config.type)) {
      errors.push({
        field: 'type',
        message: 'Invalid strategy type',
        code: 'INVALID_STRATEGY_TYPE'
      });
    }

    return { valid: errors.length === 0, errors, warnings };
  }
}

/**
 * 配置变更监听器接口
 */
export interface ConfigChangeListener {
  onConfigChanged(
    oldConfig: RoutingConfig,
    newConfig: RoutingConfig,
    changes: ConfigChange[]
  ): Promise<void>;
}