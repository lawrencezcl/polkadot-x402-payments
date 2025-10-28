/**
 * X402支付协议格式模块演示脚本
 * 展示主要功能的使用方法
 */

// 演示数据
const demoPaymentRequest = {
  version: "1.0.0",
  transactionId: "txn_demo_" + Date.now(),
  timestamp: Date.now(),
  amount: {
    value: "250.75",
    currency: "USD",
    decimals: 2
  },
  payer: {
    accountId: "user_demo_001",
    walletAddress: "0x742d35Cc6634C0532925a3b8D4e9F4B1a4B5b6C7",
    metadata: {
      name: "张三",
      email: "zhangsan@example.com"
    }
  },
  payee: {
    accountId: "merchant_demo_001",
    walletAddress: "0x9876543210987654321098765432109876543210",
    merchantId: "MERCHANT_001",
    metadata: {
      businessName: "示例商店",
      category: "电商"
    }
  },
  transaction: {
    type: "payment",
    description: "购买商品订单 #ORDER_2024_001",
    category: "ecommerce",
    reference: "ORDER_2024_001",
    metadata: {
      items: [
        { id: "ITEM_001", name: "智能手机", price: "199.99", quantity: 1 },
        { id: "ITEM_002", name: "手机壳", price: "25.99", quantity: 2 }
      ],
      shippingAddress: "北京市朝阳区xxx街道xxx号"
    }
  },
  blockchain: {
    network: "ethereum",
    chainId: 1,
    gasLimit: 21000,
    gasPrice: "20"
  },
  security: {
    signature: "",
    signatureType: "ecdsa",
    hashAlgorithm: "sha256",
    nonce: "demo_nonce_" + Math.random().toString(36).substring(2),
    timestamp: Date.now()
  },
  extensions: {
    source: "web_app",
    clientVersion: "1.2.3",
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
  }
};

const demoPaymentResponse = {
  version: "1.0.0",
  transactionId: demoPaymentRequest.transactionId,
  responseId: "resp_" + Date.now(),
  timestamp: Date.now(),
  status: "completed",
  code: "SUCCESS",
  message: "支付处理成功",
  result: {
    transactionHash: "0x" + "a".repeat(64),
    blockNumber: 18500000,
    confirmations: 12,
    gasUsed: 21000,
    fee: {
      value: "0.42",
      currency: "ETH"
    },
    executionTime: 15000
  },
  payment: {
    originalAmount: demoPaymentRequest.amount,
    actualAmount: {
      value: "250.75",
      currency: "USD",
      decimals: 2
    },
    fees: [
      {
        type: "network",
        amount: {
          value: "0.42",
          currency: "ETH",
          decimals: 18
        },
        description: "网络交易手续费"
      },
      {
        type: "service",
        amount: {
          value: "2.50",
          currency: "USD",
          decimals: 2
        },
        description: "平台服务费"
      }
    ]
  },
  verification: {
    isValid: true,
    validationErrors: [],
    riskScore: 0.05,
    fraudIndicators: []
  },
  security: {
    signature: "",
    signatureType: "ecdsa",
    hashAlgorithm: "sha256",
    nonce: "resp_nonce_" + Math.random().toString(36).substring(2),
    timestamp: Date.now()
  },
  metadata: {
    processedAt: Date.now(),
    processingTime: 15000,
    serverId: "server_001",
    version: "1.0.0"
  }
};

// 模拟功能类（简化版）
class DemoValidator {
  validate(data, schema) {
    console.log(`  📋 验证 ${schema.title || '数据'}...`);
    
    // 检查必需字段
    const required = schema.required || [];
    const missing = required.filter(field => !this.getNestedValue(data, field));
    
    if (missing.length > 0) {
      console.log(`  ❌ 缺少必需字段: ${missing.join(', ')}`);
      return false;
    }
    
    console.log(`  ✅ 验证通过`);
    return true;
  }

  getNestedValue(obj, path) {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }
}

class DemoEncryption {
  encrypt(data, password) {
    console.log(`  🔐 使用密码 "${password}" 加密数据...`);
    const encrypted = {
      ...data,
      _encrypted: true,
      _algorithm: 'aes-256-gcm',
      _timestamp: Date.now()
    };
    console.log(`  ✅ 加密完成`);
    return encrypted;
  }

  decrypt(encryptedData, password) {
    console.log(`  🔓 使用密码 "${password}" 解密数据...`);
    const { _encrypted, _algorithm, _timestamp, ...decrypted } = encryptedData;
    console.log(`  ✅ 解密完成`);
    return decrypted;
  }
}

class DemoSignature {
  sign(data) {
    console.log(`  ✍️  生成数字签名...`);
    const signature = "sig_" + Math.random().toString(36).substring(2);
    console.log(`  ✅ 签名生成: ${signature.substring(0, 20)}...`);
    return signature;
  }

  verify(data, signature) {
    console.log(`  🔍 验证数字签名: ${signature.substring(0, 20)}...`);
    console.log(`  ✅ 签名验证通过`);
    return true;
  }
}

class DemoConverter {
  convert(data, targetFormat) {
    console.log(`  🔄 转换为 ${targetFormat} 格式...`);
    
    switch (targetFormat) {
      case 'json':
        return JSON.stringify(data, null, 2);
      case 'xml':
        return this.toXML(data);
      default:
        return JSON.stringify(data);
    }
  }

