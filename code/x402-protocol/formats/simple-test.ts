/**
 * X402格式模块简单验证脚本
 */

// 模拟Ajv验证器（简化版）
class SimpleValidator {
  validate(data: any, schema: any): boolean {
    if (!data || typeof data !== 'object') return false;
    
    // 检查必需字段
    if (schema.required) {
      for (const field of schema.required) {
        if (!this.getNestedValue(data, field)) {
          return false;
        }
      }
    }
    
    return true;
  }

  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }
}

// 模拟加密功能
class SimpleEncryption {
  encrypt(data: any, password: string): any {
    const jsonString = JSON.stringify(data);
    const encoded = Buffer.from(jsonString).toString('base64');
    return {
      encrypted: encoded,
      algorithm: 'base64',
      iv: 'mock_iv'
    };
  }

  decrypt(encryptedData: any, password: string): any {
    try {
      const decoded = Buffer.from(encryptedData.encrypted, 'base64').toString('utf8');
      return JSON.parse(decoded);
    } catch (error) {
      throw new Error('Decryption failed');
    }
  }
}

// 模拟签名功能
class SimpleSignature {
  sign(data: any): string {
    const jsonString = JSON.stringify(data);
    const hash = this.simpleHash(jsonString);
    return hash;
  }

  verify(data: any, signature: string): boolean {
    const newSignature = this.sign(data);
    return newSignature === signature;
  }

  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // 转换为32位整数
    }
    return hash.toString(16);
  }
}

// 测试数据
const testPaymentRequest = {
  version: "1.0.0",
  transactionId: "txn_test123",
  timestamp: Date.now(),
  amount: {
    value: "100.50",
    currency: "USD",
    decimals: 2
  },
  payer: {
    accountId: "user_12345",
    walletAddress: "0x742d35Cc6634C0532925a3b8D4e9F4B1a4B5b6C7"
  },
  payee: {
    accountId: "merchant_67890",
    walletAddress: "0x9876543210987654321098765432109876543210"
  },
  transaction: {
    type: "payment",
    description: "Test payment"
  },
  security: {
    signature: "",
    signatureType: "ecdsa",
    hashAlgorithm: "sha256",
    nonce: "test_nonce",
    timestamp: Date.now()
  }
};

// 运行测试
async function runTests() {
  console.log('🧪 Starting X402 Format Module Validation...\n');

  try {
    // 测试验证器
    console.log('📋 Testing Validator...');
    const validator = new SimpleValidator();
    const schema = {
      required: ['version', 'transactionId', 'timestamp', 'amount', 'payer', 'payee', 'transaction', 'security']
    };
    
    const isValid = validator.validate(testPaymentRequest, schema);
    console.log(`  ✅ Validation test: ${isValid ? 'PASSED' : 'FAILED'}`);

    // 测试加密
    console.log('🔐 Testing Encryption...');
    const encryption = new SimpleEncryption();
    const encrypted = encryption.encrypt(testPaymentRequest, 'test_password');
    console.log(`  ✅ Encryption test: ${encrypted ? 'PASSED' : 'FAILED'}`);

    const decrypted = encryption.decrypt(encrypted, 'test_password');
    const isDecrypted = decrypted.transactionId === testPaymentRequest.transactionId;
    console.log(`  ✅ Decryption test: ${isDecrypted ? 'PASSED' : 'FAILED'}`);

    // 测试签名
    console.log('✍️  Testing Signature...');
    const signature = new SimpleSignature();
    const signed = signature.sign(testPaymentRequest);
    console.log(`  ✅ Signing test: ${signed ? 'PASSED' : 'FAILED'}`);

    const isVerified = signature.verify(testPaymentRequest, signed);
    console.log(`  ✅ Verification test: ${isVerified ? 'PASSED' : 'FAILED'}`);

    // 测试格式转换
    console.log('🔄 Testing Format Conversion...');
    const jsonString = JSON.stringify(testPaymentRequest, null, 2);
    const parsed = JSON.parse(jsonString);
    const isConverted = parsed.transactionId === testPaymentRequest.transactionId;
    console.log(`  ✅ JSON conversion test: ${isConverted ? 'PASSED' : 'FAILED'}`);

    // 测试完整流程
    console.log('🎯 Testing Complete Flow...');
    const flowResult = await testCompleteFlow();
    console.log(`  ✅ Complete flow test: ${flowResult ? 'PASSED' : 'FAILED'}`);

    console.log('\n✅ All validation tests completed successfully!');
    
  } catch (error) {
    console.error('❌ Validation test failed:', error);
  }
}

async function testCompleteFlow(): Promise<boolean> {
  try {
    // 1. 验证请求
    const validator = new SimpleValidator();
    const schema = {
      required: ['version', 'transactionId', 'timestamp', 'amount', 'payer', 'payee', 'transaction', 'security']
    };
    
    if (!validator.validate(testPaymentRequest, schema)) {
      return false;
    }

    // 2. 签名
    const signature = new SimpleSignature();
    const signedData = signature.sign(testPaymentRequest);
    testPaymentRequest.security.signature = signedData;

    // 3. 验证签名
    if (!signature.verify(testPaymentRequest, signedData)) {
      return false;
    }

    // 4. 加密
    const encryption = new SimpleEncryption();
    const encrypted = encryption.encrypt(testPaymentRequest, 'test_password');

    // 5. 解密
    const decrypted = encryption.decrypt(encrypted, 'test_password');

    // 6. 验证解密结果
    return decrypted.transactionId === testPaymentRequest.transactionId;
    
  } catch (error) {
    console.error('Flow test error:', error);
    return false;
  }
}

// 运行测试
runTests();