#!/usr/bin/env node

/**
 * X402支付系统综合性能基准测试主程序
 * 整合所有性能测试工具，生成完整报告
 */

const fs = require('fs');
const path = require('path');
const { ComprehensiveBenchmark } = require('./comprehensive-benchmark');
const { StressTest, SpikeTest } = require('./stress-testing-tools');
const { NetworkPerformanceTest } = require('./network-performance-test');

class MasterPerformanceBenchmark {
    constructor() {
        this.config = {
            baseURL: 'https://lwh7x14jvxze.space.minimaxi.com',
            outputDir: path.join(__dirname, 'reports'),
            timestamp: new Date().toISOString().replace(/[:.]/g, '-')
        };
        
        this.results = {
            systemPerformance: null,
            stressTest: null,
            spikeTest: null,
            networkTest: null,
            overallAnalysis: null
        };

        // 创建输出目录
        if (!fs.existsSync(this.config.outputDir)) {
            fs.mkdirSync(this.config.outputDir, { recursive: true });
        }
    }

    async runCompleteBenchmark() {
        console.log('🚀 X402支付系统综合性能基准测试开始...\n');
        console.log('=' .repeat(80));
        console.log(`测试目标: ${this.config.baseURL}`);
        console.log(`测试时间: ${new Date().toLocaleString('zh-CN')}`);
        console.log('=' .repeat(80) + '\n');

        try {
            // 1. 系统整体性能基准测试
            await this.runSystemPerformanceTest();
            
            // 2. 高并发压力测试
            await this.runStressTest();
            
            // 3. 峰值流量测试
            await this.runSpikeTest();
            
            // 4. 网络性能测试
            await this.runNetworkTest();
            
            // 5. 综合分析
            await this.performOverallAnalysis();
            
            // 6. 生成最终报告
            await this.generateFinalReport();
            
            console.log('\n✅ 综合性能基准测试全部完成！');
            
        } catch (error) {
            console.error('❌ 测试执行失败:', error.message);
            throw error;
        }
    }

    async runSystemPerformanceTest() {
        console.log('📊 1. 系统整体性能基准测试');
        console.log('-'.repeat(50));
        
        const benchmark = new ComprehensiveBenchmark();
        
        try {
            await benchmark.runSystemPerformanceBenchmark();
            await benchmark.runHighConcurrencyBenchmark();
            await benchmark.runStabilityBenchmark();
            await benchmark.runNetworkPerformanceBenchmark();
            
            this.results.systemPerformance = benchmark.generateReport();
            console.log('✅ 系统性能测试完成\n');
            
        } catch (error) {
            console.error('❌ 系统性能测试失败:', error.message);
            this.results.systemPerformance = { error: error.message };
        }
    }

    async runStressTest() {
        console.log('🔥 2. 高并发压力测试');
        console.log('-'.repeat(50));
        
        const stressTest = new StressTest({
            url: this.config.baseURL,
            initialConnections: 10,
            maxConnections: 300,
            increment: 20,
            duration: 20
        });
        
        try {
            await stressTest.run();
            this.results.stressTest = stressTest.generateReport();
            console.log('✅ 压力测试完成\n');
            
        } catch (error) {
            console.error('❌ 压力测试失败:', error.message);
            this.results.stressTest = { error: error.message };
        }
    }

    async runSpikeTest() {
        console.log('📈 3. 峰值流量测试');
        console.log('-'.repeat(50));
        
        const spikeTest = new SpikeTest({
            url: this.config.baseURL,
            normalLoad: 20,
            spikeLoad: 150,
            normalDuration: 30,
            spikeDuration: 30,
            recoveryDuration: 30
        });
        
        try {
            this.results.spikeTest = await spikeTest.run();
            console.log('✅ 峰值测试完成\n');
            
        } catch (error) {
            console.error('❌ 峰值测试失败:', error.message);
            this.results.spikeTest = { error: error.message };
        }
    }

    async runNetworkTest() {
        console.log('🌐 4. 网络性能测试');
        console.log('-'.repeat(50));
        
        const networkTest = new NetworkPerformanceTest({
            targetUrl: this.config.baseURL,
            testDuration: 45,
            requestCount: 80,
            concurrentRequests: 8
        });
        
        try {
            await networkTest.runAllTests();
            this.results.networkTest = networkTest.generateReport();
            console.log('✅ 网络测试完成\n');
            
        } catch (error) {
            console.error('❌ 网络测试失败:', error.message);
            this.results.networkTest = { error: error.message };
        }
    }

