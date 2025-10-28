# Python 集成示例

本文档提供了完整的Python集成X402支付系统的代码示例。

## 📦 安装和配置

### 安装依赖

```bash
pip install x402-sdk web3 pycoingecko python-dotenv aiohttp fastapi uvicorn
```

### 基础配置

```python
import os
from x402 import PaymentClient
from web3 import Web3
import asyncio
from typing import Optional, Dict, Any

# 配置
config = {
    'api_key': os.getenv('X402_API_KEY'),
    'network': 'base-sepolia',  # 或 'base-mainnet'
    'environment': 'testnet',   # 或 'production'
    'facilitator_url': 'https://facilitator-test.x402.org',
    'timeout': 30
}

# 初始化客户端
client = PaymentClient(**config)
```

## 💳 支付创建示例

### 基础支付创建

```python
async def create_basic_payment():
    """创建基础支付"""
    try:
        payment = await client.create_payment(
            amount=0.001,  # 0.001 USDC
            asset='USDC',
            description='API调用费用',
            metadata={
                'user_id': '12345',
                'service': 'premium_api',
                'endpoint': '/api/v1/data'
            }
        )
        
        print(f"支付创建成功: {payment['payment_id']}")
        return payment
    except Exception as error:
        print(f"支付创建失败: {error}")
        raise error
```

### 高级支付创建

```python
async def create_advanced_payment():
    """创建高级支付"""
    try:
        payment = await client.create_payment(
            amount=0.001,
            asset='USDC',
            network='base-sepolia',
            description='高级API调用费用',
            metadata={
                'user_id': '12345',
                'service': 'premium_api',
                'endpoint': '/api/v1/premium-data',
                'user_agent': 'MyApp/1.0',
                'ip_address': '192.168.1.1'
            },
            payment_method='immediate',  # 或 'delayed'
            timeout=60,  # 60秒超时
            callback_url='https://your-app.com/webhooks/payment',
            customer_id='cust_67890',
            invoice_id='inv_abc123',
            reference_id='ref_xyz789'
        )
        
        print(f"高级支付创建成功: {payment['payment_id']}")
        return payment
    except Exception as error:
        print(f"高级支付创建失败: {error}")
        raise error
```

## 🔐 钱包签名集成

### Web3.py集成

```python
from web3 import Web3
from eth_account import Account
import json

class WalletSigner:
    """钱包签名器"""
    
    def __init__(self, private_key: str, rpc_url: str):
        self.w3 = Web3(Web3.HTTPProvider(rpc_url))
        self.account = Account.from_key(private_key)
        
    def connect(self) -> bool:
        """连接钱包"""
        try:
            if self.w3.is_connected():
                print("钱包连接成功")
                return True
            else:
                print("钱包连接失败")
                return False
        except Exception as error:
            print(f"连接错误: {error}")
            return False
    
    async def sign_payment(self, payment_offer: Dict[str, Any]) -> str:
        """签名支付"""
        try:
            # 构造签名消息
            message = {
                'amount': payment_offer['amount'],
                'asset': payment_offer['asset'],
                'network': payment_offer['network'],
                'payee': payment_offer['payee'],
                'validAfter': payment_offer['valid_after'],
                'validBefore': payment_offer['valid_before'],
                'nonce': payment_offer['nonce'],
                'chainId': payment_offer['chain_id']
            }
            
            # 转换为JSON字符串
            message_string = json.dumps(message, separators=(',', ':'))
            
            # 使用eth_account签名
            signed_message = Account.sign_message(
                message_string.encode('utf-8'),
                self.account.key
            )
            
            print(f"签名成功: {signed_message.signature.hex()}")
            return signed_message.signature.hex()
            
        except Exception as error:
            print(f"签名失败: {error}")
            raise error
    
    def get_address(self) -> str:
        """获取地址"""
        return self.account.address
    
    async def get_balance(self, token_address: str = None) -> float:
        """获取余额"""
        try:
            if token_address:
                # 获取代币余额
                contract = self.w3.eth.contract(
                    address=token_address,
                    abi=self.get_token_abi()
                )
                balance = contract.functions.balanceOf(self.account.address).call()
                decimals = contract.functions.decimals().call()
                return balance / (10 ** decimals)
            else:
                # 获取ETH余额
                balance_wei = self.w3.eth.get_balance(self.account.address)
                return self.w3.from_wei(balance_wei, 'ether')
                
        except Exception as error:
            print(f"获取余额失败: {error}")
            return 0.0
    
    def get_token_abi(self):
        """获取ERC-20代币ABI"""
        return [
            {
                "constant": True,
                "inputs": [{"name": "_owner", "type": "address"}],
                "name": "balanceOf",
                "outputs": [{"name": "balance", "type": "uint256"}],
                "type": "function"
            },
            {
                "constant": True,
                "inputs": [],
                "name": "decimals",
                "outputs": [{"name": "", "type": "uint8"}],
                "type": "function"
            }
        ]

# 使用示例
async def handle_payment_with_wallet():
    """使用钱包处理支付"""
    # 初始化钱包签名器
    signer = WalletSigner(
        private_key=os.getenv('WALLET_PRIVATE_KEY'),
        rpc_url='https://base-sepolia.g.alchemy.com/v2/your-api-key'
    )
    
    # 连接钱包
    if not signer.connect():
        return
    
    # 创建支付
    payment = await create_basic_payment()
    
    # 签名支付
    signature = await signer.sign_payment(payment['payment_offer'])
    
    # 确认支付
    confirmed_payment = await client.confirm_payment(
        payment['payment_id'],
        signature
    )
    
    print(f"支付完成: {confirmed_payment}")
```

