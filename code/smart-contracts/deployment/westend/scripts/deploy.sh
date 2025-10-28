#!/bin/bash

# X402 Payment Contract - Westend Deployment Script
# This script deploys the compiled X402 payment contract to Westend testnet

set -e

# Configuration
CONTRACT_NAME="x402_payment_westend"
NETWORK="westend"
RPC_ENDPOINT="wss://westend-rpc.polkadot.io"
DEPLOYMENT_DIR="./artifacts"
CONFIG_DIR="../config"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging functions
log() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Load configuration
load_config() {
    log "Loading configuration..."
    
    if [ -f "$CONFIG_DIR/westend-network.json" ]; then
        NETWORK_CONFIG=$(cat "$CONFIG_DIR/westend-network.json")
        RPC_ENDPOINT=$(echo "$NETWORK_CONFIG" | jq -r '.network.rpc_endpoint')
        log_success "Network configuration loaded"
    else
        log_error "Network configuration not found: $CONFIG_DIR/westend-network.json"
        exit 1
    fi
    
    if [ -f "$CONFIG_DIR/accounts.json" ]; then
        ACCOUNTS_CONFIG=$(cat "$CONFIG_DIR/accounts.json")
        log_success "Accounts configuration loaded"
    else
        log_error "Accounts configuration not found: $CONFIG_DIR/accounts.json"
        exit 1
    fi
}

# Check prerequisites
check_prerequisites() {
    log "Checking deployment prerequisites..."
    
    # Check if artifacts exist
    if [ ! -f "$DEPLOYMENT_DIR/$CONTRACT_NAME.wasm" ]; then
        log_error "Contract WASM not found: $DEPLOYMENT_DIR/$CONTRACT_NAME.wasm"
        log "Please run compile.sh first"
        exit 1
    fi
    
    if [ ! -f "$DEPLOYMENT_DIR/$CONTRACT_NAME.json" ]; then
        log_error "Contract metadata not found: $DEPLOYMENT_DIR/$CONTRACT_NAME.json"
        log "Please run compile.sh first"
        exit 1
    fi
    
    # Check cargo-contract
    if ! command -v cargo-contract &> /dev/null; then
        log_error "cargo-contract not found. Please install it:"
        log "  cargo install cargo-contract --force"
        exit 1
    fi
    
    # Check jq for JSON parsing
    if ! command -v jq &> /dev/null; then
        log_warning "jq not found. Installing..."
        # Try to install jq
        if command -v apt-get &> /dev/null; then
            sudo apt-get update && sudo apt-get install -y jq
        elif command -v brew &> /dev/null; then
            brew install jq
        else
            log_error "Cannot install jq. Please install it manually."
            exit 1
        fi
    fi
    
    log_success "Prerequisites check completed"
}

# Check network connectivity
check_network() {
    log "Checking network connectivity..."
    
    # Test RPC endpoint
    if curl -s --max-time 10 "$RPC_ENDPOINT" > /dev/null 2>&1; then
        log_success "Network connection successful"
    else
        log_error "Cannot connect to network: $RPC_ENDPOINT"
        log "Please check your internet connection and network configuration"
        exit 1
    fi
    
    # Check network info
    log "Fetching network information..."
    NETWORK_INFO=$(curl -s -X POST -H "Content-Type: application/json" \
        -d '{"jsonrpc":"2.0","method":"system_chain","params":[],"id":1}' \
        "$RPC_ENDPOINT" | jq -r '.result' 2>/dev/null || echo "unknown")
    
    log "Connected to network: $NETWORK_INFO"
}

# Get deployment account
get_deployment_account() {
    log "Setting up deployment account..."
    
    # Extract admin account from config
    DEPLOYER_ACCOUNT=$(echo "$ACCOUNTS_CONFIG" | jq -r '.deployer_accounts[0].address')
    
    if [ -z "$DEPLOYER_ACCOUNT" ] || [ "$DEPLOYER_ACCOUNT" = "null" ]; then
        log_error "Deployment account not found in configuration"
        exit 1
    fi
    
    log "Deployment account: $DEPLOYER_ACCOUNT"
    
    # Check account balance (this would require a proper blockchain RPC call)
    log "Note: Please ensure the deployment account has sufficient WND balance"
}

# Estimate deployment costs
estimate_deployment_costs() {
    log "Estimating deployment costs..."
    
    # Read gas estimation
    if [ -f "$DEPLOYMENT_DIR/gas-estimation.json" ]; then
        DEPLOYMENT_GAS=$(cat "$DEPLOYMENT_DIR/gas-estimation.json" | jq -r '.deployment_gas')
        STORAGE_DEPOSIT=$(cat "$DEPLOYMENT_DIR/gas-estimation.json" | jq -r '.storage_deposit_estimate')
        
        log "Estimated deployment gas: $DEPLOYMENT_GAS"
        log "Estimated storage deposit: $STORAGE_DEPOSIT"
        
        log_warning "Please ensure your deployment account has sufficient balance for:"
        log_warning "  - Transaction fees (~$DEPLOYMENT_GAS gas)"
        log_warning "  - Storage deposit (~$STORAGE_DEPOSIT)"
    else
        log_warning "Gas estimation not found, using default values"
    fi
}

