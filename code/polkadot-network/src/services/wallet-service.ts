import { Keyring } from '@polkadot/keyring';
import { KeyringPair } from '@polkadot/keyring/types';
import { WalletConfig, AccountInfo, TransactionInfo, BalanceUpdate } from '../types';
import { SubstrateClient } from '../client/substrate-client';
import EventEmitter from 'eventemitter3';

export class WalletService extends EventEmitter {
  private keyring: Keyring;
  private accounts: Map<string, AccountInfo> = new Map();
  private wallets: Map<string, WalletConfig> = new Map();
  private currentNetwork: string = 'polkadot';
  private client: SubstrateClient | null = null;

  constructor() {
    super();
    this.keyring = new Keyring();
    this.initializeWallets();
  }

  /**
   * 初始化钱包配置
   */
  private initializeWallets(): void {
    const walletConfigs: WalletConfig[] = [
      {
        type: 'extension',
        name: 'Polkadot.js',
        supportedNetworks: ['polkadot', 'kusama', 'westend', 'rococo'],
        icon: 'polkadot-js',
        isAvailable: this.checkExtensionAvailable('polkadot-js'),
        isConnected: false
      },
      {
        type: 'extension',
        name: 'Talisman',
        supportedNetworks: ['polkadot', 'kusama', 'westend', 'rococo'],
        icon: 'talisman',
        isAvailable: this.checkExtensionAvailable('talisman'),
        isConnected: false
      },
      {
        type: 'extension',
        name: 'SubWallet',
        supportedNetworks: ['polkadot', 'kusama', 'westend', 'rococo'],
        icon: 'subwallet',
        isAvailable: this.checkExtensionAvailable('subwallet-js'),
        isConnected: false
      },
      {
        type: 'extension',
        name: 'MetaMask',
        supportedNetworks: ['polkadot', 'kusama'],
        icon: 'metamask',
        isAvailable: this.checkExtensionAvailable('metamask'),
        isConnected: false
      },
      {
        type: 'ledger',
        name: 'Ledger',
        supportedNetworks: ['polkadot', 'kusama'],
        icon: 'ledger',
        isAvailable: false, // 需要硬件检测
        isConnected: false
      },
      {
        type: 'parity-signer',
        name: 'Parity Signer',
        supportedNetworks: ['polkadot', 'kusama', 'westend', 'rococo'],
        icon: 'parity-signer',
        isAvailable: false, // 需要QR码扫描
        isConnected: false
      }
    ];

    walletConfigs.forEach(wallet => {
      this.wallets.set(wallet.name, wallet);
    });
  }

  /**
   * 检查浏览器扩展是否可用
   */
  private checkExtensionAvailable(extensionName: string): boolean {
    if (typeof window === 'undefined') {
      return false;
    }

    try {
      return (window as any)[extensionName] !== undefined;
    } catch (error) {
      return false;
    }
  }

  /**
   * 设置客户端
   */
  setClient(client: SubstrateClient): void {
    this.client = client;
  }

  /**
   * 设置当前网络
   */
  setCurrentNetwork(network: string): void {
    this.currentNetwork = network;
    this.emit('networkChange', {
      type: 'networkChange',
      data: { network },
      timestamp: Date.now()
    });
  }

  /**
   * 获取所有钱包
   */
  getWallets(): WalletConfig[] {
    return Array.from(this.wallets.values());
  }

  /**
   * 获取可用钱包
   */
  getAvailableWallets(): WalletConfig[] {
    return Array.from(this.wallets.values()).filter(wallet => wallet.isAvailable);
  }

  /**
   * 获取已连接的钱包
   */
  getConnectedWallets(): WalletConfig[] {
    return Array.from(this.wallets.values()).filter(wallet => wallet.isConnected);
  }

