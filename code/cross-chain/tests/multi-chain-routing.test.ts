/**
 * 多链路由和负载均衡测试
 * 测试跨链支付系统中的路由选择和负载均衡功能
 */

import { describe, test, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { MultiChainRouter } from '../optimization/multi-chain-router';
import { LoadBalancer } from '../optimization/load-balancer';
import { RouteOptimizer } from '../optimization/route-optimizer';
import { ChainSelector } from '../optimization/chain-selector';

describe('多链路由和负载均衡', () => {
  let router: MultiChainRouter;
  let loadBalancer: LoadBalancer;
  let routeOptimizer: RouteOptimizer;
  let chainSelector: ChainSelector;

  beforeEach(() => {
    // 初始化多链路由器
    router = new MultiChainRouter({
      chains: {
        polkadot: {
          id: 'polkadot',
          name: 'Polkadot',
          endpoint: 'ws://localhost:9944',
          priority: 1,
          capacity: 1000,
          currentLoad: 0,
          status: 'active'
        },
        ethereum: {
          id: 'ethereum',
          name: 'Ethereum',
          endpoint: 'http://localhost:8545',
          priority: 2,
          capacity: 500,
          currentLoad: 0,
          status: 'active'
        },
        binance: {
          id: 'binance',
          name: 'Binance Smart Chain',
          endpoint: 'https://bsc-dataseed.binance.org',
          priority: 3,
          capacity: 800,
          currentLoad: 0,
          status: 'active'
        },
        polygon: {
          id: 'polygon',
          name: 'Polygon',
          endpoint: 'https://polygon-rpc.com',
          priority: 4,
          capacity: 600,
          currentLoad: 0,
          status: 'active'
        }
      },
      config: {
        maxRoutes: 10,
        timeout: 30000,
        retryAttempts: 3,
        enableLoadBalancing: true,
        enableRouteOptimization: true
      }
    });

    // 初始化负载均衡器
    loadBalancer = new LoadBalancer({
      algorithms: ['round-robin', 'least-connections', 'weighted'],
      defaultAlgorithm: 'least-connections',
      healthCheckInterval: 30000,
      unhealthyThreshold: 3,
      healthyThreshold: 2
    });

    // 初始化路由优化器
    routeOptimizer = new RouteOptimizer({
      metrics: {
        latency: 0.4,
        throughput: 0.3,
        reliability: 0.2,
        cost: 0.1
      },
      optimizationTarget: 'latency',
      updateInterval: 60000
    });

    // 初始化链选择器
    chainSelector = new ChainSelector({
      selectionCriteria: {
        asset: 'DOT',
        amount: '100',
        fromChain: 'polkadot',
        toChain: 'ethereum',
        timePreference: 'normal',
        costPreference: 'low'
      }
    });
  });

  afterEach(async () => {
    if (router) {
      await router.cleanup();
    }
    if (loadBalancer) {
      await loadBalancer.cleanup();
    }
    if (routeOptimizer) {
      await routeOptimizer.cleanup();
    }
    if (chainSelector) {
      await chainSelector.cleanup();
    }
  });

  describe('多链路由器', () => {
    test('应该初始化多链路由器', () => {
      expect(router).toBeDefined();
      expect(router.getChains()).toHaveLength(4);
      expect(router.getConfig()).toBeDefined();
    });

    test('应该找到最优路由', async () => {
      const transferRequest = {
        fromChain: 'polkadot',
        toChain: 'ethereum',
        asset: 'DOT',
        amount: '100',
        recipient: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a',
        sender: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        preferences: {
          speed: 'fast',
          cost: 'low',
          reliability: 'high'
        }
      };

      const routes = await router.findOptimalRoutes(transferRequest);
      
      expect(Array.isArray(routes)).toBe(true);
      expect(routes.length).toBeGreaterThan(0);
      expect(routes[0]).toHaveProperty('routeId');
      expect(routes[0]).toHaveProperty('chains');
      expect(routes[0]).toHaveProperty('estimatedTime');
      expect(routes[0]).toHaveProperty('estimatedCost');
      expect(routes[0]).toHaveProperty('reliability');
    });

    test('应该处理跨多个链的路由', async () => {
      const multiChainRequest = {
        fromChain: 'polkadot',
        toChain: 'polygon',
        asset: 'DOT',
        amount: '500',
        recipient: '0x1234567890123456789012345678901234567890',
        sender: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        intermediateChains: ['ethereum', 'binance']
      };

      const routes = await router.findOptimalRoutes(multiChainRequest);
      
      expect(routes.length).toBeGreaterThan(0);
      routes.forEach(route => {
        expect(route.chains).toContain('polkadot');
        expect(route.chains).toContain('polygon');
        if (route.chains.length > 2) {
          expect(route.chains).toContain('ethereum');
        }
      });
    });

    test('应该验证路由可用性', async () => {
      const route = {
        routeId: 'route_123',
        chains: ['polkadot', 'ethereum'],
        hops: [
          { from: 'polkadot', to: 'ethereum', bridge: 'polkadot-ethereum-bridge' }
        ],
        status: 'active'
      };

      const isAvailable = await router.isRouteAvailable(route);
      
      expect(isAvailable).toBe(true);
    });

    test('应该处理路由故障转移', async () => {
      const primaryRoute = {
        routeId: 'route_primary',
        chains: ['polkadot', 'ethereum'],
        status: 'active'
      };

      const fallbackRoutes = [
        {
          routeId: 'route_fallback_1',
          chains: ['polkadot', 'binance', 'ethereum'],
          status: 'active'
        },
        {
          routeId: 'route_fallback_2',
          chains: ['polkadot', 'polygon', 'ethereum'],
          status: 'active'
        }
      ];

      // 模拟主路由故障
      await router.markRouteAsDown(primaryRoute.routeId);
      
      const newRoute = await router.getFallbackRoute(primaryRoute.routeId, fallbackRoutes);
      
      expect(newRoute).toBeDefined();
      expect(newRoute.routeId).not.toBe(primaryRoute.routeId);
      expect(newRoute.status).toBe('active');
    });
  });

  describe('负载均衡器', () => {
    test('应该初始化负载均衡器', () => {
      expect(loadBalancer).toBeDefined();
      expect(loadBalancer.getAlgorithms()).toContain('round-robin');
      expect(loadBalancer.getAlgorithms()).toContain('least-connections');
    });

    test('应该使用轮询算法选择链', async () => {
      const chains = ['polkadot', 'ethereum', 'binance', 'polygon'];
      
      const selections = [];
      for (let i = 0; i < 8; i++) {
        const selected = await loadBalancer.selectChain(chains, 'round-robin');
        selections.push(selected);
      }

      // 轮询应该均匀分布
      const distribution = selections.reduce((acc, chain) => {
        acc[chain] = (acc[chain] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      expect(Object.values(distribution)).toEqual([2, 2, 2, 2]);
    });

    test('应该使用最少连接算法选择链', async () => {
      const chains = ['polkadot', 'ethereum', 'binance'];
      
      // 模拟连接数
      loadBalancer.setConnectionCount('polkadot', 5);
      loadBalancer.setConnectionCount('ethereum', 2);
      loadBalancer.setConnectionCount('binance', 8);

      const selected = await loadBalancer.selectChain(chains, 'least-connections');
      
      expect(selected).toBe('ethereum'); // 最少连接数
    });

    test('应该使用加权算法选择链', async () => {
      const chains = ['polkadot', 'ethereum', 'binance'];
      
      // 设置权重
      loadBalancer.setWeight('polkadot', 3);
      loadBalancer.setWeight('ethereum', 1);
      loadBalancer.setWeight('binance', 2);

      const selections = [];
      for (let i = 0; i < 6; i++) {
        const selected = await loadBalancer.selectChain(chains, 'weighted');
        selections.push(selected);
      }

      // 加权分布
      const distribution = selections.reduce((acc, chain) => {
        acc[chain] = (acc[chain] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      expect(distribution['polkadot']).toBeGreaterThan(distribution['ethereum']);
    });

    test('应该检测链的健康状态', async () => {
      const chainId = 'polkadot';
      
      const health = await loadBalancer.checkChainHealth(chainId);
      
      expect(health).toHaveProperty('chainId');
      expect(health).toHaveProperty('status');
      expect(health).toHaveProperty('responseTime');
      expect(health).toHaveProperty('successRate');
    });

    test('应该处理不健康的链', async () => {
      const chainId = 'unhealthy-chain';
      
      // 模拟多次失败
      await loadBalancer.recordFailure(chainId);
      await loadBalancer.recordFailure(chainId);
      await loadBalancer.recordFailure(chainId);

      const isHealthy = await loadBalancer.isChainHealthy(chainId);
      
      expect(isHealthy).toBe(false);
    });
  });

  describe('路由优化器', () => {
    test('应该初始化路由优化器', () => {
      expect(routeOptimizer).toBeDefined();
      expect(routeOptimizer.getMetrics()).toEqual({
        latency: 0.4,
        throughput: 0.3,
        reliability: 0.2,
        cost: 0.1
      });
    });

    test('应该计算路由得分', async () => {
      const route = {
        routeId: 'route_123',
        chains: ['polkadot', 'ethereum'],
        latency: 1000, // 1秒
        throughput: 100, // 100 TPS
        reliability: 0.99, // 99%
        cost: 0.001 // 0.1%
      };

      const score = await routeOptimizer.calculateRouteScore(route);
      
      expect(score).toBeGreaterThan(0);
      expect(score).toBeLessThanOrEqual(100);
    });

    test('应该优化路由选择', async () => {
      const routes = [
        {
          routeId: 'route_fast',
          chains: ['polkadot', 'ethereum'],
          latency: 500,
          throughput: 50,
          reliability: 0.95,
          cost: 0.002
        },
        {
          routeId: 'route_cheap',
          chains: ['polkadot', 'binance', 'ethereum'],
          latency: 2000,
          throughput: 200,
          reliability: 0.99,
          cost: 0.0005
        }
      ];

      const optimized = await routeOptimizer.optimizeRoutes(routes, 'latency');
      
      expect(optimized.length).toBeLessThanOrEqual(routes.length);
      expect(optimized[0].routeId).toBe('route_fast'); // 延迟优先
    });

    test('应该更新路由性能指标', async () => {
      const routeId = 'route_123';
      const metrics = {
        latency: 800,
        throughput: 120,
        reliability: 0.98,
        cost: 0.0015
      };

      await routeOptimizer.updateRouteMetrics(routeId, metrics);
      
      const updatedMetrics = await routeOptimizer.getRouteMetrics(routeId);
      expect(updatedMetrics).toEqual(metrics);
    });

    test('应该预测路由性能', async () => {
      const historicalData = [
        { latency: 1000, throughput: 100, reliability: 0.95 },
        { latency: 1100, throughput: 95, reliability: 0.96 },
        { latency: 900, throughput: 105, reliability: 0.94 }
      ];

      const prediction = await routeOptimizer.predictPerformance(historicalData);
      
      expect(prediction).toHaveProperty('predictedLatency');
      expect(prediction).toHaveProperty('predictedThroughput');
      expect(prediction).toHaveProperty('predictedReliability');
      expect(prediction.predictedLatency).toBeLessThan(1200);
      expect(prediction.predictedThroughput).toBeGreaterThan(90);
    });
  });

  describe('链选择器', () => {
    test('应该初始化链选择器', () => {
      expect(chainSelector).toBeDefined();
      expect(chainSelector.getSelectionCriteria()).toBeDefined();
    });

    test('应该根据资产选择最佳链', async () => {
      const asset = 'DOT';
      const amount = '1000';
      const fromChain = 'polkadot';
      
      const bestChains = await chainSelector.selectChainsByAsset(asset, amount, fromChain);
      
      expect(Array.isArray(bestChains)).toBe(true);
      expect(bestChains.length).toBeGreaterThan(0);
      bestChains.forEach(chain => {
        expect(chain).toHaveProperty('chainId');
        expect(chain).toHaveProperty('score');
        expect(chain).toHaveProperty('supportedAssets');
      });
    });

    test('应该根据金额选择链', async () => {
      const smallAmount = '10';
      const largeAmount = '10000';
      
      const smallChains = await chainSelector.selectChainsByAmount(smallAmount);
      const largeChains = await chainSelector.selectChainsByAmount(largeAmount);
      
      expect(smallChains.length).toBeGreaterThanOrEqual(largeChains.length);
    });

    test('应该根据时间偏好选择链', async () => {
      const fastChains = await chainSelector.selectChainsByTimePreference('fast');
      const normalChains = await chainSelector.selectChainsByTimePreference('normal');
      
      // 快速偏好应该优先选择延迟低的链
      const fastLatency = fastChains[0]?.avgLatency || 0;
      const normalLatency = normalChains[0]?.avgLatency || 0;
      
      expect(fastLatency).toBeLessThanOrEqual(normalLatency);
    });

    test('应该根据成本偏好选择链', async () => {
      const lowCostChains = await chainSelector.selectChainsByCostPreference('low');
      const highSpeedChains = await chainSelector.selectChainsByCostPreference('speed');
      
      const lowCostFee = lowCostChains[0]?.avgFee || 0;
      const highSpeedFee = highSpeedChains[0]?.avgFee || 0;
      
      expect(lowCostFee).toBeLessThanOrEqual(highSpeedFee);
    });
  });

  describe('性能测试', () => {
    test('路由查找性能', async () => {
      const iterations = 1000;
      const requests = Array(iterations).fill(null).map((_, i) => ({
        fromChain: 'polkadot',
        toChain: 'ethereum',
        asset: 'DOT',
        amount: (10 + i).toString(),
        recipient: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a',
        sender: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
      }));

      const startTime = performance.now();
      
      const results = await Promise.all(
        requests.map(request => router.findOptimalRoutes(request))
      );

      const endTime = performance.now();
      const duration = endTime - startTime;
      const averageTime = duration / iterations;

      console.log(`路由查找平均耗时: ${averageTime.toFixed(2)}ms`);
      expect(averageTime).toBeLessThan(50); // 平均应该在50ms内完成
      expect(results).toHaveLength(iterations);
    });

    test('负载均衡性能', async () => {
      const iterations = 10000;
      const chains = ['polkadot', 'ethereum', 'binance', 'polygon'];
      
      const startTime = performance.now();
      
      const selections = await Promise.all(
        Array(iterations).fill(null).map(() => 
          loadBalancer.selectChain(chains, 'least-connections')
        )
      );

      const endTime = performance.now();
      const duration = endTime - startTime;
      const averageTime = duration / iterations;

      console.log(`负载均衡选择平均耗时: ${averageTime.toFixed(2)}ms`);
      expect(averageTime).toBeLessThan(1); // 平均应该在1ms内完成
      expect(selections).toHaveLength(iterations);
    });
  });

  describe('压力测试', () => {
    test('应该处理高并发路由请求', async () => {
      const concurrentRequests = 100;
      const requests = Array(concurrentRequests).fill(null).map((_, i) => ({
        fromChain: ['polkadot', 'ethereum', 'binance'][i % 3],
        toChain: ['ethereum', 'polygon', 'binance'][(i + 1) % 3],
        asset: 'DOT',
        amount: (10 + i).toString(),
        recipient: `0x${(i + 1).toString(16).padStart(40, '0')}`,
        sender: `0x${(i + 2).toString(16).padStart(40, '0')}`
      }));

      const startTime = performance.now();
      
      const results = await Promise.all(
        requests.map(request => router.findOptimalRoutes(request))
      );

      const endTime = performance.now();
      const duration = endTime - startTime;
      const throughput = concurrentRequests / (duration / 1000);

      console.log(`并发路由请求吞吐量: ${throughput.toFixed(2)} 请求/秒`);
      expect(throughput).toBeGreaterThan(10); // 至少10请求/秒
      expect(results.every(result => result.length > 0)).toBe(true);
    });

    test('应该处理链故障恢复', async () => {
      const chainId = 'polkadot';
      
      // 标记链为故障
      await loadBalancer.markChainAsDown(chainId);
      expect(await loadBalancer.isChainHealthy(chainId)).toBe(false);
      
      // 模拟恢复
      await loadBalancer.markChainAsHealthy(chainId);
      expect(await loadBalancer.isChainHealthy(chainId)).toBe(true);
      
      // 验证链可以重新被选择
      const selected = await loadBalancer.selectChain([chainId], 'round-robin');
      expect(selected).toBe(chainId);
    });
  });
});