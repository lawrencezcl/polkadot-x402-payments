/**
 * 签名数据接口
 */
export interface SignatureData {
  signer: string;
  signature: string;
  message: string;
  timestamp: number;
  chainId?: number;
  metadata?: Record<string, any>;
}

/**
 * 签名验证结果接口
 */
export interface SignatureVerificationResult {
  valid: boolean;
  signer?: string;
  recoveredAddress?: string;
  error?: string;
  metadata?: Record<string, any>;
}

/**
 * 批量签名验证结果接口
 */
export interface BatchSignatureVerificationResult {
  results: SignatureVerificationResult[];
  validCount: number;
  invalidCount: number;
  totalCount: number;
  successRate: number;
}

/**
 * 签名聚合结果接口
 */
export interface SignatureAggregationResult {
  aggregatedSignature: string;
  signers: string[];
  threshold: number;
  valid: boolean;
  error?: string;
}

/**
 * 多签签名验证器
 */
export class SignatureVerifier {
  private web3: any;
  private ethereum: any;

  constructor(web3?: any) {
    this.web3 = web3;
    if (typeof window !== 'undefined' && window.ethereum) {
      this.ethereum = window.ethereum;
    }
  }

  /**
   * 验证单个签名
   */
  async verifySignature(signatureData: SignatureData): Promise<SignatureVerificationResult> {
    try {
      // 验证签名格式
      if (!this.isValidSignatureFormat(signatureData.signature)) {
        return {
          valid: false,
          error: '无效的签名格式'
        };
      }

      // 恢复签名者地址
      const recoveredAddress = await this.recoverSigner(signatureData);
      
      if (!recoveredAddress) {
        return {
          valid: false,
          error: '无法恢复签名者地址'
        };
      }

      // 验证时间戳（可选）
      if (signatureData.timestamp) {
        const now = Date.now();
        const maxAge = 24 * 60 * 60 * 1000; // 24小时
        
        if (Math.abs(now - signatureData.timestamp) > maxAge) {
          return {
            valid: false,
            recoveredAddress,
            error: '签名已过期'
          };
        }
      }

      // 验证链ID（可选）
      if (signatureData.chainId && this.web3) {
        const currentChainId = await this.web3.eth.getChainId();
        if (currentChainId !== signatureData.chainId) {
          return {
            valid: false,
            recoveredAddress,
            error: '链ID不匹配'
          };
        }
      }

      return {
        valid: true,
        signer: signatureData.signer,
        recoveredAddress,
        metadata: signatureData.metadata
      };
    } catch (error) {
      return {
        valid: false,
        error: `签名验证失败: ${error instanceof Error ? error.message : '未知错误'}`
      };
    }
  }

  /**
   * 批量验证签名
   */
  async batchVerifySignatures(
    signatures: SignatureData[],
    requiredSigners?: string[]
  ): Promise<BatchSignatureVerificationResult> {
    const results = await Promise.all(
      signatures.map(signature => this.verifySignature(signature))
    );

    const validCount = results.filter(r => r.valid).length;
    const invalidCount = results.length - validCount;

    // 如果指定了必需的签名者，检查是否都包含
    if (requiredSigners && requiredSigners.length > 0) {
      const validSigners = results
        .filter(r => r.valid && r.recoveredAddress)
        .map(r => r.recoveredAddress!.toLowerCase());

      const missingSigners = requiredSigners.filter(
        signer => !validSigners.includes(signer.toLowerCase())
      );

      if (missingSigners.length > 0) {
        // 标记缺失签名者的结果为无效
        results.forEach((result, index) => {
          if (result.valid && result.recoveredAddress && 
              missingSigners.includes(result.recoveredAddress)) {
            results[index] = {
              ...result,
              valid: false,
              error: '缺少必需的签名者'
            };
          }
        });
      }
    }

    return {
      results,
      validCount: results.filter(r => r.valid).length,
      invalidCount: results.length - validCount,
      totalCount: results.length,
      successRate: results.length > 0 ? validCount / results.length : 0
    };
  }