### MetaMask集成（通过Web3.js桥接）

```python
import aiohttp
import asyncio
from typing import Dict, Any

class MetaMaskBridge:
    """MetaMask桥接器（通过Web3.js后端）"""
    
    def __init__(self, bridge_url: str):
        self.bridge_url = bridge_url
    
    async def request_signature(self, payment_offer: Dict[str, Any]) -> str:
        """请求MetaMask签名"""
        try:
            async with aiohttp.ClientSession() as session:
                async with session.post(
                    f"{self.bridge_url}/sign",
                    json={
                        'payment_offer': payment_offer,
                        'message': '请在MetaMask中确认支付签名'
                    }
                ) as response:
                    if response.status == 200:
                        result = await response.json()
                        return result['signature']
                    else:
                        raise Exception(f"签名请求失败: {response.status}")
                        
        except Exception as error:
            print(f"MetaMask签名请求失败: {error}")
            raise error

# Web3.js桥接服务器示例
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title="MetaMask Bridge")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class SignRequest(BaseModel):
    payment_offer: Dict[str, Any]
    message: str

@app.post("/sign")
async def request_signature(request: SignRequest):
    """请求MetaMask签名"""
    try:
        # 这里应该与前端MetaMask集成
        # 返回模拟签名，实际应用中需要真实的MetaMask交互
        signature = "0x" + "a" * 130
        return {"signature": signature}
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))
```

## 🌐 HTTP客户端集成

### 自动处理402响应

