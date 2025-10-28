# Ink!智能合约编译配置和优化参数

## 1. 编译环境配置

### 1.1 系统依赖
- Rust 1.70+
- cargo-contract 3.0+
- Node.js 16+ (用于工具脚本)
- jq (JSON处理工具)
- wasm-opt (可选，WebAssembly优化工具)

### 1.2 Rust工具链配置
```bash
# 安装Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh

# 安装ink-cli
cargo install cargo-contract

# 添加WASM目标
rustup target add wasm32-unknown-unknown
```

## 2. 编译参数配置

### 2.1 Cargo.toml配置
```toml
[profile.release]
opt-level = 3          # 优化级别 0-3
lto = "fat"            # 链接时优化
panic = "abort"        # panic时直接终止
codegen-units = 1      # 代码生成单元数
debug = false          # 禁用调试信息
strip = false          # 不自动strip符号
```

### 2.2 链接器参数配置
```toml
[target.wasm32-unknown-unknown]
rustflags = [
    "-C", "link-arg=--export-table",
    "-C", "link-arg=--import-memory", 
    "-C", "link-arg=--no-entry",
    "-C", "link-arg=--export=__heap_base",
    "-C", "link-arg=--export=__data_end",
    "-C", "opt-level=3",
    "-C", "lto=fat",
    "-C", "panic=abort",
]
```

## 3. 优化级别说明

### 3.1 优化级别对比
| 级别 | 编译时间 | 文件大小 | 执行性能 | 适用场景 |
|------|----------|----------|----------|----------|
| 0    | 最快     | 最大     | 最差     | 开发调试 |
| 1    | 较快     | 较大     | 较好     | 快速测试 |
| 2    | 中等     | 中等     | 好       | 平衡选择 |
| 3    | 最慢     | 最小     | 最好     | 生产环境 |

### 3.2 LTO (Link Time Optimization)
- **thin LTO**: 轻量级LTO，编译时间较短，适合开发
- **fat LTO**: 完整LTO，编译时间长，但性能最优，适合生产

## 4. 编译命令

### 4.1 基础编译命令
```bash
# Debug编译
cargo contract build

# Release编译
cargo contract build --release

# 清理构建
cargo clean
```

### 4.2 自定义优化编译
```bash
# 编译特定优化级别
cargo build --release --profile=opt-level-0
cargo build --release --profile=opt-level-1
cargo build --release --profile=opt-level-2
cargo build --release --profile=opt-level-3
```

## 5. 输出文件说明

### 5.1 编译产物
- `.wasm`文件: WebAssembly字节码
- `.json`文件: 合约元数据(包含ABI)
- `.wat`文件: WebAssembly文本格式(可选)

### 5.2 元数据文件结构
```json
{
  "V3": {
    "storage": {...},
    "messages": [...],
    "events": [...],
    "constructors": [...]
  }
}
```

## 6. 编译优化技巧

### 6.1 代码层面优化
1. **减少存储操作**: 合并相关存储读写
2. **优化数据结构**: 使用更紧凑的数据表示
3. **减少事件触发**: 合理使用事件日志
4. **避免循环嵌套**: 优化算法复杂度

### 6.2 编译层面优化
1. **启用LTO**: 使用fat LTO进行深度优化
2. **设置单代码生成单元**: 避免代码重复
3. **使用适当优化级别**: 平衡编译时间和性能
4. **启用panic=abort**: 减少错误处理代码

### 6.3 链接优化
1. **导出必要符号**: 控制导出表大小
2. **导入内存配置**: 优化内存布局
3. **禁用入口点**: 合约作为库使用

## 7. Gas消耗优化

### 7.1 存储优化
- **最小化存储读写**: 批量操作优于单次操作
- **使用紧凑类型**: u128优于u256
- **避免重复存储**: 缓存常用值

### 7.2 计算优化
- **减少循环**: 优化算法逻辑
- **避免复杂计算**: 预处理常量
- **使用位操作**: 替代乘除运算

### 7.3 内存优化
- **栈优先**: 局部变量使用栈内存
- **避免深拷贝**: 使用引用和借用
- **及时清理**: 释放不用的内存

## 8. 部署参数配置

### 8.1 Gas限制
- **构造函数**: 500,000 - 1,000,000 gas
- **消息调用**: 10,000 - 200,000 gas
- **存储操作**: 额外 20,000 - 50,000 gas

### 8.2 存储押金
- **基础部署**: ~100 DOT
- **复杂合约**: ~500 DOT
- **大规模存储**: 动态计算

### 8.3 网络选择
- **开发测试**: Rococo测试网
- **预生产**: Kusama金丝雀网
- **生产部署**: Polkadot主网