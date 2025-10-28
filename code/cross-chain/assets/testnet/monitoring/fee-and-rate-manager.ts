/**
 * 跨链资产转移费用和汇率管理系统
 */

import { TESTNET_ASSETS, CROSS_CHAIN_ROUTES } from '../config/networks';
import { AssetInfo } from '../../types';
import { EventEmitter } from 'events';

export interface FeeStructure {
  asset: string;
  chainId: number;
  feeRate: number; // 0.001 = 0.1%
  fixedFee: string; // 固定费用
  minFee: string; // 最小费用
  maxFee: string; // 最大费用
  gasFee: string; // 预估Gas费用
  totalFee: string; // 总费用
}

export interface ExchangeRate {
  fromAsset: string;
  toAsset: string;
  rate: number;
  lastUpdated: number;
  source: string;
  confidence: number; // 0-1
}

export interface RateUpdate {
  asset: string;
  oldRate: number;
  newRate: number;
  changePercent: number;
  timestamp: number;
}

export interface FeeCalculation {
  amount: string;
  asset: string;
  fromChain: number;
  toChain: number;
  fee: FeeStructure;
  exchangeRate?: ExchangeRate;
  totalCost: string;
  netAmount: string;
}

export class FeeAndRateManager extends EventEmitter {
  private feeStructures: Map<string, FeeStructure> = new Map();
  private exchangeRates: Map<string, ExchangeRate> = new Map();
  private rateHistory: Map<string, number[]> = new Map();
  private updateInterval: NodeJS.Timeout | null = null;

  constructor() {
    super();
    this.initializeFeeStructures();
    this.initializeExchangeRates();
    this.startRateUpdates();
  }

  /**
   * 初始化费用结构
   */
  private initializeFeeStructures(): void {
    for (const [assetSymbol, asset] of Object.entries(TESTNET_ASSETS)) {
      const feeStructure: FeeStructure = {
        asset: assetSymbol,
        chainId: asset.chainId,
        feeRate: asset.feeRate,
        fixedFee: this.calculateFixedFee(assetSymbol),
        minFee: this.calculateMinFee(assetSymbol),
        maxFee: this.calculateMaxFee(assetSymbol),
        gasFee: this.calculateGasFee(assetSymbol),
        totalFee: '0'
      };

      feeStructure.totalFee = this.calculateTotalFee(feeStructure);
      this.feeStructures.set(`${assetSymbol}_${asset.chainId}`, feeStructure);
    }
  }

  /**
   * 初始化汇率
   */
  private initializeExchangeRates(): void {
    const ratePairs = [
      { from: 'DOT', to: 'ETH', rate: 25.5, source: 'coingecko' },
      { from: 'ROC', to: 'ETH', rate: 1.2, source: 'coingecko' },
      { from: 'USDT', to: 'ETH', rate: 0.00033, source: 'coingecko' },
      { from: 'ETH', to: 'DOT', rate: 1/25.5, source: 'coingecko' },
      { from: 'ETH', to: 'ROC', rate: 1/1.2, source: 'coingecko' },
      { from: 'ETH', to: 'USDT', rate: 1/0.00033, source: 'coingecko' },
      { from: 'DOT', to: 'ROC', rate: 21.25, source: 'calculated' },
      { from: 'ROC', to: 'DOT', rate: 1/21.25, source: 'calculated' }
    ];

    for (const pair of ratePairs) {
      const exchangeRate: ExchangeRate = {
        fromAsset: pair.from,
        toAsset: pair.to,
        rate: pair.rate,
        lastUpdated: Date.now(),
        source: pair.source,
        confidence: pair.source === 'coingecko' ? 0.95 : 0.8
      };

      this.exchangeRates.set(`${pair.from}_${pair.to}`, exchangeRate);
      this.initializeRateHistory(pair.from, pair.to);
    }
  }

  /**
   * 计算转移费用
   */
  calculateTransferFee(
    amount: string,
    assetSymbol: string,
    fromChain: number,
    toChain: number
  ): FeeCalculation {
    const feeKey = `${assetSymbol}_${fromChain}`;
    const feeStructure = this.feeStructures.get(feeKey);
    
    if (!feeStructure) {
      throw new Error(`Fee structure not found for ${assetSymbol} on chain ${fromChain}`);
    }

    const amountBigInt = BigInt(amount);
    const percentageFee = (amountBigInt * BigInt(Math.floor(feeStructure.feeRate * 10000))) / BigInt(10000);
    const fixedFeeBigInt = BigInt(feeStructure.fixedFee);
    const gasFeeBigInt = BigInt(feeStructure.gasFee);
    
    let totalFee = percentageFee + fixedFeeBigInt + gasFeeBigInt;
    
    // 应用最小/最大费用限制
    const minFeeBigInt = BigInt(feeStructure.minFee);
    const maxFeeBigInt = BigInt(feeStructure.maxFee);
    
    if (totalFee < minFeeBigInt) {
      totalFee = minFeeBigInt;
    } else if (totalFee > maxFeeBigInt) {
      totalFee = maxFeeBigInt;
    }

    // 计算汇率（如果需要）
    let exchangeRate: ExchangeRate | undefined;
    if (fromChain !== toChain) {
      exchangeRate = this.getExchangeRate(assetSymbol, this.getNativeAsset(toChain));
      if (exchangeRate) {
        // 这里可以添加汇率转换逻辑
      }
    }

    const netAmount = (amountBigInt - totalFee).toString();

    return {
      amount,
      asset: assetSymbol,
      fromChain,
      toChain,
      fee: { ...feeStructure },
      exchangeRate,
      totalCost: totalFee.toString(),
      netAmount
    };
  }

