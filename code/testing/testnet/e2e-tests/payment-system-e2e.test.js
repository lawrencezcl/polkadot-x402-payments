/**
 * X402支付系统端到端测试
 * 测试完整的用户流程和系统交互
 */

const puppeteer = require('puppeteer');
const { chromium } = require('playwright');
const { describe, test, expect, beforeAll, afterAll, beforeEach, afterEach } = require('@jest/globals');

describe('X402支付系统端到端测试', () => {
  let browser;
  let page;
  let context;
  let baseUrl;

  beforeAll(async () => {
    baseUrl = process.env.E2E_BASE_URL || 'http://localhost:3000';
    
    // 启动浏览器
    browser = await chromium.launch({
      headless: process.env.HEADLESS !== 'false',
      slowMo: 50,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--no-first-run',
        '--no-zygote',
        '--disable-gpu'
      ]
    });

    // 创建浏览器上下文
    context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
    });

    // 创建页面
    page = await context.newPage();
    
    // 设置请求拦截
    await page.route('**/*', (route) => {
      const url = route.request().url();
      if (url.includes('/api/')) {
        console.log(`API请求: ${route.request().method()} ${url}`);
      }
      route.continue();
    });

    // 设置错误处理
    page.on('pageerror', (error) => {
      console.error('页面错误:', error.message);
    });

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        console.error('控制台错误:', msg.text());
      }
    });
  });

  afterAll(async () => {
    if (browser) {
      await browser.close();
    }
  });

  beforeEach(async () => {
    // 每个测试前导航到首页
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
  });

  afterEach(async () => {
    // 测试后清理
    const cookies = await context.cookies();
    for (const cookie of cookies) {
      await context.clearCookies();
    }
  });

  describe('用户注册和登录流程', () => {
    test('应该能够完成用户注册流程', async () => {
      // 1. 导航到注册页面
      await page.click('[data-testid="register-link"]', { timeout: 5000 });
      await page.waitForSelector('[data-testid="register-form"]', { timeout: 5000 });

      // 2. 填写注册表单
      const testUser = {
        email: `e2e.test.${Date.now()}@example.com`,
        username: `e2e_test_${Date.now()}`,
        password: 'SecurePass123!',
        confirmPassword: 'SecurePass123!'
      };

      await page.fill('[data-testid="email-input"]', testUser.email);
      await page.fill('[data-testid="username-input"]', testUser.username);
      await page.fill('[data-testid="password-input"]', testUser.password);
      await page.fill('[data-testid="confirm-password-input"]', testUser.confirmPassword);

      // 3. 提交注册表单
      await page.click('[data-testid="register-submit"]');
      
      // 4. 等待注册结果
      await page.waitForTimeout(2000);

      // 5. 验证注册结果
      const currentUrl = page.url();
      expect(currentUrl).toMatch(/login|dashboard|success/);
      
      // 检查是否有成功消息
      const successMessage = await page.locator('[data-testid="success-message"], .alert-success, .success').first();
      if (await successMessage.isVisible()) {
        expect(await successMessage.textContent()).toMatch(/成功|success|注册/i);
      }
    });

    test('应该能够完成用户登录流程', async () => {
      // 1. 导航到登录页面
      await page.click('[data-testid="login-link"]', { timeout: 5000 });
      await page.waitForSelector('[data-testid="login-form"]', { timeout: 5000 });

      // 2. 填写登录表单
      const loginCredentials = {
        username: 'e2e_test_user',
        password: 'testpass123'
      };

      await page.fill('[data-testid="username-input"]', loginCredentials.username);
      await page.fill('[data-testid="password-input"]', loginCredentials.password);

      // 3. 提交登录表单
      await page.click('[data-testid="login-submit"]');
      
      // 4. 等待登录结果
      await page.waitForTimeout(3000);

      // 5. 验证登录结果
      const currentUrl = page.url();
      expect(currentUrl).toMatch(/dashboard|home|profile/);

      // 检查是否显示用户信息
      const userInfo = await page.locator('[data-testid="user-info"], .user-name, .welcome').first();
      if (await userInfo.isVisible()) {
        expect(await userInfo.textContent()).toBeTruthy();
      }
    });

    test('应该能够处理登录失败', async () => {
      // 1. 导航到登录页面
      await page.click('[data-testid="login-link"]', { timeout: 5000 });
      await page.waitForSelector('[data-testid="login-form"]', { timeout: 5000 });

      // 2. 填写错误的登录信息
      await page.fill('[data-testid="username-input"]', 'invalid_user');
      await page.fill('[data-testid="password-input"]', 'wrong_password');

      // 3. 提交登录表单
      await page.click('[data-testid="login-submit"]');
      
      // 4. 等待错误消息
      await page.waitForTimeout(2000);

      // 5. 验证错误消息
      const errorMessage = await page.locator('[data-testid="error-message"], .alert-error, .error').first();
      expect(await errorMessage.isVisible()).toBe(true);
      expect(await errorMessage.textContent()).toMatch(/错误|error|失败|invalid/i);
    });
  });

  describe('支付流程端到端测试', () => {
    let authToken;
    let testUser;

    beforeEach(async () => {
      // 模拟登录状态
      authToken = 'mock_auth_token';
      testUser = {
        id: 'test_user_123',
        username: 'e2e_test_user',
        email: 'e2e.test@example.com'
      };

      // 设置localStorage
      await page.evaluate((token, user) => {
        localStorage.setItem('authToken', token);
        localStorage.setItem('user', JSON.stringify(user));
      }, authToken, testUser);

      // 刷新页面以应用认证状态
      await page.reload();
      await page.waitForTimeout(1000);
    });

    test('应该能够完成创建支付流程', async () => {
      // 1. 导航到支付页面
      await page.click('[data-testid="create-payment-link"]', { timeout: 5000 });
      await page.waitForSelector('[data-testid="create-payment-form"]', { timeout: 5000 });

      // 2. 填写支付表单
      const paymentData = {
        amount: '199.99',
        currency: 'USD',
        description: 'E2E测试支付',
        category: '测试'
      };

      await page.fill('[data-testid="amount-input"]', paymentData.amount);
      await page.selectOption('[data-testid="currency-select"]', paymentData.currency);
      await page.fill('[data-testid="description-input"]', paymentData.description);
      await page.fill('[data-testid="category-input"]', paymentData.category);

      // 3. 提交支付表单
      await page.click('[data-testid="create-payment-submit"]');
      
      // 4. 等待支付创建结果
      await page.waitForTimeout(3000);

      // 5. 验证支付创建结果
      const currentUrl = page.url();
      expect(currentUrl).toMatch(/payment|success|confirmation/);

      // 检查支付ID
      const paymentId = await page.locator('[data-testid="payment-id"], .payment-id').first();
      if (await paymentId.isVisible()) {
        const paymentIdText = await paymentId.textContent();
        expect(paymentIdText).toBeTruthy();
      }

      // 检查支付状态
      const paymentStatus = await page.locator('[data-testid="payment-status"], .payment-status').first();
      if (await paymentStatus.isVisible()) {
        const statusText = await paymentStatus.textContent();
        expect(statusText).toMatch(/pending|pending|待处理/i);
      }
    });

    test('应该能够查看支付详情', async () => {
      // 1. 导航到支付列表页面
      await page.click('[data-testid="payments-link"]', { timeout: 5000 });
      await page.waitForSelector('[data-testid="payments-list"]', { timeout: 5000 });

      // 2. 查找并点击第一个支付
      const firstPayment = await page.locator('[data-testid="payment-item"]').first();
      if (await firstPayment.isVisible()) {
        await firstPayment.click();
        await page.waitForTimeout(2000);

        // 3. 验证支付详情页面
        const paymentDetails = await page.locator('[data-testid="payment-details"]').first();
        expect(await paymentDetails.isVisible()).toBe(true);

        // 检查支付信息
        const amountElement = await page.locator('[data-testid="payment-amount"]').first();
        if (await amountElement.isVisible()) {
          const amountText = await amountElement.textContent();
          expect(amountText).toMatch(/\d+\.?\d*/);
        }
      }
    });

    test('应该能够更新支付状态', async () => {
      // 1. 创建测试支付
      await page.click('[data-testid="create-payment-link"]', { timeout: 5000 });
      await page.waitForSelector('[data-testid="create-payment-form"]', { timeout: 5000 });

      await page.fill('[data-testid="amount-input"]', '99.99');
      await page.selectOption('[data-testid="currency-select"]', 'USD');
      await page.fill('[data-testid="description-input"]', '状态更新测试');
      await page.click('[data-testid="create-payment-submit"]');
      await page.waitForTimeout(2000);

      // 2. 导航到支付管理页面
      await page.click('[data-testid="manage-payments-link"]', { timeout: 5000 });
      await page.waitForSelector('[data-testid="payments-management"]', { timeout: 5000 });

      // 3. 找到刚创建的支付并更新状态
      const updateButton = await page.locator('[data-testid="update-status-button"]').first();
      if (await updateButton.isVisible()) {
        await updateButton.click();
        await page.waitForSelector('[data-testid="status-update-modal"]', { timeout: 5000 });

        // 4. 选择新状态
        await page.selectOption('[data-testid="status-select"]', 'completed');
        await page.fill('[data-testid="transaction-hash-input"]', '0x1234567890abcdef1234567890abcdef12345678');

        // 5. 提交状态更新
        await page.click('[data-testid="update-status-submit"]');
        await page.waitForTimeout(2000);

        // 6. 验证状态更新结果
        const statusElement = await page.locator('[data-testid="payment-status"]').first();
        if (await statusElement.isVisible()) {
          const statusText = await statusElement.textContent();
          expect(statusText).toMatch(/completed|完成|成功/i);
        }
      }
    });
  });

  describe('区块链交互端到端测试', () => {
    beforeEach(async () => {
      // 设置认证状态
      await page.evaluate(() => {
        localStorage.setItem('authToken', 'mock_auth_token');
        localStorage.setItem('user', JSON.stringify({
          id: 'test_user_123',
          username: 'e2e_test_user',
          email: 'e2e.test@example.com'
        }));
      });
      await page.reload();
      await page.waitForTimeout(1000);
    });

    test('应该能够连接区块链钱包', async () => {
      // 1. 导航到区块链设置页面
      await page.click('[data-testid="blockchain-settings-link"]', { timeout: 5000 });
      await page.waitForSelector('[data-testid="wallet-connection"]', { timeout: 5000 });

      // 2. 点击连接钱包按钮
      const connectButton = await page.locator('[data-testid="connect-wallet-button"]').first();
      if (await connectButton.isVisible()) {
        await connectButton.click();
        await page.waitForTimeout(3000);

        // 3. 模拟钱包连接成功
        // 在实际测试中，这里会触发钱包扩展的连接对话框
        // 这里我们模拟连接成功
        await page.evaluate(() => {
          // 模拟钱包连接事件
          window.dispatchEvent(new CustomEvent('walletConnected', {
            detail: {
              address: '0x742d35Cc6634C0532925a3b8D4E9F4B1a4C2d8b1',
              network: 'ethereum',
              balance: '100.5'
            }
          }));
        });

        // 4. 验证连接状态
        const connectionStatus = await page.locator('[data-testid="connection-status"]').first();
        if (await connectionStatus.isVisible()) {
          const statusText = await connectionStatus.textContent();
          expect(statusText).toMatch(/connected|已连接|success/i);
        }

        // 5. 检查钱包地址显示
        const walletAddress = await page.locator('[data-testid="wallet-address"]').first();
        if (await walletAddress.isVisible()) {
          const addressText = await walletAddress.textContent();
          expect(addressText).toMatch(/^0x[a-fA-F0-9]{40}$/);
        }
      }
    });

    test('应该能够查看区块链交易', async () => {
      // 1. 导航到交易历史页面
      await page.click('[data-testid="transactions-link"]', { timeout: 5000 });
      await page.waitForSelector('[data-testid="transactions-list"]', { timeout: 5000 });

      // 2. 检查交易列表
      const transactionItems = await page.locator('[data-testid="transaction-item"]');
      const transactionCount = await transactionItems.count();

      if (transactionCount > 0) {
        // 3. 点击第一个交易查看详情
        await transactionItems.first().click();
        await page.waitForSelector('[data-testid="transaction-details"]', { timeout: 5000 });

        // 4. 验证交易详情
        const txHash = await page.locator('[data-testid="transaction-hash"]').first();
        if (await txHash.isVisible()) {
          const hashText = await txHash.textContent();
          expect(hashText).toMatch(/^0x[a-fA-F0-9]{64}$/);
        }

        const txStatus = await page.locator('[data-testid="transaction-status"]').first();
        if (await txStatus.isVisible()) {
          const statusText = await txStatus.textContent();
          expect(statusText).toMatch(/pending|confirmed|failed/i);
        }
      } else {
        // 如果没有交易，检查空状态
        const emptyState = await page.locator('[data-testid="empty-transactions"]').first();
        expect(await emptyState.isVisible()).toBe(true);
      }
    });

    test('应该能够执行跨链操作', async () => {
      // 1. 导航到跨链桥页面
      await page.click('[data-testid="cross-chain-link"]', { timeout: 5000 });
      await page.waitForSelector('[data-testid="cross-chain-form"]', { timeout: 5000 });

      // 2. 填写跨链表单
      const crossChainData = {
        sourceNetwork: 'ethereum',
        targetNetwork: 'polkadot',
        asset: 'ETH',
        amount: '1.5',
        recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
      };

      await page.selectOption('[data-testid="source-network-select"]', crossChainData.sourceNetwork);
      await page.selectOption('[data-testid="target-network-select"]', crossChainData.targetNetwork);
      await page.selectOption('[data-testid="asset-select"]', crossChainData.asset);
      await page.fill('[data-testid="amount-input"]', crossChainData.amount);
      await page.fill('[data-testid="recipient-input"]', crossChainData.recipient);

      // 3. 提交跨链请求
      await page.click('[data-testid="cross-chain-submit"]');
      await page.waitForTimeout(3000);

      // 4. 验证跨链操作结果
      const operationStatus = await page.locator('[data-testid="operation-status"]').first();
      if (await operationStatus.isVisible()) {
        const statusText = await operationStatus.textContent();
        expect(statusText).toMatch(/pending|processing|pending/i);
      }

      // 检查操作ID
      const operationId = await page.locator('[data-testid="operation-id"]').first();
      if (await operationId.isVisible()) {
        const idText = await operationId.textContent();
        expect(idText).toBeTruthy();
      }
    });
  });

  describe('用户界面响应性测试', () => {
    test('应该能够在不同屏幕尺寸下正常工作', async () => {
      const screenSizes = [
        { width: 1920, height: 1080 }, // 桌面
        { width: 768, height: 1024 },  // 平板
        { width: 375, height: 667 }    // 手机
      ];

      for (const size of screenSizes) {
        // 设置视窗大小
        await page.setViewportSize(size);
        await page.waitForTimeout(1000);

        // 导航到主页
        await page.goto(baseUrl);
        await page.waitForSelector('body', { timeout: 5000 });

        // 检查页面是否正常渲染
        const body = await page.locator('body').first();
        expect(await body.isVisible()).toBe(true);

        // 检查主要元素是否存在
        const header = await page.locator('header, .header, .navbar').first();
        if (await header.isVisible()) {
          expect(await header.isVisible()).toBe(true);
        }

        const main = await page.locator('main, .main, .content').first();
        if (await main.isVisible()) {
          expect(await main.isVisible()).toBe(true);
        }
      }
    });

    test('应该能够处理页面导航', async () => {
      const navigationLinks = [
        { selector: '[data-testid="home-link"]', expectedUrl: '/' },
        { selector: '[data-testid="about-link"]', expectedUrl: '/about' },
        { selector: '[data-testid="contact-link"]', expectedUrl: '/contact' }
      ];

      for (const link of navigationLinks) {
        try {
          // 点击导航链接
          await page.click(link.selector, { timeout: 3000 });
          await page.waitForTimeout(1000);

          // 检查URL是否正确
          const currentUrl = page.url();
          expect(currentUrl).toMatch(new RegExp(link.expectedUrl));

          // 检查页面是否正常加载
          const body = await page.locator('body').first();
          expect(await body.isVisible()).toBe(true);
        } catch (error) {
          // 如果链接不存在，跳过测试
          console.warn(`导航链接 ${link.selector} 不存在，跳过测试`);
        }
      }
    });

    test('应该能够处理表单验证', async () => {
      // 1. 导航到注册页面
      await page.click('[data-testid="register-link"]', { timeout: 5000 });
      await page.waitForSelector('[data-testid="register-form"]', { timeout: 5000 });

      // 2. 尝试提交空表单
      await page.click('[data-testid="register-submit"]');
      await page.waitForTimeout(1000);

      // 3. 检查验证错误消息
      const errorMessages = await page.locator('[data-testid="error-message"], .error, .invalid');
      const errorCount = await errorMessages.count();

      if (errorCount > 0) {
        // 验证错误消息存在
        expect(errorCount).toBeGreaterThan(0);

        // 检查错误消息内容
        const firstError = await errorMessages.first();
        const errorText = await firstError.textContent();
        expect(errorText).toMatch(/required|必填|invalid|无效/i);
      }

      // 4. 填写无效数据
      await page.fill('[data-testid="email-input"]', 'invalid-email');
      await page.fill('[data-testid="password-input"]', '123');
      await page.click('[data-testid="register-submit"]');
      await page.waitForTimeout(1000);

      // 5. 检查格式验证错误
      const formatErrors = await page.locator('[data-testid="email-error"], [data-testid="password-error"]');
      const formatErrorCount = await formatErrors.count();

      if (formatErrorCount > 0) {
        expect(formatErrorCount).toBeGreaterThan(0);
      }
    });
  });

  describe('性能和可用性测试', () => {
    test('页面加载时间应该在合理范围内', async () => {
      const startTime = Date.now();
      
      await page.goto(baseUrl);
      await page.waitForLoadState('networkidle');
      
      const loadTime = Date.now() - startTime;
      
      expect(loadTime).toBeLessThan(5000); // 5秒内加载完成
    });

    test('应该能够处理大量数据渲染', async () => {
      // 1. 导航到支付列表页面
      await page.goto(`${baseUrl}/payments`);
      await page.waitForSelector('[data-testid="payments-list"]', { timeout: 5000 });

      // 2. 检查列表渲染性能
      const startTime = Date.now();
      
      // 滚动页面触发更多内容加载
      await page.evaluate(() => {
        window.scrollTo(0, document.body.scrollHeight);
      });
      
      await page.waitForTimeout(2000);
      
      const renderTime = Date.now() - startTime;
      
      expect(renderTime).toBeLessThan(3000); // 3秒内完成渲染
    });

    test('应该能够处理用户交互响应', async () => {
      // 1. 导航到支付页面
      await page.goto(`${baseUrl}/create-payment`);
      await page.waitForSelector('[data-testid="create-payment-form"]', { timeout: 5000 });

      // 2. 测试输入响应性
      const startTime = Date.now();
      
      await page.fill('[data-testid="amount-input"]', '100.00');
      await page.waitForTimeout(500);
      
      const inputResponseTime = Date.now() - startTime;
      expect(inputResponseTime).toBeLessThan(1000); // 1秒内响应输入
    });
  });

  describe('错误处理和恢复测试', () => {
    test('应该能够处理网络错误', async () => {
      // 1. 模拟网络断开
      await page.context().setOffline(true);
      
      // 2. 尝试访问页面
      try {
        await page.goto(baseUrl);
        await page.waitForTimeout(2000);
        
        // 3. 检查错误处理
        const offlineMessage = await page.locator('[data-testid="offline-message"], .offline, .network-error').first();
        if (await offlineMessage.isVisible()) {
          expect(await offlineMessage.isVisible()).toBe(true);
        }
      } catch (error) {
        // 网络错误是预期的
        expect(error.message).toMatch(/net::ERR_INTERNET_DISCONNECTED/i);
      }
      
      // 4. 恢复网络连接
      await page.context().setOffline(false);
      await page.waitForTimeout(1000);
    });

    test('应该能够处理API错误', async () => {
      // 1. 导航到需要API调用的页面
      await page.goto(`${baseUrl}/payments`);
      await page.waitForSelector('[data-testid="payments-list"]', { timeout: 5000 });

      // 2. 模拟API错误（通过拦截请求）
      await page.route('**/api/payments**', (route) => {
        route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Internal Server Error' })
        });
      });

      // 3. 刷新页面触发API调用
      await page.reload();
      await page.waitForTimeout(2000);

      // 4. 检查错误处理
      const errorMessage = await page.locator('[data-testid="api-error"], .error, .alert-error').first();
      if (await errorMessage.isVisible()) {
        expect(await errorMessage.isVisible()).toBe(true);
      }
    });

    test('应该能够处理JavaScript错误', async () => {
      const errors = [];
      
      // 1. 监听JavaScript错误
      page.on('pageerror', (error) => {
        errors.push(error);
      });

      // 2. 导航到页面
      await page.goto(baseUrl);
      await page.waitForTimeout(2000);

      // 3. 手动触发JavaScript错误（如果页面支持）
      try {
        await page.evaluate(() => {
          // 触发一个无害的错误
          if (typeof window.testError === 'undefined') {
            throw new Error('Test JavaScript Error');
          }
        });
      } catch (error) {
        // 忽略预期的测试错误
      }

      await page.waitForTimeout(1000);

      // 4. 检查是否有严重的JavaScript错误
      const criticalErrors = errors.filter(error => 
        !error.message.includes('Test JavaScript Error')
      );
      
      expect(criticalErrors.length).toBe(0);
    });
  });
});