```python
import aiohttp
import asyncio
from typing import Optional, Dict, Any

class X402HttpClient:
    """X402 HTTP客户端"""
    
    def __init__(self, base_url: str, api_key: str, payment_client: PaymentClient):
        self.base_url = base_url
        self.api_key = api_key
        self.payment_client = payment_client
    
    async def request(self, method: str, endpoint: str, **kwargs) -> aiohttp.ClientResponse:
        """发送HTTP请求"""
        url = f"{self.base_url}{endpoint}"
        headers = {
            'Content-Type': 'application/json',
            'X-API-Key': self.api_key,
            **kwargs.get('headers', {})
        }
        
        async with aiohttp.ClientSession() as session:
            try:
                async with session.request(
                    method=method,
                    url=url,
                    headers=headers,
                    **kwargs
                ) as response:
                    
                    # 处理402支付Required响应
                    if response.status == 402:
                        return await self.handle_payment_required(response, method, endpoint, kwargs)
                    
                    return response
                    
            except aiohttp.ClientError as error:
                print(f"HTTP请求失败: {error}")
                raise error
    
    async def handle_payment_required(self, response: aiohttp.ClientResponse, 
                                    method: str, endpoint: str, kwargs: Dict) -> aiohttp.ClientResponse:
        """处理402支付Required响应"""
        try:
            payment_offer_data = await response.json()
            
            if 'payment_offer' not in payment_offer_data:
                raise ValueError("无效的支付要约")
            
            # 创建支付
            payment = await self.payment_client.create_payment(
                amount=float(payment_offer_data['payment_offer']['amount']) / 1000000,
                asset=payment_offer_data['payment_offer']['asset'],
                network=payment_offer_data['payment_offer']['network'],
                description=payment_offer_data.get('description', 'API调用费用')
            )
            
            # 等待用户签名
            signature = await self.wait_for_signature(payment['payment_offer'])
            
            if not signature:
                raise Exception("用户取消支付")
            
            # 重新发起请求，包含支付载荷
            headers = kwargs.get('headers', {})
            headers['X-PAYMENT'] = json.dumps({
                'payment_id': payment['payment_id'],
                'signature': signature,
                'payment_offer': payment['payment_offer']
            })
            
            async with aiohttp.ClientSession() as session:
                return await session.request(
                    method=method,
                    url=f"{self.base_url}{endpoint}",
                    headers=headers,
                    **kwargs
                )
                
        except Exception as error:
            print(f"支付处理失败: {error}")
            raise error
    
    async def wait_for_signature(self, payment_offer: Dict[str, Any]) -> Optional[str]:
        """等待用户签名"""
        # 这里应该实现与前端的通信机制
        # 实际应用中可能需要WebSocket或轮询
        return await self.prompt_user_signature(payment_offer)
    
    async def prompt_user_signature(self, payment_offer: Dict[str, Any]) -> str:
        """提示用户签名"""
        print(f"请确认支付: {payment_offer['amount']} {payment_offer['asset']}")
        print("在您的钱包中确认签名...")
        
        # 实际应用中这里应该与用户交互
        # 这里返回模拟签名
        await asyncio.sleep(2)
        return "0x" + "a" * 130
    
    # 便利方法
    async def get(self, endpoint: str, **kwargs):
        return await self.request('GET', endpoint, **kwargs)
    
    async def post(self, endpoint: str, data: Dict = None, **kwargs):
        return await self.request('POST', endpoint, data=data, **kwargs)
    
    async def put(self, endpoint: str, data: Dict = None, **kwargs):
        return await self.request('PUT', endpoint, data=data, **kwargs)
    
    async def delete(self, endpoint: str, **kwargs):
        return await self.request('DELETE', endpoint, **kwargs)

# 使用示例
async def make_api_call():
    """发起API调用"""
    http_client = X402HttpClient(
        base_url='https://api.your-app.com',
        api_key=os.getenv('X402_API_KEY'),
        payment_client=client
    )
    
    try:
        async with await http_client.get('/api/v1/premium-data') as response:
            data = await response.json()
            print(f"API调用成功: {data}")
            return data
    except Exception as error:
        print(f"API调用失败: {error}")
        raise error
```

## 🔄 FastAPI中间件

### 支付保护中间件

