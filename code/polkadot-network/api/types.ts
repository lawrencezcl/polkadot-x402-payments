/**
 * Polkadot API类型定义
 */

export interface NetworkConfig {
  network: string;
  wsUrl?: string;
  httpUrl?: string;
  wsOptions?: WsOptions;
  httpOptions?: HttpOptions;
  apiOptions?: ApiOptions;
  timeout?: number;
  retryAttempts?: number;
  retryDelay?: number;
}

export interface WsOptions {
  autoConnect?: boolean;
  connectTimeout?: number;
  maxPayload?: number;
  protocols?: string[];
  headers?: Record<string, string>;
}

export interface HttpOptions {
  headers?: Record<string, string>;
  timeout?: number;
  retries?: number;
  agent?: any;
}

export interface ApiOptions {
  provider: any;
  rpc?: Record<string, Record<string, any>>;
  types?: Record<string, any>;
  typesBundle?: any;
  typesChain?: Record<string, Record<string, any>>;
  typesSpec?: Record<string, Record<string, any>>;
  rpcUrl?: string;
  httpUrl?: string;
  userAgent?: string;
  metadata?: any;
  registry?: any;
}

export enum ConnectionStatus {
  DISCONNECTED = 'disconnected',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  ERROR = 'error',
  RECONNECTING = 'reconnecting',
}

export interface ConnectionEvent {
  status: ConnectionStatus;
  error?: Error;
  timestamp: number;
}

export interface ReconnectConfig {
  maxAttempts: number;
  delay: number;
  backoffMultiplier: number;
  maxDelay: number;
}

export interface NetworkInfo {
  chain: string;
  version: string;
  properties: any;
  timestamp: string;
}

export interface AccountInfo {
  account: any;
  balance: any;
}

export interface TransactionResult {
  hash: string;
  status: string;
  block?: string;
  events?: any[];
}

export interface ApiManagerEvents {
  initialized: (api: any) => void;
  connected: () => void;
  disconnected: () => void;
  connectionError: (error: Error) => void;
  connectionStatusChanged: (status: ConnectionStatus) => void;
  reconnectAttempt: (attempt: number) => void;
  reconnected: () => void;
  reconnectFailed: (error: Error) => void;
  transactionSending: (extrinsic: any) => void;
  transactionSent: (result: any) => void;
}

export type EventName = keyof ApiManagerEvents;