  /**
   * 连接钱包
   */
  async connectWallet(walletName: string): Promise<string[]> {
    const wallet = this.wallets.get(walletName);
    if (!wallet) {
      throw new Error(`Wallet ${walletName} not found`);
    }

    if (!wallet.isAvailable) {
      throw new Error(`Wallet ${walletName} is not available`);
    }

    try {
      let accounts: string[] = [];

      switch (wallet.type) {
        case 'extension':
          accounts = await this.connectExtensionWallet(walletName);
          break;
        case 'ledger':
          accounts = await this.connectLedgerWallet();
          break;
        case 'parity-signer':
          accounts = await this.connectParitySignerWallet();
          break;
        default:
          throw new Error(`Unsupported wallet type: ${wallet.type}`);
      }

      // 更新钱包状态
      wallet.isConnected = true;
      this.wallets.set(walletName, wallet);

      // 获取账户信息
      await this.loadAccounts(accounts);

      this.emit('walletConnected', {
        type: 'walletConnected',
        data: { walletName, accounts },
        timestamp: Date.now()
      });

      return accounts;
    } catch (error) {
      console.error(`Failed to connect wallet ${walletName}:`, error);
      throw error;
    }
  }

  /**
   * 连接扩展钱包
   */
  private async connectExtensionWallet(walletName: string): Promise<string[]> {
    const extension = (window as any)[walletName.toLowerCase()];
    if (!extension) {
      throw new Error(`Extension ${walletName} not found`);
    }

    // 获取账户
    const accounts = await extension.accounts.get();
    
    if (!accounts || accounts.length === 0) {
      throw new Error('No accounts found');
    }

    return accounts.map((account: any) => account.address);
  }

  /**
   * 连接Ledger钱包
   */
  private async connectLedgerWallet(): Promise<string[]> {
    // 这里需要实现Ledger连接逻辑
    // 通常需要使用@ledgerhq/hw-app-polkadot
    throw new Error('Ledger wallet connection not implemented yet');
  }

  /**
   * 连接Parity Signer钱包
   */
  private async connectParitySignerWallet(): Promise<string[]> {
    // 这里需要实现Parity Signer连接逻辑
    // 通常需要QR码扫描
    throw new Error('Parity Signer wallet connection not implemented yet');
  }

  /**
   * 断开钱包连接
   */
  disconnectWallet(walletName: string): void {
    const wallet = this.wallets.get(walletName);
    if (!wallet) {
      return;
    }

    wallet.isConnected = false;
    this.wallets.set(walletName, wallet);

    // 移除相关账户
    const accountsToRemove: string[] = [];
    this.accounts.forEach((accountInfo, address) => {
      if (accountInfo.address.startsWith(walletName)) {
        accountsToRemove.push(address);
      }
    });

    accountsToRemove.forEach(address => {
      this.accounts.delete(address);
    });

    this.emit('walletDisconnected', {
      type: 'walletDisconnected',
      data: { walletName },
      timestamp: Date.now()
    });
  }

  /**
   * 加载账户信息
   */
  private async loadAccounts(addresses: string[]): Promise<void> {
    if (!this.client) {
      throw new Error('Client not initialized');
    }

    const promises = addresses.map(async (address) => {
      try {
        const balance = await this.client!.getBalance(address);
        const accountInfo: AccountInfo = {
          address,
          publicKey: this.keyring.decodeAddress(address),
          balance,
          nonce: 0 // 需要从API获取
        };

        this.accounts.set(address, accountInfo);
        return accountInfo;
      } catch (error) {
        console.error(`Failed to load account ${address}:`, error);
        return null;
      }
    });

    const results = await Promise.all(promises);
    const validAccounts = results.filter(account => account !== null);

    this.emit('accountsLoaded', {
      type: 'accountsLoaded',
      data: { accounts: validAccounts },
      timestamp: Date.now()
    });
  }

  /**
   * 获取所有账户
   */
  getAccounts(): AccountInfo[] {
    return Array.from(this.accounts.values());
  }

  /**
   * 获取账户信息
   */
  getAccount(address: string): AccountInfo | undefined {
    return this.accounts.get(address);
  }