    async performOverallAnalysis() {
        console.log('🔍 5. 综合性能分析');
        console.log('-'.repeat(50));
        
        this.results.overallAnalysis = {
            timestamp: new Date().toISOString(),
            scores: this.calculateOverallScores(),
            criticalIssues: this.identifyCriticalIssues(),
            performanceGrade: this.calculateOverallGrade(),
            strengths: this.identifyStrengths(),
            weaknesses: this.identifyWeaknesses(),
            recommendations: this.generateComprehensiveRecommendations()
        };
        
        console.log(`   总体评分: ${this.results.overallAnalysis.scores.overall}/100`);
        console.log(`   性能等级: ${this.results.overallAnalysis.performanceGrade}`);
        console.log(`   关键问题: ${this.results.overallAnalysis.criticalIssues.length}个`);
        console.log('✅ 综合分析完成\n');
    }

    calculateOverallScores() {
        const scores = {
            system: 0,
            stress: 0,
            network: 0,
            overall: 0
        };

        let totalScore = 0;
        let factorCount = 0;

        // 系统性能评分
        if (this.results.systemPerformance && !this.results.systemPerformance.error) {
            const sysScore = parseFloat(this.results.systemPerformance.summary.overallScore);
            scores.system = sysScore;
            totalScore += sysScore;
            factorCount++;
        }

        // 压力测试评分
        if (this.results.stressTest && !this.results.stressTest.error) {
            const stressResults = this.results.stressTest.results;
            if (stressResults.stages && stressResults.stages.length > 0) {
                const lastStage = stressResults.stages[stressResults.stages.length - 1];
                const stressScore = parseFloat(lastStage.successRate);
                scores.stress = stressScore;
                totalScore += stressScore;
                factorCount++;
            }
        }

        // 网络测试评分
        if (this.results.networkTest && !this.results.networkTest.error) {
            const networkScore = parseFloat(this.results.networkTest.analysis.overallScore);
            scores.network = networkScore;
            totalScore += networkScore;
            factorCount++;
        }

        scores.overall = factorCount > 0 ? (totalScore / factorCount).toFixed(1) : 0;
        
        return scores;
    }

    identifyCriticalIssues() {
        const issues = [];

        // 检查系统性能问题
        if (this.results.systemPerformance && !this.results.systemPerformance.error) {
            const criticalIssues = this.results.systemPerformance.summary.criticalIssues;
            issues.push(...criticalIssues.map(issue => `系统性能: ${issue}`));
        }

        // 检查压力测试问题
        if (this.results.stressTest && !this.results.stressTest.error) {
            const stressResults = this.results.stressTest.results;
            if (stressResults.breakingPoint) {
                issues.push(`压力测试: 在${stressResults.breakingPoint}并发时达到临界点`);
            }
        }

        // 检查网络问题
        if (this.results.networkTest && !this.results.networkTest.error) {
            const networkAnalysis = this.results.networkTest.analysis;
            if (networkAnalysis.quality === 'poor' || networkAnalysis.quality === 'fair') {
                issues.push(`网络性能: 网络质量为${networkAnalysis.quality}`);
            }
        }

        // 检查峰值测试问题
        if (this.results.spikeTest && !this.results.spikeTest.error) {
            const spikeAnalysis = this.results.spikeTest.analysis;
            if (!spikeAnalysis.canHandleSpike) {
                issues.push('峰值测试: 系统无法有效处理突发流量');
            }
        }

        return [...new Set(issues)]; // 去重
    }

    calculateOverallGrade() {
        const overallScore = parseFloat(this.results.overallAnalysis.scores.overall);
        
        if (overallScore >= 90) return 'A+';
        if (overallScore >= 80) return 'A';
        if (overallScore >= 70) return 'B';
        if (overallScore >= 60) return 'C';
        return 'D';
    }

