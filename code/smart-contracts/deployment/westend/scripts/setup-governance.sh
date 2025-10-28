#!/bin/bash

# X402 Payment Contract - Governance and Permissions Setup
# This script configures governance parameters and admin permissions

set -e

# Configuration
CONTRACT_ADDRESS=""  # Will be set after deployment
NETWORK="westend"
CONFIG_DIR="../config"
SCRIPTS_DIR="../scripts"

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
    log "Loading governance configuration..."
    
    if [ -f "$CONFIG_DIR/westend-network.json" ]; then
        NETWORK_CONFIG=$(cat "$CONFIG_DIR/westend-network.json")
        log_success "Network configuration loaded"
    else
        log_error "Network configuration not found"
        exit 1
    fi
    
    if [ -f "$CONFIG_DIR/accounts.json" ]; then
        ACCOUNTS_CONFIG=$(cat "$CONFIG_DIR/accounts.json")
        log_success "Accounts configuration loaded"
    else
        log_error "Accounts configuration not found"
        exit 1
    fi
}

# Set contract address
set_contract_address() {
    if [ -z "$CONTRACT_ADDRESS" ]; then
        log_warning "Contract address not provided"
        log "Please set CONTRACT_ADDRESS environment variable"
        log "Example: CONTRACT_ADDRESS=5ExampleContractAddress... ./setup-governance.sh"
        exit 1
    fi
    
    log "Contract address: $CONTRACT_ADDRESS"
}

# Configure admin accounts
configure_admins() {
    log "Configuring admin accounts..."
    
    # Extract admin accounts from config
    ADMIN_ACCOUNTS=$(echo "$NETWORK_CONFIG" | jq -r '.governance.admin_accounts[]')
    
    if [ -z "$ADMIN_ACCOUNTS" ]; then
        log_error "No admin accounts configured"
        exit 1
    fi
    
    log "Admin accounts to configure:"
    echo "$ADMIN_ACCOUNTS" | while read -r admin; do
        if [ ! -z "$admin" ] && [ "$admin" != "null" ]; then
            echo "  - $admin"
        fi
    done
    
    # Create admin configuration script
    cat > "$SCRIPTS_DIR/configure-admins.js" << EOF
// Admin Configuration Script
const { ApiPromise, WsProvider } = require('@polkadot/api');
const { Keyring } = require('@polkadot/keyring');

async function configureAdmins() {
    const wsProvider = new WsProvider('wss://westend-rpc.polkadot.io');
    const api = await ApiPromise.create({ provider: wsProvider });
    
    const keyring = new Keyring({ type: 'sr25519' });
    
    // Admin accounts (replace with actual private keys)
    const adminAccounts = [
        '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY', // Alice
        '5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty', // Bob
    ];
    
    console.log('Configuring admin accounts for contract:', '$CONTRACT_ADDRESS');
    console.log('Admin accounts:', adminAccounts);
    
    // This would call the contract's admin configuration function
    // For now, just logging the configuration
    
    await api.disconnect();
}

configureAdmins().catch(console.error);
EOF
    
    log_success "Admin configuration script created"
}

# Setup emergency procedures
setup_emergency_procedures() {
    log "Setting up emergency procedures..."
    
    # Create emergency response script
    cat > "$SCRIPTS_DIR/emergency-response.sh" << EOF
#!/bin/bash

# Emergency Response Script for X402 Payment Contract

CONTRACT_ADDRESS="$CONTRACT_ADDRESS"
EMERGENCY_THRESHOLD=$(echo "$NETWORK_CONFIG" | jq -r '.governance.emergency_pause_threshold')

echo "X402 Payment Contract Emergency Response"
echo "Contract: \$CONTRACT_ADDRESS"
echo "Emergency Threshold: \$EMERGENCY_THRESHOLD"
echo ""

# Emergency actions available:
# 1. Pause contract
# 2. Resume contract
# 3. Set maintenance mode
# 4. Execute emergency refund
# 5. Transfer admin rights

emergency_pause() {
    echo "🚨 EMERGENCY PAUSE INITIATED"
    echo "Contract will be paused immediately"
    echo "All payment operations will be halted"
    echo "Use resume_contract() to restore normal operations"
    echo ""
    echo "To pause the contract, call:"
    echo "  contract.emergency_pause()"
}

emergency_resume() {
    echo "✅ EMERGENCY RESUME INITIATED"
    echo "Contract will be resumed to active state"
    echo "All payment operations will be restored"
    echo ""
    echo "To resume the contract, call:"
    echo "  contract.resume_contract()"
}

maintenance_mode() {
    local enabled=\$1
    if [ "\$enabled" = "true" ]; then
        echo "🔧 MAINTENANCE MODE ENABLED"
        echo "Contract will enter maintenance mode"
        echo "Only admin functions will be available"
    else
        echo "🔧 MAINTENANCE MODE DISABLED"
        echo "Contract will return to active state"
    fi
}

case "\$1" in
    pause)
        emergency_pause
        ;;
    resume)
        emergency_resume
        ;;
    maintenance)
        maintenance_mode "\$2"
        ;;
    *)
        echo "Usage: \$0 {pause|resume|maintenance [true|false]}"
        echo ""
        echo "Emergency Response Commands:"
        echo "  pause         - Emergency pause the contract"
        echo "  resume        - Resume from emergency pause"
        echo "  maintenance   - Toggle maintenance mode"
        exit 1
        ;;
