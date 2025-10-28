/**
 * 多签配置接口
 */
export interface MultisigConfig {
  threshold: number; // 需要的签名数量
  totalOwners: number; // 总拥有者数量
  executionDelay: number; // 执行延迟（秒）
  maxOwners: number; // 最大拥有者数量
  minOwners: number; // 最小拥有者数量
  allowExecutionAfterDelay: boolean; // 是否允许延迟后执行
}

/**
 * 多签交易接口
 */
export interface MultisigTransaction {
  id: string;
  to: string;
  value: string;
  data: string;
  operation: number; // 0: call, 1: delegatecall, 2: create
  submittedBy: string;
  submittedAt: number;
  confirmations: Confirmation[];
  executionDate?: number;
  executor?: string;
  transactionHash?: string;
  executed: boolean;
  cancelled: boolean;
  metadata?: Record<string, any>;
}

/**
 * 确认记录接口
 */
export interface Confirmation {
  owner: string;
  confirmedAt: number;
  signature?: string;
}

/**
 * 多签拥有者接口
 */
export interface MultisigOwner {
  address: string;
  addedBy: string;
  addedAt: number;
  isActive: boolean;
  metadata?: Record<string, any>;
}

/**
 * 多签状态接口
 */
export interface MultisigStatus {
  transactionCount: number;
  pendingTransactions: number;
  executedTransactions: number;
  cancelledTransactions: number;
  ownerCount: number;
  threshold: number;
  lastActivity: number;
}

/**
 * 多签管理器
 */
export class MultisigManager {
  private contract: any;
  private networkManager: any;
  private config: MultisigConfig;
  private owners: Map<string, MultisigOwner> = new Map();
  private transactions: Map<string, MultisigTransaction> = new Map();
  private pendingTransactions: Set<string> = new Set();
  private eventListeners: Map<string, Set<Function>> = new Map();

  constructor(contract: any, networkManager: any, config: MultisigConfig) {
    this.contract = contract;
    this.networkManager = networkManager;
    this.config = config;
  }

