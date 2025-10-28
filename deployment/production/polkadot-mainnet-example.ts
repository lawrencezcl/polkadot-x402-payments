#!/usr/bin/env node

/**
 * 波卡主网连接使用示例
 * 演示如何使用Polkadot主网配置进行基本操作
 */

import { ApiPromise } from '@polkadot/api';
import { 
  POLKADOT_MAINNET_CONFIG,
  getMainnetNetworkInfo 
} from './polkadot-mainnet-config';
import { 
  PolkadotMainnetWebSocketManager,
  connectToPolkadotMainnet,
  getPolkadotMainnetApi,
  getPolkadotMainnetConnectionState 
} from './polkadot-mainnet-websocket';

// 加载环境变量
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.polkadot-mainnet' });

class PolkadotMainnetExample {
  private wsManager: PolkadotMainnetWebSocketManager;
  private api: ApiPromise | null = null;

  constructor() {
    this.wsManager = new PolkadotMainnetWebSocketManager({
      connectionTimeout: 15000,
      retryAttempts: 5,
      enableHealthCheck: true,
      enableMetrics: true
    });
  }

  /**
   * 示例1: 基础连接
   */
  async basicConnectionExample(): Promise<void> {
    console.log('\n🔗 示例1: 基础连接');
    console.log('='.repeat(50));

    try {
      // 连接到主网
      this.api = await this.wsManager.connect();
      console.log('✅ 成功连接到Polkadot主网');

      // 获取网络信息
      const networkInfo = getMainnetNetworkInfo();
      console.log('📊 网络信息:');
      console.log(`   名称: ${networkInfo.name}`);
      console.log(`   显示名称: ${networkInfo.displayName}`);
      console.log(`   代币: ${networkInfo.tokenSymbol}`);
      console.log(`   精度: ${networkInfo.decimals}`);
      console.log(`   测试网: ${networkInfo.isTestnet ? '是' : '否'}`);

      // 获取连接状态
      const state = this.wsManager.getConnectionState();
      console.log('\n🔌 连接状态:');
      console.log(`   状态: ${state.isConnected ? '已连接' : '未连接'}`);
      console.log(`   端点: ${state.currentEndpoint}`);
      console.log(`   延迟: ${state.latency}ms`);
      console.log(`   尝试次数: ${state.attempts}`);

    } catch (error) {
      console.error('❌ 连接失败:', error);
    }
  }

  /**
   * 示例2: 获取区块链信息
   */
  async blockchainInfoExample(): Promise<void> {
    console.log('\n📊 示例2: 获取区块链信息');
    console.log('='.repeat(50));

    if (!this.api) {
      console.log('❌ 请先建立连接');
      return;
    }

    try {
      // 获取最新区块
      const blockHash = await this.api.rpc.chain.getBlockHash();
      console.log(`🔗 最新区块哈希: ${blockHash}`);

      // 获取区块信息
      const block = await this.api.rpc.chain.getBlock();
      console.log(`📦 区块高度: ${block.block.header.number}`);
      console.log(`⏰ 区块时间戳: ${block.block.header.timestamp}`);

      // 获取系统信息
      const [chain, name, version, properties] = await Promise.all([
        this.api.rpc.system.chain(),
        this.api.rpc.system.name(),
        this.api.rpc.system.version(),
        this.api.rpc.system.properties()
      ]);

      console.log('\n🖥️ 系统信息:');
      console.log(`   链名: ${chain}`);
      console.log(`   客户端名称: ${name}`);
      console.log(`   版本: ${version}`);
      console.log(`   代币符号: ${properties.tokenSymbol}`);
      console.log(`   代币精度: ${properties.tokenDecimals}`);
      console.log(`   SS58前缀: ${properties.ss58Format}`);

      // 获取网络健康状态
      const health = await this.api.rpc.system.health();
      console.log('\n💚 网络健康:');
      console.log(`   是否有 peers: ${health.isPeers}`);
      console.log(`   是否正在同步: ${health.shouldSync}`);

    } catch (error) {
      console.error('❌ 获取区块链信息失败:', error);
    }
  }