```python
from fastapi import FastAPI, Request, HTTPException, Depends
from fastapi.middleware.base import BaseHTTPMiddleware
from fastapi.responses import JSONResponse
import time
from typing import Dict, Any, Optional

class X402Middleware(BaseHTTPMiddleware):
    """X402支付中间件"""
    
    def __init__(self, app: FastAPI, payment_client: PaymentClient):
        super().__init__(app)
        self.payment_client = payment_client
        self.active_payments = {}  # 在生产环境中应该使用Redis
    
    async def dispatch(self, request: Request, call_next):
        # 检查是否需要支付保护
        if not self.requires_payment(request):
            return await call_next(request)
        
        try:
            # 检查是否已有有效的支付
            existing_payment = await self.get_active_payment(request)
            
            if existing_payment and existing_payment['status'] == 'completed':
                return await call_next(request)
            
            # 创建新的支付
            payment = await self.create_payment_for_request(request)
            
            # 返回402响应
            return JSONResponse(
                status_code=402,
                content={
                    'error': 'Payment Required',
                    'payment_offer': payment['payment_offer'],
                    'payment_id': payment['payment_id'],
                    'message': '此资源需要支付才能访问',
                    'expires_at': payment['expires_at']
                }
            )
            
        except Exception as error:
            print(f"支付中间件错误: {error}")
            return JSONResponse(
                status_code=500,
                content={'error': 'Internal Server Error'}
            )
    
    def requires_payment(self, request: Request) -> bool:
        """检查请求是否需要支付保护"""
        # 定义需要保护的路径
        protected_paths = [
            '/api/v1/premium-data',
            '/api/v1/advanced-analytics',
            '/api/v1/export-data'
        ]
        return request.url.path in protected_paths
    
    async def get_active_payment(self, request: Request) -> Optional[Dict[str, Any]]:
        """获取活跃支付"""
        # 基于IP、用户ID等生成支付标识
        payment_key = f"{request.client.host}:{request.url.path}"
        return self.active_payments.get(payment_key)
    
    async def create_payment_for_request(self, request: Request) -> Dict[str, Any]:
        """为请求创建支付"""
        # 根据路径确定支付金额
        payment_config = {
            '/api/v1/premium-data': {'amount': 0.001, 'asset': 'USDC'},
            '/api/v1/advanced-analytics': {'amount': 0.005, 'asset': 'USDC'},
            '/api/v1/export-data': {'amount': 0.01, 'asset': 'USDC'}
        }
        
        config = payment_config.get(request.url.path, {'amount': 0.001, 'asset': 'USDC'})
        
        return await self.payment_client.create_payment(
            amount=config['amount'],
            asset=config['asset'],
            network='base-sepolia',
            description=f'API调用费用 - {request.url.path}',
            metadata={
                'ip_address': request.client.host,
                'user_agent': request.headers.get('user-agent'),
                'endpoint': request.url.path,
                'method': request.method
            }
        )

# 支付确认端点
async def confirm_payment_endpoint(request: Request):
    """支付确认端点"""
    try:
        payment_data = await request.json()
        payment_id = payment_data.get('payment_id')
        signature = payment_data.get('signature')
        payment_offer = payment_data.get('payment_offer')
        
        if not all([payment_id, signature, payment_offer]):
            raise HTTPException(status_code=400, detail='缺少支付信息')
        
        # 验证签名（这里应该实现真实的签名验证）
        # is_valid = await verify_signature(signature, payment_offer)
        # if not is_valid:
        #     raise HTTPException(status_code=401, detail='签名无效')
        
        # 确认支付
        confirmed_payment = await client.confirm_payment(payment_id, signature)
        
        return {
            'status': 'confirmed',
            'payment_id': confirmed_payment['payment_id'],
            'payment': confirmed_payment
        }
        
    except Exception as error:
        raise HTTPException(status_code=400, detail=str(error))

# 使用示例
app = FastAPI(title="X402支付API")

# 添加支付中间件
app.add_middleware(X402Middleware, payment_client=client)

# 保护路由
@app.get("/api/v1/premium-data")
async def get_premium_data():
    return {"data": "Premium content"}

@app.post("/api/v1/confirm-payment")
async def confirm_payment(request: Request):
    return await confirm_payment_endpoint(request)
```

## 📊 异步支付监控

