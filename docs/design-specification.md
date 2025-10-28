# 设计规范 - X402支付系统管理界面

## 1. 设计方向与理念

**风格：** Modern Minimalism Premium

**核心精髓：** 专业克制的企业级支付管理界面。90%中性色建立信任基调，精准色彩点缀关键交互。大量留白与清晰层级确保长时间工作的舒适性。强调数据可视化、实时状态反馈与开发者友好体验。

**真实案例参考：**
- Stripe Dashboard（支付数据仪表板与卡片布局）
- Linear（任务管理的清晰层级与微交互）
- Vercel（开发者平台的简洁与专业）

**设计哲学：**
- **克制优于华丽**：去除装饰性元素，聚焦功能与数据
- **呼吸空间**：48-96px区块间距，32-48px卡片内边距
- **分层深度**：背景、表面、浮起三层系统，≥5%亮度对比
- **数据为先**：图表、KPI、表格获得视觉优先级
- **开发者体验**：等宽字体展示代码/API，即时反馈，清晰错误提示

---

## 2. 设计令牌

### 2.1 色彩系统

**主色调（品牌识别）**

| Token | 值 | 用途 | WCAG对比度 |
|-------|-----|------|-----------|
| primary-50 | `#EEF2FF` | 悬停背景、淡化状态 | - |
| primary-100 | `#E0E7FF` | 选中背景 | - |
| primary-500 | `#6366F1` | 主按钮、链接、品牌色 | 4.5:1 (白底文本) |
| primary-700 | `#4338CA` | 按钮悬停、深色强调 | 7:1 (白底文本) |
| primary-900 | `#312E81` | 深色模式accent | - |

**中性色（界面主体，60-70%饱和度降低，带subtle蓝调）**

| Token | 值 | 用途 |
|-------|-----|------|
| neutral-50 | `#F9FAFB` | 页面背景 |
| neutral-100 | `#F3F4F6` | 卡片背景（与bg对比5-8%） |
| neutral-200 | `#E5E7EB` | 分隔线、禁用背景 |
| neutral-400 | `#9CA3AF` | 占位符、次要文本 |
| neutral-600 | `#4B5563` | 正文文本 |
| neutral-800 | `#1F2937` | 标题、强调文本 |
| neutral-900 | `#111827` | 深色模式背景 |

**语义色**

| Token | 值 | 用途 |
|-------|-----|------|
| success-500 | `#10B981` | 成功状态、交易完成 |
| success-50 | `#D1FAE5` | 成功背景 |
| warning-500 | `#F59E0B` | 警告、待处理 |
| warning-50 | `#FEF3C7` | 警告背景 |
| error-500 | `#EF4444` | 错误、失败交易 |
| error-50 | `#FEE2E2` | 错误背景 |
| info-500 | `#3B82F6` | 信息提示、区块链状态 |

### 2.2 字体系统

**字体家族**

| Token | 值 | 用途 |
|-------|-----|------|
| font-sans | `'Inter', -apple-system, system-ui, sans-serif` | 界面文本 |
| font-mono | `'JetBrains Mono', 'Fira Code', monospace` | 代码、API密钥、哈希 |

**字体大小（Minor Third 1.2比例尺）**

| Token | 值 | 行高 | 用途 |
|-------|-----|------|------|
| text-xs | `12px` | `16px` | 辅助标签、时间戳 |
| text-sm | `14px` | `20px` | 表格内容、说明文本 |
| text-base | `16px` | `24px` | 正文、表单输入 |
| text-lg | `18px` | `28px` | 卡片标题 |
| text-xl | `20px` | `28px` | 页面小标题 |
| text-2xl | `24px` | `32px` | 区块标题 |
| text-3xl | `30px` | `36px` | 页面主标题 |
| text-4xl | `36px` | `40px` | 仪表板大数字 |

**字重**

| Token | 值 | 用途 |
|-------|-----|------|
| font-normal | `400` | 正文 |
| font-medium | `500` | 表单标签、导航 |
| font-semibold | `600` | 按钮、卡片标题 |
| font-bold | `700` | 页面标题、KPI数字 |

