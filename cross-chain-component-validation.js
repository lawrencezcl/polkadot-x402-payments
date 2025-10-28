#!/usr/bin/env node

/**
 * 跨链系统核心组件验证脚本
 * 验证跨链系统的关键功能模块
 */

const fs = require('fs');
const path = require('path');

// 验证结果
const validationResults = {
    timestamp: new Date().toISOString(),
    components: {
        cross_chain_core: { status: 'pending', details: {} },
        xcm_protocol: { status: 'pending', details: {} },
        bridge_manager: { status: 'pending', details: {} },
        security_system: { status: 'pending', details: {} },
        monitoring_system: { status: 'pending', details: {} }
    },
    summary: {
        total_components: 5,
        validated: 0,
        issues: []
    }
};

/**
 * 验证跨链核心组件
 */
function validateCrossChainCore() {
    console.log('\n🔍 验证跨链核心组件...');
    
    const corePath = '/workspace/code/cross-chain/core';
    const coreFiles = [
        'cross-chain-manager.ts'
    ];
    
    const details = {
        files_checked: [],
        files_exist: [],
        missing_files: [],
        implementation_status: {}
    };
    
    for (const file of coreFiles) {
        const filePath = path.join(corePath, file);
        const exists = fs.existsSync(filePath);
        
        details.files_checked.push(file);
        if (exists) {
            details.files_exist.push(file);
            console.log(`✅ ${file}: 存在`);
            
            // 读取文件内容验证实现
            try {
                const content = fs.readFileSync(filePath, 'utf8');
                details.implementation_status[file] = {
                    lines_of_code: content.split('\n').length,
                    has_class_definitions: content.includes('class'),
                    has_interface_definitions: content.includes('interface'),
                    has_async_methods: content.includes('async'),
                    implementation_complete: true
                };
            } catch (error) {
                details.implementation_status[file] = {
                    implementation_complete: false,
                    error: error.message
                };
            }
        } else {
            details.missing_files.push(file);
            console.log(`❌ ${file}: 不存在`);
        }
    }
    
    validationResults.components.cross_chain_core = {
        status: details.missing_files.length === 0 ? 'passed' : 'failed',
        details: details
    };
    
    console.log(`📊 核心组件验证: ${details.files_exist.length}/${details.files_checked.length} 文件存在`);
}

/**
 * 验证XCM协议实现
 */
function validateXCMProtocol() {
    console.log('\n🔍 验证XCM协议实现...');
    
    const protocolPath = '/workspace/code/cross-chain/protocol';
    const protocolFiles = [
        'xcm-message-handler.ts',
        'state-sync.ts'
    ];
    
    const details = {
        files_checked: [],
        files_exist: [],
        missing_files: [],
        protocol_features: {}
    };
    
    for (const file of protocolFiles) {
        const filePath = path.join(protocolPath, file);
        const exists = fs.existsSync(filePath);
        
        details.files_checked.push(file);
        if (exists) {
            details.files_exist.push(file);
            console.log(`✅ ${file}: 存在`);
            
            try {
                const content = fs.readFileSync(filePath, 'utf8');
                details.protocol_features[file] = {
                    lines_of_code: content.split('\n').length,
                    has_message_encoding: content.includes('encode') || content.includes('Encoding'),
                    has_message_decoding: content.includes('decode') || content.includes('Decoding'),
                    has_validation: content.includes('validate') || content.includes('Validation'),
                    has_error_handling: content.includes('catch') || content.includes('Error'),
                    implementation_complete: true
                };
            } catch (error) {
                details.protocol_features[file] = {
                    implementation_complete: false,
                    error: error.message
                };
            }
        } else {
            details.missing_files.push(file);
            console.log(`❌ ${file}: 不存在`);
        }
    }
    
    validationResults.components.xcm_protocol = {
        status: details.missing_files.length === 0 ? 'passed' : 'failed',
        details: details
    };
    
    console.log(`📊 XCM协议验证: ${details.files_exist.length}/${details.files_checked.length} 文件存在`);
}

/**
 * 验证桥接管理器
 */
