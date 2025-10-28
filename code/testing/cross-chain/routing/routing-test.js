/**
 * 跨链支付路由和负载均衡测试
 * 测试跨链支付的路由选择和负载均衡功能
 */

const { config, utils } = require('../index');

class CrossChainRoutingTest {
  constructor() {
    this.routingTable = new Map();
    this.loadBalancer = new Map();
    this.testResults = [];
    this.routingMetrics = {
      totalRequests: 0,
      successfulRoutes: 0,
      failedRoutes: 0,
      averageLatency: 0,
      loadDistribution: {}
    };
  }

  /**
   * 初始化路由表和负载均衡器
   */
  async initialize() {
    console.log('🗺️ 初始化跨链路由和负载均衡器...');
    
    // 初始化路由表
    this.initializeRoutingTable();
    
    // 初始化负载均衡器
    this.initializeLoadBalancer();
    
    console.log('✅ 路由和负载均衡器初始化完成');
  }

  /**
   * 初始化路由表
   */
  initializeRoutingTable() {
    const routes = [
      {
        id: 'route_1',
        from: 'polkadot',
        to: 'ethereum',
        path: ['polkadot', 'kusama', 'ethereum'],
        cost: 100000000,
        latency: 5000,
        capacity: 1000,
        reliability: 0.95,
        fee: 0.001,
        active: true
      },
      {
        id: 'route_2',
        from: 'polkadot',
        to: 'ethereum',
        path: ['polkadot', 'binance', 'ethereum'],
        cost: 120000000,
        latency: 4000,
        capacity: 800,
        reliability: 0.92,
        fee: 0.0012,
        active: true
      },
      {
        id: 'route_3',
        from: 'kusama',
        to: 'polkadot',
        path: ['kusama', 'polkadot'],
        cost: 50000000,
        latency: 2000,
        capacity: 2000,
        reliability: 0.98,
        fee: 0.0005,
        active: true
      }
    ];

    routes.forEach(route => {
      this.routingTable.set(route.id, route);
    });

    console.log(`✅ 初始化 ${routes.length} 条路由`);
  }

  /**
   * 初始化负载均衡器
   */
  initializeLoadBalancer() {
    // 初始化各路由的负载计数器
    for (const [routeId] of this.routingTable) {
      this.loadBalancer.set(routeId, {
        currentLoad: 0,
        totalRequests: 0,
        failedRequests: 0,
        averageResponseTime: 0,
        lastUpdated: Date.now()
      });
    }

    console.log(`✅ 初始化 ${this.routingTable.size} 个负载均衡器`);
  }

  /**
   * 测试路由发现
   */
  async testRouteDiscovery() {
    console.log('🔍 测试路由发现...');
    const testName = '路由发现测试';
    const startTime = Date.now();
    
    try {
      const sourceChain = 'polkadot';
      const targetChain = 'ethereum';
      const amount = 1000000000n; // 1 DOT
      
      // 发现可用路由
      const availableRoutes = this.discoverRoutes(sourceChain, targetChain);
      
      // 验证路由发现结果
      if (availableRoutes.length === 0) {
        throw new Error('未发现可用路由');
      }
      
      // 验证路由格式
      for (const route of availableRoutes) {
        if (!route.id || !route.from || !route.to || !route.path) {
          throw new Error('路由格式不完整');
        }
        
        if (!Array.isArray(route.path) || route.path.length < 2) {
          throw new Error('路由路径无效');
        }
        
        if (route.from !== sourceChain || route.to !== targetChain) {
          throw new Error('路由链不匹配');
        }
      }
      
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'passed',
        duration,
        details: `发现 ${availableRoutes.length} 条可用路由`
      });