### 2.3 间距系统（8pt网格）

| Token | 值 | 典型用途 |
|-------|-----|---------|
| space-1 | `8px` | 图标与文本间距、紧密元素 |
| space-2 | `16px` | 表单字段间距、按钮内边距 |
| space-3 | `24px` | 卡片内元素间距 |
| space-4 | `32px` | 卡片内边距（小型） |
| space-6 | `48px` | 卡片内边距（标准）、区块内间距 |
| space-8 | `64px` | 页面区块间距 |
| space-12 | `96px` | 大区块间距、页面分段 |
| space-16 | `128px` | Hero区域内边距 |

### 2.4 圆角

| Token | 值 | 用途 |
|-------|-----|------|
| radius-sm | `8px` | 按钮、徽章、输入框 |
| radius-md | `12px` | 卡片、模态框 |
| radius-lg | `16px` | 大型容器、面板 |
| radius-full | `9999px` | 头像、状态点 |

### 2.5 阴影（分层系统，带subtle品牌色调）

| Token | 值 | 用途 |
|-------|-----|------|
| shadow-sm | `0 1px 2px 0 rgba(99, 102, 241, 0.05)` | 微妙边界 |
| shadow-card | `0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px -1px rgba(0, 0, 0, 0.1)` | 卡片默认 |
| shadow-card-hover | `0 4px 6px -1px rgba(99, 102, 241, 0.1), 0 2px 4px -2px rgba(0, 0, 0, 0.1)` | 卡片悬停 |
| shadow-modal | `0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)` | 模态框、抽屉 |

### 2.6 动画时长

| Token | 值 | 用途 |
|-------|-----|------|
| duration-fast | `150ms` | 微交互、悬停状态 |
| duration-base | `250ms` | 按钮、卡片交互 |
| duration-slow | `350ms` | 模态框、抽屉展开 |
| easing-default | `cubic-bezier(0.4, 0, 0.2, 1)` | 通用缓动 |
| easing-in-out | `cubic-bezier(0.4, 0, 0.6, 1)` | 模态框等大型动画 |

---

## 3. 核心组件规范

### 3.1 Button (主要操作)

**结构：**
- 高度：48px（桌面）/ 44px（移动）
- 水平内边距：24px
- 圆角：8px
- 字体：text-base, font-semibold

**变体与状态：**

| 变体 | 默认 | 悬停 | 按下 | 禁用 |
|------|------|------|------|------|
| Primary | bg: primary-500, text: white | bg: primary-700, shadow-card | transform: scale(0.98) | bg: neutral-200, text: neutral-400 |
| Secondary | border: neutral-300, text: neutral-700 | bg: neutral-100 | - | border: neutral-200, text: neutral-400 |

**使用说明：** Primary用于主要操作（创建支付、保存配置），Secondary用于次要操作（取消、查看详情）。单个视图中Primary按钮≤2个。

### 3.2 Card (数据容器)

**结构：**
- 内边距：32px（桌面）/ 24px（移动）
- 圆角：12px
- 背景：neutral-100（相对页面bg对比5-8%）
- 阴影：shadow-card

**状态：**
- **可交互卡片**（如快捷操作）：hover时应用shadow-card-hover + transform: translateY(-2px)，过渡250ms
- **静态卡片**（如KPI展示）：无悬停效果

**内容组织：**
- 标题：text-lg, font-semibold, margin-bottom: 16px
- 数据：text-4xl (KPI数字), font-bold, primary-500
- 说明：text-sm, neutral-400

### 3.3 Data Table (交易记录、日志)

**结构：**
- 表头：bg: neutral-100, text-sm, font-medium, neutral-600, padding: 12px 16px
- 单元格：text-sm, neutral-800, padding: 16px, border-bottom: 1px neutral-200
- 斑马纹：偶数行bg: neutral-50（subtle差异）
- 悬停行：bg: primary-50, 过渡150ms