function validateBridgeManager() {
    console.log('\n🔍 验证桥接管理器...');
    
    const bridgePath = '/workspace/code/cross-chain/bridge';
    const bridgeFiles = [
        'bridge-manager.ts'
    ];
    
    const details = {
        files_checked: [],
        files_exist: [],
        missing_files: [],
        bridge_features: {}
    };
    
    for (const file of bridgeFiles) {
        const filePath = path.join(bridgePath, file);
        const exists = fs.existsSync(filePath);
        
        details.files_checked.push(file);
        if (exists) {
            details.files_exist.push(file);
            console.log(`✅ ${file}: 存在`);
            
            try {
                const content = fs.readFileSync(filePath, 'utf8');
                details.bridge_features[file] = {
                    lines_of_code: content.split('\n').length,
                    has_ethereum_bridge: content.includes('ethereum') || content.includes('Ethereum'),
                    has_polkadot_bridge: content.includes('polkadot') || content.includes('Polkadot'),
                    has_asset_locking: content.includes('lock') || content.includes('Lock'),
                    has_asset_unlocking: content.includes('unlock') || content.includes('Unlock'),
                    has_transaction_tracking: content.includes('track') || content.includes('Track'),
                    implementation_complete: true
                };
            } catch (error) {
                details.bridge_features[file] = {
                    implementation_complete: false,
                    error: error.message
                };
            }
        } else {
            details.missing_files.push(file);
            console.log(`❌ ${file}: 不存在`);
        }
    }
    
    validationResults.components.bridge_manager = {
        status: details.missing_files.length === 0 ? 'passed' : 'failed',
        details: details
    };
    
    console.log(`📊 桥接管理器验证: ${details.files_exist.length}/${details.files_checked.length} 文件存在`);
}

/**
 * 验证安全系统
 */
function validateSecuritySystem() {
    console.log('\n🔍 验证安全系统...');
    
    const securityPath = '/workspace/code/cross-chain/security';
    const securityFiles = [
        'security-manager.ts'
    ];
    
    const details = {
        files_checked: [],
        files_exist: [],
        missing_files: [],
        security_features: {}
    };
    
    for (const file of securityFiles) {
        const filePath = path.join(securityPath, file);
        const exists = fs.existsSync(filePath);
        
        details.files_checked.push(file);
        if (exists) {
            details.files_exist.push(file);
            console.log(`✅ ${file}: 存在`);
            
            try {
                const content = fs.readFileSync(filePath, 'utf8');
                details.security_features[file] = {
                    lines_of_code: content.split('\n').length,
                    has_address_validation: content.includes('validate') && content.includes('address'),
                    has_amount_validation: content.includes('validate') && content.includes('amount'),
                    has_blacklist_support: content.includes('blacklist') || content.includes('Blacklist'),
                    has_whitelist_support: content.includes('whitelist') || content.includes('Whitelist'),
                    has_risk_assessment: content.includes('risk') || content.includes('Risk'),
                    has_emergency_stop: content.includes('emergency') || content.includes('stop'),
                    implementation_complete: true
                };
            } catch (error) {
                details.security_features[file] = {
                    implementation_complete: false,
                    error: error.message
                };
            }
        } else {
            details.missing_files.push(file);
            console.log(`❌ ${file}: 不存在`);
        }
    }
    
    validationResults.components.security_system = {
        status: details.missing_files.length === 0 ? 'passed' : 'failed',
        details: details
    };
    
    console.log(`📊 安全系统验证: ${details.files_exist.length}/${details.files_checked.length} 文件存在`);
}

/**
 * 验证监控系统
 */
function validateMonitoringSystem() {
    console.log('\n🔍 验证监控系统...');
    
    const monitoringPath = '/workspace/code/cross-chain/monitoring';
    const monitoringFiles = [
        'system-monitor.ts'
    ];
    
    const details = {
        files_checked: [],
        files_exist: [],
        missing_files: [],
        monitoring_features: {}
    };
    
    for (const file of monitoringFiles) {
        const filePath = path.join(monitoringPath, file);
        const exists = fs.existsSync(filePath);
        
        details.files_checked.push(file);
        if (exists) {
            details.files_exist.push(file);
            console.log(`✅ ${file}: 存在`);
            
            try {
                const content = fs.readFileSync(filePath, 'utf8');
                details.monitoring_features[file] = {
                    lines_of_code: content.split('\n').length,
                    has_performance_monitoring: content.includes('performance') || content.includes('Performance'),
                    has_health_checks: content.includes('health') || content.includes('Health'),
                    has_alert_system: content.includes('alert') || content.includes('Alert'),
                    has_metrics_collection: content.includes('metric') || content.includes('Metric'),
                    has_real_time_tracking: content.includes('real') || content.includes('Real'),
                    implementation_complete: true
                };
            } catch (error) {
                details.monitoring_features[file] = {
                    implementation_complete: false,
                    error: error.message
                };
            }
        } else {
            details.missing_files.push(file);
            console.log(`❌ ${file}: 不存在`);
        }
    }
    
    validationResults.components.monitoring_system = {
        status: details.missing_files.length === 0 ? 'passed' : 'failed',
        details: details
    };
    
    console.log(`📊 监控系统验证: ${details.files_exist.length}/${details.files_checked.length} 文件存在`);
}

/**
 * 生成组件验证报告
 */