    identifyStrengths() {
        const strengths = [];

        // 系统性能优势
        if (this.results.systemPerformance && !this.results.systemPerformance.error) {
            const summary = this.results.systemPerformance.summary;
            if (parseFloat(summary.overallScore) >= 80) {
                strengths.push('系统整体性能表现优秀');
            }
        }

        // 压力测试优势
        if (this.results.stressTest && !this.results.stressTest.error) {
            const stressResults = this.results.stressTest.results;
            if (!stressResults.breakingPoint || stressResults.breakingPoint > 200) {
                strengths.push('高并发处理能力强');
            }
        }

        // 网络性能优势
        if (this.results.networkTest && !this.results.networkTest.error) {
            const networkAnalysis = this.results.networkTest.analysis;
            if (networkAnalysis.strengths && networkAnalysis.strengths.length > 0) {
                strengths.push(...networkAnalysis.strengths);
            }
        }

        return [...new Set(strengths)];
    }

    identifyWeaknesses() {
        const weaknesses = [];

        // 系统性能弱点
        if (this.results.systemPerformance && !this.results.systemPerformance.error) {
            const criticalIssues = this.results.systemPerformance.summary.criticalIssues;
            if (criticalIssues.length > 0) {
                weaknesses.push(...criticalIssues);
            }
        }

        // 压力测试弱点
        if (this.results.stressTest && !this.results.stressTest.error) {
            const stressResults = this.results.stressTest.results;
            if (stressResults.breakingPoint && stressResults.breakingPoint < 100) {
                weaknesses.push('高并发处理能力不足');
            }
        }

        // 网络性能弱点
        if (this.results.networkTest && !this.results.networkTest.error) {
            const networkAnalysis = this.results.networkTest.analysis;
            if (networkAnalysis.weaknesses && networkAnalysis.weaknesses.length > 0) {
                weaknesses.push(...networkAnalysis.weaknesses);
            }
        }

        return [...new Set(weaknesses)];
    }

    generateComprehensiveRecommendations() {
        const recommendations = {
            immediate: [],
            shortTerm: [],
            longTerm: [],
            monitoring: []
        };

        // 从各个测试结果收集建议
        if (this.results.systemPerformance && !this.results.systemPerformance.error) {
            const sysRecommendations = this.results.systemPerformance.recommendations;
            recommendations.immediate.push(...sysRecommendations.immediate);
            recommendations.shortTerm.push(...sysRecommendations.shortTerm);
        }

        if (this.results.stressTest && !this.results.stressTest.error) {
            const stressRecommendations = this.results.stressTest.recommendations;
            recommendations.immediate.push(...stressRecommendations);
        }

        if (this.results.networkTest && !this.results.networkTest.error) {
            const networkRecommendations = this.results.networkTest.recommendations;
            recommendations.immediate.push(...networkRecommendations);
        }

        // 通用建议
        recommendations.monitoring.push(
            '部署实时性能监控仪表板',
            '设置关键性能指标告警',
            '建立定期性能基准测试',
            '实施APM工具监控'
        );

        recommendations.longTerm.push(
            '考虑微服务架构重构',
            '实施容器化和编排',
            '建立多地域部署架构',
            '制定容量规划策略'
        );

        // 去重
        Object.keys(recommendations).forEach(key => {
            recommendations[key] = [...new Set(recommendations[key])];
        });

        return recommendations;
    }

    async generateFinalReport() {
        console.log('📋 6. 生成最终报告');
        console.log('-'.repeat(50));
        
        const reportData = {
            metadata: {
                timestamp: this.config.timestamp,
                testDate: new Date().toLocaleString('zh-CN'),
                targetUrl: this.config.baseURL,
                testSuite: 'X402支付系统综合性能基准测试套件 v2.0'
            },
            summary: {
                overallScore: this.results.overallAnalysis.scores.overall,
                performanceGrade: this.results.overallAnalysis.performanceGrade,
                criticalIssuesCount: this.results.overallAnalysis.criticalIssues.length,
                testStatus: 'completed'
            },
            detailedResults: this.results,
            executiveSummary: this.generateExecutiveSummary(),
            recommendations: this.results.overallAnalysis.recommendations,
            appendices: {
                testMethodology: this.generateTestMethodology(),
                performanceBenchmarks: this.generatePerformanceBenchmarks()
            }
        };

        // 保存JSON格式详细报告
        const jsonPath = path.join(this.config.outputDir, `master-performance-report-${this.config.timestamp}.json`);
        fs.writeFileSync(jsonPath, JSON.stringify(reportData, null, 2));

        // 生成Markdown格式报告
        const markdownReport = this.generateMarkdownReport(reportData);
        const mdPath = path.join(this.config.outputDir, `master-performance-report-${this.config.timestamp}.md`);
        fs.writeFileSync(mdPath, markdownReport);

        // 生成HTML格式报告
        const htmlReport = this.generateHTMLReport(reportData);
        const htmlPath = path.join(this.config.outputDir, `master-performance-report-${this.config.timestamp}.html`);
        fs.writeFileSync(htmlPath, htmlReport);

        console.log('📊 报告生成完成:');
        console.log(`   JSON报告: ${jsonPath}`);
        console.log(`   Markdown报告: ${mdPath}`);
        console.log(`   HTML报告: ${htmlPath}`);
        console.log(`   总体评分: ${reportData.summary.overallScore}/100 (${reportData.summary.performanceGrade}级)`);
        console.log(`   关键问题: ${reportData.summary.criticalIssuesCount}个\n`);
    }