  /**
   * 聚合多重签名
   */
  async aggregateSignatures(
    signatures: SignatureData[],
    threshold: number
  ): Promise<SignatureAggregationResult> {
    try {
      if (signatures.length < threshold) {
        return {
          aggregatedSignature: '',
          signers: [],
          threshold,
          valid: false,
          error: `签名数量 ${signatures.length} 少于要求的阈值 ${threshold}`
        };
      }

      // 验证所有签名
      const verificationResults = await this.batchVerifySignatures(signatures);
      
      if (verificationResults.validCount < threshold) {
        return {
          aggregatedSignature: '',
          signers: [],
          threshold,
          valid: false,
          error: `有效签名数量 ${verificationResults.validCount} 少于要求的阈值 ${threshold}`
        };
      }

      // 获取有效签名和签名者
      const validResults = verificationResults.results.filter(r => r.valid);
      const signers = validResults.map(r => r.signer!).slice(0, threshold);
      
      // 聚合签名（这里使用简单的拼接，实际可能需要更复杂的聚合算法）
      const aggregatedSignature = this.aggregateSignaturesSimple(validResults.slice(0, threshold));

      return {
        aggregatedSignature,
        signers,
        threshold,
        valid: true
      };
    } catch (error) {
      return {
        aggregatedSignature: '',
        signers: [],
        threshold,
        valid: false,
        error: `签名聚合失败: ${error instanceof Error ? error.message : '未知错误'}`
      };
    }
  }

  /**
   * 验证多签交易签名
   */
  async verifyMultisigTransaction(
    transactionHash: string,
    signatures: SignatureData[],
    requiredThreshold: number
  ): Promise<SignatureVerificationResult> {
    try {
      // 验证签名数量
      if (signatures.length < requiredThreshold) {
        return {
          valid: false,
          error: `签名数量 ${signatures.length} 少于要求的阈值 ${requiredThreshold}`
        };
      }

      // 验证所有签名
      const batchResult = await this.batchVerifySignatures(signatures);
      
      if (batchResult.validCount < requiredThreshold) {
        return {
          valid: false,
          error: `有效签名数量 ${batchResult.validCount} 少于要求的阈值 ${requiredThreshold}`
        };
      }

      // 检查签名者是否唯一
      const uniqueSigners = new Set(
        batchResult.results
          .filter(r => r.valid)
          .map(r => r.recoveredAddress?.toLowerCase())
      );

      if (uniqueSigners.size !== batchResult.validCount) {
        return {
          valid: false,
          error: '存在重复的签名者'
        };
      }

      return {
        valid: true,
        metadata: {
          validSignatures: batchResult.validCount,
          totalSignatures: batchResult.totalCount,
          signers: Array.from(uniqueSigners)
        }
      };
    } catch (error) {
      return {
        valid: false,
        error: `多签交易验证失败: ${error instanceof Error ? error.message : '未知错误'}`
      };
    }
  }