```python
import asyncio
from typing import Dict, Any, Callable
from datetime import datetime, timedelta

class PaymentMonitor:
    """支付监控器"""
    
    def __init__(self, payment_client: PaymentClient):
        self.payment_client = payment_client
        self.active_monitors = {}
        self.callbacks = {}
    
    async def monitor_payment(self, payment_id: str, 
                            callback: Callable[[Dict[str, Any]], None],
                            timeout: int = 300) -> None:
        """监控支付状态"""
        start_time = time.time()
        
        while time.time() - start_time < timeout:
            try:
                payment_status = await self.payment_client.get_payment_status(payment_id)
                
                # 调用回调函数
                await callback(payment_status)
                
                # 检查是否完成
                if payment_status['status'] in ['completed', 'failed', 'cancelled']:
                    break
                
                # 等待2秒后重新检查
                await asyncio.sleep(2)
                
            except Exception as error:
                print(f"监控支付状态失败: {error}")
                await asyncio.sleep(5)  # 错误时延长等待时间
        
        print(f"支付监控结束: {payment_id}")
    
    async def batch_monitor_payments(self, payment_ids: list, 
                                   callback: Callable[[str, Dict[str, Any]], None]) -> None:
        """批量监控支付"""
        tasks = []
        for payment_id in payment_ids:
            task = asyncio.create_task(
                self.monitor_payment(
                    payment_id,
                    lambda status: callback(payment_id, status)
                )
            )
            tasks.append(task)
        
        await asyncio.gather(*tasks)
    
    def add_payment_callback(self, event_type: str, callback: Callable) -> None:
        """添加支付事件回调"""
        if event_type not in self.callbacks:
            self.callbacks[event_type] = []
        self.callbacks[event_type].append(callback)
    
    async def trigger_callbacks(self, event_type: str, data: Dict[str, Any]) -> None:
        """触发回调函数"""
        if event_type in self.callbacks:
            for callback in self.callbacks[event_type]:
                try:
                    await callback(data)
                except Exception as error:
                    print(f"回调函数执行失败: {error}")

# 使用示例
async def payment_callback(payment_status: Dict[str, Any]) -> None:
    """支付状态回调函数"""
    if payment_status['status'] == 'completed':
        print(f"支付完成: {payment_status['payment_id']}")
        # 处理支付完成逻辑
    elif payment_status['status'] == 'failed':
        print(f"支付失败: {payment_status['payment_id']}")
        # 处理支付失败逻辑

async def monitor_multiple_payments():
    """监控多个支付"""
    monitor = PaymentMonitor(client)
    
    # 添加回调
    monitor.add_payment_callback('payment.completed', payment_callback)
    
    # 创建多个支付
    payment_ids = []
    for i in range(3):
        payment = await client.create_payment(
            amount=0.001,
            asset='USDC',
            description=f'测试支付 {i+1}'
        )
        payment_ids.append(payment['payment_id'])
    
    # 批量监控
    await monitor.batch_monitor_payments(
        payment_ids,
        lambda pid, status: print(f"支付 {pid}: {status['status']}")
    )
```

## 🔍 错误处理和重试