    generateExecutiveSummary() {
        const analysis = this.results.overallAnalysis;
        
        return {
            overallAssessment: `X402支付系统在综合性能基准测试中获得了${analysis.scores.overall}/100分（${analysis.performanceGrade}级）的成绩。`,
            keyFindings: {
                strengths: analysis.strengths,
                weaknesses: analysis.weaknesses,
                criticalIssues: analysis.criticalIssues
            },
            immediateActions: analysis.recommendations.immediate.slice(0, 3),
            expectedImprovements: this.generateExpectedImprovements()
        };
    }

    generateExpectedImprovements() {
        const currentScore = parseFloat(this.results.overallAnalysis.scores.overall);
        const targetScore = Math.min(95, currentScore + 20);
        
        return {
            targetScore: targetScore,
            improvements: [
                'API成功率提升至>95%',
                '响应时间优化至<500ms',
                '并发处理能力提升50%',
                '网络延迟降低30%'
            ],
            timeline: {
                immediate: '24小时内',
                shortTerm: '1-2周内',
                longTerm: '1-3个月内'
            }
        };
    }

    generateTestMethodology() {
        return {
            testCategories: [
                '系统整体性能基准测试',
                '高并发压力测试',
                '峰值流量测试',
                '网络性能测试'
            ],
            testParameters: {
                duration: '5-10分钟',
                concurrency: '10-300并发',
                metrics: ['响应时间', '吞吐量', '成功率', '资源使用率']
            },
            tools: [
                'X402综合性能基准测试套件',
                '自定义压力测试工具',
                '网络性能分析工具'
            ]
        };
    }

    generatePerformanceBenchmarks() {
        return {
            current: {
                overallScore: this.results.overallAnalysis.scores.overall,
                systemScore: this.results.overallAnalysis.scores.system,
                stressScore: this.results.overallAnalysis.scores.stress,
                networkScore: this.results.overallAnalysis.scores.network
            },
            targets: {
                overallScore: '>85',
                systemScore: '>90',
                stressScore: '>85',
                networkScore: '>80'
            },
            industryStandards: {
                responseTime: '<500ms',
                throughput: '>100 req/sec',
                availability: '>99.9%',
                errorRate: '<0.1%'
            }
        };
    }