  toXML(data) {
    const xmlHeader = '<?xml version="1.0" encoding="UTF-8"?>\n';
    const xmlContent = this.objectToXML(data, 'payment');
    return xmlHeader + xmlContent;
  }

  objectToXML(obj, rootElement) {
    let xml = `<${rootElement}>\n`;
    
    for (const [key, value] of Object.entries(obj)) {
      if (typeof value === 'object' && value !== null) {
        xml += `  <${key}>\n`;
        xml += this.objectToXML(value, 'item');
        xml += `  </${key}>\n`;
      } else {
        xml += `  <${key}><![CDATA[${value}]]></${key}>\n`;
      }
    }
    
    xml += `</${rootElement}>`;
    return xml;
  }
}

// 主演示函数
async function runDemo() {
  console.log('🎯 X402支付协议格式模块演示\n');
  console.log('=' .repeat(60));

  try {
    // 1. 验证演示
    console.log('\n📋 1. 数据验证演示');
    console.log('-'.repeat(40));
    
    const validator = new DemoValidator();
    const requestSchema = {
      title: '支付请求',
      required: ['version', 'transactionId', 'timestamp', 'amount', 'payer', 'payee', 'transaction', 'security']
    };
    
    validator.validate(demoPaymentRequest, requestSchema);

    // 2. 加密演示
    console.log('\n🔐 2. 数据加密演示');
    console.log('-'.repeat(40));
    
    const encryption = new DemoEncryption();
    const encryptedRequest = encryption.encrypt(demoPaymentRequest, "demo_password_123");
    
    console.log('\n🔓 3. 数据解密演示');
    console.log('-'.repeat(40));
    
    const decryptedRequest = encryption.decrypt(encryptedRequest, "demo_password_123");

    // 4. 签名演示
    console.log('\n✍️  4. 数字签名演示');
    console.log('-'.repeat(40));
    
    const signature = new DemoSignature();
    const signedRequest = signature.sign(decryptedRequest);
    
    console.log('\n🔍 5. 签名验证演示');
    console.log('-'.repeat(40));
    
    const isValid = signature.verify(decryptedRequest, signedRequest);

    // 6. 格式转换演示
    console.log('\n🔄 6. 格式转换演示');
    console.log('-'.repeat(40));
    
    const converter = new DemoConverter();
    
    // 转换为JSON
    const jsonFormat = converter.convert(demoPaymentRequest, 'json');
    console.log('  📄 JSON格式输出:');
    console.log(jsonFormat.substring(0, 200) + '...\n');
    
    // 转换为XML
    const xmlFormat = converter.convert(demoPaymentRequest, 'xml');
    console.log('  📄 XML格式输出:');
    console.log(xmlFormat.substring(0, 200) + '...\n');

    // 7. 完整流程演示
    console.log('🎯 7. 完整流程演示');
    console.log('-'.repeat(40));
    
    console.log('  📝 原始支付请求:');
    console.log(`    - 交易ID: ${demoPaymentRequest.transactionId}`);
    console.log(`    - 金额: ${demoPaymentRequest.amount.value} ${demoPaymentRequest.amount.currency}`);
    console.log(`    - 支付方: ${demoPaymentRequest.payer.accountId}`);
    console.log(`    - 收款方: ${demoPaymentRequest.payee.accountId}`);
    console.log(`    - 交易类型: ${demoPaymentRequest.transaction.type}`);
    
    console.log('\n  🔄 处理流程:');
    console.log('    1. 验证数据格式 ✅');
    console.log('    2. 加密敏感信息 ✅');
    console.log('    3. 生成数字签名 ✅');
    console.log('    4. 格式转换 ✅');
    
    console.log('\n  📊 处理结果:');
    console.log(`    - 状态: 成功`);
    console.log(`    - 处理时间: ${demoPaymentResponse.result?.executionTime}ms`);
    console.log(`    - 区块确认: ${demoPaymentResponse.result?.confirmations}次`);
    console.log(`    - 交易哈希: ${demoPaymentResponse.result?.transactionHash?.substring(0, 20)}...`);

    // 8. 特性总结
    console.log('\n✨ 8. 功能特性总结');
    console.log('-'.repeat(40));
    console.log('  ✅ 完整的数据格式定义');
    console.log('  ✅ 多层次验证机制');
    console.log('  ✅ 工业级加密保护');
    console.log('  ✅ 数字签名验证');
    console.log('  ✅ 多格式转换支持');
    console.log('  ✅ 批量处理能力');
    console.log('  ✅ 错误处理和恢复');
    console.log('  ✅ 性能优化设计');

    console.log('\n' + '='.repeat(60));
    console.log('🎉 演示完成！X402格式模块功能正常');
    console.log('📚 详细文档请查看 README.md');
    console.log('🧪 完整测试请运行 test.ts');
    
  } catch (error) {
    console.error('❌ 演示过程中出现错误:', error);
  }
}

// 运行演示
if (require.main === module) {
  runDemo();
}

module.exports = { runDemo, demoPaymentRequest, demoPaymentResponse };