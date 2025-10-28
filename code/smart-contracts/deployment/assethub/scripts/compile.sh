#!/bin/bash

# AssetHub合约编译脚本
# 编译资产管理合约并生成部署所需的WASM和metadata文件

set -e

echo "🚀 开始编译AssetHub资产管理合约..."

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 检查依赖
echo -e "${BLUE}检查编译依赖...${NC}"

if ! command -v cargo &> /dev/null; then
    echo -e "${RED}❌ Cargo未安装，请先安装Rust和Cargo${NC}"
    exit 1
fi

if ! command -v cargo-contract &> /dev/null; then
    echo -e "${YELLOW}⚠️  cargo-contract未安装，正在安装...${NC}"
    cargo install cargo-contract --force
fi

# 创建artifacts目录
mkdir -p artifacts

# 编译合约
echo -e "${BLUE}编译合约...${NC}"
cd contracts

# 清理之前的编译
echo "清理之前的编译文件..."
rm -f target/release/*.wasm target/release/*.json 2>/dev/null || true

# 编译合约
echo "执行合约编译..."
cargo contract build --release --quiet

# 检查编译结果
if [ ! -f "target/release/asset_management.wasm" ]; then
    echo -e "${RED}❌ WASM文件编译失败${NC}"
    exit 1
fi

if [ ! -f "target/release/asset_management.json" ]; then
    echo -e "${RED}❌ Metadata文件编译失败${NC}"
    exit 1
fi

# 复制文件到artifacts目录
echo "复制编译产物..."
cp target/release/asset_management.wasm ../artifacts/
cp target/release/asset_management.json ../artifacts/

# 生成合约信息
echo "生成合约信息..."
cat > ../artifacts/contract_info.json << EOF
{
  "contract_name": "AssetManagement",
  "version": "1.0.0",
  "compile_time": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "wasm_size": "$(wc -c < ../artifacts/asset_management.wasm)",
  "metadata_hash": "$(sha256sum ../artifacts/asset_management.json | cut -d' ' -f1)",
  "features": [
    "asset_creation",
    "transfer_operations", 
    "approval_mechanism",
    "minting_burning",
    "metadata_updates",
    "freeze_unfreeze"
  ]
}
EOF

# 生成Gas估算
echo "生成Gas使用估算..."
cat > ../artifacts/gas_estimation.json << EOF
{
  "create_asset": 15000000,
  "transfer": 5000000,
  "approve": 5000000,
  "transfer_from": 7000000,
  "freeze_asset": 3000000,
  "update_metadata": 4000000,
  "mint": 6000000,
  "burn": 6000000,
  "storage_deposit_per_byte": 1000000000000
}
EOF

cd ..

# 显示编译结果
echo -e "${GREEN}✅ 合约编译完成!${NC}"
echo -e "${BLUE}📁 生成的文件:${NC}"
echo "  - artifacts/asset_management.wasm ($(wc -c < artifacts/asset_management.wasm) bytes)"
echo "  - artifacts/asset_management.json"
echo "  - artifacts/contract_info.json"
echo "  - artifacts/gas_estimation.json"

# 验证文件完整性
echo -e "${BLUE}🔍 验证文件完整性...${NC}"
if [ -s "artifacts/asset_management.wasm" ] && [ -s "artifacts/asset_management.json" ]; then
    echo -e "${GREEN}✅ 所有文件验证通过${NC}"
else
    echo -e "${RED}❌ 文件验证失败${NC}"
    exit 1
fi

echo -e "${GREEN}🎉 AssetHub合约编译完成，准备部署!${NC}"