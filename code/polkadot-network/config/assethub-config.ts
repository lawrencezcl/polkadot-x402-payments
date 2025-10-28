/**
 * AssetHub波卡资产测试网配置
 * 专门用于配置和管理AssetHub测试网的连接和资产操作
 */

import { NetworkConfig } from '../src/types';

/**
 * AssetHub测试网配置
 * AssetHub是波卡生态中的资产中心，提供多资产支持和跨链资产转移
 */
export const ASSETHUB_CONFIG: NetworkConfig = {
  name: 'assethub',
  displayName: 'AssetHub Testnet',
  network: 'assethub',
  endpoint: 'https://assethub-tnet-rpc.polkadot.io',
  wsEndpoint: 'wss://assethub-tnet-rpc.polkadot.io',
  decimals: 12,
  token: 'DOT',
  tokenSymbol: 'DOT',
  prefix: 42,
  genesisHash: '0x46ee89cc65e40c3ec5d070b9c3eb239753dc5b11c32c077bdf784a469ccf3a6e',
  blockExplorerUrl: 'https://assethub.subscan.io',
  metadata: {
    networkId: 42,
    chainType: 'Test',
    ss58Format: 42,
    tokenDecimals: 12,
    tokenSymbol: ['DOT'],
    prefix: 42,
    paraId: 1000,
    relayChain: 'westend'
  }
};

/**
 * AssetHub测试网RPC端点列表
 * 包含多个备用端点以确保连接稳定性
 */
export const ASSETHUB_ENDPOINTS = [
  'wss://assethub-tnet-rpc.polkadot.io',
  'wss://westend-assethub-rpc.polkadot.io',
  'wss://assethub.api.onfinality.io/public-ws',
  'wss://assethub-rpc.dwellir.com'
];

/**
 * AssetHub特定配置参数
 */
export const ASSETHUB_PARAMS = {
  // 资产相关配置
  ASSETS: {
    // 系统原生资产
    DOT: {
      id: '0x0000000000000000000000000000000000000000000000000000000000000000',
      symbol: 'DOT',
      decimals: 10,
      name: 'Polkadot',
      isNative: true
    },
    // 测试资产
    TEST_ASSET_1: {
      id: '0x0101010101010101010101010101010101010101010101010101010101010101',
      symbol: 'TST1',
      decimals: 12,
      name: 'Test Asset 1',
      isNative: false
    },
    TEST_ASSET_2: {
      id: '0x0202020202020202020202020202020202020202020202020202020202020202',
      symbol: 'TST2',
      decimals: 6,
      name: 'Test Asset 2',
      isNative: false
    }
  },
  
  // XCM配置
  XCM: {
    VERSION: 3,
    MAX_ASSETS: 80,
    ASSET_TIPS: 0,
    MAX_TIPS: 0
  },
  
  // 资产操作限制
  LIMITS: {
    MAX_BALANCE: '1000000000000000000000000', // 1M tokens
    MAX_TRANSFER: '100000000000000000000',   // 100K tokens
    MIN_BALANCE: '1000000000'                // 1 token (最小单位)
  },
  
  // 区块时间配置
  BLOCK_TIME: 12000, // 12秒
  EPOCH_DURATION: 3600000, // 1小时
  
  // 资产Hub特定参数
  ASSETHUB_SPECIFIC: {
    PARACHAIN_ID: 1000,
    RELAY_CHAIN: 'westend',
    MESSAGE_QUEUE: {
      PAGE_SIZE: 32,
      MAX_PAGES: 32
    },
    UNIQUE_ID: 'assethub-tnet'
  }
};

/**
 * 资产余额查询配置
 */
export const BALANCE_QUERY_CONFIG = {
  CACHE_TTL: 30000, // 30秒缓存
  BATCH_SIZE: 10,   // 批量查询大小
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 1000,
  TIMEOUT: 10000
};

/**
 * 资产转移配置
 */
export const ASSET_TRANSFER_CONFIG = {
  FEE_MULTIPLIER: 1.2,
  TIP_MULTIPLIER: 1.1,
  DEADLINE_BLOCKS: 20,
  STORAGE_DEPOSIT_PER_BYTE: 1000000000000
};

/**
 * 网络监控配置
 */
export const ASSETHUB_MONITORING = {
  HEALTH_CHECK_INTERVAL: 30000, // 30秒
  BLOCK_MONITOR_INTERVAL: 60000, // 1分钟
  ASSET_BALANCE_CHECK_INTERVAL: 120000, // 2分钟
  CONNECTION_TIMEOUT: 15000, // 15秒
  RECONNECT_DELAY: 5000, // 5秒
  MAX_RECONNECT_ATTEMPTS: 5
};

/**
 * 资产Hub专用工具函数
 */
export class AssetHubUtils {
  
  /**
   * 格式化资产余额
   * @param balance 原始余额
   * @param decimals 资产小数位数
   * @returns 格式化后的余额字符串
   */
  static formatBalance(balance: string, decimals: number = 12): string {
    const base = Math.pow(10, decimals);
    const formatted = (parseInt(balance) / base).toFixed(decimals);
    return formatted.replace(/\.?0+$/, ''); // 移除末尾零
  }
  
  /**
   * 解析资产ID
   * @param assetId 资产ID
   * @returns 解析后的资产信息
   */
  static parseAssetId(assetId: string): { isNative: boolean; id: string } {
    const normalizedId = assetId.toLowerCase();
    return {
      isNative: normalizedId === '0x0000000000000000000000000000000000000000000000000000000000000000',
      id: normalizedId
    };
  }
  
  /**
   * 验证资产ID格式
   * @param assetId 资产ID
   * @returns 是否为有效格式
   */
  static isValidAssetId(assetId: string): boolean {
    return /^0x[a-fA-F0-9]{64}$/.test(assetId);
  }
  
  /**
   * 获取资产信息
   * @param symbol 资产符号
   * @returns 资产信息
   */
  static getAssetInfo(symbol: string) {
    return ASSETHUB_PARAMS.ASSETS[symbol as keyof typeof ASSETHUB_PARAMS.ASSETS];
  }
  
  /**
   * 计算资产转移费用
   * @param amount 转移金额
   * @param assetDecimals 资产小数位数
   * @returns 预估费用
   */
  static calculateTransferFee(amount: string, assetDecimals: number = 12): string {
    const baseFee = '10000000000'; // 基础费用 0.01 DOT
    const feeMultiplier = ASSET_TRANSFER_CONFIG.FEE_MULTIPLIER;
    const tipMultiplier = ASSET_TRANSFER_CONFIG.TIP_MULTIPLIER;
    
    const baseFeeNum = parseInt(baseFee) * feeMultiplier * tipMultiplier;
    return baseFeeNum.toString();
  }
}

/**
 * AssetHub配置导出
 */
export const ASSETHUB_EXPORTS = {
  config: ASSETHUB_CONFIG,
  endpoints: ASSETHUB_ENDPOINTS,
  params: ASSETHUB_PARAMS,
  balanceQuery: BALANCE_QUERY_CONFIG,
  transfer: ASSET_TRANSFER_CONFIG,
  monitoring: ASSETHUB_MONITORING,
  utils: AssetHubUtils
};

export default ASSETHUB_EXPORTS;