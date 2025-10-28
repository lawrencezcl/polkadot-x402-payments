/**
 * Jest配置文件
 * 测试网测试框架的Jest配置
 */

module.exports = {
  // 测试环境
  testEnvironment: 'node',

  // 测试文件匹配模式
  testMatch: [
    '<rootDir>/tests/**/*.test.{js,ts}',
    '<rootDir>/unit-tests/**/*.test.{js,ts}',
    '<rootDir>/integration-tests/**/*.test.{js,ts}',
    '<rootDir>/e2e-tests/**/*.test.{js,ts}',
    '**/*.test.{js,ts}'
  ],

  // 忽略的路径
  testPathIgnorePatterns: [
    '/node_modules/',
    '/dist/',
    '/build/',
    '/coverage/',
    '/test-reports/'
  ],

  // 模块路径映射
  moduleNameMapping: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@tests/(.*)$': '<rootDir>/tests/$1'
  },

  // 转换配置
  transform: {
    '^.+\\.(js|ts)$': 'babel-jest'
  },

  // 忽略转换的文件
  transformIgnorePatterns: [
    '/node_modules/',
    '\\.pnp\\.[^\\/]+$'
  ],

  // 模块文件扩展名
  moduleFileExtensions: [
    'js',
    'ts',
    'json',
    'node'
  ],

  // 设置文件
  setupFilesAfterEnv: [
    '<rootDir>/test-environments/setup.js'
  ],

  // 全局变量
  globals: {
    'ts-jest': {
      tsconfig: {
        esModuleInterop: true,
        allowSyntheticDefaultImports: true
      }
    }
  },

  // 覆盖率配置
  collectCoverage: true,
  coverageDirectory: 'test-reports/coverage',
  coverageReporters: [
    'text',
    'text-summary',
    'html',
    'lcov',
    'json'
  ],
  coveragePathIgnorePatterns: [
    '/node_modules/',
    '/test-reports/',
    '/coverage/',
    '/dist/',
    '/build/',
    '/test-environments/setup.js',
    '/test-data/',
    '/validation-tools/',
    '/test-scripts/'
  ],
  collectCoverageFrom: [
    'src/**/*.{js,ts}',
    '!src/**/*.d.ts',
    '!src/**/*.test.{js,ts}',
    '!src/**/*.spec.{js,ts}',
    '!src/**/index.{js,ts}',
    '!src/**/types.{js,ts}',
    '!src/**/constants.{js,ts}'
  ],

  // 覆盖率阈值
  coverageThreshold: {
    global: {
      branches: 70,
      functions: 70,
      lines: 70,
      statements: 70
    },
    './src/': {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80
    }
  },

  // 报告配置
  reporters: [
    'default',
    [
      'jest-html-reporters',
      {
        publicPath: 'test-reports/html',
        filename: 'test-report.html',
        expand: true,
        hideIcon: false,
        pageTitle: '测试网测试报告',
        inlineAssets: true
      }
    ],
    [
      'jest-junit',
      {
        outputDirectory: 'test-reports/junit',
        outputName: 'junit.xml',
        suiteName: 'TestNet Tests',
        addFileAttribute: 'true',
        addBrowserAttribute: 'true',
        ancestorSeparator: ' › ',
        usePathForSuiteName: 'true'
      }
    ]
  ],

  // 测试超时时间
  testTimeout: 30000,

  // 并行配置
  maxWorkers: '50%',

  // 详细输出
  verbose: true,

  // 清除模拟
  clearMocks: true,
  restoreMocks: true,

  // 错误时停止
  bail: false,

  // 强制退出
  forceExit: true,

  // 检测打开的句柄
  detectOpenHandles: true,

  // 最大并发快照
  maxConcurrency: 5,

  // 快照配置
  snapshotSerializers: [],

  // 自定义匹配器
  setupFilesAfterEnv: [
    '<rootDir>/test-environments/setup.js'
  ],

  // 测试环境选项
  testEnvironmentOptions: {
    // Node.js环境选项
  },

  // 监听插件
  watchPlugins: [
    'jest-watch-typeahead/filename',
    'jest-watch-typeahead/testname'
  ],

  // 项目配置
  projects: [
    {
      displayName: 'unit-tests',
      testMatch: ['<rootDir>/unit-tests/**/*.test.{js,ts}'],
      testEnvironment: 'node',
      collectCoverageFrom: [
        'src/**/*.{js,ts}',
        '!src/**/*.d.ts',
        '!src/**/*.test.{js,ts}',
        '!src/**/*.spec.{js,ts}'
      ]
    },
    {
      displayName: 'integration-tests',
      testMatch: ['<rootDir>/integration-tests/**/*.test.{js,ts}'],
      testEnvironment: 'node',
      setupFilesAfterEnv: [
        '<rootDir>/test-environments/setup.js',
        '<rootDir>/test-environments/integration-setup.js'
      ],
      collectCoverageFrom: [
        'src/**/*.{js,ts}',
        '!src/**/*.d.ts',
        '!src/**/*.test.{js,ts}',
        '!src/**/*.spec.{js,ts}',
        '!src/**/*.integration.{js,ts}'
      ]
    },
    {
      displayName: 'e2e-tests',
      testMatch: ['<rootDir>/e2e-tests/**/*.test.{js,ts}'],
      testEnvironment: 'node',
      setupFilesAfterEnv: [
        '<rootDir>/test-environments/setup.js',
        '<rootDir>/test-environments/e2e-setup.js'
      ],
      collectCoverage: false,
      testTimeout: 60000
    }
  ],

  // 运行器配置
  runner: 'jest-runner',

  // 通知配置
  notify: false,
  notifyMode: 'failure-change',

  // 测试结果处理器
  testResultsProcessor: undefined,

  // 自定义解析器
  resolver: undefined,

  // 依赖提取器
  dependencyExtractor: undefined,

  // 哈希算法
  haste: {
    computeSha1: true,
    throwOnModuleCollision: true
  },

  // 模块目录
  roots: [
    '<rootDir>',
    '<rootDir>/src',
    '<rootDir>/tests'
  ],

  // 缓存配置
  cache: true,
  cacheDirectory: '<rootDir>/.jest-cache',

  // 配置文件路径
  config: undefined,

  // 错误时显示帮助
  errorOnDeprecated: false,

  // 扩展配置
  extendConfig: undefined,

  // 过滤器
  filter: undefined,

  // 强制元数据
  forceMetadataRead: false,

  // 身份验证
  id: undefined,

  // 忽略匹配器
  ignoreMatch: undefined,

  // 注入Globals
  injectGlobals: true,

  // 列表文件
  listTests: false,

  // 日志配置
  logHeapUsage: true,

  // 详细程度
  silent: false,

  // 测试调度器
  testScheduler: 'jest-circus',

  // 测试顺序
  testSequencer: '@jest/test-sequencer',

  // 计时器模拟
  timers: 'real',

  // 更新快照
  updateSnapshot: 'interactive',

  // 使用UTC
  useStderr: false,

  // 观察配置
  watchman: true
};