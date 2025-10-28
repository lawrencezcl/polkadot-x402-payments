# 内容结构规划 - X402支付系统管理界面

## 1. 材料清单

**研究文档：**
- `docs/x402_research/x402_technical_analysis.md` (约9,500词，26章节)
- `docs/ui_design_research/payment_ui_design_patterns.md` (约8,200词，主流支付平台UI分析)
- `docs/developer_tools_research/developer_tools_analysis.md` (约7,800词，SDK与开发者工具)
- `docs/blockchain_research/polkadot_integration_guide.md` (约11,000词，波卡集成方案)

**视觉素材：**
- `imgs/` (当前无文件，设计阶段将使用占位符)

**数据文件：**
- 无现有数据文件，内容基于研究文档提取

## 2. 网站结构

**类型：** MPA (多页面应用)

**判断依据：**
- 功能模块≥5类（仪表板、配置、开发工具、权限、监控）
- 目标用户多样化（开发者、运营、管理员、审计员）
- 内容差异化大且独立性强
- 典型企业级SaaS管理后台特征

## 3. 页面结构与内容映射

### Page 1: 用户仪表板 (`/dashboard`)

**目标用户：** 所有角色（概览视图）
**核心目标：** 一眼获取关键指标与系统状态

**内容映射：**

| 区块名称 | 组件模式 | 数据来源 | 内容提取规则 | 视觉素材 |
|---------|---------|----------|-------------|----------|
| 关键指标卡片 | KPI Card Grid (4列) | `x402_technical_analysis.md` L185-197 | 提取性能指标：2秒到账、交易成功率、活跃设备数、今日交易量 | - |
| 交易趋势图 | Line Chart | `payment_ui_design_patterns.md` L97-123 | 基于仪表板实时数据模式设计 | - |
| 最近交易列表 | Table (精简版) | `x402_technical_analysis.md` L76-85 | 显示最近10笔交易：时间、金额、状态、网络 | - |
| 快速操作面板 | Button Group | `payment_ui_design_patterns.md` L45-51 | 常用操作：创建支付、查看报表、API文档 | - |
| 系统状态指示器 | Status Badge | `x402_technical_analysis.md` L121-143 | 显示促进器状态、网络连接、同步状态 | - |

---

### Page 2: 交易记录 (`/transactions`)

**目标用户：** 运营人员、财务审计
**核心目标：** 高密度数据检索与导出

**内容映射：**

| 区块名称 | 组件模式 | 数据来源 | 内容提取规则 | 视觉素材 |
|---------|---------|----------|-------------|----------|
| 高级过滤器 | Filter Panel (持久+可折叠) | `payment_ui_design_patterns.md` L127-174 | 过滤条件：时间范围、状态、金额、网络、资产类型 | - |
| 交易表格 | Data Table (排序+分页) | `x402_technical_analysis.md` 表3、表4 | 列：交易ID、时间、金额、资产、网络、状态、操作 | - |
| 批量操作工具栏 | Toolbar | `payment_ui_design_patterns.md` 表9 | 批量导出、退款、标记审核 | - |
| 交易详情侧边栏 | Drawer | `x402_technical_analysis.md` L95-122 | 显示完整支付载荷、签名、验证结果、区块链哈希 | - |

---

### Page 3: 支付配置 (`/settings/payment`)

**目标用户：** 系统管理员、技术运营
**核心目标：** X402协议参数与支付规则配置

**内容映射：**

| 区块名称 | 组件模式 | 数据来源 | 内容提取规则 | 视觉素材 |
|---------|---------|----------|-------------|----------|
| 网络配置表单 | Form Section | `x402_technical_analysis.md` 表8 | 配置支持的区块链网络：ChainId、USDC地址、RPC端点 | - |
| 授权方案设置 | Radio Group + 说明 | `x402_technical_analysis.md` 表6、表9 | 选择授权模式：TransferWithAuthorization / permit | - |
| 费用与超时配置 | Number Input Group | `x402_technical_analysis.md` 表13 | 支付超时(30s)、重试策略、Gas限制 | - |
| 促进器配置 | Input + Validation | `x402_technical_analysis.md` L119-122 | 促进器端点URL、API密钥、健康检查间隔 | - |
| 安全参数 | Toggle + Slider | `x402_technical_analysis.md` 表10、表14 | nonce管理、validAfter/Before窗口、域分隔设置 | - |

---

### Page 4: 开发者工具 (`/developer`)

**目标用户：** 开发者、集成工程师
**核心目标：** API文档、SDK集成、测试工具

**内容映射：**

| 区块名称 | 组件模式 | 数据来源 | 内容提取规则 | 视觉素材 |
|---------|---------|----------|-------------|----------|
| API密钥管理 | Card + Copy Button | `developer_tools_analysis.md` L215-223 | 显示API Key、创建时间、权限范围、撤销操作 | - |
| SDK快速开始 | Code Block + Tabs | `developer_tools_analysis.md` 表2、L112-123 | 提供Python/Node.js/Rust示例代码 | - |
| API端点浏览器 | Interactive API Explorer | `developer_tools_analysis.md` L85-110 | 参考Stripe API文档结构：分类、参数、响应示例 | - |
| 测试工具 | Tool Panel | `developer_tools_analysis.md` 表4 | 集成Postman式工具：构造请求、查看响应、保存集合 | - |
| Webhook配置 | Form + Event Log | `x402_technical_analysis.md` L66-72 | 配置回调URL、选择事件类型、查看历史日志 | - |