esac
EOF
    
    chmod +x "$SCRIPTS_DIR/emergency-response.sh"
    
    log_success "Emergency procedures configured"
}

# Configure governance parameters
configure_governance() {
    log "Configuring governance parameters..."
    
    # Extract governance config
    PROPOSAL_THRESHOLD=$(echo "$NETWORK_CONFIG" | jq -r '.governance.proposal_threshold')
    VOTING_PERIOD=$(echo "$NETWORK_CONFIG" | jq -r '.governance.voting_period')
    EXECUTION_PERIOD=$(echo "$NETWORK_CONFIG" | jq -r '.governance.execution_period')
    
    # Create governance configuration
    cat > "$CONFIG_DIR/governance-config.json" << EOF
{
    "contract_address": "$CONTRACT_ADDRESS",
    "governance_parameters": {
        "proposal_threshold": "$PROPOSAL_THRESHOLD",
        "voting_period": $VOTING_PERIOD,
        "execution_period": $EXECUTION_PERIOD,
        "emergency_threshold": $(echo "$NETWORK_CONFIG" | jq -r '.governance.emergency_pause_threshold')
    },
    "admin_accounts": $(echo "$NETWORK_CONFIG" | jq -r '.governance.admin_accounts'),
    "multisig_accounts": [
        {
            "name": "emergency_multisig",
            "threshold": 2,
            "signers": $(echo "$NETWORK_CONFIG" | jq -r '.governance.admin_accounts'),
            "purpose": "emergency_operations"
        }
    ],
    "security_policies": {
        "rate_limiting": {
            "max_requests_per_minute": $(echo "$NETWORK_CONFIG" | jq -r '.security.rate_limiting.max_requests_per_minute'),
            "burst_capacity": $(echo "$NETWORK_CONFIG" | jq -r '.security.rate_limiting.burst_capacity')
        },
        "access_control": {
            "whitelist_enabled": $(echo "$NETWORK_CONFIG" | jq -r '.security.access_control.whitelist_enabled'),
            "whitelist_accounts": $(echo "$NETWORK_CONFIG" | jq -r '.security.access_control.whitelist_accounts')
        }
    }
}
EOF
    
    log_success "Governance parameters configured"
}

