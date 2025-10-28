# 贡献指南

感谢您对X402智能合约交互SDK项目的兴趣！我们欢迎所有形式的贡献，无论是bug报告、功能建议、文档改进还是代码贡献。

## 目录

- [行为准则](#行为准则)
- [如何贡献](#如何贡献)
- [开发环境设置](#开发环境设置)
- [代码规范](#代码规范)
- [提交规范](#提交规范)
- [测试指南](#测试指南)
- [文档贡献](#文档贡献)
- [发布流程](#发布流程)
- [常见问题](#常见问题)

## 行为准则

我们致力于维护一个友好、包容和专业的社区环境。请遵循以下准则：

### 我们的承诺

为了促进一个开放和友好的环境，我们作为贡献者和维护者承诺，无论年龄、体型、残疾、种族、性别认同、经验水平、教育、社会经济地位、国籍、个人外表、种族、宗教或性认同和取向，都让每个人在我们的项目和社区中享受无骚扰的体验。

### 我们的标准

有助于创造积极环境的行为包括：

- ✅ 使用友好和包容的语言
- ✅ 尊重不同的观点和经历
- ✅ 优雅地接受建设性批评
- ✅ 关注对社区最有利的事情
- ✅ 对其他社区成员表示同理心

不可接受的行为包括：

- ❌ 使用性化的语言或图像
- ❌ 恶意评论、侮辱/贬损评论
- ❌ 公开或私人骚扰
- ❌ 未经明确许可发布他人的私人信息
- ❌ 在专业环境中可能被合理认为不当的其他行为

## 如何贡献

### 报告Bug

如果您发现了bug，请按照以下模板创建issue：

```markdown
**Bug描述**
简要描述bug是什么

**复现步骤**
1. 打开...
2. 点击...
3. 滚动到...
4. 看到错误

**期望行为**
描述您期望发生的事情

**实际行为**
描述实际发生的事情

**屏幕截图**
如果适用，添加屏幕截图

**环境信息**
- OS: [e.g. macOS 12.0]
- Node.js版本: [e.g. 18.0.0]
- SDK版本: [e.g. 1.0.0]

**额外信息**
添加任何其他关于问题的信息
```

### 提出新功能

对于新功能建议，请使用以下模板：

```markdown
**功能描述**
简要描述您希望的功能

**问题背景**
这个功能解决了什么问题？

**期望解决方案**
您希望这个功能如何工作？

**替代方案**
您考虑过其他解决方案吗？

**额外信息**
添加任何其他关于功能请求的信息、截图等
```

### 代码贡献

1. **Fork项目**
2. **创建功能分支**：`git checkout -b feature/amazing-feature`
3. **提交更改**：`git commit -m 'Add some amazing feature'`
4. **推送到分支**：`git push origin feature/amazing-feature`
5. **创建Pull Request**

## 开发环境设置

### 前置要求

- Node.js >= 16.0.0
- npm, yarn, 或 pnpm
- Git

### 克隆和安装

```bash
# Fork并克隆项目
git clone https://github.com/YOUR_USERNAME/smart-contract-sdk.git
cd smart-contract-sdk

# 安装依赖
npm install

# 或者使用yarn
yarn install

# 或者使用pnpm
pnpm install
```

### 开发脚本

```bash
# 开发模式（监听文件变化）
npm run dev

# 构建项目
npm run build

# 运行测试
npm test

# 运行测试（监听模式）
npm run test:watch

# 代码检查
npm run lint

# 修复代码格式
npm run lint:fix

# 格式化代码
npm run format

# 运行示例
npm run example

# 生成文档
npm run docs
```

### 环境变量

创建 `.env.local` 文件（不会被提交到版本控制）：

```bash
# 开发网络配置
DEVELOPMENT_RPC_URL=ws://localhost:9944
ROCOCO_RPC_URL=wss://rococo-rpc.polkadot.io

# 测试配置
TEST_TIMEOUT=30000
TEST_RETRIES=1

# 调试配置
DEBUG_MODE=true
LOG_LEVEL=debug
```

## 代码规范

### TypeScript规范

我们使用严格的TypeScript配置：

```typescript
// ✅ 好的示例
interface PaymentRequest {
  recipient: string;
  amount: string;
  expiry: number;
  description: string;
  paymentType?: PaymentType;
}

async function createPayment(
  request: PaymentRequest,
  options?: PaymentOptions
): Promise<string> {
  // 参数验证
  if (!request.recipient) {
    throw new ValidationError('Recipient is required');
  }
  
  // 实现逻辑
  const paymentId = await this.sdk.createPayment(request);
  return paymentId;
}
```

### 命名约定

- **类名**：PascalCase (`PaymentManager`)
- **函数名**：camelCase (`createPayment`)
- **常量**：UPPER_SNAKE_CASE (`MAX_RETRY_ATTEMPTS`)
- **接口**：PascalCase (`PaymentRequest`)
- **类型**：PascalCase (`PaymentType`)
- **枚举**：PascalCase (`PaymentStatus`)

### 错误处理

```typescript
// ✅ 好的错误处理
try {
  const result = await someOperation();
  return result;
} catch (error) {
  if (error instanceof X402SDKError) {
    this.logger.error('SDK operation failed', { error });
    throw error;
  } else {
    const sdkError = new X402SDKError(
      ERROR_CODES.UNKNOWN_ERROR,
      'An unexpected error occurred',
      { originalError: error }
    );
    this.logger.error('Unexpected error', { error: sdkError });
    throw sdkError;
  }
}
```

### 注释规范

```typescript
/**
 * 创建新的支付请求
 * 
 * @param request - 支付请求参数
 * @param options - 可选的执行选项
 * @returns 支付ID
 * @throws {ValidationError} 当请求参数无效时
 * @throws {InsufficientBalanceError} 当余额不足时
 * 
 * @example
 * ```typescript
 * const paymentId = await sdk.createPayment({
 *   recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
 *   amount: '1000000000000',
 *   expiry: Date.now() + 3600000,
 *   description: 'Test payment'
 * });
 * ```
 */
async function createPayment(
  request: PaymentRequest,
  options?: PaymentOptions
): Promise<string> {
  // 实现逻辑
}
```

## 提交规范

我们使用[Conventional Commits](https://www.conventionalcommits.org/)规范：

### 提交消息格式

```
<type>[optional scope]: <description>

[optional body]

[optional footer(s)]
```

### 类型

- `feat`: 新功能
- `fix`: bug修复
- `docs`: 文档更改
- `style`: 代码格式化（不影响代码运行的变动）
- `refactor`: 重构（即不是新增功能，也不是修改bug的代码变动）
- `test`: 增加测试
- `chore`: 构建过程或辅助工具的变动
- `perf`: 性能优化
- `ci`: CI配置文件和脚本的变动

### 示例

```bash
# 新功能
feat(payment): add batch payment creation support

# Bug修复
fix(events): resolve memory leak in event subscription

# 文档更新
docs(readme): update installation instructions

# 重构
refactor(sdk): improve error handling mechanism

# 测试
test(metrics): add performance monitoring tests
```

## 测试指南

### 测试结构

```
tests/
├── unit/           # 单元测试
├── integration/    # 集成测试
├── e2e/           # 端到端测试
├── fixtures/      # 测试数据
└── setup.ts       # 测试设置
```

### 编写测试

```typescript
describe('PaymentManager', () => {
  let paymentManager: PaymentManager;
  let mockSDK: MockSDK;

  beforeEach(() => {
    mockSDK = new MockSDK();
    paymentManager = new PaymentManager(mockSDK);
  });

  describe('createPayment', () => {
    it('should create payment with valid request', async () => {
      // Arrange
      const request: PaymentRequest = {
        recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        amount: '1000000000000',
        expiry: Date.now() + 3600000,
        description: 'Test payment'
      };

      // Act
      const paymentId = await paymentManager.createPayment(request);

      // Assert
      expect(paymentId).toBe('payment-id-123');
      expect(mockSDK.createPayment).toHaveBeenCalledWith(request);
    });

    it('should throw error for invalid recipient', async () => {
      // Arrange
      const request = {
        recipient: '', // 无效地址
        amount: '1000000000000',
        expiry: Date.now() + 3600000,
        description: 'Test payment'
      };

      // Act & Assert
      await expect(paymentManager.createPayment(request))
        .rejects
        .toThrow('Recipient is required');
    });
  });
});
```

### 测试最佳实践

1. **测试覆盖**
   - 目标：>80%代码覆盖率
   - 重点测试核心逻辑和边界情况
   - 包含错误处理测试

2. **测试数据**
   - 使用真实但虚假的数据
   - 创建测试夹具（fixtures）
   - 避免在测试中使用硬编码值

3. **模拟（Mocking）**
   - 模拟外部依赖
   - 使用Jest的mock功能
   - 保持测试的独立性

4. **测试命名**
   - 使用描述性的测试名称
   - 遵循"should + expected behavior"模式
   - 包含测试场景的描述

## 文档贡献

### 文档类型

1. **API文档**：自动生成自代码注释
2. **用户指南**：手动编写的使用说明
3. **示例代码**：展示功能用法的代码
4. **故障排除**：常见问题和解决方案

### 文档格式

我们使用Markdown格式，支持以下特性：

```markdown
# 标题

## 子标题

### 代码示例

```typescript
// 代码示例
const sdk = createSDK();
await sdk.initialize();
```

### 表格

| 列1 | 列2 | 列3 |
|-----|-----|-----|
| 值1 | 值2 | 值3 |

### 链接和引用

- [内部链接](./other-file.md)
- [外部链接](https://example.com)
- 引用代码：`someFunction()`
```

### 文档更新流程

1. 在相应的文档文件中进行更改
2. 确保所有链接有效
3. 验证代码示例可以运行
4. 更新相关的中文翻译
5. 提交PR并请求审查

## 发布流程

### 版本号管理

我们遵循[Semantic Versioning](https://semver.org/)：

- **主版本号（X.y.z）**：不兼容的API修改
- **次版本号（x.Y.z）**：向下兼容的功能性新增
- **修订号（x.y.Z）**：向下兼容的问题修正

### 发布步骤

1. **准备发布**
   - 更新版本号在 `package.json`
   - 更新 `CHANGELOG.md`
   - 确保所有测试通过
   - 更新文档

2. **创建发布分支**
   ```bash
   git checkout -b release/v1.x.x
   # 进行必要的修改
   git commit -m "chore: prepare release v1.x.x"
   git push origin release/v1.x.x
   ```

3. **创建Pull Request**
   - 包含所有更改的详细描述
   - 链接相关的issue和PR
   - 请求团队审查

4. **合并和标记**
   - 合并到主分支
   - 创建Git标签：`git tag v1.x.x`
   - 推送标签：`git push origin v1.x.x`

5. **发布到npm**
   ```bash
   npm run build
   npm publish
   ```

6. **发布公告**
   - 创建GitHub Release
   - 更新项目文档
   - 通知社区

### 预发布版本

对于测试版本：

```bash
# Alpha版本
npm version prerelease --preid=alpha
npm publish --tag alpha

# Beta版本
npm version prerelease --preid=beta
npm publish --tag beta

# RC版本
npm version prerelease --preid=rc
npm publish --tag next
```

## 常见问题

### Q: 如何设置开发环境？

A: 请参考[开发环境设置](#开发环境设置)部分。

### Q: 如何运行特定测试？

A: 使用Jest的 `--testNamePattern` 选项：
```bash
npm test -- --testNamePattern="PaymentManager"
```

### Q: 如何调试代码？

A: 使用VS Code调试配置或Node.js调试器：
```bash
node --inspect-brk dist/index.js
```

### Q: 如何贡献翻译？

A: 我们欢迎多语言贡献！请：
1. 创建语言特定的分支
2. 翻译相关文档
3. 确保翻译的准确性
4. 提交PR并说明翻译范围

### Q: 如何报告安全问题？

A: 请通过私人邮件发送安全相关的问题到 security@x402.com，不要在公开的issue中讨论。

### Q: 如何加入开发团队？

A: 我们欢迎长期贡献者！请：
1. 持续贡献高质量的代码
2. 参与社区讨论
3. 帮助其他贡献者
4. 维护项目文档

## 联系方式

- **项目维护者**：maintainers@x402.com
- **技术讨论**：Discord社区
- **Bug报告**：[GitHub Issues](https://github.com/x402/smart-contract-sdk/issues)
- **功能建议**：[GitHub Discussions](https://github.com/x402/smart-contract-sdk/discussions)

---

再次感谢您的贡献！每一个贡献都让这个项目变得更好。🎉