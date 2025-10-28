#!/bin/bash
# deployment/production/scripts/dns-config.sh

# Cloudflare API配置
CF_API_TOKEN="${CF_API_TOKEN:-your_cloudflare_api_token}"
CF_ZONE_ID="${CF_ZONE_ID:-your_zone_id}"

# 主域名解析配置
declare -A DOMAINS=(
    ["x402.example.com"]="203.0.113.10"
    ["api.x402.example.com"]="203.0.113.10"
    ["bridge.x402.example.com"]="203.0.113.10"
    ["admin.x402.example.com"]="203.0.113.10"
    ["docs.x402.example.com"]="203.0.113.10"
    ["monitor.x402.example.com"]="203.0.113.20"
    ["grafana.x402.example.com"]="203.0.113.20"
    ["prometheus.x402.example.com"]="203.0.113.20"
    ["alertmanager.x402.example.com"]="203.0.113.20"
)

# 创建DNS记录
create_dns_record() {
    local domain=$1
    local ip=$2
    
    echo "创建DNS记录: $domain -> $ip"
    
    curl -X POST "https://api.cloudflare.com/client/v4/zones/$CF_ZONE_ID/dns_records" \
        -H "Authorization: Bearer $CF_API_TOKEN" \
        -H "Content-Type: application/json" \
        --data "{
            \"type\": \"A\",
            \"name\": \"$domain\",
            \"content\": \"$ip\",
            \"ttl\": 300,
            \"proxied\": false
        }" | jq '.'
}

# 更新DNS记录
update_dns_record() {
    local domain=$1
    local ip=$2
    
    echo "更新DNS记录: $domain -> $ip"
    
    # 获取记录ID
    RECORD_ID=$(curl -s -X GET "https://api.cloudflare.com/client/v4/zones/$CF_ZONE_ID/dns_records?name=$domain" \
        -H "Authorization: Bearer $CF_API_TOKEN" | jq -r '.result[0].id')
    
    if [ "$RECORD_ID" != "null" ]; then
        curl -X PUT "https://api.cloudflare.com/client/v4/zones/$CF_ZONE_ID/dns_records/$RECORD_ID" \
            -H "Authorization: Bearer $CF_API_TOKEN" \
            -H "Content-Type: application/json" \
            --data "{
                \"type\": \"A\",
                \"name\": \"$domain\",
                \"content\": \"$ip\",
                \"ttl\": 300,
                \"proxied\": false
            }" | jq '.'
    else
        echo "记录不存在，创建新记录"
        create_dns_record "$domain" "$ip"
    fi
}

# 删除DNS记录
delete_dns_record() {
    local domain=$1
    
    echo "删除DNS记录: $domain"
    
    # 获取记录ID
    RECORD_ID=$(curl -s -X GET "https://api.cloudflare.com/client/v4/zones/$CF_ZONE_ID/dns_records?name=$domain" \
        -H "Authorization: Bearer $CF_API_TOKEN" | jq -r '.result[0].id')
    
    if [ "$RECORD_ID" != "null" ]; then
        curl -X DELETE "https://api.cloudflare.com/client/v4/zones/$CF_ZONE_ID/dns_records/$RECORD_ID" \
            -H "Authorization: Bearer $CF_API_TOKEN" | jq '.'
    else
        echo "记录不存在"
    fi
}

# 批量配置DNS记录
batch_configure() {
    echo "批量配置DNS记录..."
    for domain in "${!DOMAINS[@]}"; do
        update_dns_record "$domain" "${DOMAINS[$domain]}"
    done
    echo "DNS配置完成"
}

# 检查DNS解析
check_dns_resolution() {
    local domain=$1
    echo "检查DNS解析: $domain"
    dig +short "$domain"
}

# 主函数
case "$1" in
    "create")
        create_dns_record "$2" "$3"
        ;;
    "update")
        update_dns_record "$2" "$3"
        ;;
    "delete")
        delete_dns_record "$2"
        ;;
    "batch")
        batch_configure
        ;;
    "check")
        check_dns_resolution "$2"
        ;;
    *)
        echo "用法: $0 {create|update|delete|batch|check} [domain] [ip]"
        echo "  create  - 创建DNS记录"
        echo "  update  - 更新DNS记录"
        echo "  delete  - 删除DNS记录"
        echo "  batch   - 批量配置"
        echo "  check   - 检查DNS解析"
        exit 1
        ;;
esac