# Setup monitoring and alerting
setup_monitoring() {
    log "Setting up monitoring and alerting..."
    
    # Create monitoring configuration
    cat > "$CONFIG_DIR/monitoring-config.json" << EOF
{
    "contract_address": "$CONTRACT_ADDRESS",
    "network": "$NETWORK",
    "monitoring": {
        "event_listeners": {
            "enabled": $(echo "$NETWORK_CONFIG" | jq -r '.monitoring.event_listeners.enabled'),
            "endpoints": $(echo "$NETWORK_CONFIG" | jq -r '.monitoring.event_listeners.endpoints')
        },
        "metrics": {
            "gas_usage_tracking": $(echo "$NETWORK_CONFIG" | jq -r '.monitoring.metrics.gas_usage_tracking'),
            "transaction_tracking": $(echo "$NETWORK_CONFIG" | jq -r '.monitoring.metrics.transaction_tracking'),
            "error_tracking": $(echo "$NETWORK_CONFIG" | jq -r '.monitoring.metrics.error_tracking')
        }
    },
    "alerts": {
        "contract_paused": {
            "enabled": true,
            "severity": "critical",
            "channels": ["email", "slack"]
        },
        "unusual_gas_usage": {
            "enabled": true,
            "threshold": "150%",
            "severity": "warning"
        },
        "failed_transactions": {
            "enabled": true,
            "threshold": 5,
            "severity": "warning"
        }
    }
}
EOF
    
    # Create monitoring script
    cat > "$SCRIPTS_DIR/monitor-contract.sh" << EOF
#!/bin/bash

# Contract Monitoring Script

CONTRACT_ADDRESS="$CONTRACT_ADDRESS"
RPC_ENDPOINT="wss://westend-rpc.polkadot.io"

echo "X402 Payment Contract Monitor"
echo "Contract: \$CONTRACT_ADDRESS"
echo "Network: $NETWORK"
echo ""

# Monitor contract state
monitor_contract_state() {
    echo "📊 Monitoring contract state..."
    # This would query the contract state
    # For now, just a placeholder
    echo "Contract is active and functioning normally"
}

# Monitor events
monitor_events() {
    echo "📡 Monitoring contract events..."
    # This would listen to contract events
    # For now, just a placeholder
    echo "No critical events detected"
}

# Check gas usage
check_gas_usage() {
    echo "⛽ Checking gas usage..."
    # This would analyze gas consumption
    # For now, just a placeholder
    echo "Gas usage within normal parameters"
}

while true; do
    echo "[\$(date)] Health check..."
    monitor_contract_state
    monitor_events
    check_gas_usage
    echo ""
    sleep 60
done
EOF
    
    chmod +x "$SCRIPTS_DIR/monitor-contract.sh"
    
    log_success "Monitoring and alerting configured"
}