  /**
   * 获取汇率
   */
  getExchangeRate(fromAsset: string, toAsset: string): ExchangeRate | null {
    const rateKey = `${fromAsset}_${toAsset}`;
    return this.exchangeRates.get(rateKey) || null;
  }

  /**
   * 更新汇率
   */
  async updateExchangeRate(fromAsset: string, toAsset: string): Promise<ExchangeRate | null> {
    try {
      // 模拟从外部API获取汇率
      const newRate = await this.fetchExternalRate(fromAsset, toAsset);
      const rateKey = `${fromAsset}_${toAsset}`;
      const oldRate = this.exchangeRates.get(rateKey);

      if (oldRate) {
        const changePercent = ((newRate - oldRate.rate) / oldRate.rate) * 100;
        
        const updatedRate: ExchangeRate = {
          fromAsset,
          toAsset,
          rate: newRate,
          lastUpdated: Date.now(),
          source: oldRate.source,
          confidence: oldRate.confidence
        };

        this.exchangeRates.set(rateKey, updatedRate);
        this.addRateHistory(fromAsset, toAsset, newRate);

        // 触发汇率更新事件
        this.emit('rateUpdated', {
          asset: fromAsset,
          oldRate: oldRate.rate,
          newRate,
          changePercent,
          timestamp: Date.now()
        } as RateUpdate);

        return updatedRate;
      }

      return null;
    } catch (error) {
      console.error(`Failed to update exchange rate for ${fromAsset}/${toAsset}:`, error);
      return null;
    }
  }

  /**
   * 批量更新汇率
   */
  async batchUpdateExchangeRates(): Promise<void> {
    const promises = Array.from(this.exchangeRates.keys()).map(async (rateKey) => {
      const [fromAsset, toAsset] = rateKey.split('_');
      return this.updateExchangeRate(fromAsset, toAsset);
    });

    await Promise.allSettled(promises);
  }

  /**
   * 获取费用结构
   */
  getFeeStructure(assetSymbol: string, chainId: number): FeeStructure | null {
    const feeKey = `${assetSymbol}_${chainId}`;
    return this.feeStructures.get(feeKey) || null;
  }

  /**
   * 更新费用结构
   */
  updateFeeStructure(assetSymbol: string, chainId: number, updates: Partial<FeeStructure>): void {
    const feeKey = `${assetSymbol}_${chainId}`;
    const existing = this.feeStructures.get(feeKey);
    
    if (existing) {
      const updated = { ...existing, ...updates };
      updated.totalFee = this.calculateTotalFee(updated);
      this.feeStructures.set(feeKey, updated);

      this.emit('feeStructureUpdated', { asset: assetSymbol, chainId, structure: updated });
    }
  }

  /**
   * 获取汇率历史
   */
  getRateHistory(fromAsset: string, toAsset: string, limit: number = 100): number[] {
    const historyKey = `${fromAsset}_${toAsset}`;
    const history = this.rateHistory.get(historyKey) || [];
    return history.slice(-limit);
  }

  /**
   * 计算汇率波动
   */
  calculateVolatility(fromAsset: string, toAsset: string, period: number = 24): number {
    const history = this.getRateHistory(fromAsset, toAsset, period);
    if (history.length < 2) return 0;

    const mean = history.reduce((sum, rate) => sum + rate, 0) / history.length;
    const variance = history.reduce((sum, rate) => sum + Math.pow(rate - mean, 2), 0) / history.length;
    
    return Math.sqrt(variance) / mean * 100; // 变异系数百分比
  }

  /**
   * 获取最佳汇率路径
   */
  getBestRatePath(fromAsset: string, toAsset: string): string[] {
    // 简化的路径查找算法
    const directRate = this.exchangeRates.get(`${fromAsset}_${toAsset}`);
    if (directRate) {
      return [fromAsset, toAsset];
    }

    // 查找通过ETH的路径
    const viaEthPath = [fromAsset, 'ETH', toAsset];
    const ethToTarget = this.exchangeRates.get(`ETH_${toAsset}`);
    const fromToEth = this.exchangeRates.get(`${fromAsset}_ETH`);

    if (fromToEth && ethToTarget) {
      return viaEthPath;
    }

    return [fromAsset, toAsset]; // 默认路径
  }

