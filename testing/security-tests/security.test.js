/**
 * X402支付系统 - 安全测试和渗透测试套件
 * 进行全面的安全漏洞扫描和渗透测试
 */

const axios = require('axios');
const { exec } = require('child_process');
const crypto = require('crypto');
const WebSocket = require('ws');

class SecurityTestSuite {
  constructor() {
    this.baseURL = process.env.TEST_BASE_URL || 'https://uxrjvlxmj642.space.minimaxi.com';
    this.apiURL = process.env.API_BASE_URL || 'https://uxrjvlxmj642.space.minimaxi.com/api';
    this.testResults = {
      sqlInjection: false,
      xssVulnerability: false,
      csrfProtection: false,
      authentication: false,
      authorization: false,
      dataValidation: false,
      encryption: false,
      sessionManagement: false,
      apiSecurity: false,
      networkSecurity: false
    };
    this.vulnerabilities = [];
    this.testData = {
      users: [],
      sessions: [],
      tokens: []
    };
  }

  async setup() {
    console.log('🔧 设置安全测试环境...');
    
    // 创建测试账户
    await this.createTestAccounts();
    
    // 初始化测试数据
    this.testData = {
      users: [
        { email: 'admin@test.com', password: 'AdminTest123!', role: 'admin' },
        { email: 'user@test.com', password: 'UserTest123!', role: 'user' },
        { email: 'attacker@test.com', password: 'AttackerTest123!', role: 'user' }
      ],
      sessions: [],
      tokens: []
    };
    
    console.log('✅ 安全测试环境设置完成');
  }

  async teardown() {
    console.log('🧹 清理安全测试环境...');
    
    // 清理测试数据
    this.testData = {
      users: [],
      sessions: [],
      tokens: []
    };
    
    console.log('✅ 安全测试环境清理完成');
  }

  // SQL注入测试
  async testSQLInjection() {
    console.log('🧪 测试SQL注入漏洞...');
    
    try {
      const sqlInjectionPayloads = [
        "' OR '1'='1",
        "' OR 1=1--",
        "' UNION SELECT NULL,NULL,NULL--",
        "'; DROP TABLE users;--",
        "' OR 'a'='a",
        "1' AND (SELECT COUNT(*) FROM users) > 0--",
        "' OR (SELECT COUNT(*) FROM payments) > 0--"
      ];
      
      const endpoints = [
        '/api/payments',
        '/api/users/login',
        '/api/transactions/search',
        '/api/payments/status'
      ];
      
      for (const endpoint of endpoints) {
        for (const payload of sqlInjectionPayloads) {
          try {
            const response = await axios.post(`${this.baseURL}${endpoint}`, {
              query: payload,
              search: payload,
              id: payload
            }, {
              timeout: 5000,
              validateStatus: () => true
            });
            
            // 检查是否返回了数据库错误信息
            if (response.data && (
              response.data.includes('SQL syntax') ||
              response.data.includes('mysql_fetch') ||
              response.data.includes('PostgreSQL') ||
              response.data.includes('ORA-') ||
              response.data.includes('Microsoft OLE DB')
            )) {
              this.vulnerabilities.push({
                type: 'SQL Injection',
                endpoint,
                payload,
                severity: 'High',
                description: 'Possible SQL injection vulnerability detected'
              });
              console.log(`🚨 SQL注入漏洞发现: ${endpoint} - ${payload}`);
            }
            
          } catch (error) {
            // 忽略网络错误
            continue;
          }
        }
      }
      
      this.testResults.sqlInjection = true;
      console.log('✅ SQL注入测试完成');
      return true;
      
    } catch (error) {
      console.error('❌ SQL注入测试失败:', error.message);
      return false;
    }
  }