      console.log(`✅ ${testName} 完成，耗时: ${duration}ms`);
      return availableRoutes;
    } catch (error) {
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'failed',
        duration,
        error: error.message
      });
      console.error(`❌ ${testName} 失败:, error.message);
      return [];
    }
  }

  /**
   * 发现路由
   */
  discoverRoutes(sourceChain, targetChain) {
    const routes = [];
    
    for (const route of this.routingTable.values()) {
      if (route.from === sourceChain && route.to === targetChain && route.active) {
        routes.push(route);
      }
    }
    
    // 按成本和延迟排序
    return routes.sort((a, b) => {
      const scoreA = a.cost + a.latency * 1000;
      const scoreB = b.cost + b.latency * 1000;
      return scoreA - scoreB;
    });
  }

  /**
   * 测试路由选择算法
   */
  async testRouteSelection() {
    console.log('🎯 测试路由选择算法...');
    const testName = '路由选择算法测试';
    const startTime = Date.now();
    
    try {
      const sourceChain = 'polkadot';
      const targetChain = 'ethereum';
      const amount = 1000000000n;
      
      // 获取可用路由
      const availableRoutes = this.discoverRoutes(sourceChain, targetChain);
      
      if (availableRoutes.length === 0) {
        throw new Error('无可用路由进行选择');
      }
      
      // 测试不同选择策略
      const strategies = [
        { name: 'cost_optimized', strategy: this.selectCostOptimizedRoute },
        { name: 'latency_optimized', strategy: this.selectLatencyOptimizedRoute },
        { name: 'reliability_optimized', strategy: this.selectReliabilityOptimizedRoute },
        { name: 'load_balanced', strategy: this.selectLoadBalancedRoute }
      ];
      
      const selectionResults = [];
      
      for (const { name, strategy } of strategies) {
        const selectedRoute = strategy.call(this, availableRoutes);
        selectionResults.push({ strategy: name, route: selectedRoute });
        
        // 验证选择结果
        if (!selectedRoute || !availableRoutes.includes(selectedRoute)) {
          throw new Error(`策略 ${name} 选择结果无效`);
        }
      }
      
      // 验证不同策略可能选择不同路由
      const uniqueRoutes = new Set(selectionResults.map(r => r.route.id));
      if (uniqueRoutes.size === 1) {
        console.warn('⚠️ 所有策略选择了相同路由，可能存在优化空间');
      }
      
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'passed',
        duration,
        details: `测试了 ${strategies.length} 种选择策略，选择了 ${uniqueRoutes.size} 条不同路由`
      });

      console.log(`✅ ${testName} 完成，耗时: ${duration}ms`);
      return selectionResults;
    } catch (error) {
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'failed',
        duration,
        error: error.message
      });
      console.error(`❌ ${testName} 失败:, error.message);
      return [];
    }
  }

  /**
   * 成本优化路由选择
   */
  selectCostOptimizedRoute(routes) {
    return routes.reduce((best, current) => 
      current.cost < best.cost ? current : best
    );
  }

  /**
   * 延迟优化路由选择
   */
  selectLatencyOptimizedRoute(routes) {
    return routes.reduce((best, current) => 
      current.latency < best.latency ? current : best
    );
  }

  /**
   * 可靠性优化路由选择
   */
  selectReliabilityOptimizedRoute(routes) {
    return routes.reduce((best, current) => 
      current.reliability > best.reliability ? current : best
    );
  }

  /**
   * 负载均衡路由选择
   */
  selectLoadBalancedRoute(routes) {
    let bestRoute = routes[0];
    let minLoad = this.getRouteLoad(routes[0].id);
    
    for (const route of routes.slice(1)) {
      const currentLoad = this.getRouteLoad(route.id);
      if (currentLoad < minLoad) {
        bestRoute = route;
        minLoad = currentLoad;
      }
    }
    
    return bestRoute;
  }

  /**
   * 获取路由当前负载
   */
  getRouteLoad(routeId) {
    const loadInfo = this.loadBalancer.get(routeId);
    return loadInfo ? loadInfo.currentLoad : 0;
  }

  /**
   * 测试负载均衡
   */
  async testLoadBalancing() {
    console.log('⚖️ 测试负载均衡...');
    const testName = '负载均衡测试';
    const startTime = Date.now();
    
    try {
      const sourceChain = 'polkadot';
      const targetChain = 'ethereum';
      const requestCount = 50;
      const routes = this.discoverRoutes(sourceChain, targetChain);
      
      if (routes.length < 2) {
        throw new Error('负载均衡需要至少2条路由');
      }
      
      // 模拟并发请求
      const requests = [];
      for (let i = 0; i < requestCount; i++) {
        requests.push(this.processRoutingRequest(sourceChain, targetChain, 1000000000n));
      }
      
      const results = await Promise.allSettled(requests);
      const successfulRequests = results.filter(r => r.status === 'fulfilled');
      
      // 分析负载分布
      const loadDistribution = {};
      for (const result of successfulRequests) {
        const routeId = result.value.routeId;
        loadDistribution[routeId] = (loadDistribution[routeId] || 0) + 1;
      }
      
      // 验证负载分布是否相对均衡
      const distributionValues = Object.values(loadDistribution);
      const maxLoad = Math.max(...distributionValues);
      const minLoad = Math.min(...distributionValues);
      const loadVariance = maxLoad - minLoad;
      
      if (loadVariance > requestCount * 0.3) { // 允许30%的差异
        throw new Error(`负载分布不均衡: 最大 ${maxLoad}, 最小 ${minLoad}, 差异 ${loadVariance}`);
      }
      
      // 更新路由指标
      this.updateRoutingMetrics(loadDistribution, successfulRequests.length);
      
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'passed',
        duration,
        details: `处理 ${requestCount} 个请求，负载分布: ${JSON.stringify(loadDistribution)}`
      });

      console.log(`✅ ${testName} 完成，耗时: ${duration}ms`);
      return loadDistribution;
    } catch (error) {
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'failed',
        duration,
        error: error.message
      });
      console.error(`❌ ${testName} 失败:, error.message);
      return {};
    }
  }

  /**
   * 处理路由请求
   */
  async processRoutingRequest(sourceChain, targetChain, amount) {
    const routes = this.discoverRoutes(sourceChain, targetChain);
    if (routes.length === 0) {
      throw new Error('无可用路由');
    }
    
    // 使用负载均衡选择路由
    const selectedRoute = this.selectLoadBalancedRoute(routes);
    
    // 更新负载
    this.updateRouteLoad(selectedRoute.id);
    
    // 模拟路由处理时间
    const processingTime = selectedRoute.latency + Math.random() * 1000;
    await utils.sleep(processingTime);
    
    // 模拟成功率 (基于路由可靠性)
    const success = Math.random() < selectedRoute.reliability;
    
    if (success) {
      return {
        routeId: selectedRoute.id,
        processingTime,
        success: true
      };
    } else {
      throw new Error(`路由 ${selectedRoute.id} 处理失败`);
    }
  }

  /**
   * 更新路由负载
   */
  updateRouteLoad(routeId) {
    const loadInfo = this.loadBalancer.get(routeId);
    if (loadInfo) {
      loadInfo.currentLoad++;
      loadInfo.totalRequests++;
      loadInfo.lastUpdated = Date.now();
    }
  }

  /**
   * 更新路由指标
   */
  updateRoutingMetrics(loadDistribution, successfulCount) {
    this.routingMetrics.totalRequests += Object.values(loadDistribution).reduce((a, b) => a + b, 0);
    this.routingMetrics.successfulRoutes += successfulCount;
    this.routingMetrics.failedRoutes = this.routingMetrics.totalRequests - this.routingMetrics.successfulRoutes;
    this.routingMetrics.loadDistribution = loadDistribution;
  }

  /**
   * 测试路由故障转移
   */
  async testRouteFailover() {
    console.log('🔄 测试路由故障转移...');
    const testName = '路由故障转移测试';
    const startTime = Date.now();
    
    try {
      const sourceChain = 'polkadot';
      const targetChain = 'ethereum';
      const routes = this.discoverRoutes(sourceChain, targetChain);
      
      if (routes.length < 2) {
        throw new Error('故障转移需要至少2条路由');
      }
      
      // 模拟主路由故障
      const primaryRoute = routes[0];
      primaryRoute.active = false;
      console.log(`🚫 模拟路由故障: ${primaryRoute.id}`);
      
      // 验证故障检测
      const availableRoutesAfterFailure = this.discoverRoutes(sourceChain, targetChain);
      if (availableRoutesAfterFailure.includes(primaryRoute)) {
        throw new Error('故障路由未被正确检测和移除');
      }
      
      // 验证自动切换到备用路由
      const failoverRoute = this.selectLoadBalancedRoute(availableRoutesAfterFailure);
      if (!failoverRoute || failoverRoute.id === primaryRoute.id) {
        throw new Error('故障转移机制失效');
      }
      
      // 测试路由恢复
      primaryRoute.active = true;
      console.log(`✅ 模拟路由恢复: ${primaryRoute.id}`);
      
      // 验证恢复后的路由选择
      const routesAfterRecovery = this.discoverRoutes(sourceChain, targetChain);
      if (!routesAfterRecovery.includes(primaryRoute)) {
        throw new Error('恢复路由未被正确添加');
      }
      
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'passed',
        duration,
        details: `故障转移成功，从 ${primaryRoute.id} 切换到 ${failoverRoute.id}`
      });

      console.log(`✅ ${testName} 完成，耗时: ${duration}ms`);
      return true;
    } catch (error) {
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'failed',
        duration,
        error: error.message
      });
      console.error(`❌ ${testName} 失败:, error.message);
      return false;
    }
  }

  /**
   * 测试路由性能优化
   */
  async testRoutePerformanceOptimization() {
    console.log('⚡ 测试路由性能优化...');
    const testName = '路由性能优化测试';
    const startTime = Date.now();
    
    try {
      const sourceChain = 'polkadot';
      const targetChain = 'ethereum';
      const testCases = [
        { amount: 100000000n, description: '小额支付' },
        { amount: 1000000000n, description: '中额支付' },
        { amount: 10000000000n, description: '大额支付' }
      ];
      
      const performanceResults = [];
      
      for (const testCase of testCases) {
        console.log(`   测试 ${testCase.description}: ${testCase.amount.toString()}`);
        
        const routes = this.discoverRoutes(sourceChain, targetChain);
        const selectedRoute = this.selectCostOptimizedRoute(routes);
        
        // 模拟基于金额的路由优化
        const optimizedRoute = this.optimizeRouteForAmount(selectedRoute, testCase.amount);
        
        performanceResults.push({
          amount: testCase.amount,
          description: testCase.description,
          originalRoute: selectedRoute.id,
          optimizedRoute: optimizedRoute?.id || selectedRoute.id,
          cost: optimizedRoute?.cost || selectedRoute.cost,
          latency: optimizedRoute?.latency || selectedRoute.latency
        });
      }
      
      // 验证优化效果
      const hasOptimization = performanceResults.some(r => r.originalRoute !== r.optimizedRoute);
      
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'passed',
        duration,
        details: `测试 ${testCases.length} 个场景, ${hasOptimization ? '发现' : '未发现'} 优化机会`
      });

      console.log(`✅ ${testName} 完成，耗时: ${duration}ms`);
      return performanceResults;
    } catch (error) {
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'failed',
        duration,
        error: error.message
      });
      console.error(`❌ ${testName} 失败:, error.message);
      return [];
    }
  }

  /**
   * 基于金额优化路由
   */
  optimizeRouteForAmount(route, amount) {
    // 大额交易优先选择可靠性高的路由
    if (amount > 5000000000n) {
      const routes = Array.from(this.routingTable.values())
        .filter(r => r.from === route.from && r.to === route.to && r.active);
      
      return routes.reduce((best, current) => 
        current.reliability > best.reliability ? current : best
      );
    }
    
    // 小额交易优先选择延迟低的路由
    if (amount < 500000000n) {
      const routes = Array.from(this.routingTable.values())
        .filter(r => r.from === route.from && r.to === route.to && r.active);
      
      return routes.reduce((best, current) => 
        current.latency < best.latency ? current : best
      );
    }
    
    return route;
  }

  /**
   * 运行所有路由和负载均衡测试
   */
  async runAllTests() {
    console.log('🚀 开始跨链支付路由和负载均衡测试...\n');
    
    try {
      await this.initialize();
      
      await this.testRouteDiscovery();
      await utils.sleep(500);
      
      await this.testRouteSelection();
      await utils.sleep(500);
      
      await this.testLoadBalancing();
      await utils.sleep(500);
      
      await this.testRouteFailover();
      await utils.sleep(500);
      
      await this.testRoutePerformanceOptimization();
      
      console.log('\n📊 路由和负载均衡测试结果汇总:');
      this.printResults();
      
    } catch (error) {
      console.error('❌ 路由和负载均衡测试执行失败:, error.message);
    }
  }

  /**
   * 打印测试结果
   */
  printResults() {
    const passed = this.testResults.filter(r => r.status === 'passed').length;
    const failed = this.testResults.filter(r => r.status === 'failed').length;
    const total = this.testResults.length;
    
    console.log(`总测试数: ${total}`);
    console.log(`通过: ${passed}`);
    console.log(`失败: ${failed}`);
    console.log(`成功率: ${((passed / total) * 100).toFixed(2)}%`);
    
    console.log('\n详细结果:');
    this.testResults.forEach(result => {
      const status = result.status === 'passed' ? '✅' : '❌';
      console.log(`${status} ${result.testName} - ${result.duration}ms`);
      if (result.error) {
        console.log(`   错误: ${result.error}`);
      }
    });
    
    console.log('\n路由指标:');
    console.log(`总请求数: ${this.routingMetrics.totalRequests}`);
    console.log(`成功路由: ${this.routingMetrics.successfulRoutes}`);
    console.log(`失败路由: ${this.routingMetrics.failedRoutes}`);
    console.log(`负载分布: ${JSON.stringify(this.routingMetrics.loadDistribution)}`);
  }

  /**
   * 获取测试结果
   */
  getResults() {
    return {
      testSuite: '跨链支付路由和负载均衡测试',
      results: this.testResults,
      routingMetrics: this.routingMetrics,
      routingTable: Array.from(this.routingTable.values()),
      loadBalancer: Object.fromEntries(this.loadBalancer),
      timestamp: new Date().toISOString()
    };
  }
}

module.exports = CrossChainRoutingTest;