  /**
   * 提交交易
   */
  async submitTransaction(
    to: string,
    value: string,
    data: string,
    operation: number = 0,
    submittedBy: string
  ): Promise<string> {
    try {
      // 验证提交者是否为拥有者
      if (!this.isOwner(submittedBy)) {
        throw new Error('只有多签拥有者可以提交交易');
      }

      // 验证交易参数
      this.validateTransaction({ to, value, data, operation });

      // 调用合约方法
      const result = await this.contract.methods.submitTransaction(
        to,
        value,
        data,
        operation
      ).send({ from: submittedBy });

      // 提取交易ID（需要根据实际合约调整）
      const transactionId = this.extractTransactionId(result);

      // 创建交易记录
      const transaction: MultisigTransaction = {
        id: transactionId,
        to,
        value,
        data,
        operation,
        submittedBy,
        submittedAt: Date.now(),
        confirmations: [],
        executed: false,
        cancelled: false,
        metadata: {
          transactionHash: result.transactionHash
        }
      };

      // 自动确认提交者的交易
      await this.confirmTransaction(transactionId, submittedBy);

      // 存储交易
      this.transactions.set(transactionId, transaction);
      this.pendingTransactions.add(transactionId);

      // 触发事件
      this.emitEvent('transactionSubmitted', {
        transactionId,
        transaction,
        transactionHash: result.transactionHash
      });

      console.log(`交易已提交: ${transactionId}`);
      return transactionId;
    } catch (error) {
      console.error('提交交易失败:', error);
      throw new Error(`提交交易失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 确认交易
   */
  async confirmTransaction(transactionId: string, owner: string): Promise<string> {
    try {
      // 验证拥有者身份
      if (!this.isOwner(owner)) {
        throw new Error('只有多签拥有者可以确认交易');
      }

      // 获取交易
      const transaction = this.transactions.get(transactionId);
      if (!transaction) {
        throw new Error('交易不存在');
      }

      // 检查交易状态
      if (transaction.executed || transaction.cancelled) {
        throw new Error('交易已执行或已取消');
      }

      // 检查是否已经确认
      if (this.hasConfirmation(transactionId, owner)) {
        throw new Error('已经确认过此交易');
      }

      // 调用合约方法
      const result = await this.contract.methods.confirmTransaction(transactionId).send({ from: owner });

      // 添加确认记录
      const confirmation: Confirmation = {
        owner,
        confirmedAt: Date.now(),
        signature: result.transactionHash
      };

      transaction.confirmations.push(confirmation);

      // 检查是否可以执行
      if (transaction.confirmations.length >= this.config.threshold) {
        // 如果允许延迟执行，则不立即执行
        if (this.config.allowExecutionAfterDelay && this.config.executionDelay > 0) {
          this.scheduleExecution(transactionId);
        } else {
          // 立即执行
          await this.executeTransaction(transactionId, owner);
        }
      }

      // 触发事件
      this.emitEvent('transactionConfirmed', {
        transactionId,
        confirmation,
        confirmationCount: transaction.confirmations.length,
        transactionHash: result.transactionHash
      });

      console.log(`交易已确认: ${transactionId} by ${owner}`);
      return result.transactionHash;
    } catch (error) {
      console.error('确认交易失败:', error);
      throw new Error(`确认交易失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 执行交易
   */
  async executeTransaction(transactionId: string, executor: string): Promise<string> {
    try {
      // 验证执行者身份
      if (!this.isOwner(executor)) {
        throw new Error('只有多签拥有者可以执行交易');
      }

      // 获取交易
      const transaction = this.transactions.get(transactionId);
      if (!transaction) {
        throw new Error('交易不存在');
      }

      // 检查是否可以执行
      if (!this.canExecute(transactionId)) {
        throw new Error('交易尚未达到执行条件');
      }

      // 检查执行延迟
      if (this.config.executionDelay > 0) {
        const timeSinceSubmission = Date.now() - transaction.submittedAt;
        if (timeSinceSubmission < this.config.executionDelay * 1000) {
          throw new Error(`交易需要等待 ${this.config.executionDelay} 秒后才能执行`);
        }
      }

      // 调用合约方法
      const result = await this.contract.methods.executeTransaction(transactionId).send({ from: executor });

      // 更新交易状态
      transaction.executed = true;
      transaction.executionDate = Date.now();
      transaction.executor = executor;
      transaction.transactionHash = result.transactionHash;

      // 从待执行列表中移除
      this.pendingTransactions.delete(transactionId);

      // 触发事件
      this.emitEvent('transactionExecuted', {
        transactionId,
        transaction,
        executor,
        transactionHash: result.transactionHash
      });

      console.log(`交易已执行: ${transactionId}`);
      return result.transactionHash;
    } catch (error) {
      console.error('执行交易失败:', error);
      throw new Error(`执行交易失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 取消交易
   */
  async cancelTransaction(transactionId: string, canceller: string): Promise<string> {
    try {
      // 验证取消者身份
      if (!this.isOwner(canceller)) {
        throw new Error('只有多签拥有者可以取消交易');
      }

      // 获取交易
      const transaction = this.transactions.get(transactionId);
      if (!transaction) {
        throw new Error('交易不存在');
      }

      // 检查交易状态
      if (transaction.executed) {
        throw new Error('已执行的交易不能取消');
      }

      // 调用合约方法
      const result = await this.contract.methods.cancelTransaction(transactionId).send({ from: canceller });

      // 更新交易状态
      transaction.cancelled = true;

      // 从待执行列表中移除
      this.pendingTransactions.delete(transactionId);

      // 触发事件
      this.emitEvent('transactionCancelled', {
        transactionId,
        transaction,
        canceller,
        transactionHash: result.transactionHash
      });

      console.log(`交易已取消: ${transactionId}`);
      return result.transactionHash;
    } catch (error) {
      console.error('取消交易失败:', error);
      throw new Error(`取消交易失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 添加拥有者
   */
  async addOwner(newOwner: string, addedBy: string): Promise<string> {
    try {
      // 验证添加者权限
      if (!this.isOwner(addedBy)) {
        throw new Error('只有多签拥有者可以添加新拥有者');
      }

      // 检查拥有者数量限制
      if (this.owners.size >= this.config.maxOwners) {
        throw new Error(`拥有者数量已达到最大值 ${this.config.maxOwners}`);
      }

      // 检查是否已经是拥有者
      if (this.isOwner(newOwner)) {
        throw new Error('地址已经是拥有者');
      }

      // 调用合约方法
      const result = await this.contract.methods.addOwner(newOwner).send({ from: addedBy });

      // 创建拥有者记录
      const owner: MultisigOwner = {
        address: newOwner,
        addedBy,
        addedAt: Date.now(),
        isActive: true
      };

      // 存储拥有者
      this.owners.set(newOwner, owner);

      // 更新配置
      this.config.totalOwners = this.owners.size;

      // 触发事件
      this.emitEvent('ownerAdded', {
        owner,
        addedBy,
        transactionHash: result.transactionHash
      });

      console.log(`新拥有者已添加: ${newOwner}`);
      return result.transactionHash;
    } catch (error) {
      console.error('添加拥有者失败:', error);
      throw new Error(`添加拥有者失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 移除拥有者
   */
  async removeOwner(ownerToRemove: string, removedBy: string): Promise<string> {
    try {
      // 验证移除者权限
      if (!this.isOwner(removedBy)) {
        throw new Error('只有多签拥有者可以移除拥有者');
      }

      // 检查拥有者数量限制
      if (this.owners.size <= this.config.minOwners) {
        throw new Error(`拥有者数量不能少于最小值 ${this.config.minOwners}`);
      }

      // 检查阈值变更
      if (this.config.threshold > this.owners.size - 1) {
        throw new Error('移除拥有者后阈值不能大于拥有者数量');
      }

      // 检查是否存在该拥有者
      if (!this.isOwner(ownerToRemove)) {
        throw new Error('要移除的地址不是拥有者');
      }

      // 调用合约方法
      const result = await this.contract.methods.removeOwner(ownerToRemove).send({ from: removedBy });

      // 更新拥有者状态
      const owner = this.owners.get(ownerToRemove)!;
      owner.isActive = false;

      // 更新配置
      this.config.totalOwners = this.owners.size;

      // 触发事件
      this.emitEvent('ownerRemoved', {
        owner,
        removedBy,
        transactionHash: result.transactionHash
      });

      console.log(`拥有者已移除: ${ownerToRemove}`);
      return result.transactionHash;
    } catch (error) {
      console.error('移除拥有者失败:', error);
      throw new Error(`移除拥有者失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 更换阈值
   */
  async changeThreshold(newThreshold: number, changedBy: string): Promise<string> {
    try {
      // 验证变更者权限
      if (!this.isOwner(changedBy)) {
        throw new Error('只有多签拥有者可以变更阈值');
      }

      // 验证阈值范围
      if (newThreshold < 1 || newThreshold > this.owners.size) {
        throw new Error(`阈值必须在 1-${this.owners.size} 之间`);
      }

      // 调用合约方法
      const result = await this.contract.methods.changeThreshold(newThreshold).send({ from: changedBy });

      // 更新配置
      const oldThreshold = this.config.threshold;
      this.config.threshold = newThreshold;

      // 触发事件
      this.emitEvent('thresholdChanged', {
        oldThreshold,
        newThreshold,
        changedBy,
        transactionHash: result.transactionHash
      });

      console.log(`阈值已从 ${oldThreshold} 变更为 ${newThreshold}`);
      return result.transactionHash;
    } catch (error) {
      console.error('变更阈值失败:', error);
      throw new Error(`变更阈值失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 检查是否为拥有者
   */
  isOwner(address: string): boolean {
    const owner = this.owners.get(address);
    return owner ? owner.isActive : false;
  }

  /**
   * 获取交易
   */
  getTransaction(transactionId: string): MultisigTransaction | undefined {
    return this.transactions.get(transactionId);
  }

  /**
   * 获取所有交易
   */
  getAllTransactions(): MultisigTransaction[] {
    return Array.from(this.transactions.values());
  }

  /**
   * 获取待执行交易
   */
  getPendingTransactions(): MultisigTransaction[] {
    return Array.from(this.pendingTransactions)
      .map(id => this.transactions.get(id))
      .filter(tx => tx !== undefined) as MultisigTransaction[];
  }

  /**
   * 获取已执行交易
   */
  getExecutedTransactions(): MultisigTransaction[] {
    return Array.from(this.transactions.values()).filter(tx => tx.executed);
  }

  /**
   * 获取已取消交易
   */
  getCancelledTransactions(): MultisigTransaction[] {
    return Array.from(this.transactions.values()).filter(tx => tx.cancelled);
  }

  /**
   * 获取所有拥有者
   */
  getAllOwners(): MultisigOwner[] {
    return Array.from(this.owners.values()).filter(owner => owner.isActive);
  }

  /**
   * 检查交易是否有足够确认
   */
  hasEnoughConfirmations(transactionId: string): boolean {
    const transaction = this.transactions.get(transactionId);
    return transaction ? transaction.confirmations.length >= this.config.threshold : false;
  }

  /**
   * 检查是否已确认
   */
  hasConfirmation(transactionId: string, owner: string): boolean {
    const transaction = this.transactions.get(transactionId);
    return transaction ? transaction.confirmations.some(c => c.owner === owner) : false;
  }

  /**
   * 检查是否可以执行
   */
  canExecute(transactionId: string): boolean {
    const transaction = this.transactions.get(transactionId);
    if (!transaction || transaction.executed || transaction.cancelled) {
      return false;
    }

    // 检查确认数量
    if (!this.hasEnoughConfirmations(transactionId)) {
      return false;
    }

    // 检查执行延迟
    if (this.config.executionDelay > 0) {
      const timeSinceSubmission = Date.now() - transaction.submittedAt;
      if (timeSinceSubmission < this.config.executionDelay * 1000) {
        return false;
      }
    }

    return true;
  }

  /**
   * 获取多签状态
   */
  getStatus(): MultisigStatus {
    const transactions = Array.from(this.transactions.values());
    
    return {
      transactionCount: transactions.length,
      pendingTransactions: transactions.filter(tx => !tx.executed && !tx.cancelled).length,
      executedTransactions: transactions.filter(tx => tx.executed).length,
      cancelledTransactions: transactions.filter(tx => tx.cancelled).length,
      ownerCount: this.owners.size,
      threshold: this.config.threshold,
      lastActivity: Math.max(
        ...transactions.map(tx => Math.max(tx.submittedAt, ...tx.confirmations.map(c => c.confirmedAt))),
        0
      )
    };
  }

  /**
   * 获取配置
   */
  getConfig(): MultisigConfig {
    return { ...this.config };
  }

  /**
   * 验证交易参数
   */
  private validateTransaction(transaction: { to: string; value: string; data: string; operation: number }): void {
    if (!transaction.to || transaction.to.trim().length === 0) {
      throw new Error('交易目标地址不能为空');
    }

    if (!/^0x[a-fA-F0-9]{40}$/.test(transaction.to)) {
      throw new Error('无效的地址格式');
    }

    if (transaction.value && parseInt(transaction.value) < 0) {
      throw new Error('交易值不能为负数');
    }

    if (transaction.operation < 0 || transaction.operation > 2) {
      throw new Error('无效的操作类型');
    }
  }

  /**
   * 从交易结果中提取交易ID
   */
  private extractTransactionId(result: any): string {
    // 这里需要根据实际合约逻辑来实现
    return `tx_${Date.now()}_${result.transactionHash.slice(2, 8)}`;
  }

  /**
   * 调度执行
   */
  private scheduleExecution(transactionId: string): void {
    if (this.config.executionDelay > 0) {
      setTimeout(async () => {
        try {
          if (this.canExecute(transactionId)) {
            // 找到任意一个拥有者来执行
            const owners = this.getAllOwners();
            if (owners.length > 0) {
              await this.executeTransaction(transactionId, owners[0].address);
            }
          }
        } catch (error) {
          console.error(`调度执行交易 ${transactionId} 失败:`, error);
        }
      }, this.config.executionDelay * 1000);
    }
  }

  /**
   * 添加事件监听器
   */
  addEventListener(event: string, listener: Function): void {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, new Set());
    }
    this.eventListeners.get(event)!.add(listener);
  }

  /**
   * 移除事件监听器
   */
  removeEventListener(event: string, listener: Function): void {
    const listeners = this.eventListeners.get(event);
    if (listeners) {
      listeners.delete(listener);
    }
  }

  /**
   * 触发事件
   */
  private emitEvent(event: string, data: any): void {
    const listeners = this.eventListeners.get(event);
    if (listeners) {
      listeners.forEach(listener => {
        try {
          listener(data);
        } catch (error) {
          console.error(`事件监听器执行失败: ${event}`, error);
        }
      });
    }
  }

  /**
   * 导出多签数据
   */
  exportMultisigData(): {
    config: MultisigConfig;
    owners: MultisigOwner[];
    transactions: MultisigTransaction[];
  } {
    return {
      config: this.config,
      owners: this.getAllOwners(),
      transactions: this.getAllTransactions()
    };
  }

  /**
   * 导入多签数据
   */
  importMultisigData(data: {
    config?: MultisigConfig;
    owners?: MultisigOwner[];
    transactions?: MultisigTransaction[];
  }): void {
    if (data.config) {
      this.config = { ...this.config, ...data.config };
    }

    if (data.owners) {
      data.owners.forEach(owner => {
        this.owners.set(owner.address, owner);
      });
    }

    if (data.transactions) {
      data.transactions.forEach(transaction => {
        this.transactions.set(transaction.id, transaction);
        if (!transaction.executed && !transaction.cancelled) {
          this.pendingTransactions.add(transaction.id);
        }
      });
    }
  }
}