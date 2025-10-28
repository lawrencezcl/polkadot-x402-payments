# 贡献指南

感谢您对 X402 JavaScript/TypeScript 客户端库的贡献！本指南将帮助您了解如何参与项目开发。

## 目录

- [行为准则](#行为准则)
- [如何贡献](#如何贡献)
- [开发环境设置](#开发环境设置)
- [代码规范](#代码规范)
- [测试](#测试)
- [提交指南](#提交指南)
- [发布流程](#发布流程)

## 行为准则

我们致力于维护一个友好、包容和专业的社区。请遵循以下原则：

- 尊重他人，友善交流
- 欢迎新手，耐心指导
- 专注于建设性讨论
- 尊重不同的观点和经历
- 优雅地接受建设性批评

## 如何贡献

### 报告 Bug

如果您发现了 bug，请创建一个详细的 Issue：

1. 使用 [Bug 报告模板](./.github/ISSUE_TEMPLATE/bug_report.md)
2. 提供清晰的标题和描述
3. 包含复现步骤
4. 提供环境信息（Node.js 版本、操作系统等）
5. 添加相关的错误日志

### 建议功能

新功能建议请使用 [功能请求模板](./.github/ISSUE_TEMPLATE/feature_request.md)：

1. 清楚描述问题和您的解决方案
2. 解释为什么这个功能对项目有价值
3. 考虑向后兼容性
4. 提供使用场景示例

### 提交代码

1. Fork 项目仓库
2. 创建功能分支：`git checkout -b feature/amazing-feature`
3. 提交更改：`git commit -m 'Add amazing feature'`
4. 推送分支：`git push origin feature/amazing-feature`
5. 创建 Pull Request

## 开发环境设置

### 前置要求

- Node.js 16+ 
- npm, yarn, 或 pnpm
- Git

### 安装依赖

```bash
# 克隆仓库
git clone https://github.com/your-username/x402-client.git
cd x402-client

# 安装依赖
npm install
```

### 环境配置

创建 `.env.local` 文件（可选）：

```bash
# API 配置
X402_API_URL=https://api.example.com
X402_API_KEY=your-api-key
X402_FACILITATOR_URL=https://facilitator.example.com

# 开发配置
X402_DEBUG=true
```

### 验证设置

```bash
# 类型检查
npm run type-check

# 代码检查
npm run lint

# 运行测试
npm test
```

## 代码规范

### TypeScript 风格

- 使用 2 空格缩进
- 使用单引号字符串
- 启用严格模式
- 优先使用 `const` 和 `let`，避免 `var`
- 使用有意义的变量名

```typescript
// ✅ 好的写法
interface PaymentRequest {
  amount: number
  recipientAddress: string
  assetType: string
  network: string
}

// ❌ 避免的写法
interface paymentReq {
  amt: number
  to: string
  asset: string
  net: string
}
```

### 错误处理

- 使用特定的错误类型
- 提供有意义的错误消息
- 包含相关的错误上下文

```typescript
// ✅ 好的错误处理
try {
  const result = await client.createPayment(request)
  return result
} catch (error) {
  if (error instanceof NetworkError) {
    throw new NetworkError(
      `创建支付失败: ${error.message}`,
      error.statusCode,
      { request, originalError: error }
    )
  }
  throw error
}
```

### 文档

- 为公共 API 添加 JSDoc 注释
- 包含参数类型和返回值类型
- 提供使用示例
- 更新 README.md 相关部分

```typescript
/**
 * 创建支付请求
 * 
 * @param request 支付请求参数
 * @param options 支付选项
 * @returns 支付执行结果
 * @throws {NetworkError} 网络请求失败
 * @throws {VerificationError} 支付验证失败
 */
async function executePayment(
  request: PaymentRequest,
  options?: PaymentOptions
): Promise<PaymentExecutionResult>
```

## 测试

### 测试要求

- 所有新功能必须包含测试
- 修复 bug 时添加回归测试
- 保持测试覆盖率在 80% 以上
- 使用描述性的测试名称

### 测试类型

#### 单元测试

```typescript
describe('X402Client', () => {
  describe('createPayment', () => {
    it('should create payment successfully', async () => {
      const client = new X402Client(config)
      const result = await client.createPayment(mockRequest)
      expect(result).toBeDefined()
      expect(result.transactionId).toBeDefined()
    })
  })
})
```

#### 集成测试

```typescript
describe('Payment Integration', () => {
  it('should complete full payment flow', async () => {
    const client = new X402Client(testConfig)
    const result = await client.executePayment(testPaymentRequest)
    expect(result.success).toBe(true)
    expect(result.blockchainHash).toBeDefined()
  })
})
```

#### 错误测试

```typescript
describe('Error Handling', () => {
  it('should handle network errors gracefully', async () => {
    const client = new X402Client(invalidConfig)
    await expect(client.createPayment(request))
      .rejects
      .toThrow(NetworkError)
  })
})
```

### 运行测试

```bash
# 运行所有测试
npm test

# 运行测试并生成覆盖率报告
npm run test:coverage

# 监视模式运行测试
npm run test:watch

# 运行特定测试文件
npm test -- client.test.ts
```

## 提交指南

### 提交消息格式

使用 [Conventional Commits](https://www.conventionalcommits.org/) 格式：

```
<type>[optional scope]: <description>

[optional body]

[optional footer(s)]
```

### 类型

- `feat`: 新功能
- `fix`: bug 修复
- `docs`: 文档更改
- `style`: 代码格式更改
- `refactor`: 代码重构
- `test`: 测试相关
- `chore`: 构建过程或辅助工具的变动

### 示例

```bash
# 功能新增
feat(client): add support for Polkadot network

# Bug 修复
fix(signature): resolve signature validation error

# 文档更新
docs(readme): update installation instructions

# 测试添加
test(client): add integration tests for payment flow
```

### 提交前检查

```bash
# 运行所有检查
npm run lint
npm run type-check
npm test
```

## Pull Request 流程

### PR 要求

1. **清晰的标题和描述**
2. **链接相关 Issue**
3. **包含测试**
4. **更新文档**
5. **通过 CI 检查**

### PR 模板

创建 PR 时请使用提供的模板：

```markdown
## 更改描述

简要描述此 PR 的更改

## 更改类型

- [ ] Bug 修复
- [ ] 新功能
- [ ] 破坏性更改
- [ ] 文档更新

## 测试

- [ ] 添加了测试
- [ ] 所有测试通过
- [ ] 手动测试完成

## 检查清单

- [ ] 代码遵循项目规范
- [ ] 自查代码
- [ ] 添加了必要的文档
- [ ] 更新了相关文档
```

### 代码审查

- 至少需要 1 个审查者批准
- 所有 CI 检查必须通过
- 解决所有审查意见
- 更新 PR 描述和文档

## 发布流程

### 版本号

遵循 [Semantic Versioning](https://semver.org/)：

- `MAJOR.MINOR.PATCH`
- `MAJOR`: 破坏性更改
- `MINOR`: 新功能（向后兼容）
- `PATCH`: Bug 修复

### 发布步骤

1. 更新版本号
2. 更新 CHANGELOG.md
3. 创建发布 PR
4. 合并到 main 分支
5. 创建 GitHub Release
6. 发布到 npm

### CHANGELOG

每次发布时更新 `CHANGELOG.md`：

```markdown
## [1.0.0] - 2024-01-01

### 新增
- 初始发布
- 支持 EVM 网络
- 支持支付创建和验证

### 修复
- 修复签名验证错误

### 变更
- 重构错误处理机制
```

## 常见问题

### Q: 如何添加新的区块链网络支持？

A: 
1. 在 `networks.ts` 中添加网络配置
2. 实现相应的网络管理器
3. 添加测试
4. 更新文档

### Q: 如何处理向后兼容性？

A:
1. 避免破坏性更改
2. 使用弃用警告
3. 提供迁移指南
4. 维护多个主要版本（如果需要）

### Q: 如何报告安全问题？

A: 请通过 security@x402.org 私下报告，不要创建公开的 Issue。

## 资源

- [项目仓库](https://github.com/x402/x402-client)
- [问题跟踪](https://github.com/x402/x402-client/issues)
- [讨论区](https://github.com/x402/x402-client/discussions)
- [X402 文档](https://x402.gitbook.io/x402)

## 致谢

感谢所有为这个项目做出贡献的开发者！

---

再次感谢您的贡献！如果您有任何问题，请随时在 Issue 中提问。