  /**
   * 估算汇率影响
   */
  estimateRateImpact(fromAsset: string, toAsset: string, amount: string): {
    rate: number;
    slippage: number;
    totalCost: string;
  } {
    const exchangeRate = this.getExchangeRate(fromAsset, toAsset);
    if (!exchangeRate) {
      throw new Error(`Exchange rate not found for ${fromAsset}/${toAsset}`);
    }

    // 简化的滑点计算
    const amountNum = parseFloat(amount);
    const baseRate = exchangeRate.rate;
    
    // 交易量越大，滑点越大
    const slippagePercent = Math.min(amountNum / 1000000, 0.01); // 最大1%滑点
    const adjustedRate = baseRate * (1 - slippagePercent);

    return {
      rate: adjustedRate,
      slippage: slippagePercent,
      totalCost: (amountNum * adjustedRate).toString()
    };
  }

  /**
   * 验证费用合理性
   */
  validateFeeReasonableness(assetSymbol: string, chainId: number, amount: string): {
    isReasonable: boolean;
    warnings: string[];
    suggestions: string[];
  } {
    const feeCalculation = this.calculateTransferFee(amount, assetSymbol, chainId, chainId);
    const warnings: string[] = [];
    const suggestions: string[] = [];

    // 检查费用是否过高
    const feePercentage = (parseFloat(feeCalculation.totalCost) / parseFloat(amount)) * 100;
    if (feePercentage > 5) {
      warnings.push('费用占转移金额比例过高 (>5%)');
      suggestions.push('考虑使用更经济的转移时间');
    }

    // 检查费用是否过低
    if (feePercentage < 0.01) {
      warnings.push('费用可能过低，存在安全风险');
      suggestions.push('检查费用设置是否正确');
    }

    // 检查固定费用
    if (parseFloat(feeCalculation.fee.fixedFee) > parseFloat(amount)) {
      warnings.push('固定费用超过转移金额');
      suggestions.push('减少固定费用或增加最小转移金额');
    }

    return {
      isReasonable: warnings.length === 0,
      warnings,
      suggestions
    };
  }

  /**
   * 停止汇率更新
   */
  stopRateUpdates(): void {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }
  }

  // 私有方法
  private calculateFixedFee(assetSymbol: string): string {
    const feeMap: Record<string, string> = {
      'DOT': '100000000', // 0.01 DOT
      'ROC': '100000000000000000', // 0.1 ROC
      'USDT': '100000', // 0.1 USDT
      'ETH': '10000000000000000' // 0.01 ETH
    };
    return feeMap[assetSymbol] || '1000000';
  }

  private calculateMinFee(assetSymbol: string): string {
    return this.calculateFixedFee(assetSymbol);
  }

  private calculateMaxFee(assetSymbol: string): string {
    const feeMap: Record<string, string> = {
      'DOT': '10000000000', // 1 DOT
      'ROC': '10000000000000000000', // 10 ROC
      'USDT': '10000000', // 10 USDT
      'ETH': '1000000000000000000' // 1 ETH
    };
    return feeMap[assetSymbol] || '100000000';
  }

  private calculateGasFee(assetSymbol: string): string {
    const gasMap: Record<string, string> = {
      'DOT': '500000000', // 0.05 DOT
      'ROC': '500000000000000000', // 0.5 ROC
      'USDT': '500000', // 0.5 USDT
      'ETH': '21000000000000000' // 0.021 ETH
    };
    return gasMap[assetSymbol] || '1000000';
  }

  private calculateTotalFee(feeStructure: FeeStructure): string {
    const fixedFee = BigInt(feeStructure.fixedFee);
    const gasFee = BigInt(feeStructure.gasFee);
    return (fixedFee + gasFee).toString();
  }

  private getNativeAsset(chainId: number): string {
    const chainMap: Record<number, string> = {
      0: 'DOT',
      1: 'ROC',
      5: 'ETH'
    };
    return chainMap[chainId] || 'ETH';
  }

  private async fetchExternalRate(fromAsset: string, toAsset: string): Promise<number> {
    // 模拟从外部API获取汇率
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // 添加一些随机波动
    const currentRate = this.exchangeRates.get(`${fromAsset}_${toAsset}`);
    const baseRate = currentRate?.rate || 1;
    const volatility = 0.02; // 2%波动
    
    const randomChange = (Math.random() - 0.5) * volatility;
    return baseRate * (1 + randomChange);
  }

  private initializeRateHistory(fromAsset: string, toAsset: string): void {
    const historyKey = `${fromAsset}_${toAsset}`;
    const rate = this.exchangeRates.get(historyKey);
    if (rate) {
      this.rateHistory.set(historyKey, [rate.rate]);
    }
  }

  private addRateHistory(fromAsset: string, toAsset: string, rate: number): void {
    const historyKey = `${fromAsset}_${toAsset}`;
    const history = this.rateHistory.get(historyKey) || [];
    history.push(rate);
    
    // 保持历史记录不超过1000条
    if (history.length > 1000) {
      history.shift();
    }
    
    this.rateHistory.set(historyKey, history);
  }

  private startRateUpdates(): void {
    // 每30秒更新一次汇率
    this.updateInterval = setInterval(() => {
      this.batchUpdateExchangeRates();
    }, 30000);
  }
}