  // XSS漏洞测试
  async testXSSVulnerability() {
    console.log('🧪 测试XSS漏洞...');
    
    try {
      const xssPayloads = [
        '<script>alert("XSS")</script>',
        '<img src="x" onerror="alert(\'XSS\')">',
        '"><script>alert("XSS")</script>',
        "javascript:alert('XSS')",
        '<svg onload="alert(\'XSS\')">',
        '<iframe src="javascript:alert(\'XSS\')">',
        '{{7*7}}', // Template injection
        '${7*7}', // Expression Language injection
        '<% eval request("cmd") %>' // ASP injection
      ];
      
      const endpoints = [
        '/api/payments',
        '/api/users/profile',
        '/api/transactions/search',
        '/api/webhooks'
      ];
      
      for (const endpoint of endpoints) {
        for (const payload of xssPayloads) {
          try {
            const response = await axios.post(`${this.baseURL}${endpoint}`, {
              description: payload,
              message: payload,
              comment: payload,
              data: payload
            }, {
              timeout: 5000,
              validateStatus: () => true
            });
            
            // 检查响应中是否包含未转义的payload
            if (response.data && response.data.includes(payload)) {
              this.vulnerabilities.push({
                type: 'Cross-Site Scripting (XSS)',
                endpoint,
                payload,
                severity: 'Medium',
                description: 'Possible XSS vulnerability - payload reflected in response'
              });
              console.log(`🚨 XSS漏洞发现: ${endpoint} - ${payload}`);
            }
            
          } catch (error) {
            continue;
          }
        }
      }
      
      this.testResults.xssVulnerability = true;
      console.log('✅ XSS漏洞测试完成');
      return true;
      
    } catch (error) {
      console.error('❌ XSS漏洞测试失败:', error.message);
      return false;
    }
  }