    generateMarkdownReport(data) {
        return `# X402支付系统综合性能基准测试报告

## 📋 执行概要

**测试日期**: ${data.metadata.testDate}  
**测试环境**: ${data.metadata.targetUrl}  
**测试工具**: ${data.metadata.testSuite}  
**测试类型**: 综合性能基准测试  

## 🎯 测试结果总览

### 总体评分: **${data.summary.overallScore}/100** (${data.summary.performanceGrade}级)

| 测试类别 | 评分 | 状态 |
|---------|------|------|
| 系统整体性能 | ${data.detailedResults.overallAnalysis.scores.system}/100 | ${data.detailedResults.overallAnalysis.scores.system >= 80 ? '✅' : '⚠️'} |
| 高并发压力测试 | ${data.detailedResults.overallAnalysis.scores.stress}/100 | ${data.detailedResults.overallAnalysis.scores.stress >= 80 ? '✅' : '⚠️'} |
| 网络性能测试 | ${data.detailedResults.overallAnalysis.scores.network}/100 | ${data.detailedResults.overallAnalysis.scores.network >= 80 ? '✅' : '⚠️'} |

### 关键发现
- **优势**: ${data.executiveSummary.keyFindings.strengths.length > 0 ? data.executiveSummary.keyFindings.strengths.join(', ') : '需要进一步优化'}
- **弱点**: ${data.executiveSummary.keyFindings.weaknesses.length > 0 ? data.executiveSummary.keyFindings.weaknesses.join(', ') : '基础性能良好'}
- **关键问题**: ${data.summary.criticalIssuesCount}个

---

## 📊 详细测试结果

### 1. 系统整体性能基准测试
${data.detailedResults.systemPerformance && !data.detailedResults.systemPerformance.error ? 
    `- 总体评分: ${data.detailedResults.systemPerformance.summary.overallScore}/100
- 性能等级: ${data.detailedResults.systemPerformance.summary.performanceGrade}
- 测试项目: ${Object.keys(data.detailedResults.systemPerformance.results).length}项` :
    `- 测试失败: ${data.detailedResults.systemPerformance.error}`}

### 2. 高并发压力测试
${data.detailedResults.stressTest && !data.detailedResults.stressTest.error ?
    `- 最大稳定负载: ${data.detailedResults.stressTest.results.maxAchieved} 并发
- 临界点: ${data.detailedResults.stressTest.results.breakingPoint || '未达到'}
- 测试阶段: ${data.detailedResults.stressTest.results.stages.length}个` :
    `- 测试失败: ${data.detailedResults.stressTest.error}`}

### 3. 峰值流量测试
${data.detailedResults.spikeTest && !data.detailedResults.spikeTest.error ?
    `- 正常阶段成功率: ${data.detailedResults.spikeTest.normal.successRate}%
- 峰值阶段成功率: ${data.detailedResults.spikeTest.spike.successRate}%
- 性能下降: ${data.detailedResults.spikeTest.analysis.performanceDrop}%
- 恢复能力: ${data.detailedResults.spikeTest.analysis.canRecover ? '良好' : '需要改进'}` :
    `- 测试失败: ${data.detailedResults.spikeTest.error}`}

### 4. 网络性能测试
${data.detailedResults.networkTest && !data.detailedResults.networkTest.error ?
    `- 网络质量: ${data.detailedResults.networkTest.analysis.quality}
- 总体评分: ${data.detailedResults.networkTest.analysis.overallScore}/100
- 优势: ${data.detailedResults.networkTest.analysis.strengths.join(', ')}` :
    `- 测试失败: ${data.detailedResults.networkTest.error}`}

---

## 💡 性能优化建议

### 立即行动项 (24小时内)
${data.recommendations.immediate.slice(0, 5).map(rec => `- ${rec}`).join('\n')}

### 短期优化项 (1-2周)
${data.recommendations.shortTerm.slice(0, 5).map(rec => `- ${rec}`).join('\n')}

### 长期规划项 (1-3个月)
${data.recommendations.longTerm.slice(0, 5).map(rec => `- ${rec}`).join('\n')}

### 监控改进项
${data.recommendations.monitoring.slice(0, 5).map(rec => `- ${rec}`).join('\n')}

---

## 📈 预期改善目标

- **总体评分**: 从${data.summary.overallScore}提升至${data.executiveSummary.expectedImprovements.targetScore}
- **API成功率**: 提升至>95%
- **响应时间**: 优化至<500ms
- **并发处理**: 提升50%
- **网络延迟**: 降低30%

### 实施时间线
- **立即行动**: ${data.executiveSummary.expectedImprovements.timeline.immediate}
- **短期目标**: ${data.executiveSummary.expectedImprovements.timeline.shortTerm}
- **长期规划**: ${data.executiveSummary.expectedImprovements.timeline.longTerm}

---

## 🎯 结论

${data.executiveSummary.overallAssessment}

### 下一步行动计划
1. **立即处理**: ${data.executiveSummary.immediateActions[0] || '监控当前性能状态'}
2. **短期优化**: ${data.recommendations.shortTerm[0] || '持续监控系统性能'}
3. **长期规划**: ${data.recommendations.longTerm[0] || '架构优化升级'}

---

**报告生成时间**: ${data.metadata.testDate}  
**报告版本**: v2.0  
**下次测试建议**: 优化实施后1周内进行复测

---
*本报告由X402支付系统综合性能基准测试套件自动生成*`;
    }