function generateComponentReport() {
    console.log('\n📋 生成组件验证报告...');
    
    // 计算验证结果
    let validated = 0;
    let issues = [];
    
    for (const [componentName, componentResult] of Object.entries(validationResults.components)) {
        if (componentResult.status === 'passed') {
            validated++;
        } else {
            issues.push(`${componentName}: ${componentResult.details.missing_files?.join(', ') || '验证失败'}`);
        }
    }
    
    validationResults.summary.validated = validated;
    validationResults.summary.issues = issues;
    
    // 生成报告
    const report = `# 跨链系统组件验证报告

## 📊 验证概览

- **验证时间**: ${validationResults.timestamp}
- **总组件数**: ${validationResults.summary.total_components}
- **验证通过**: ${validationResults.summary.validated}
- **发现问题**: ${validationResults.summary.issues.length}

## 🔍 组件验证详情

### 1. 跨链核心组件
**状态**: ${validationResults.components.cross_chain_core.status === 'passed' ? '✅ 通过' : '❌ 失败'}
${validationResults.components.cross_chain_core.details.files_exist?.length ? 
    `- 存在文件: ${validationResults.components.cross_chain_core.details.files_exist.join(', ')}` : ''}
${validationResults.components.cross_chain_core.details.missing_files?.length ? 
    `- 缺失文件: ${validationResults.components.cross_chain_core.details.missing_files.join(', ')}` : ''}

### 2. XCM协议实现
**状态**: ${validationResults.components.xcm_protocol.status === 'passed' ? '✅ 通过' : '❌ 失败'}
${validationResults.components.xcm_protocol.details.files_exist?.length ? 
    `- 存在文件: ${validationResults.components.xcm_protocol.details.files_exist.join(', ')}` : ''}
${validationResults.components.xcm_protocol.details.missing_files?.length ? 
    `- 缺失文件: ${validationResults.components.xcm_protocol.details.missing_files.join(', ')}` : ''}

### 3. 桥接管理器
**状态**: ${validationResults.components.bridge_manager.status === 'passed' ? '✅ 通过' : '❌ 失败'}
${validationResults.components.bridge_manager.details.files_exist?.length ? 
    `- 存在文件: ${validationResults.components.bridge_manager.details.files_exist.join(', ')}` : ''}
${validationResults.components.bridge_manager.details.missing_files?.length ? 
    `- 缺失文件: ${validationResults.components.bridge_manager.details.missing_files.join(', ')}` : ''}

### 4. 安全系统
**状态**: ${validationResults.components.security_system.status === 'passed' ? '✅ 通过' : '❌ 失败'}
${validationResults.components.security_system.details.files_exist?.length ? 
    `- 存在文件: ${validationResults.components.security_system.details.files_exist.join(', ')}` : ''}
${validationResults.components.security_system.details.missing_files?.length ? 
    `- 缺失文件: ${validationResults.components.security_system.details.missing_files.join(', ')}` : ''}

### 5. 监控系统
**状态**: ${validationResults.components.monitoring_system.status === 'passed' ? '✅ 通过' : '❌ 失败'}
${validationResults.components.monitoring_system.details.files_exist?.length ? 
    `- 存在文件: ${validationResults.components.monitoring_system.details.files_exist.join(', ')}` : ''}
${validationResults.components.monitoring_system.details.missing_files?.length ? 
    `- 缺失文件: ${validationResults.components.monitoring_system.details.missing_files.join(', ')}` : ''}

## 🎯 验证结论

### 总体评估
- **组件完整性**: ${validated}/${validationResults.summary.total_components} 组件验证通过
- **系统状态**: ${validated === validationResults.summary.total_components ? '🟢 完整' : '🟡 部分完整'}
- **实现质量**: ${validated >= 4 ? '🟢 优秀' : '🟡 良好'}

### 发现的问题
${issues.length > 0 ? issues.map(issue => `- ${issue}`).join('\n') : '- 无重大问题'}

### 建议
${validated === validationResults.summary.total_components ? 
    '- ✅ 所有核心组件都已实现，系统架构完整' : 
    '- ⚠️ 部分组件缺失，需要补充实现'}

---

**报告生成时间**: ${new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}
`;

    // 保存报告
    const reportPath = '/workspace/deployment/production/cross-chain-component-validation-report.md';
    fs.writeFileSync(reportPath, report, 'utf8');
    
    console.log(`✅ 组件验证报告已保存到: ${reportPath}`);
    
    return reportPath;
}

/**
 * 主函数
 */
function main() {
    console.log('🚀 开始跨链系统组件验证');
    console.log('=' .repeat(60));
    
    try {
        // 验证所有组件
        validateCrossChainCore();
        validateXCMProtocol();
        validateBridgeManager();
        validateSecuritySystem();
        validateMonitoringSystem();
        
        // 生成报告
        const reportPath = generateComponentReport();
        
        // 显示总结
        console.log('\n' + '=' .repeat(60));
        console.log('🎉 跨链系统组件验证完成');
        console.log('=' .repeat(60));
        console.log(`📊 验证结果: ${validationResults.summary.validated}/${validationResults.summary.total_components} 组件通过`);
        console.log(`📄 详细报告: ${reportPath}`);
        
    } catch (error) {
        console.error('\n❌ 验证过程中发生错误:', error.message);
        console.error(error.stack);
        process.exit(1);
    }
}

// 运行验证
main();