---

### Page 5: 权限管理 (`/admin/permissions`)

**目标用户：** 系统管理员
**核心目标：** RBAC角色与权限配置

**内容映射：**

| 区块名称 | 组件模式 | 数据来源 | 内容提取规则 | 视觉素材 |
|---------|---------|----------|-------------|----------|
| 角色列表 | Card Grid | `payment_ui_design_patterns.md` 表11 | 显示预定义角色：管理员、开发者、运营、审计员 | - |
| 权限矩阵 | Permission Matrix | `payment_ui_design_patterns.md` 表12 | 资源×操作矩阵：查看/编辑/删除/执行权限 | - |
| 用户分配表格 | Data Table + Search | `payment_ui_design_patterns.md` L178-200 | 用户列表、角色标签、批量授权 | - |
| 审计日志 | Timeline + Filter | `x402_technical_analysis.md` 表13 | 权限变更历史：时间、操作者、变更内容 | - |

---

### Page 6: 监控告警 (`/monitoring`)

**目标用户：** 运维人员、技术支持
**核心目标：** 实时系统监控与异常告警

**内容映射：**

| 区块名称 | 组件模式 | 数据来源 | 内容提取规则 | 视觉素材 |
|---------|---------|----------|-------------|----------|
| 实时监控仪表板 | Multi-Chart Dashboard | `payment_ui_design_patterns.md` 表5、表6 | 实时TPS、成功率、延迟、队列长度 | - |
| 告警规则配置 | Rule Builder | `x402_technical_analysis.md` 表14 | 设置阈值：TPS下降、错误率上升、队列拥塞 | - |
| 活动告警列表 | Alert List (优先级排序) | `payment_ui_design_patterns.md` 表15 | 显示当前告警：级别、触发时间、影响范围、确认状态 | - |
| 网络健康检查 | Status Grid | `polkadot_integration_guide.md` 表11 | 显示各区块链网络状态：延迟、区块高度、连接状态 | - |
| 错误日志流 | Log Stream | `x402_technical_analysis.md` 表4 | 实时错误流：时间、类型、消息、请求ID | - |

---

### Page 7: 区块链集成 (`/blockchain`)

**目标用户：** 技术管理员、区块链工程师
**核心目标：** 波卡/多链集成配置与监控

**内容映射：**

| 区块名称 | 组件模式 | 数据来源 | 内容提取规则 | 视觉素材 |
|---------|---------|----------|-------------|----------|
| 支持网络总览 | Network Card Grid | `polkadot_integration_guide.md` 表1、表4 | 显示EVM/SVM网络：链名称、状态、最近区块、交易数 | - |
| XCM跨链配置 | Advanced Form | `polkadot_integration_guide.md` 表3、表5 | XCM指令配置、资产转移模型、权重管理 | - |
| 钱包集成状态 | Integration Status | `polkadot_integration_guide.md` 表9、表10 | 显示集成的钱包：polkadot.js、WalletConnect、硬件钱包 | - |
| 智能合约监控 | Contract Monitor | `polkadot_integration_guide.md` 表7 | 已部署合约：地址、网络、Gas消耗、调用统计 | - |

---

## 4. 内容分析

**信息密度：** 高
- 大量技术配置参数（网络、协议、安全）
- 实时数据流（交易、监控、日志）
- 结构化表格与图表数据

**内容平衡：**
- 数据/图表：60%（仪表板、交易、监控）
- 表单/配置：25%（设置、权限、区块链）
- 文档/指南：15%（开发者工具、API文档）
- **内容类型**：数据驱动 + 功能密集型

**技术特征：**
- 企业级SaaS管理后台
- 强调实时性与数据可视化
- 开发者友好（API、SDK、测试工具）
- 多角色权限体系

---

## 5. 设计方向确认

**已选择风格：** Modern Minimalism Premium

**适配理由：**
1. **专业可信**：支付平台核心需求，90%中性色建立信任感
2. **数据密集友好**：清晰层级支持复杂仪表板与表格
3. **长时间使用优化**：适度留白减轻视觉疲劳
4. **开发者体验**：等宽字体、清晰反馈、状态可视化
5. **响应式友好**：从移动端到桌面端统一体验

**关键设计约束：**
- 卡片内边距：32-48px（避免拥挤感）
- 区块间距：64-96px（提供呼吸空间）
- 圆角半径：12-16px（现代感与专业性平衡）
- 阴影：subtle layered shadows（微妙的浮起感）
- 色彩对比度：WCAG AA标准（≥4.5:1）

---

**下一步：** 生成设计规范文档与设计令牌