```python
import logging
from functools import wraps
from typing import Any, Callable

# 配置日志
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class X402Error(Exception):
    """X402自定义异常"""
    pass

class PaymentError(X402Error):
    """支付相关错误"""
    pass

class X402ErrorHandler:
    """错误处理器"""
    
    @staticmethod
    def handle_payment_error(error) -> Dict[str, Any]:
        """处理支付错误"""
        error_mapping = {
            'INSUFFICIENT_FUNDS': {
                'message': '账户余额不足',
                'action': '请充值后重试',
                'type': 'funds'
            },
            'INVALID_SIGNATURE': {
                'message': '签名无效',
                'action': '请重新签名',
                'type': 'signature'
            },
            'PAYMENT_EXPIRED': {
                'message': '支付已过期',
                'action': '请重新创建支付',
                'type': 'expired'
            },
            'NETWORK_ERROR': {
                'message': '网络连接错误',
                'action': '请检查网络连接后重试',
                'type': 'network'
            },
            'FACILITATOR_UNAVAILABLE': {
                'message': '支付服务暂时不可用',
                'action': '请稍后重试',
                'type': 'service'
            }
        }
        
        return error_mapping.get(error.code, {
            'message': error.message or '未知错误',
            'action': '请联系技术支持',
            'type': 'unknown'
        })
    
    @staticmethod
    async def retry_with_backoff(func: Callable, max_retries: int = 3) -> Any:
        """带退避的重试装饰器"""
        for attempt in range(1, max_retries + 1):
            try:
                return await func()
            except Exception as error:
                is_last_attempt = attempt == max_retries
                
                if is_last_attempt:
                    logger.error(f"函数执行失败，已达到最大重试次数: {error}")
                    raise error
                
                # 指数退避
                delay = 2 ** attempt
                logger.warning(f"函数执行失败，第{attempt}次重试，等待{delay}秒: {error}")
                await asyncio.sleep(delay)
        
        raise X402Error("重试失败")

def payment_error_handler(func: Callable) -> Callable:
    """支付错误处理装饰器"""
    @wraps(func)
    async def wrapper(*args, **kwargs):
        try:
            return await func(*args, **kwargs)
        except Exception as error:
            error_info = X402ErrorHandler.handle_payment_error(error)
            logger.error(f"支付操作失败: {error_info}")
            
            # 可以在这里添加用户通知逻辑
            # await notify_user(error_info)
            
            raise PaymentError(error_info['message'])
    
    return wrapper

# 使用示例
@payment_error_handler
async def robust_payment_creation(payment_data: Dict[str, Any]) -> Dict[str, Any]:
    """健壮的支付创建函数"""
    return await X402ErrorHandler.retry_with_backoff(
        lambda: client.create_payment(**payment_data)
    )

async def main():
    """主函数示例"""
    try:
        payment_data = {
            'amount': 0.001,
            'asset': 'USDC',
            'description': '测试支付'
        }
        
        payment = await robust_payment_creation(payment_data)
        print(f"支付创建成功: {payment['payment_id']}")
        
    except PaymentError as error:
        print(f"支付操作失败: {error}")
    except Exception as error:
        print(f"未知错误: {error}")
```

## 📈 数据分析和报告