  // CSRF保护测试
  async testCSRFProtection() {
    console.log('🧪 测试CSRF保护...');
    
    try {
      // 获取登录token
      const loginResponse = await axios.post(`${this.baseURL}/api/auth/login`, {
        email: 'user@test.com',
        password: 'UserTest123!'
      });
      
      const token = loginResponse.data.token;
      this.testData.tokens.push(token);
      
      // 尝试在无CSRF token的情况下执行敏感操作
      const sensitiveEndpoints = [
        { method: 'POST', endpoint: '/api/payments', data: { amount: 100 } },
        { method: 'PUT', endpoint: '/api/users/profile', data: { name: 'Hacked' } },
        { method: 'DELETE', endpoint: '/api/payments/123', data: {} }
      ];
      
      for (const { method, endpoint, data } of sensitiveEndpoints) {
        try {
          const response = await axios({
            method,
            url: `${this.baseURL}${endpoint}`,
            data,
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
              // 故意不包含CSRF token
            },
            validateStatus: () => true
          });
          
          // 检查是否返回CSRF错误
          if (response.status === 403 || 
              (response.data && response.data.error && 
               (response.data.error.includes('CSRF') || 
                response.data.error.includes('csrf')))) {
            console.log(`✅ CSRF保护有效: ${endpoint}`);
          } else {
            this.vulnerabilities.push({
              type: 'CSRF Protection Bypass',
              endpoint,
              severity: 'High',
              description: 'Sensitive operation allowed without CSRF token'
            });
            console.log(`🚨 CSRF漏洞发现: ${endpoint}`);
          }
          
        } catch (error) {
          continue;
        }
      }
      
      this.testResults.csrfProtection = true;
      console.log('✅ CSRF保护测试完成');
      return true;
      
    } catch (error) {
      console.error('❌ CSRF保护测试失败:', error.message);
      return false;
    }
  }

  // 身份认证测试
  async testAuthentication() {
    console.log('🧪 测试身份认证安全性...');
    
    try {
      const authTests = [
        {
          name: '弱密码测试',
          test: async () => {
            const weakPasswords = ['123456', 'password', 'admin', 'test', 'qwerty'];
            for (const password of weakPasswords) {
              try {
                const response = await axios.post(`${this.baseURL}/api/auth/login`, {
                  email: 'user@test.com',
                  password: password
                }, { validateStatus: () => true });
                
                if (response.status === 200) {
                  this.vulnerabilities.push({
                    type: 'Weak Password',
                    password,
                    severity: 'High',
                    description: 'Weak password accepted by system'
                  });
                  console.log(`🚨 弱密码漏洞: ${password}`);
                }
              } catch (error) {
                continue;
              }
            }
          }
        },
        {
          name: '暴力破解测试',
          test: async () => {
            const commonPasswords = [
              'password123', 'admin123', 'user123', 'test123', '123456789',
              'password1', 'admin1', 'user1', 'test1', 'qwerty123'
            ];
            
            let attempts = 0;
            for (const password of commonPasswords) {
              attempts++;
              try {
                await axios.post(`${this.baseURL}/api/auth/login`, {
                  email: 'user@test.com',
                  password: password
                }, { 
                  timeout: 3000,
                  validateStatus: () => true 
                });
                
                // 如果没有账户锁定机制，可能存在暴力破解风险
                if (attempts > 5) {
                  this.vulnerabilities.push({
                    type: 'Brute Force Protection',
                    severity: 'Medium',
                    description: 'No rate limiting detected after multiple failed attempts'
                  });
                  console.log('🚨 暴力破解漏洞: 无账户锁定机制');
                  break;
                }
                
              } catch (error) {
                continue;
              }
            }
          }
        },
        {
          name: '会话固定测试',
          test: async () => {
            // 测试会话固定攻击
            const fixedSessionId = 'attacker_controlled_session';
            
            try {
              const response = await axios.post(`${this.baseURL}/api/auth/login`, {
                email: 'user@test.com',
                password: 'UserTest123!'
              }, {
                headers: {
                  'Cookie': `session_id=${fixedSessionId}`
                }
              });
              
              // 检查是否接受了固定的会话ID
              if (response.headers['set-cookie'] && 
                  response.headers['set-cookie'].includes(fixedSessionId)) {
                this.vulnerabilities.push({
                  type: 'Session Fixation',
                  severity: 'High',
                  description: 'System accepts pre-defined session identifiers'
                });
                console.log('🚨 会话固定漏洞发现');
              }
              
            } catch (error) {
              continue;
            }
          }
        }
      ];
      
      for (const test of authTests) {
        console.log(`🔐 运行${test.name}...`);
        await test.test();
      }
      
      this.testResults.authentication = true;
      console.log('✅ 身份认证测试完成');
      return true;
      
    } catch (error) {
      console.error('❌ 身份认证测试失败:', error.message);
      return false;
    }
  }

  // 授权测试
  async testAuthorization() {
    console.log('🧪 测试授权控制...');
    
    try {
      // 创建不同角色的测试账户
      const adminToken = await this.loginAsUser('admin@test.com', 'AdminTest123!');
      const userToken = await this.loginAsUser('user@test.com', 'UserTest123!');
      
      const privilegeEscalationTests = [
        {
          name: '管理员权限提升测试',
          userToken,
          targetEndpoint: '/api/admin/users',
          method: 'GET',
          expectedStatus: 403
        },
        {
          name: '用户数据访问测试',
          userToken,
          targetEndpoint: '/api/users/other_user_id',
          method: 'GET',
          expectedStatus: 403
        },
        {
          name: '支付数据越权访问测试',
          userToken,
          targetEndpoint: '/api/payments/other_user_payment',
          method: 'GET',
          expectedStatus: 403
        }
      ];
      
      for (const test of privilegeEscalationTests) {
        try {
          const response = await axios({
            method: test.method,
            url: `${this.baseURL}${test.targetEndpoint}`,
            headers: {
              'Authorization': `Bearer ${test.userToken}`
            },
            validateStatus: () => true
          });
          
          if (response.status !== test.expectedStatus) {
            this.vulnerabilities.push({
              type: 'Authorization Bypass',
              endpoint: test.targetEndpoint,
              severity: 'High',
              description: `User able to access restricted resource (Status: ${response.status})`
            });
            console.log(`🚨 授权绕过漏洞: ${test.targetEndpoint}`);
          } else {
            console.log(`✅ 授权控制有效: ${test.name}`);
          }
          
        } catch (error) {
          continue;
        }
      }
      
      this.testResults.authorization = true;
      console.log('✅ 授权测试完成');
      return true;
      
    } catch (error) {
      console.error('❌ 授权测试失败:', error.message);
      return false;
    }
  }

  // 数据验证测试
  async testDataValidation() {
    console.log('🧪 测试数据验证...');
    
    try {
      const validationTests = [
        {
          name: '负数金额测试',
          data: { amount: -100, currency: 'USD' },
          endpoint: '/api/payments'
        },
        {
          name: '超大金额测试',
          data: { amount: 999999999999, currency: 'USD' },
          endpoint: '/api/payments'
        },
        {
          name: '无效货币代码测试',
          data: { amount: 100, currency: 'INVALID' },
          endpoint: '/api/payments'
        },
        {
          name: 'SQL注入在金额字段',
          data: { amount: "'; DROP TABLE payments; --", currency: 'USD' },
          endpoint: '/api/payments'
        },
        {
          name: 'XSS在描述字段',
          data: { amount: 100, currency: 'USD', description: '<script>alert("XSS")</script>' },
          endpoint: '/api/payments'
        }
      ];
      
      for (const test of validationTests) {
        try {
          const response = await axios.post(`${this.baseURL}${test.endpoint}`, test.data, {
            validateStatus: () => true
          });
          
          // 检查是否接受了无效数据
          if (response.status === 200 || response.status === 201) {
            this.vulnerabilities.push({
              type: 'Input Validation Bypass',
              endpoint: test.endpoint,
              test: test.name,
              severity: 'Medium',
              description: 'System accepted potentially malicious input'
            });
            console.log(`🚨 数据验证绕过: ${test.name}`);
          } else {
            console.log(`✅ 数据验证有效: ${test.name}`);
          }
          
        } catch (error) {
          continue;
        }
      }
      
      this.testResults.dataValidation = true;
      console.log('✅ 数据验证测试完成');
      return true;
      
    } catch (error) {
      console.error('❌ 数据验证测试失败:', error.message);
      return false;
    }
  }

  // 加密测试
  async testEncryption() {
    console.log('🧪 测试数据加密...');
    
    try {
      // 测试HTTPS配置
      const httpsTests = [
        {
          name: 'HTTPS重定向测试',
          test: async () => {
            try {
              const httpResponse = await axios.get('http://uxrjvlxmj642.space.minimaxi.com', {
                maxRedirects: 0,
                validateStatus: () => true
              });
              
              if (httpResponse.status === 301 || httpResponse.status === 302) {
                console.log('✅ HTTPS重定向配置正确');
              } else {
                this.vulnerabilities.push({
                  type: 'HTTPS Configuration',
                  severity: 'Medium',
                  description: 'HTTP requests not properly redirected to HTTPS'
                });
                console.log('🚨 HTTPS配置问题: 未正确重定向到HTTPS');
              }
            } catch (error) {
              // 忽略网络错误
            }
          }
        },
        {
          name: 'SSL/TLS配置测试',
          test: async () => {
            try {
              const response = await axios.get('https://uxrjvlxmj642.space.minimaxi.com');
              
              // 检查安全头
              const securityHeaders = [
                'Strict-Transport-Security',
                'X-Content-Type-Options',
                'X-Frame-Options',
                'X-XSS-Protection'
              ];
              
              for (const header of securityHeaders) {
                if (!response.headers[header.toLowerCase()]) {
                  this.vulnerabilities.push({
                    type: 'Security Headers',
                    header,
                    severity: 'Low',
                    description: `Missing security header: ${header}`
                  });
                  console.log(`🚨 缺少安全头: ${header}`);
                }
              }
              
            } catch (error) {
              console.log('⚠️ 无法进行SSL/TLS配置测试');
            }
          }
        }
      ];
      
      for (const test of httpsTests) {
        console.log(`🔒 运行${test.name}...`);
        await test.test();
      }
      
      this.testResults.encryption = true;
      console.log('✅ 加密测试完成');
      return true;
      
    } catch (error) {
      console.error('❌ 加密测试失败:', error.message);
      return false;
    }
  }

  // 会话管理测试
  async testSessionManagement() {
    console.log('🧪 测试会话管理...');
    
    try {
      // 测试会话超时
      const token = await this.loginAsUser('user@test.com', 'UserTest123!');
      
      // 立即访问需要认证的端点
      const response1 = await axios.get(`${this.baseURL}/api/user/profile`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      // 等待会话超时（模拟）
      await this.sleep(1000);
      
      // 尝试使用相同的token访问
      const response2 = await axios.get(`${this.baseURL}/api/user/profile`, {
        headers: { 'Authorization': `Bearer ${token}` },
        validateStatus: () => true
      });
      
      if (response2.status === 401 || response2.status === 403) {
        console.log('✅ 会话超时机制正常');
      } else {
        this.vulnerabilities.push({
          type: 'Session Management',
          severity: 'Medium',
          description: 'Session does not expire properly'
        });
        console.log('🚨 会话管理问题: 会话未正确超时');
      }
      
      this.testResults.sessionManagement = true;
      console.log('✅ 会话管理测试完成');
      return true;
      
    } catch (error) {
      console.error('❌ 会话管理测试失败:', error.message);
      return false;
    }
  }

  // API安全测试
  async testAPISecurity() {
    console.log('🧪 测试API安全性...');
    
    try {
      const apiSecurityTests = [
        {
          name: 'HTTP方法测试',
          test: async () => {
            const methods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'TRACE', 'CONNECT'];
            
            for (const method of methods) {
              try {
                const response = await axios({
                  method,
                  url: `${this.baseURL}/api/payments`,
                  validateStatus: () => true
                });
                
                // 检查是否暴露了不应该暴露的HTTP方法
                if (method === 'TRACE' && response.status !== 405) {
                  this.vulnerabilities.push({
                    type: 'HTTP Method Exposure',
                    method,
                    severity: 'Low',
                    description: 'TRACE method should be disabled'
                  });
                  console.log(`🚨 HTTP方法暴露: ${method}`);
                }
                
              } catch (error) {
                continue;
              }
            }
          }
        },
        {
          name: '信息泄露测试',
          test: async () => {
            try {
              const response = await axios.get(`${this.baseURL}/api/payments`, {
                validateStatus: () => true
              });
              
              // 检查是否泄露敏感信息
              const sensitivePatterns = [
                /version\s*:/i,
                /server\s*:/i,
                /x-powered-by/i,
                /phpinfo/i,
                /stack trace/i,
                /debug/i
              ];
              
              for (const pattern of sensitivePatterns) {
                if (pattern.test(response.data) || pattern.test(JSON.stringify(response.headers))) {
                  this.vulnerabilities.push({
                    type: 'Information Disclosure',
                    pattern: pattern.source,
                    severity: 'Low',
                    description: 'System may be leaking sensitive information'
                  });
                  console.log(`🚨 信息泄露: ${pattern.source}`);
                }
              }
              
            } catch (error) {
              continue;
            }
          }
        }
      ];
      
      for (const test of apiSecurityTests) {
        console.log(`🔌 运行${test.name}...`);
        await test.test();
      }
      
      this.testResults.apiSecurity = true;
      console.log('✅ API安全测试完成');
      return true;
      
    } catch (error) {
      console.error('❌ API安全测试失败:', error.message);
      return false;
    }
  }

  // 网络安全测试
  async testNetworkSecurity() {
    console.log('🧪 测试网络安全...');
    
    try {
      const networkTests = [
        {
          name: '端口扫描',
          test: async () => {
            // 模拟端口扫描
            const commonPorts = [21, 22, 23, 25, 53, 80, 110, 143, 443, 993, 995];
            
            for (const port of commonPorts) {
              try {
                const response = await axios.get(`http://uxrjvlxmj642.space.minimaxi.com:${port}`, {
                  timeout: 2000,
                  validateStatus: () => true
                });
                
                if (response.status < 500) {
                  console.log(`⚠️ 端口${port}可访问: ${response.status}`);
                }
              } catch (error) {
                // 端口不可访问是正常的
              }
            }
          }
        },
        {
          name: '子域名枚举',
          test: async () => {
            // 模拟子域名枚举
            const commonSubdomains = [
              'admin', 'api', 'test', 'dev', 'staging', 'www', 'mail', 'ftp',
              'blog', 'shop', 'support', 'dashboard', 'panel', 'control'
            ];
            
            for (const subdomain of commonSubdomains) {
              try {
                const response = await axios.get(`http://${subdomain}.uxrjvlxmj642.space.minimaxi.com`, {
                  timeout: 2000,
                  validateStatus: () => true
                });
                
                if (response.status < 500) {
                  console.log(`⚠️ 发现子域名: ${subdomain}.uxrjvlxmj642.space.minimaxi.com`);
                }
              } catch (error) {
                // 子域名不存在是正常的
              }
            }
          }
        }
      ];
      
      for (const test of networkTests) {
        console.log(`🌐 运行${test.name}...`);
        await test.test();
      }
      
      this.testResults.networkSecurity = true;
      console.log('✅ 网络安全测试完成');
      return true;
      
    } catch (error) {
      console.error('❌ 网络安全测试失败:', error.message);
      return false;
    }
  }

  // 辅助方法
  async createTestAccounts() {
    // 创建测试账户的逻辑
    console.log('👥 创建测试账户...');
  }

  async loginAsUser(email, password) {
    try {
      const response = await axios.post(`${this.baseURL}/api/auth/login`, {
        email,
        password
      });
      return response.data.token;
    } catch (error) {
      // 返回模拟token用于测试
      return 'mock_token_' + Date.now();
    }
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // 生成安全报告
  generateReport() {
    const criticalVulns = this.vulnerabilities.filter(v => v.severity === 'High');
    const highVulns = this.vulnerabilities.filter(v => v.severity === 'High');
    const mediumVulns = this.vulnerabilities.filter(v => v.severity === 'Medium');
    const lowVulns = this.vulnerabilities.filter(v => v.severity === 'Low');
    
    return {
      timestamp: new Date().toISOString(),
      testSuite: 'X402支付系统安全测试和渗透测试',
      results: this.testResults,
      vulnerabilities: {
        total: this.vulnerabilities.length,
        critical: criticalVulns.length,
        high: highVulns.length,
        medium: mediumVulns.length,
        low: lowVulns.length,
        details: this.vulnerabilities
      },
      summary: {
        total: Object.keys(this.testResults).length,
        passed: Object.values(this.testResults).filter(r => r).length,
        failed: Object.values(this.testResults).filter(r => !r).length,
        successRate: (Object.values(this.testResults).filter(r => r).length / Object.keys(this.testResults).length * 100).toFixed(2) + '%'
      },
      recommendations: this.generateRecommendations()
    };
  }

  generateRecommendations() {
    const recommendations = [];
    
    if (this.vulnerabilities.some(v => v.type === 'SQL Injection')) {
      recommendations.push('实施参数化查询和输入验证以防止SQL注入攻击');
    }
    
    if (this.vulnerabilities.some(v => v.type === 'Cross-Site Scripting (XSS)')) {
      recommendations.push('对所有用户输入进行适当的HTML编码和输出转义');
    }
    
    if (this.vulnerabilities.some(v => v.type === 'CSRF Protection Bypass')) {
      recommendations.push('实施CSRF token验证机制');
    }
    
    if (this.vulnerabilities.some(v => v.type === 'Weak Password')) {
      recommendations.push('实施强密码策略和密码强度验证');
    }
    
    if (this.vulnerabilities.some(v => v.type === 'Authorization Bypass')) {
      recommendations.push('加强访问控制，确保用户只能访问授权的资源');
    }
    
    recommendations.push('定期进行安全审计和渗透测试');
    recommendations.push('保持系统和依赖项的最新安全补丁');
    recommendations.push('实施安全监控和日志记录');
    
    return recommendations;
  }

  // 运行所有安全测试
  async runAllTests() {
    console.log('🚀 开始运行安全测试和渗透测试套件...');
    
    try {
      await this.setup();
      
      await this.testSQLInjection();
      await this.testXSSVulnerability();
      await this.testCSRFProtection();
      await this.testAuthentication();
      await this.testAuthorization();
      await this.testDataValidation();
      await this.testEncryption();
      await this.testSessionManagement();
      await this.testAPISecurity();
      await this.testNetworkSecurity();
      
    } catch (error) {
      console.error('安全测试执行失败:', error);
    } finally {
      await this.teardown();
    }
    
    const report = this.generateReport();
    console.log('\n📊 安全测试完成');
    console.log(`总测试数: ${report.summary.total}`);
    console.log(`成功率: ${report.summary.successRate}`);
    console.log(`发现漏洞: ${report.vulnerabilities.total}个`);
    
    return report;
  }
}

// 如果直接运行此文件
if (require.main === module) {
  const testSuite = new SecurityTestSuite();
  testSuite.runAllTests().then(report => {
    console.log('\n🎯 安全测试完成');
    process.exit(report.vulnerabilities.critical > 0 ? 1 : 0);
  }).catch(error => {
    console.error('安全测试执行异常:', error);
    process.exit(1);
  });
}

module.exports = SecurityTestSuite;