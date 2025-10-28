# X402支付系统部署信息

## 部署详情
- **部署时间**: 2025-10-28
- **生产URL**: https://yvtuqzx2vxfk.space.minimaxi.com (国际化V2)
- **上一版本**: https://n8uhg97vvy8y.space.minimaxi.com (国际化V1)
- **原版URL**: https://uxrjvlxmj642.space.minimaxi.com (V3)
- **项目类型**: WebApps (MPA)
- **技术栈**: React + TypeScript + Tailwind CSS + Supabase + i18next + date-fns
- **最新更新**: V4.2 - 登录页国际化 + 本地化格式化工具

## 测试账户
- **邮箱**: odyalezf@minimax.com
- **密码**: MexXSJZdkh
- **角色**: developer

## 数据库配置
- **Supabase项目ID**: fwskzhfgmjwuentoytah
- **数据库表数量**: 10个
- **初始数据**: 
  - 6个区块链网络（Ethereum, Polygon, Polkadot, Arbitrum, Optimism, BSC）
  - 6条系统指标记录

## 后端功能
- ✅ 用户认证（注册、登录）
- ✅ 自动创建用户profile
- ✅ RLS策略保护 (已修复递归问题)
- ✅ 多角色权限系统
- ✅ 数据库表和关系
- ✅ 4个Edge Functions (create-payment, verify-payment, process-payment, update-metrics)
- ✅ 支付创建功能 (支持自定义接收地址)

## 前端功能
- ✅ 7个功能页面全部完成
- ✅ 响应式设计
- ✅ 实时数据展示
- ✅ 图表可视化
- ✅ 表单验证
- ✅ API密钥管理界面
- ✅ 支付创建对话框 (包含接收地址字段)
- ✅ 支付流程集成 (创建→签名→验证→结算)

## 已修复的关键问题
- ✅ RLS递归错误 (profiles表策略导致无限递归)
- ✅ blockchain_networks访问权限 (已允许所有用户查看)
- ✅ 支付表单缺少接收地址字段
- ✅ Edge Function参数验证

## 测试验证
- ✅ 用户登录流程正常
- ✅ blockchain_networks API正常返回6个网络
- ✅ create-payment Edge Function正常返回402状态
- ✅ 支付要约生成正确
- ✅ 数据库插入成功

## 下一步
- 集成真实的X402支付API
- 实现波卡区块链连接
- 添加更多测试数据
- 性能优化和代码分割