  /**
   * 创建新账户
   */
  async createAccount(network?: string): Promise<{ address: string; mnemonic: string }> {
    const networkPrefix = network || this.currentNetwork;
    
    // 生成助记词
    const mnemonic = this.keyring.generateMnemonic();
    
    // 创建密钥对
    const keyringPair = this.keyring.addFromMnemonic(mnemonic, {}, `polkadot:${networkPrefix}`);
    
    // 添加到账户列表
    const accountInfo: AccountInfo = {
      address: keyringPair.address,
      publicKey: keyringPair.publicKey,
      balance: '0',
      nonce: 0
    };

    this.accounts.set(keyringPair.address, accountInfo);

    this.emit('accountCreated', {
      type: 'accountCreated',
      data: { address: keyringPair.address, mnemonic },
      timestamp: Date.now()
    });

    return {
      address: keyringPair.address,
      mnemonic
    };
  }

  /**
   * 导入账户
   */
  async importAccount(
    privateKey: string | Uint8Array,
    network?: string
  ): Promise<string> {
    const networkPrefix = network || this.currentNetwork;
    
    const keyringPair = this.keyring.addFromUri(privateKey, {}, `polkadot:${networkPrefix}`);
    
    const accountInfo: AccountInfo = {
      address: keyringPair.address,
      publicKey: keyringPair.publicKey,
      balance: '0',
      nonce: 0
    };

    this.accounts.set(keyringPair.address, accountInfo);

    this.emit('accountImported', {
      type: 'accountImported',
      data: { address: keyringPair.address },
      timestamp: Date.now()
    });

    return keyringPair.address;
  }

  /**
   * 发送交易
   */
  async sendTransaction(
    from: string,
    to: string,
    amount: string,
    options: any = {}
  ): Promise<string> {
    if (!this.client) {
      throw new Error('Client not initialized');
    }

    try {
      const hash = await this.client.sendTransaction(from, to, amount, options);
      
      this.emit('transactionSent', {
        type: 'transactionSent',
        data: { hash, from, to, amount },
        timestamp: Date.now()
      });

      return hash;
    } catch (error) {
      this.emit('transactionError', {
        type: 'transactionError',
        data: { error: error.message, from, to, amount },
        timestamp: Date.now()
      });
      throw error;
    }
  }

  /**
   * 签名消息
   */
  signMessage(message: string, address: string): string {
    const account = this.accounts.get(address);
    if (!account) {
      throw new Error(`Account ${address} not found`);
    }

    // 这里需要实现具体的签名逻辑
    // 通常需要使用密钥对或钱包扩展
    throw new Error('Message signing not implemented yet');
  }

  /**
   * 验证签名
   */
  verifySignature(message: string, signature: string, address: string): boolean {
    try {
      const publicKey = this.keyring.decodeAddress(address);
      // 这里需要实现签名验证逻辑
      return true; // 占位符
    } catch (error) {
      return false;
    }
  }

  /**
   * 刷新账户余额
   */
  async refreshAccountBalance(address: string): Promise<void> {
    if (!this.client) {
      throw new Error('Client not initialized');
    }

    try {
      const balance = await this.client.getBalance(address);
      const account = this.accounts.get(address);
      
      if (account) {
        const oldBalance = account.balance;
        account.balance = balance;
        this.accounts.set(address, account);

        // 检查余额变化
        if (oldBalance !== balance) {
          this.emit('balanceUpdate', {
            type: 'balanceUpdate',
            data: { address, oldBalance, newBalance: balance },
            timestamp: Date.now()
          } as BalanceUpdate);
        }
      }
    } catch (error) {
      console.error(`Failed to refresh balance for ${address}:`, error);
    }
  }

  /**
   * 获取钱包统计信息
   */
  getWalletStats(): any {
    return {
      totalWallets: this.wallets.size,
      availableWallets: this.getAvailableWallets().length,
      connectedWallets: this.getConnectedWallets().length,
      totalAccounts: this.accounts.size,
      currentNetwork: this.currentNetwork,
      wallets: Array.from(this.wallets.values()),
      accounts: Array.from(this.accounts.values())
    };
  }
}