**功能元素：**
- **状态徽章**：8px圆角，12px字体，6px上下/12px左右内边距，语义色背景+深色文本
- **排序图标**：表头右侧，neutral-400，悬停primary-500
- **操作列**：右对齐，图标按钮（24px），neutral-400悬停primary-500

**响应式策略：**
- 移动端：隐藏次要列，保留时间、金额、状态、操作
- 提供"展开详情"按钮查看完整信息

### 3.4 Input Field (表单输入)

**结构：**
- 高度：48px
- 内边距：12px 16px
- 圆角：8px
- 边框：1px neutral-300
- 字体：text-base, neutral-800

**状态：**

| 状态 | 样式 |
|------|------|
| 默认 | border: neutral-300 |
| 焦点 | border: primary-500 (2px), shadow: 0 0 0 3px primary-50 |
| 错误 | border: error-500, 下方显示text-sm error-500错误文本 |
| 禁用 | bg: neutral-100, text: neutral-400 |

**标签与辅助：**
- 标签：text-sm, font-medium, neutral-700, margin-bottom: 8px
- 辅助文本：text-xs, neutral-500, margin-top: 4px

### 3.5 Chart (数据可视化)

**通用原则：**
- 线条粗细：2-3px
- 数据点：6-8px直径，悬停时10px
- 网格线：neutral-200, 1px, dashed
- 坐标轴：neutral-400, text-sm

**颜色方案：**
- 单系列：primary-500
- 多系列：primary-500, info-500, success-500, warning-500（最多4色）
- 面积图：渐变从primary-500 (60% opacity) 到 transparent

**图表类型：**
- **Line Chart**（趋势）：交易量、成功率、TPS
- **Bar Chart**（对比）：网络分布、资产类型、错误类别
- **Sparkline**（微趋势）：KPI卡片内，高度32px，无坐标轴

### 3.6 Modal / Drawer (覆盖层)

**Modal（中心对话框）：**
- 最大宽度：600px（桌面）/ 90vw（移动）
- 内边距：32px
- 圆角：16px
- 背景：white
- 阴影：shadow-modal
- 遮罩：rgba(0, 0, 0, 0.5)

**Drawer（侧边抽屉，用于详情查看）：**
- 宽度：480px（桌面）/ 100vw（移动）
- 从右侧滑入，过渡350ms
- 内边距：32px
- 背景：white

**关闭机制：**
- 右上角X按钮（40px×40px）
- 点击遮罩关闭
- ESC键关闭

---

## 4. 布局与响应式

### 4.1 整体布局架构

**基于content-structure-plan.md的MPA结构，每个页面采用统一布局模式：**

**固定导航栏（Header）：**
- 高度：64px
- 背景：neutral-100
- 阴影：shadow-sm
- 内容：Logo（左）+ 主导航（中）+ 用户菜单（右）

**侧边栏导航（可选，用于设置类页面）：**
- 宽度：240px（桌面）/ 全屏抽屉（移动）
- 背景：neutral-50
- 菜单项：48px高度，悬停bg: primary-50, 选中bg: primary-100 + 左侧4px primary-500竖条

**主内容区：**
- 最大宽度：1400px
- 左右边距：32px（桌面）/ 16px（移动）
- 顶部边距：32px

### 4.2 页面布局模式

**Page 1: Dashboard（仪表板模式）**
- Hero区域：KPI卡片4列网格（桌面）→ 2列（平板）→ 1列（移动），gap: 24px
- 图表区：Line Chart占据8/12列，Recent Transactions占据4/12列（桌面并排）→ 堆叠（移动）
- 区块间距：64px

**Page 2: Transactions（数据表格模式）**
- 页面标题：text-3xl, margin-bottom: 32px
- 过滤器面板：固定顶部，bg: neutral-100, padding: 24px, 可折叠（移动）
- 数据表格：全宽，虚拟滚动（超过50行）
- 操作工具栏：固定底部（选中行时显示）

**Page 3-7（表单/配置模式）**
- 左侧导航（240px）+ 右侧内容（flex-1）
- 内容区：最大宽度800px居中，表单采用单列布局
- 表单分组：Card容器，margin-bottom: 32px