  /**
   * 创建签名
   */
  async createSignature(
    message: string,
    privateKey: string,
    chainId?: number
  ): Promise<SignatureData> {
    try {
      if (!this.web3) {
        throw new Error('Web3 实例未初始化');
      }

      // 创建签名消息
      const fullMessage = this.createFullMessage(message, chainId);

      // 使用私钥签名
      const signature = await this.web3.eth.accounts.sign(fullMessage, privateKey);

      // 从私钥获取地址
      const account = this.web3.eth.accounts.privateKeyToAccount(privateKey);

      return {
        signer: account.address,
        signature: signature.signature,
        message: fullMessage,
        timestamp: Date.now(),
        chainId,
        metadata: {
          messageHash: signature.messageHash,
          v: signature.v,
          r: signature.r,
          s: signature.s
        }
      };
    } catch (error) {
      throw new Error(`创建签名失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 使用 MetaMask 创建签名
   */
  async createSignatureWithMetamask(
    message: string,
    chainId?: number
  ): Promise<SignatureData> {
    try {
      if (!this.ethereum) {
        throw new Error('MetaMask 未安装或未连接');
      }

      // 请求账户访问权限
      const accounts = await this.ethereum.request({
        method: 'eth_requestAccounts'
      });

      if (accounts.length === 0) {
        throw new Error('没有可用的账户');
      }

      const account = accounts[0];

      // 创建签名消息
      const fullMessage = this.createFullMessage(message, chainId);

      // 使用 MetaMask 签名
      const signature = await this.ethereum.request({
        method: 'personal_sign',
        params: [fullMessage, account]
      });

      return {
        signer: account,
        signature,
        message: fullMessage,
        timestamp: Date.now(),
        chainId,
        metadata: {
          source: 'metamask'
        }
      };
    } catch (error) {
      throw new Error(`MetaMask 签名失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 验证签名格式
   */
  private isValidSignatureFormat(signature: string): boolean {
    // 检查签名格式：0x + 65字节（130个十六进制字符）
    return /^0x[0-9a-fA-F]{130}$/.test(signature);
  }

  /**
   * 恢复签名者地址
   */
  private async recoverSigner(signatureData: SignatureData): Promise<string | null> {
    try {
      if (!this.web3) {
        throw new Error('Web3 实例未初始化');
      }

      // 恢复地址
      const recoveredAddress = this.web3.eth.accounts.recover(
        signatureData.message,
        signatureData.signature
      );

      return recoveredAddress;
    } catch (error) {
      console.error('恢复签名者地址失败:', error);
      return null;
    }
  }

  /**
   * 创建完整消息
   */
  private createFullMessage(message: string, chainId?: number): string {
    const prefix = 'X402 Governance Signature';
    const timestamp = Date.now();
    
    let fullMessage = `${prefix}\n\nMessage: ${message}\nTimestamp: ${timestamp}`;
    
    if (chainId) {
      fullMessage += `\nChain ID: ${chainId}`;
    }
    
    fullMessage += '\n\nOnly sign this message on the official X402 governance platform.';

    return fullMessage;
  }

  /**
   * 简单签名聚合（示例实现）
   */
  private aggregateSignaturesSimple(validResults: SignatureVerificationResult[]): string {
    // 这里是一个简化的实现，实际中可能需要更复杂的聚合算法
    // 例如：Schnorr 签名聚合、ECDSA 聚合等
    
    const signatures = validResults
      .map(r => r.metadata?.r && r.metadata?.s ? {
        r: r.metadata.r,
        s: r.metadata.s,
        v: r.metadata.v
      } : null)
      .filter(sig => sig !== null);

    if (signatures.length === 0) {
      return '';
    }

    // 返回第一个有效签名作为示例
    // 实际实现中需要根据具体的多签方案来处理
    return validResults[0].metadata?.signature || '';
  }

  /**
   * 验证 ECDSA 签名
   */
  validateECDSASignature(message: string, signature: string, expectedSigner: string): boolean {
    try {
      if (!this.web3) {
        return false;
      }

      const recoveredSigner = this.web3.eth.accounts.recover(message, signature);
      return recoveredSigner.toLowerCase() === expectedSigner.toLowerCase();
    } catch (error) {
      console.error('ECDSA 签名验证失败:', error);
      return false;
    }
  }

  /**
   * 验证以太坊消息签名
   */
  validateEthereumMessageSignature(message: string, signature: string, expectedSigner: string): boolean {
    try {
      if (!this.web3) {
        return false;
      }

      // 转换消息格式（添加以太坊消息前缀）
      const ethMessage = this.web3.eth.accounts.hashMessage(message);
      const recoveredSigner = this.web3.eth.accounts.recover(ethMessage, signature);
      
      return recoveredSigner.toLowerCase() === expectedSigner.toLowerCase();
    } catch (error) {
      console.error('以太坊消息签名验证失败:', error);
      return false;
    }
  }

  /**
   * 获取签名者列表
   */
  getSignersFromResults(results: SignatureVerificationResult[]): string[] {
    return results
      .filter(r => r.valid && r.recoveredAddress)
      .map(r => r.recoveredAddress!);
  }

  /**
   * 检查签名者是否在列表中
   */
  isSignerInList(signer: string, signers: string[]): boolean {
    const lowerSigner = signer.toLowerCase();
    return signers.some(s => s.toLowerCase() === lowerSigner);
  }

  /**
   * 导出签名数据
   */
  exportSignatureData(signatures: SignatureData[]): string {
    return JSON.stringify(signatures, null, 2);
  }

  /**
   * 导入签名数据
   */
  importSignatureData(data: string): SignatureData[] {
    try {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        return parsed;
      }
      throw new Error('无效的签名数据格式');
    } catch (error) {
      throw new Error(`导入签名数据失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }
}