/**
 * X402支付系统 - 端到端测试套件
 * 测试完整的用户流程和界面交互
 */

const { chromium } = require('playwright');
const { test, expect } = require('@playwright/test');

class E2ETestSuite {
  constructor() {
    this.baseURL = process.env.TEST_BASE_URL || 'https://uxrjvlxmj642.space.minimaxi.com';
    this.browser = null;
    this.context = null;
    this.page = null;
    this.testResults = {
      userRegistration: false,
      userLogin: false,
      paymentCreation: false,
      paymentProcessing: false,
      paymentConfirmation: false,
      dashboardAccess: false,
      settingsManagement: false
    };
  }

  async setup() {
    console.log('🔧 设置E2E测试环境...');
    
    // 启动浏览器
    this.browser = await chromium.launch({
      headless: true,
      slowMo: 1000 // 慢速执行以便观察
    });
    
    this.context = await this.browser.newContext({
      viewport: { width: 1280, height: 720 },
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
    });
    
    this.page = await this.context.newPage();
    
    // 设置请求拦截
    await this.page.route('**/api/**', route => {
      console.log(`🔍 拦截请求: ${route.request().url()}`);
      route.continue();
    });
    
    console.log('✅ E2E测试环境设置完成');
  }

  async teardown() {
    console.log('🧹 清理E2E测试环境...');
    
    if (this.browser) {
      await this.browser.close();
    }
    
    console.log('✅ E2E测试环境清理完成');
  }

  // 测试用户注册流程
  async testUserRegistration() {
    console.log('🧪 测试用户注册流程...');
    
    try {
      // 访问注册页面
      await this.page.goto(`${this.baseURL}/register`);
      
      // 填写注册表单
      await this.page.fill('[data-testid="email-input"]', 'testuser@example.com');
      await this.page.fill('[data-testid="password-input"]', 'TestPassword123!');
      await this.page.fill('[data-testid="confirm-password-input"]', 'TestPassword123!');
      await this.page.fill('[data-testid="wallet-address-input"]', '0x1234567890123456789012345678901234567890');
      
      // 同意条款
      await this.page.check('[data-testid="terms-checkbox"]');
      
      // 提交注册
      await this.page.click('[data-testid="register-button"]');
      
      // 验证注册成功
      await this.page.waitForSelector('[data-testid="success-message"]', { timeout: 10000 });
      const successMessage = await this.page.textContent('[data-testid="success-message"]');
      
      expect(successMessage).toContain('注册成功');
      
      console.log('✅ 用户注册流程测试通过');
      this.testResults.userRegistration = true;
      return true;
    } catch (error) {
      console.error('❌ 用户注册流程测试失败:', error.message);
      
      // 截图保存错误状态
      await this.page.screenshot({ path: 'testing/reports/e2e-registration-error.png' });
      return false;
    }
  }

  // 测试用户登录流程
  async testUserLogin() {
    console.log('🧪 测试用户登录流程...');
    
    try {
      // 访问登录页面
      await this.page.goto(`${this.baseURL}/login`);
      
      // 填写登录表单
      await this.page.fill('[data-testid="email-input"]', 'testuser@example.com');
      await this.page.fill('[data-testid="password-input"]', 'TestPassword123!');
      
      // 提交登录
      await this.page.click('[data-testid="login-button"]');
      
      // 验证登录成功并跳转到仪表板
      await this.page.waitForURL('**/dashboard', { timeout: 10000 });
      await this.page.waitForSelector('[data-testid="dashboard-header"]', { timeout: 5000 });
      
      const currentURL = this.page.url();
      expect(currentURL).toContain('/dashboard');
      
      console.log('✅ 用户登录流程测试通过');
      this.testResults.userLogin = true;
      return true;
    } catch (error) {
      console.error('❌ 用户登录流程测试失败:', error.message);
      
      await this.page.screenshot({ path: 'testing/reports/e2e-login-error.png' });
      return false;
    }
  }