### 4.3 响应式断点

| 断点 | 值 | 布局调整 |
|------|-----|---------|
| sm | `640px` | 单列卡片，底部导航 |
| md | `768px` | 2列卡片，侧边栏抽屉化 |
| lg | `1024px` | 多列布局，侧边栏固定 |
| xl | `1280px` | 最大容器宽度1400px |

**移动端优先策略：**
- 关键KPI与操作优先展示
- 过滤器折叠至可展开面板
- 表格隐藏次要列，提供横向滚动
- 导航栏折叠为汉堡菜单

### 4.4 栅格系统

- 12列栅格，gap: 24px（桌面）/ 16px（移动）
- 容器最大宽度：1400px
- 左右边距：32px（桌面）/ 16px（移动）

---

## 5. 交互与动画

### 5.1 动画标准

**核心原则：** 仅动画transform和opacity（GPU加速），避免动画width/height/margin

**通用过渡：**
- 按钮悬停：background-color, box-shadow, transform → 250ms, ease-out
- 卡片悬停：transform: translateY(-2px), box-shadow → 250ms, ease-out
- 模态框进入：opacity 0→1 + scale 0.95→1 → 350ms, ease-in-out
- Drawer滑入：transform: translateX(100%) → translateX(0) → 350ms, ease-in-out

**微交互：**
- 复选框勾选：checkmark路径动画 → 200ms
- 开关切换：滑块translate → 150ms
- 状态徽章变化：颜色过渡 → 250ms

### 5.2 加载状态

**Skeleton Loading（优先）：**
- 使用neutral-200背景 + 闪烁动画（neutral-200 → neutral-100 → neutral-200，1.5s循环）
- 保持布局结构一致，避免内容跳动

**Spinner（次选）：**
- 尺寸：24px（内联）/ 48px（页面级）
- 颜色：primary-500
- 位置：居中或按钮内替换文本

### 5.3 错误与反馈

**Toast通知：**
- 位置：右上角，距离边缘24px
- 宽度：最大400px
- 停留时间：成功3s，错误5s，信息4s
- 进入动画：从右侧滑入 + 淡入，300ms
- 退出动画：淡出，200ms

**Inline错误：**
- 表单字段下方，text-sm, error-500
- 图标+文本组合，左对齐
- 输入框边框error-500高亮

**Banner告警（系统级）：**
- 固定页面顶部，全宽
- 背景：warning-50 (警告) / error-50 (严重)
- 高度：56px，可关闭

### 5.4 可访问性

**键盘导航：**
- 焦点样式：2px primary-500外框 + 3px primary-50阴影
- Tab顺序：逻辑流程（从左到右，从上到下）
- Skip to main content链接（隐藏，键盘可达）

**屏幕阅读器：**
- 所有交互元素有aria-label
- 状态变化有aria-live提示
- 图表提供数据表格替代

**触摸目标：**
- 最小尺寸：44×44px（符合WCAG AA）
- 按钮/链接间距≥8px

**颜色对比度：**
- 正文文本：≥4.5:1（WCAG AA）
- 大文本（≥18px）：≥3:1
- 非文本元素（图标、边框）：≥3:1

### 5.5 性能优化

**实时数据流：**
- 使用WebSocket订阅，前端防抖250ms
- 增量更新，避免全量刷新
- 超过100条记录启用虚拟滚动

**图表渲染：**
- 数据点超过50个时降采样显示
- 使用Canvas而非SVG（大数据集）
- 防抖窗口resize事件（250ms）

**减少运动（prefers-reduced-motion）：**
- 禁用装饰性动画
- 过渡时长缩短至100ms
- 保留功能性反馈（如加载、状态变化）

---

## 设计规范完成

**文件总结：**
- 5章节，约2,800词
- 6个核心组件（Button, Card, Table, Input, Chart, Modal/Drawer）
- 基于Modern Minimalism Premium风格
- 完整的令牌系统与响应式策略
- 符合WCAG AA可访问性标准

**下一步：** 生成design-tokens.json（机器可读令牌文件）