  /**
   * 示例3: 账户和余额查询
   */
  async accountBalanceExample(): Promise<void> {
    console.log('\n💰 示例3: 账户和余额查询');
    console.log('='.repeat(50));

    if (!this.api) {
      console.log('❌ 请先建立连接');
      return;
    }

    try {
      // 示例地址（请替换为实际地址）
      const exampleAddresses = [
        '16SpaceX9o7PyvoC9Q2C1eY5xY7z9z4m3n2V1u8T5r6q7w8e9t0y1u2i3o4p5a6s7d8f9g0h1j2k3l4z5x6c7v8b9n0m1,',
        // 可以添加更多测试地址
      ];

      for (const address of exampleAddresses) {
        try {
          // 获取余额
          const balance = await this.api.query.system.account(address);
          console.log(`\n👤 地址: ${address}`);
          console.log(`   余额: ${balance.data.free} DOT`);
          console.log(`   冻结: ${balance.data.frozen} DOT`);
          console.log(`   可用: ${balance.data.available} DOT`);
          
          // 获取余额的human readable格式
          const freeBalance = this.api.registry.createType('Balance', balance.data.free);
          console.log(`   可读余额: ${freeBalance.toHuman()} DOT`);

        } catch (error) {
          console.log(`❌ 查询地址 ${address} 失败:`, error.message);
        }
      }

    } catch (error) {
      console.error('❌ 余额查询失败:', error);
    }
  }

  /**
   * 示例4: 质押信息查询
   */
  async stakingInfoExample(): Promise<void> {
    console.log('\n🏦 示例4: 质押信息查询');
    console.log('='.repeat(50));

    if (!this.api) {
      console.log('❌ 请先建立连接');
      return;
    }

    try {
      // 获取验证人信息
      const validators = await this.api.query.staking.validators();
      console.log(`👥 当前验证人数量: ${validators.length}`);

      // 获取提名信息
      const nominators = await this.api.query.staking.nominators();
      console.log(`🎯 当前提名人数: ${nominators.length}`);

      // 获取质押参数
      const [bondingDuration, maxNominations, maxValidators] = await Promise.all([
        this.api.query.staking.bondingDuration(),
        this.api.query.staking.maxNominationsPerNominator(),
        this.api.query.staking.maxValidatorsPerValidator()
      ]);

      console.log('\n⚙️ 质押参数:');
      console.log(`   绑定持续期: ${bondingDuration} 时代`);
      console.log(`   最大提名数: ${maxNominations}`);
      console.log(`   每个验证人最大提名数: ${maxValidators}`);

      // 获取当前时代信息
      const era = await this.api.query.staking.currentEra();
      console.log(`\n🕒 当前时代: ${era}`);

    } catch (error) {
      console.error('❌ 质押信息查询失败:', error);
    }
  }

  /**
   * 示例5: 治理信息查询
   */
  async governanceInfoExample(): Promise<void> {
    console.log('\n🏛️ 示例5: 治理信息查询');
    console.log('='.repeat(50));

    if (!this.api) {
      console.log('❌ 请先建立连接');
      return;
    }

    try {
      // 获取活跃提案
      const proposals = await this.api.query.democracy.proposals();
      console.log(`📝 活跃提案数量: ${proposals.length}`);

      // 获取公投
      const referendums = await this.api.query.democracy.referendumInfoOf.entries();
      console.log(`🗳️ 公投数量: ${referendums.length}`);

      // 获取技术委员会
      const members = await this.api.query.techCommittee.members();
      console.log(`👥 技术委员会成员: ${members.length}`);

      // 获取理事会
      const councilMembers = await this.api.query.council.members();
      console.log(`🏛️ 理事会成员: ${councilMembers.length}`);

      // 获取治理参数
      const [votingPeriod, enactmentPeriod, proposalDeposit] = await Promise.all([
        this.api.query.democracy.votingPeriod(),
        this.api.query.democracy.enactmentPeriod(),
        this.api.query.democracy.proposalDeposit()
      ]);

      console.log('\n⚙️ 治理参数:');
      console.log(`   投票期: ${votingPeriod} 区块`);
      console.log(`   实施期: ${enactmentPeriod} 区块`);
      console.log(`   提案保证金: ${proposalDeposit} DOT`);

    } catch (error) {
      console.error('❌ 治理信息查询失败:', error);
    }
  }