    generateHTMLReport(data) {
        return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>X402支付系统综合性能基准测试报告</title>
    <style>
        body { font-family: 'Microsoft YaHei', Arial, sans-serif; margin: 0; padding: 20px; background: #f5f5f5; }
        .container { max-width: 1200px; margin: 0 auto; background: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .header { text-align: center; border-bottom: 2px solid #007bff; padding-bottom: 20px; margin-bottom: 30px; }
        .score { font-size: 3em; font-weight: bold; color: #007bff; margin: 10px 0; }
        .grade { font-size: 2em; color: #28a745; font-weight: bold; }
        .section { margin: 30px 0; }
        .section h2 { color: #007bff; border-left: 4px solid #007bff; padding-left: 15px; }
        .metric { display: inline-block; margin: 10px; padding: 15px; background: #f8f9fa; border-radius: 5px; min-width: 150px; text-align: center; }
        .metric-value { font-size: 1.5em; font-weight: bold; color: #007bff; }
        .metric-label { color: #6c757d; font-size: 0.9em; }
        .status-good { color: #28a745; }
        .status-warning { color: #ffc107; }
        .status-error { color: #dc3545; }
        .recommendations { background: #e7f3ff; padding: 20px; border-radius: 5px; border-left: 4px solid #007bff; }
        .recommendations h3 { color: #007bff; margin-top: 0; }
        .footer { text-align: center; margin-top: 40px; padding-top: 20px; border-top: 1px solid #dee2e6; color: #6c757d; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>X402支付系统综合性能基准测试报告</h1>
            <p>测试日期: ${data.metadata.testDate}</p>
            <div class="score">${data.summary.overallScore}</div>
            <div class="grade">${data.summary.performanceGrade}级</div>
        </div>

        <div class="section">
            <h2>📊 测试结果总览</h2>
            <div class="metric">
                <div class="metric-value ${parseFloat(data.detailedResults.overallAnalysis.scores.system) >= 80 ? 'status-good' : 'status-warning'}">${data.detailedResults.overallAnalysis.scores.system}</div>
                <div class="metric-label">系统性能</div>
            </div>
            <div class="metric">
                <div class="metric-value ${parseFloat(data.detailedResults.overallAnalysis.scores.stress) >= 80 ? 'status-good' : 'status-warning'}">${data.detailedResults.overallAnalysis.scores.stress}</div>
                <div class="metric-label">压力测试</div>
            </div>
            <div class="metric">
                <div class="metric-value ${parseFloat(data.detailedResults.overallAnalysis.scores.network) >= 80 ? 'status-good' : 'status-warning'}">${data.detailedResults.overallAnalysis.scores.network}</div>
                <div class="metric-label">网络性能</div>
            </div>
            <div class="metric">
                <div class="metric-value">${data.summary.criticalIssuesCount}</div>
                <div class="metric-label">关键问题</div>
            </div>
        </div>

        <div class="section">
            <h2>💡 性能优化建议</h2>
            <div class="recommendations">
                <h3>立即行动项</h3>
                <ul>
                    ${data.recommendations.immediate.slice(0, 3).map(rec => `<li>${rec}</li>`).join('')}
                </ul>
                
                <h3>短期优化项</h3>
                <ul>
                    ${data.recommendations.shortTerm.slice(0, 3).map(rec => `<li>${rec}</li>`).join('')}
                </ul>
            </div>
        </div>

        <div class="section">
            <h2>📈 预期改善目标</h2>
            <p><strong>目标评分:</strong> ${data.executiveSummary.expectedImprovements.targetScore}/100</p>
            <p><strong>预期改善:</strong></p>
            <ul>
                ${data.executiveSummary.expectedImprovements.improvements.map(imp => `<li>${imp}</li>`).join('')}
            </ul>
        </div>

        <div class="footer">
            <p>报告生成时间: ${data.metadata.testDate}</p>
            <p>测试工具: ${data.metadata.testSuite}</p>
        </div>
    </div>
</body>
</html>`;
    }
}

// 主执行函数
async function main() {
    const benchmark = new MasterPerformanceBenchmark();
    
    try {
        await benchmark.runCompleteBenchmark();
    } catch (error) {
        console.error('❌ 综合性能基准测试失败:', error.message);
        process.exit(1);
    }
}

// 如果直接运行此文件
if (require.main === module) {
    main();
}

module.exports = { MasterPerformanceBenchmark };