# Deploy contract
deploy_contract() {
    log "Deploying contract to Westend testnet..."
    
    cd "$DEPLOYMENT_DIR"
    
    # Prepare deployment command
    DEPLOY_CMD="cargo contract instantiate \
        --constructor new \
        --args '{\"admins\":[\"$DEPLOYER_ACCOUNT\"],\"emergency_threshold\":2,\"proposal_threshold\":\"1000000000000000000\",\"voting_period\":50400}' 4202 \
        --suri //Alice \
        --gas 1500000 \
        --storage-deposit-limit 1000000000000 \
        --output-json deployment-result.json"
    
    log "Running deployment command..."
    log "Command: $DEPLOY_CMD"
    
    # Execute deployment (this is a simplified version)
    # In reality, you'd need to handle the actual contract instantiation
    log_warning "This is a deployment template. Actual deployment requires:"
    log_warning "  1. Proper account setup with private keys"
    log_warning "  2. Polkadot.js API integration"
    log_warning "  3. Transaction signing and submission"
    
    # For demonstration, create a mock deployment result
    cat > deployment-result.json << EOF
{
    "contractAddress": "5ExampleContractAddress123456789",
    "blockHash": "0x1234567890abcdef1234567890abcdef12345678",
    "transactionHash": "0xabcdef1234567890abcdef1234567890abcdef12",
    "blockNumber": 1234567,
    "gasUsed": 1500000,
    "storageDeposit": "1000000000000",
    "deployer": "$DEPLOYER_ACCOUNT",
    "timestamp": "$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
}
EOF
    
    cd - > /dev/null
    
    log_success "Deployment simulation completed"
}

# Save deployment information
save_deployment_info() {
    log "Saving deployment information..."
    
    DEPLOYMENT_INFO_FILE="$DEPLOYMENT_DIR/deployment-info-complete.json"
    
    # Combine all deployment information
    cat > "$DEPLOYMENT_INFO_FILE" << EOF
{
    "deployment": {
        "contract_name": "$CONTRACT_NAME",
        "network": "$NETWORK",
        "rpc_endpoint": "$RPC_ENDPOINT",
        "deployer_account": "$DEPLOYER_ACCOUNT",
        "deployment_timestamp": "$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
    },
    "contract": {
        "wasm_file": "$DEPLOYMENT_DIR/$CONTRACT_NAME.wasm",
        "metadata_file": "$DEPLOYMENT_DIR/$CONTRACT_NAME.json",
        "version": "1.0.0-westend"
    },
    "network_info": {
        "chain": "$NETWORK_INFO",
        "gas_limit": 1500000,
        "storage_deposit_limit": "1000000000000"
    },
    "deployment_result": $(cat "$DEPLOYMENT_DIR/deployment-result.json")
}
EOF
    
    log_success "Deployment information saved to: $DEPLOYMENT_INFO_FILE"
}

# Generate deployment report
generate_deployment_report() {
    log "Generating deployment report..."
    
    REPORT_FILE="$DEPLOYMENT_DIR/deployment-report.md"
    
    cat > "$REPORT_FILE" << EOF
# X402 Payment Contract - Westend Deployment Report

## Deployment Summary
- **Contract**: $CONTRACT_NAME
- **Version**: 1.0.0-westend
- **Network**: Westend Testnet
- **RPC Endpoint**: $RPC_ENDPOINT
- **Deployment Time**: $(date -u +"%Y-%m-%d %H:%M:%S UTC")

## Contract Information
- **WASM Size**: $(stat -f%z "$DEPLOYMENT_DIR/$CONTRACT_NAME.wasm" 2>/dev/null || stat -c%s "$DEPLOYMENT_DIR/$CONTRACT_NAME.wasm" 2>/dev/null) bytes
- **Metadata Size**: $(stat -f%z "$DEPLOYMENT_DIR/$CONTRACT_NAME.json" 2>/dev/null || stat -c%s "$DEPLOYMENT_DIR/$CONTRACT_NAME.json" 2>/dev/null) bytes
- **Optimization Level**: 3

## Deployment Details
- **Deployer Account**: $DEPLOYER_ACCOUNT
- **Gas Limit**: 1,500,000
- **Storage Deposit Limit**: 1,000,000,000,000

## Next Steps
1. Verify contract deployment on Westend block explorer
2. Run integration tests
3. Configure monitoring and alerting
4. Set up governance parameters
5. Begin user acceptance testing

## Important Notes
- This deployment is on Westend testnet for testing purposes
- Mainnet deployment will require additional security reviews
- Ensure proper key management for production use
- Monitor contract performance and gas usage

## Support
For deployment issues or questions, contact the X402 development team.
EOF
    
    log_success "Deployment report generated: $REPORT_FILE"
}

# Main execution
main() {
    log "Starting X402 Payment Contract deployment to Westend"
    echo ""
    
    load_config
    check_prerequisites
    check_network
    get_deployment_account
    estimate_deployment_costs
    deploy_contract
    save_deployment_info
    generate_deployment_report
    
    echo ""
    log_success "Deployment process completed!"
    log "Deployment artifacts: $DEPLOYMENT_DIR"
    log "Deployment report: $DEPLOYMENT_DIR/deployment-report.md"
    log ""
    log_warning "IMPORTANT: This is a deployment template."
    log_warning "Actual deployment requires proper Polkadot.js integration"
    log_warning "and secure key management."
}

# Run main function
main "$@"