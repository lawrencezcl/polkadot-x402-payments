/**
 * 跨链支付测试类型定义
 */

// 测试结果类型
export interface TestResult {
  id: string;
  name: string;
  suite: string;
  status: 'passed' | 'failed' | 'skipped';
  duration: number;
  type: 'unit' | 'integration' | 'performance' | 'security' | 'e2e';
  category: string;
  metrics?: Record<string, number>;
  error?: string;
  stack?: string;
  timestamp: number;
}

// 测试套件类型
export interface TestSuite {
  name: string;
  description: string;
  tests: TestResult[];
  startTime: number;
  endTime: number;
  duration: number;
}

// 性能指标类型
export interface PerformanceMetrics {
  avgResponseTime: number;
  p95ResponseTime: number;
  p99ResponseTime: number;
  throughput: number;
  errorRate: number;
  concurrency: number;
  memoryUsage: number;
  cpuUsage: number;
}

// 安全审计类型
export interface SecurityAudit {
  category: string;
  status: 'passed' | 'failed' | 'warning';
  score: number;
  findings: SecurityFinding[];
  recommendations: string[];
}

// 安全发现类型
export interface SecurityFinding {
  id: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  title: string;
  description: string;
  impact: string;
  recommendation: string;
  status: 'open' | 'fixed' | 'accepted';
}

// 跨链转移类型
export interface CrossChainTransfer {
  id: string;
  fromChain: string;
  toChain: string;
  asset: string;
  amount: string;
  sender: string;
  recipient: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  fee: string;
  timestamp: number;
  confirmations: number;
  blockNumber?: number;
  transactionHash?: string;
}

// 路由信息类型
export interface RouteInfo {
  id: string;
  chains: string[];
  hops: RouteHop[];
  estimatedTime: number;
  estimatedCost: string;
  reliability: number;
  status: 'active' | 'inactive' | 'maintenance';
}

// 路由跳跃类型
export interface RouteHop {
  from: string;
  to: string;
  bridge: string;
  fee: string;
  time: number;
}

// 负载均衡器类型
export interface LoadBalancerConfig {
  algorithms: string[];
  defaultAlgorithm: string;
  healthCheckInterval: number;
  unhealthyThreshold: number;
  healthyThreshold: number;
}

// 链信息类型
export interface ChainInfo {
  id: string;
  name: string;
  endpoint: string;
  priority: number;
  capacity: number;
  currentLoad: number;
  status: 'active' | 'inactive' | 'maintenance';
  lastHealthCheck: number;
  responseTime: number;
  successRate: number;
}

// 资产信息类型
export interface AssetInfo {
  symbol: string;
  name: string;
  decimals: number;
  chainId: string;
  contractAddress?: string;
  isNative: boolean;
  metadata: Record<string, any>;
}

// 余额信息类型
export interface BalanceInfo {
  address: string;
  asset: string;
  balance: string;
  lastUpdated: number;
  confirmations: number;
}

// 证明类型
export interface ProofData {
  proofData: string;
  publicInputs: string[];
  algorithm: string;
  timestamp: number;
}

// 默克尔证明类型
export interface MerkleProof {
  leaf: string;
  proof: string[];
  root: string;
  index: number;
}

// 验证结果类型
export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  confirmations?: number;
  requiredConfirmations?: number;
}

// 系统状态类型
export interface SystemStatus {
  overall: 'healthy' | 'degraded' | 'unhealthy';
  components: ComponentStatus[];
  timestamp: number;
  uptime: number;
}

// 组件状态类型
export interface ComponentStatus {
  name: string;
  status: 'healthy' | 'degraded' | 'unhealthy';
  responseTime: number;
  lastCheck: number;
  error?: string;
}

// 监控告警类型
export interface MonitoringAlert {
  id: string;
  type: 'error' | 'warning' | 'info';
  source: string;
  message: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  timestamp: number;
  resolved: boolean;
}

// 测试配置类型
export interface TestConfig {
  environment: 'development' | 'staging' | 'production';
  timeout: number;
  retries: number;
  parallel: boolean;
  coverage: boolean;
  reporting: {
    format: 'json' | 'html' | 'markdown';
    output: string;
  };
}

// 性能基准类型
export interface PerformanceBenchmark {
  name: string;
  target: number;
  actual: number;
  unit: string;
  status: 'passed' | 'failed';
  deviation: number;
}

// 测试环境配置类型
export interface TestEnvironmentConfig {
  polkadot: {
    endpoint: string;
    chainId: string;
    parachainId: string;
    wsEndpoint: string;
  };
  ethereum: {
    endpoint: string;
    chainId: string;
    bridgeAddress: string;
    tokenAddress: string;
  };
  binance: {
    endpoint: string;
    chainId: string;
    bridgeAddress: string;
  };
  polygon: {
    endpoint: string;
    chainId: string;
    bridgeAddress: string;
  };
}

// 集成测试类型
export interface IntegrationTest {
  id: string;
  name: string;
  description: string;
  steps: TestStep[];
  expectedResult: string;
  actualResult?: string;
  status: 'pending' | 'running' | 'passed' | 'failed';
  duration?: number;
}

// 测试步骤类型
export interface TestStep {
  id: string;
  name: string;
  action: string;
  parameters: Record<string, any>;
  expectedResult: string;
  actualResult?: string;
  status: 'pending' | 'passed' | 'failed';
  duration?: number;
}

// 端到端测试类型
export interface E2ETest {
  id: string;
  scenario: string;
  userJourney: UserStep[];
  assertions: Assertion[];
  status: 'pending' | 'running' | 'passed' | 'failed';
  screenshots?: string[];
  videos?: string[];
}

// 用户步骤类型
export interface UserStep {
  action: string;
  selector: string;
  value?: string;
  waitFor?: string;
  screenshot?: boolean;
}

// 断言类型
export interface Assertion {
  type: 'text' | 'visible' | 'enabled' | 'disabled' | 'attribute';
  selector: string;
  expected: string;
  actual?: string;
  passed?: boolean;
}

// 压力测试类型
export interface StressTest {
  name: string;
  duration: number;
  concurrentUsers: number;
  rampUpTime: number;
  rampDownTime: number;
  targetRPS: number;
  results: StressTestResult;
}

// 压力测试结果类型
export interface StressTestResult {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  avgResponseTime: number;
  p95ResponseTime: number;
  p99ResponseTime: number;
  throughput: number;
  errorRate: number;
  timestamp: number;
}

// 混沌测试类型
export interface ChaosTest {
  name: string;
  fault: string;
  duration: number;
  expectedBehavior: string;
  actualBehavior?: string;
  status: 'pending' | 'running' | 'passed' | 'failed';
}

// 回归测试类型
export interface RegressionTest {
  id: string;
  name: string;
  previousResult: 'passed' | 'failed';
  currentResult: 'passed' | 'failed';
  status: 'improved' | 'regressed' | 'stable';
  changes: string[];
}

// 测试报告摘要类型
export interface TestReportSummary {
  totalTests: number;
  passedTests: number;
  failedTests: number;
  skippedTests: number;
  successRate: number;
  totalDuration: number;
  avgTestDuration: number;
  slowestTests: TestResult[];
  fastestTests: TestResult[];
  coverage: {
    lines: number;
    branches: number;
    functions: number;
    statements: number;
  };
}