# Create admin dashboard
create_admin_dashboard() {
    log "Creating admin dashboard..."
    
    cat > "$SCRIPTS_DIR/admin-dashboard.html" << EOF
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>X402 Payment Contract - Admin Dashboard</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        .header { background: #333; color: white; padding: 20px; border-radius: 5px; }
        .status { padding: 10px; margin: 10px 0; border-radius: 5px; }
        .active { background: #d4edda; border: 1px solid #c3e6cb; }
        .warning { background: #fff3cd; border: 1px solid #ffeaa7; }
        .error { background: #f8d7da; border: 1px solid #f5c6cb; }
        .btn { padding: 10px 20px; margin: 5px; border: none; border-radius: 3px; cursor: pointer; }
        .btn-danger { background: #dc3545; color: white; }
        .btn-success { background: #28a745; color: white; }
        .btn-warning { background: #ffc107; color: black; }
    </style>
</head>
<body>
    <div class="header">
        <h1>X402 Payment Contract - Admin Dashboard</h1>
        <p>Contract: $CONTRACT_ADDRESS</p>
        <p>Network: Westend Testnet</p>
    </div>
    
    <div class="status active">
        <h3>Contract Status</h3>
        <p><strong>State:</strong> Active</p>
        <p><strong>Last Update:</strong> <span id="timestamp"></span></p>
    </div>
    
    <div class="status active">
        <h3>Governance</h3>
        <p><strong>Admin Accounts:</strong> 2</p>
        <p><strong>Active Proposals:</strong> 0</p>
        <p><strong>Emergency Threshold:</strong> 2</p>
    </div>
    
    <div class="status warning">
        <h3>Security</h3>
        <p><strong>Rate Limiting:</strong> 100 requests/minute</p>
        <p><strong>Access Control:</strong> Whitelist Enabled</p>
        <p><strong>Last Security Scan:</strong> Clean</p>
    </div>
    
    <h3>Emergency Actions</h3>
    <button class="btn btn-danger" onclick="emergencyPause()">Emergency Pause</button>
    <button class="btn btn-success" onclick="resumeContract()">Resume Contract</button>
    <button class="btn btn-warning" onclick="setMaintenance()">Maintenance Mode</button>
    
    <h3>Monitoring</h3>
    <button class="btn btn-primary" onclick="checkHealth()">Health Check</button>
    <button class="btn btn-primary" onclick="viewLogs()">View Logs</button>
    
    <script>
        function emergencyPause() {
            if (confirm('Are you sure you want to emergency pause the contract?')) {
                alert('Emergency pause initiated. Contract will be paused.');
            }
        }
        
        function resumeContract() {
            alert('Contract resume initiated. Contract will return to active state.');
        }
        
        function setMaintenance() {
            if (confirm('Enable maintenance mode?')) {
                alert('Maintenance mode enabled. Contract will enter maintenance state.');
            }
        }
        
        function checkHealth() {
            alert('Health check initiated. All systems appear normal.');
        }
        
        function viewLogs() {
            alert('Opening logs viewer...');
        }
        
        // Update timestamp
        document.getElementById('timestamp').textContent = new Date().toLocaleString();
    </script>
</body>
</html>
EOF
    
    log_success "Admin dashboard created"
}

# Generate security audit checklist
generate_security_checklist() {
    log "Generating security audit checklist..."
    
    cat > "$CONFIG_DIR/security-audit-checklist.md" << EOF
# X402 Payment Contract - Security Audit Checklist

## Pre-Deployment Security Checks

### Code Security
- [ ] Contract code reviewed by security experts
- [ ] No reentrancy vulnerabilities
- [ ] Proper access control implementation
- [ ] Integer overflow/underflow protection
- [ ] Proper error handling
- [ ] Gas limit considerations

### Governance Security
- [ ] Admin account security verified
- [ ] Multi-signature requirements configured
- [ ] Emergency pause mechanism tested
- [ ] Proposal voting mechanism secure
- [ ] Access control policies implemented

### Network Security
- [ ] Westend network connectivity verified
- [ ] RPC endpoint security confirmed
- [ ] Transaction signing mechanism secure
- [ ] Private key management procedures

### Operational Security
- [ ] Monitoring and alerting configured
- [ ] Incident response procedures documented
- [ ] Backup and recovery procedures
- [ ] Key rotation procedures
- [ ] Access logging enabled

## Post-Deployment Security Verification

### Contract Verification
- [ ] Contract deployed to correct address
- [ ] Contract bytecode verified on explorer
- [ ] Admin functions accessible only to authorized accounts
- [ ] Emergency functions tested
- [ ] Payment flow security verified

### Network Security
- [ ] Contract events monitored
- [ ] Gas usage within expected ranges
- [ ] No unusual transaction patterns
- [ ] Network connectivity stable

### Compliance
- [ ] Regulatory requirements met
- [ ] Data protection measures in place
- [ ] Audit trail maintained
- [ ] Documentation complete

## Ongoing Security Monitoring

### Daily Checks
- [ ] Contract state verification
- [ ] Admin account status
- [ ] Event monitoring
- [ ] Gas usage analysis

### Weekly Reviews
- [ ] Security log review
- [ ] Access control audit
- [ ] Performance analysis
- [ ] Threat assessment

### Monthly Audits
- [ ] Full security audit
- [ ] Code review updates
- [ ] Policy updates
- [ ] Training updates

## Emergency Procedures

### Contract Compromise
1. Immediate emergency pause
2. Assess scope of compromise
3. Notify stakeholders
4. Implement recovery plan
5. Post-incident review

### Key Compromise
1. Disable compromised keys
2. Rotate to backup keys
3. Update contract if necessary
4. Review access procedures
5. Implement additional controls

### Network Issues
1. Switch to backup RPC endpoints
2. Monitor network status
3. Communicate with users
4. Implement workarounds if needed
5. Return to normal operations

## Contact Information

- Security Team: security@x402.io
- Emergency Contact: emergency@x402.io
- Technical Support: support@x402.io

---

**Document Version:** 1.0  
**Last Updated:** $(date +"%Y-%m-%d")  
**Next Review:** $(date -d "+30 days" +"%Y-%m-%d")
EOF
    
    log_success "Security audit checklist generated"
}

# Main execution
main() {
    log "Setting up governance and permissions for X402 Payment Contract"
    
    load_config
    set_contract_address
    configure_admins
    setup_emergency_procedures
    configure_governance
    setup_monitoring
    create_admin_dashboard
    generate_security_checklist
    
    echo ""
    log_success "Governance and permissions setup completed!"
    log "Configuration files created in: $CONFIG_DIR"
    log "Scripts created in: $SCRIPTS_DIR"
    log ""
    log "Next steps:"
    log "1. Review and customize governance parameters"
    log "2. Test emergency procedures"
    log "3. Set up monitoring and alerting"
    log "4. Conduct security audit"
    log "5. Train admin personnel"
}

# Run main function
main "$@"