```python
import pandas as pd
import matplotlib.pyplot as plt
from datetime import datetime, timedelta
from typing import Dict, List, Any

class PaymentAnalyzer:
    """支付数据分析器"""
    
    def __init__(self, payment_client: PaymentClient):
        self.client = payment_client
    
    async def get_transaction_stats(self, days: int = 30) -> Dict[str, Any]:
        """获取交易统计"""
        end_date = datetime.now()
        start_date = end_date - timedelta(days=days)
        
        # 获取交易列表
        transactions = await self.client.list_transactions(
            start_date=start_date.isoformat(),
            end_date=end_date.isoformat(),
            limit=1000
        )
        
        # 计算统计信息
        df = pd.DataFrame(transactions)
        
        if df.empty:
            return {'message': '没有找到交易数据'}
        
        stats = {
            'total_transactions': len(df),
            'completed_transactions': len(df[df['status'] == 'completed']),
            'failed_transactions': len(df[df['status'] == 'failed']),
            'success_rate': len(df[df['status'] == 'completed']) / len(df),
            'total_volume': df['amount'].sum(),
            'average_amount': df['amount'].mean(),
            'total_fees': df['gas_fee'].sum() if 'gas_fee' in df.columns else 0
        }
        
        return stats
    
    async def analyze_trends(self, days: int = 30) -> Dict[str, Any]:
        """分析支付趋势"""
        stats = await self.get_transaction_stats(days)
        
        # 获取时间序列数据
        transactions = await self.client.list_transactions(
            start_date=(datetime.now() - timedelta(days=days)).isoformat(),
            end_date=datetime.now().isoformat(),
            limit=1000
        )
        
        df = pd.DataFrame(transactions)
        
        if df.empty:
            return {'message': '没有找到交易数据'}
        
        # 转换时间列
        df['created_at'] = pd.to_datetime(df['created_at'])
        df['date'] = df['created_at'].dt.date
        
        # 按日期分组
        daily_stats = df.groupby('date').agg({
            'amount': ['sum', 'count', 'mean'],
            'gas_fee': 'sum'
        }).round(6)
        
        daily_stats.columns = ['total_volume', 'transaction_count', 'average_amount', 'total_fees']
        daily_stats = daily_stats.reset_index()
        
        # 计算趋势
        if len(daily_stats) > 1:
            volume_trend = (daily_stats['total_volume'].iloc[-1] - daily_stats['total_volume'].iloc[0]) / daily_stats['total_volume'].iloc[0]
            count_trend = (daily_stats['transaction_count'].iloc[-1] - daily_stats['transaction_count'].iloc[0]) / daily_stats['transaction_count'].iloc[0]
        else:
            volume_trend = 0
            count_trend = 0
        
        return {
            'daily_stats': daily_stats.to_dict('records'),
            'trends': {
                'volume_growth_rate': volume_trend,
                'count_growth_rate': count_trend
            },
            'summary': stats
        }
    
    async def generate_report(self, days: int = 30) -> str:
        """生成分析报告"""
        trends = await self.analyze_trends(days)
        
        report = f"""
# X402支付系统分析报告

## 统计概览
- 总交易数: {trends['summary']['total_transactions']}
- 成功交易数: {trends['summary']['completed_transactions']}
- 失败交易数: {trends['summary']['failed_transactions']}
- 成功率: {trends['summary']['success_rate']:.2%}
- 总交易量: {trends['summary']['total_volume']:.6f}
- 平均交易额: {trends['summary']['average_amount']:.6f}
- 总手续费: {trends['summary']['total_fees']:.6f}

## 趋势分析
- 交易量增长率: {trends['trends']['volume_growth_rate']:.2%}
- 交易数增长率: {trends['trends']['count_growth_rate']:.2%}

## 每日统计
"""
        
        for day_stats in trends['daily_stats'][-7:]:  # 最近7天
            report += f"- {day_stats['date']}: {day_stats['transaction_count']}笔交易, 总量{day_stats['total_volume']:.6f}\n"
        
        return report
    
    def visualize_trends(self, trends_data: Dict[str, Any], output_file: str = 'payment_trends.png'):
        """可视化趋势图表"""
        if 'daily_stats' not in trends_data:
            print("没有数据可可视化")
            return
        
        df = pd.DataFrame(trends_data['daily_stats'])
        df['date'] = pd.to_datetime(df['date'])
        
        fig, ((ax1, ax2), (ax3, ax4)) = plt.subplots(2, 2, figsize=(15, 10))
        
        # 交易量趋势
        ax1.plot(df['date'], df['total_volume'], marker='o')
        ax1.set_title('每日交易量趋势')
        ax1.set_xlabel('日期')
        ax1.set_ylabel('交易量')
        ax1.tick_params(axis='x', rotation=45)
        
        # 交易数趋势
        ax2.plot(df['date'], df['transaction_count'], marker='s', color='orange')
        ax2.set_title('每日交易数趋势')
        ax2.set_xlabel('日期')
        ax2.set_ylabel('交易数')
        ax2.tick_params(axis='x', rotation=45)
        
        # 平均交易额
        ax3.plot(df['date'], df['average_amount'], marker='^', color='green')
        ax3.set_title('平均交易额趋势')
        ax3.set_xlabel('日期')
        ax3.set_ylabel('平均交易额')
        ax3.tick_params(axis='x', rotation=45)
        
        # 手续费趋势
        ax4.plot(df['date'], df['total_fees'], marker='d', color='red')
        ax4.set_title('每日手续费趋势')
        ax4.set_xlabel('日期')
        ax4.set_ylabel('手续费')
        ax4.tick_params(axis='x', rotation=45)
        
        plt.tight_layout()
        plt.savefig(output_file, dpi=300, bbox_inches='tight')
        plt.show()
        
        print(f"图表已保存到: {output_file}")

# 使用示例
async def generate_payment_report():
    """生成支付报告"""
    analyzer = PaymentAnalyzer(client)
    
    # 分析最近30天的数据
    trends = await analyzer.analyze_trends(30)
    
    # 生成报告
    report = await analyzer.generate_report(30)
    print(report)
    
    # 可视化趋势
    analyzer.visualize_trends(trends)
```

这些示例涵盖了Python集成X402支付系统的主要场景。您可以根据具体需求选择和修改相应的代码示例。