  /**
   * 示例6: 监控和指标
   */
  async monitoringExample(): Promise<void> {
    console.log('\n📈 示例6: 监控和指标');
    console.log('='.repeat(50));

    try {
      // 获取连接指标
      const metrics = this.wsManager.getMetrics();
      console.log('📊 连接指标:');
      console.log(`   连接次数: ${metrics.connections}`);
      console.log(`   断开次数: ${metrics.disconnections}`);
      console.log(`   重连次数: ${metrics.reconnections}`);
      console.log(`   失败次数: ${metrics.failures}`);
      console.log(`   平均延迟: ${metrics.averageLatency}ms`);
      console.log(`   成功率: ${metrics.successRate.toFixed(2)}%`);
      console.log(`   运行时间: ${Math.floor(metrics.uptime / 1000)}秒`);

      // 获取当前连接状态
      const state = this.wsManager.getConnectionState();
      console.log('\n🔌 实时状态:');
      console.log(`   连接状态: ${state.isConnected ? '已连接' : '未连接'}`);
      console.log(`   当前端点: ${state.currentEndpoint}`);
      console.log(`   当前延迟: ${state.latency}ms`);
      console.log(`   最后连接: ${state.lastConnected?.toISOString() || 'N/A'}`);

      // 健康检查
      if (state.isConnected) {
        const healthScore = this.calculateHealthScore(metrics, state);
        console.log(`\n💚 健康评分: ${healthScore}/100`);
      }

    } catch (error) {
      console.error('❌ 监控信息获取失败:', error);
    }
  }

  /**
   * 示例7: 故障转移演示
   */
  async failoverExample(): Promise<void> {
    console.log('\n🔄 示例7: 故障转移演示');
    console.log('='.repeat(50));

    try {
      // 获取所有端点
      const endpoints = [
        POLKADOT_MAINNET_CONFIG.rpcEndpoints.official.ws,
        POLKADOT_MAINNET_CONFIG.rpcEndpoints.dwellir.ws,
        POLKADOT_MAINNET_CONFIG.rpcEndpoints.onfinality.ws
      ];

      console.log('🧪 测试端点连通性...');
      
      for (let i = 0; i < endpoints.length; i++) {
        try {
          const startTime = Date.now();
          const testProvider = new (require('@polkadot/api')).WsProvider(endpoints[i], {
            connectionTimeout: 5000
          });
          
          const testApi = new (require('@polkadot/api')).ApiPromise({
            provider: testProvider
          });

          await testApi.connect();
          const latency = Date.now() - startTime;
          
          console.log(`✅ 端点 ${i + 1}: ${endpoints[i]} - 延迟: ${latency}ms`);
          
          await testApi.disconnect();
          
        } catch (error) {
          console.log(`❌ 端点 ${i + 1}: ${endpoints[i]} - 失败: ${error.message}`);
        }
      }

      // 手动切换端点
      console.log('\n🔄 手动切换端点...');
      const originalEndpoint = this.wsManager.getConnectionState().currentEndpoint;
      
      await this.wsManager.switchEndpoint();
      
      const newState = this.wsManager.getConnectionState();
      console.log(`🔗 从 ${originalEndpoint} 切换到 ${newState.currentEndpoint}`);

    } catch (error) {
      console.error('❌ 故障转移演示失败:', error);
    }
  }

  /**
   * 计算健康评分
   */
  private calculateHealthScore(metrics: any, state: any): number {
    let score = 100;
    
    // 延迟扣分
    if (state.latency > 5000) score -= 20;
    else if (state.latency > 2000) score -= 10;
    else if (state.latency > 1000) score -= 5;
    
    // 成功率扣分
    if (metrics.successRate < 95) score -= 30;
    else if (metrics.successRate < 98) score -= 15;
    
    // 失败次数扣分
    if (metrics.failures > metrics.connections * 0.1) score -= 20;
    
    // 运行时间扣分
    if (metrics.uptime < 300000) score -= 10; // 少于5分钟
    
    return Math.max(0, Math.min(100, score));
  }

  /**
   * 清理资源
   */
  async cleanup(): Promise<void> {
    console.log('\n🧹 清理资源...');
    
    if (this.api) {
      await this.wsManager.disconnect();
      console.log('✅ 已断开连接');
    }
  }

  /**
   * 运行所有示例
   */
  async runAllExamples(): Promise<void> {
    console.log('🚀 开始Polkadot主网连接示例演示');
    console.log('='.repeat(80));

    try {
      await this.basicConnectionExample();
      await this.blockchainInfoExample();
      await this.accountBalanceExample();
      await this.stakingInfoExample();
      await this.governanceInfoExample();
      await this.monitoringExample();
      await this.failoverExample();

    } catch (error) {
      console.error('❌ 示例运行失败:', error);
    } finally {
      await this.cleanup();
    }

    console.log('\n🎉 示例演示完成！');
    console.log('='.repeat(80));
  }
}

// 运行示例
async function main() {
  const example = new PolkadotMainnetExample();
  await example.runAllExamples();
}

// 如果直接运行此文件
if (require.main === module) {
  main().catch(error => {
    console.error('程序执行失败:', error);
    process.exit(1);
  });
}

export default PolkadotMainnetExample;