  // 测试支付创建流程
  async testPaymentCreation() {
    console.log('🧪 测试支付创建流程...');
    
    try {
      // 确保已登录
      if (!this.testResults.userLogin) {
        await this.testUserLogin();
      }
      
      // 访问支付页面
      await this.page.goto(`${this.baseURL}/payments/new`);
      
      // 填写支付表单
      await this.page.selectOption('[data-testid="currency-select"]', 'USD');
      await this.page.fill('[data-testid="amount-input"]', '100.00');
      await this.page.fill('[data-testid="description-input"]', 'E2E测试支付');
      await this.page.fill('[data-testid="merchant-id-input"]', 'test_merchant_123');
      
      // 提交支付
      await this.page.click('[data-testid="create-payment-button"]');
      
      // 验证支付创建成功
      await this.page.waitForSelector('[data-testid="payment-created-message"]', { timeout: 10000 });
      const paymentId = await this.page.getAttribute('[data-testid="payment-id"]', 'data-payment-id');
      
      expect(paymentId).toBeTruthy();
      
      console.log('✅ 支付创建流程测试通过');
      this.testResults.paymentCreation = true;
      return paymentId;
    } catch (error) {
      console.error('❌ 支付创建流程测试失败:', error.message);
      
      await this.page.screenshot({ path: 'testing/reports/e2e-payment-creation-error.png' });
      return false;
    }
  }

  // 测试支付处理流程
  async testPaymentProcessing() {
    console.log('🧪 测试支付处理流程...');
    
    try {
      const paymentId = await this.testPaymentCreation();
      if (!paymentId) return false;
      
      // 访问支付详情页面
      await this.page.goto(`${this.baseURL}/payments/${paymentId}`);
      
      // 验证支付状态
      await this.page.waitForSelector('[data-testid="payment-status"]', { timeout: 5000 });
      const status = await this.page.textContent('[data-testid="payment-status"]');
      
      expect(status).toMatch(/pending|processing|completed/);
      
      // 模拟支付确认（如果是模拟环境）
      if (status === 'pending') {
        await this.page.click('[data-testid="simulate-payment-button"]');
        await this.page.waitForSelector('[data-testid="payment-status"]', { timeout: 5000 });
      }
      
      console.log('✅ 支付处理流程测试通过');
      this.testResults.paymentProcessing = true;
      return true;
    } catch (error) {
      console.error('❌ 支付处理流程测试失败:', error.message);
      
      await this.page.screenshot({ path: 'testing/reports/e2e-payment-processing-error.png' });
      return false;
    }
  }

  // 测试仪表板访问
  async testDashboardAccess() {
    console.log('🧪 测试仪表板访问...');
    
    try {
      // 确保已登录
      if (!this.testResults.userLogin) {
        await this.testUserLogin();
      }
      
      // 访问仪表板
      await this.page.goto(`${this.baseURL}/dashboard`);
      
      // 验证仪表板元素
      await this.page.waitForSelector('[data-testid="dashboard-header"]', { timeout: 5000 });
      await this.page.waitForSelector('[data-testid="balance-card"]', { timeout: 5000 });
      await this.page.waitForSelector('[data-testid="recent-transactions"]', { timeout: 5000 });
      
      // 测试导航
      await this.page.click('[data-testid="payments-tab"]');
      await this.page.waitForSelector('[data-testid="payments-list"]', { timeout: 3000 });
      
      await this.page.click('[data-testid="settings-tab"]');
      await this.page.waitForSelector('[data-testid="settings-form"]', { timeout: 3000 });
      
      console.log('✅ 仪表板访问测试通过');
      this.testResults.dashboardAccess = true;
      return true;
    } catch (error) {
      console.error('❌ 仪表板访问测试失败:', error.message);
      
      await this.page.screenshot({ path: 'testing/reports/e2e-dashboard-error.png' });
      return false;
    }
  }

  // 测试设置管理
  async testSettingsManagement() {
    console.log('🧪 测试设置管理...');
    
    try {
      // 确保已登录
      if (!this.testResults.userLogin) {
        await this.testUserLogin();
      }
      
      // 访问设置页面
      await this.page.goto(`${this.baseURL}/settings`);
      
      // 测试钱包地址更新
      await this.page.fill('[data-testid="wallet-address-input"]', '0x0987654321098765432109876543210987654321');
      await this.page.click('[data-testid="save-settings-button"]');
      
      // 验证设置保存成功
      await this.page.waitForSelector('[data-testid="settings-saved-message"]', { timeout: 5000 });
      
      console.log('✅ 设置管理测试通过');
      this.testResults.settingsManagement = true;
      return true;
    } catch (error) {
      console.error('❌ 设置管理测试失败:', error.message);
      
      await this.page.screenshot({ path: 'testing/reports/e2e-settings-error.png' });
      return false;
    }
  }

  // 测试响应式设计
  async testResponsiveDesign() {
    console.log('🧪 测试响应式设计...');
    
    try {
      const viewports = [
        { width: 1280, height: 720, name: 'Desktop' },
        { width: 768, height: 1024, name: 'Tablet' },
        { width: 375, height: 667, name: 'Mobile' }
      ];
      
      for (const viewport of viewports) {
        console.log(`📱 测试${viewport.name}视图 (${viewport.width}x${viewport.height})`);
        
        await this.context.setViewportSize(viewport);
        await this.page.goto(`${this.baseURL}/dashboard`);
        
        // 验证关键元素在移动端是否正确显示
        if (viewport.width < 768) {
          // 移动端特定测试
          await this.page.waitForSelector('[data-testid="mobile-menu-button"]', { timeout: 3000 });
          await this.page.click('[data-testid="mobile-menu-button"]');
          await this.page.waitForSelector('[data-testid="mobile-navigation"]', { timeout: 3000 });
        }
        
        // 截图保存不同视图
        await this.page.screenshot({ 
          path: `testing/reports/e2e-responsive-${viewport.name.toLowerCase()}.png`,
          fullPage: true 
        });
      }
      
      console.log('✅ 响应式设计测试通过');
      return true;
    } catch (error) {
      console.error('❌ 响应式设计测试失败:', error.message);
      return false;
    }
  }

  // 测试无障碍性
  async testAccessibility() {
    console.log('🧪 测试无障碍性...');
    
    try {
      await this.page.goto(`${this.baseURL}/dashboard`);
      
      // 检查是否有alt属性
      const images = await this.page.$$('img');
      for (const img of images) {
        const alt = await img.getAttribute('alt');
        expect(alt).toBeTruthy();
      }
      
      // 检查表单标签
      const inputs = await this.page.$$('input');
      for (const input of inputs) {
        const label = await input.getAttribute('aria-label') || 
                     await input.getAttribute('placeholder');
        expect(label).toBeTruthy();
      }
      
      // 检查按钮文本
      const buttons = await this.page.$$('button');
      for (const button of buttons) {
        const text = await button.textContent();
        expect(text.trim()).toBeTruthy();
      }
      
      console.log('✅ 无障碍性测试通过');
      return true;
    } catch (error) {
      console.error('❌ 无障碍性测试失败:', error.message);
      return false;
    }
  }

  // 运行所有E2E测试
  async runAllTests() {
    console.log('🚀 开始运行端到端测试套件...');
    
    try {
      await this.setup();
      
      // 运行测试序列
      await this.testUserRegistration();
      await this.testUserLogin();
      await this.testDashboardAccess();
      await this.testPaymentCreation();
      await this.testPaymentProcessing();
      await this.testSettingsManagement();
      await this.testResponsiveDesign();
      await this.testAccessibility();
      
    } catch (error) {
      console.error('E2E测试执行失败:', error);
    } finally {
      await this.teardown();
    }
    
    const passedTests = Object.values(this.testResults).filter(result => result).length;
    const totalTests = Object.keys(this.testResults).length;
    
    console.log(`\n📊 E2E测试结果: ${passedTests}/${totalTests} 通过`);
    
    return {
      summary: {
        total: totalTests,
        passed: passedTests,
        failed: totalTests - passedTests,
        successRate: (passedTests / totalTests * 100).toFixed(2) + '%'
      },
      details: this.testResults
    };
  }
}

// Playwright配置
test.describe('X402支付系统E2E测试', () => {
  test('应该能够完成完整的支付流程', async ({ page }) => {
    // 单个测试用例示例
    await page.goto('https://uxrjvlxmj642.space.minimaxi.com');
    
    // 测试首页加载
    await expect(page).toHaveTitle(/X402/);
    
    // 测试导航
    await page.click('[data-testid="login-link"]');
    await expect(page).toHaveURL(/.*login/);
  });
});

// 如果直接运行此文件
if (require.main === module) {
  const testSuite = new E2ETestSuite();
  testSuite.runAllTests().then(results => {
    console.log('\n🎯 E2E测试完成');
    process.exit(results.summary.failed > 0 ? 1 : 0);
  }).catch(error => {
    console.error('E2E测试执行异常:', error);
    process.exit(1);
  });
}

module.exports = E2ETestSuite;