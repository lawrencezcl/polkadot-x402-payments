#!/usr/bin/env node

/**
 * X402 Payment System - 前端性能测试脚本
 * Frontend Performance Testing Script
 */

const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')

class PerformanceTester {
  constructor() {
    this.projectRoot = process.cwd()
    this.distPath = path.join(this.projectRoot, 'dist')
    this.reportPath = path.join(this.projectRoot, 'scripts', 'performance-test-report.json')
  }

  /**
   * 执行性能测试
   */
  async test() {
    console.log('🧪 开始前端性能测试...')
    
    try {
      // 1. 构建项目
      await this.buildProject()
      
      // 2. 测试加载性能
      await this.testLoadPerformance()
      
      // 3. 测试资源大小
      await this.testResourceSizes()
      
      // 4. 测试缓存策略
      await this.testCacheStrategy()
      
      // 5. 生成测试报告
      await this.generateTestReport()
      
      console.log('✅ 性能测试完成！')
    } catch (error) {
      console.error('❌ 性能测试失败:', error.message)
      process.exit(1)
    }
  }

  /**
   * 构建项目
   */
  async buildProject() {
    console.log('🔨 构建项目...')
    
    try {
      execSync('npm run build:prod', {
        cwd: this.projectRoot,
        stdio: 'pipe'
      })
      console.log('  ✅ 构建成功')
    } catch (error) {
      throw new Error('构建失败: ' + error.message)
    }
  }

  /**
   * 测试加载性能
   */
  async testLoadPerformance() {
    console.log('⚡ 测试加载性能...')
    
    if (!fs.existsSync(this.distPath)) {
      throw new Error('构建目录不存在')
    }
    
    const report = {
      timestamp: new Date().toISOString(),
      loadTests: []
    }
    
    // 测试HTML文件大小
    const htmlFiles = this.getFilesByExtension(this.distPath, '.html')
    if (htmlFiles.length > 0) {
      const htmlSize = fs.statSync(htmlFiles[0]).size
      report.loadTests.push({
        type: 'html',
        file: path.basename(htmlFiles[0]),
        size: htmlSize,
        sizeKB: Math.round(htmlSize / 1024 * 100) / 100,
        status: htmlSize < 50 * 1024 ? 'good' : 'warning' // < 50KB
      })
    }
    
    // 测试关键资源
    const criticalResources = [
      { pattern: /index.*\.js$/, name: 'main-js', maxSize: 300 * 1024 },
      { pattern: /index.*\.css$/, name: 'main-css', maxSize: 100 * 1024 }
    ]
    
    for (const resource of criticalResources) {
      const files = this.getFilesByPattern(this.distPath, resource.pattern)
      if (files.length > 0) {
        const size = fs.statSync(files[0]).size
        report.loadTests.push({
          type: resource.name,
          file: path.basename(files[0]),
          size: size,
          sizeKB: Math.round(size / 1024 * 100) / 100,
          status: size < resource.maxSize ? 'good' : 'warning'
        })
      }
    }
    
    this.report = report
  }

  /**
   * 测试资源大小
   */
  async testResourceSizes() {
    console.log('📦 测试资源大小...')
    
    if (!fs.existsSync(this.distPath)) {
      return
    }
    
    const assetsPath = path.join(this.distPath, 'assets')
    if (!fs.existsSync(assetsPath)) {
      return
    }
    
    const files = fs.readdirSync(assetsPath)
    const resourceAnalysis = {
      totalFiles: files.length,
      totalSize: 0,
      files: [],
      categories: {
        javascript: { count: 0, size: 0 },
        css: { count: 0, size: 0 },
        images: { count: 0, size: 0 },
        fonts: { count: 0, size: 0 },
        other: { count: 0, size: 0 }
      }
    }
    
    files.forEach(file => {
      const filePath = path.join(assetsPath, file)
      const stats = fs.statSync(filePath)
      const category = this.getFileCategory(file)
      
      resourceAnalysis.files.push({
        name: file,
        size: stats.size,
        sizeKB: Math.round(stats.size / 1024 * 100) / 100,
        category: category
      })
      
      resourceAnalysis.totalSize += stats.size
      resourceAnalysis.categories[category].count++
      resourceAnalysis.categories[category].size += stats.size
    })
    
    resourceAnalysis.totalSizeKB = Math.round(resourceAnalysis.totalSize / 1024 * 100) / 100
    
    // 计算各分类大小
    Object.keys(resourceAnalysis.categories).forEach(category => {
      const cat = resourceAnalysis.categories[category]
      cat.sizeKB = Math.round(cat.size / 1024 * 100) / 100
    })
    
    this.report.resourceAnalysis = resourceAnalysis
  }

  /**
   * 测试缓存策略
   */
  async testCacheStrategy() {
    console.log('💾 测试缓存策略...')
    
    const cacheTests = {
      timestamp: new Date().toISOString(),
      tests: []
    }
    
    // 测试Service Worker
    const swPath = path.join(this.projectRoot, 'public', 'sw.js')
    if (fs.existsSync(swPath)) {
      const swContent = fs.readFileSync(swPath, 'utf8')
      cacheTests.tests.push({
        type: 'service-worker',
        status: swContent.includes('CACHE_NAME') ? 'good' : 'warning',
        message: 'Service Worker配置检查'
      })
    }
    
    // 测试Nginx配置
    const nginxPath = path.join(this.projectRoot, 'nginx.prod.conf')
    if (fs.existsSync(nginxPath)) {
      const nginxContent = fs.readFileSync(nginxPath, 'utf8')
      const hasGzip = nginxContent.includes('gzip on')
      const hasCache = nginxContent.includes('expires')
      const hasCompression = nginxContent.includes('brotli')
      
      cacheTests.tests.push({
        type: 'nginx-gzip',
        status: hasGzip ? 'good' : 'warning',
        message: 'Gzip压缩配置'
      })
      
      cacheTests.tests.push({
        type: 'nginx-cache',
        status: hasCache ? 'good' : 'warning',
        message: '缓存策略配置'
      })
      
      cacheTests.tests.push({
        type: 'nginx-brotli',
        status: hasCompression ? 'good' : 'info',
        message: 'Brotli压缩配置'
      })
    }
    
    this.report.cacheTests = cacheTests
  }

  /**
   * 生成测试报告
   */
  async generateTestReport() {
    console.log('📋 生成测试报告...')
    
    // 计算总体评分
    const score = this.calculatePerformanceScore(this.report)
    this.report.overallScore = score
    
    // 生成建议
    this.report.recommendations = this.generateRecommendations(this.report)
    
    // 保存报告
    fs.writeFileSync(this.reportPath, JSON.stringify(this.report, null, 2))
    
    console.log(`  📄 报告已保存: ${this.reportPath}`)
    console.log(`  📊 性能评分: ${score}/100`)
  }

  /**
   * 计算性能评分
   */
  calculatePerformanceScore(report) {
    let score = 100
    
    // 扣分项
    if (report.resourceAnalysis) {
      // 总大小扣分
      if (report.resourceAnalysis.totalSizeKB > 2000) {
        score -= 20
      } else if (report.resourceAnalysis.totalSizeKB > 1500) {
        score -= 10
      }
      
      // 大文件扣分
      const largeFiles = report.resourceAnalysis.files.filter(f => f.sizeKB > 500)
      score -= Math.min(largeFiles.length * 5, 20)
    }
    
    // 缓存策略扣分
    if (report.cacheTests) {
      const failedTests = report.cacheTests.tests.filter(t => t.status === 'warning')
      score -= failedTests.length * 10
    }
    
    return Math.max(score, 0)
  }

  /**
   * 生成优化建议
   */
  generateRecommendations(report) {
    const recommendations = []
    
    if (report.resourceAnalysis) {
      // 总大小建议
      if (report.resourceAnalysis.totalSizeKB > 2000) {
        recommendations.push({
          type: 'bundle-size',
          level: 'high',
          message: '总包大小超过2MB，建议进一步优化',
          current: `${report.resourceAnalysis.totalSizeKB} KB`,
          target: '< 2000 KB'
        })
      }
      
      // 大文件建议
      const largeFiles = report.resourceAnalysis.files.filter(f => f.sizeKB > 500)
      if (largeFiles.length > 0) {
        recommendations.push({
          type: 'large-files',
          level: 'medium',
          message: `发现 ${largeFiles.length} 个大文件，建议优化`,
          files: largeFiles.map(f => ({ name: f.name, size: f.sizeKB }))
        })
      }
      
      // JS大小建议
      const jsSize = report.resourceAnalysis.categories.javascript.sizeKB
      if (jsSize > 1000) {
        recommendations.push({
          type: 'javascript-size',
          level: 'medium',
          message: 'JavaScript文件过大，建议优化代码分割',
          current: `${jsSize} KB`,
          target: '< 1000 KB'
        })
      }
    }
    
    // 缓存策略建议
    if (report.cacheTests) {
      const missingFeatures = report.cacheTests.tests.filter(t => t.status === 'warning')
      missingFeatures.forEach(test => {
        recommendations.push({
          type: 'cache-strategy',
          level: 'low',
          message: `建议配置${test.message}`,
          feature: test.type
        })
      })
    }
    
    return recommendations
  }

  /**
   * 获取指定扩展名的文件
   */
  getFilesByExtension(dir, extension) {
    const files = []
    
    if (!fs.existsSync(dir)) {
      return files
    }
    
    const items = fs.readdirSync(dir)
    
    items.forEach(item => {
      const itemPath = path.join(dir, item)
      const stats = fs.statSync(itemPath)
      
      if (stats.isDirectory()) {
        files.push(...this.getFilesByExtension(itemPath, extension))
      } else if (item.endsWith(extension)) {
        files.push(itemPath)
      }
    })
    
    return files
  }

  /**
   * 获取匹配模式的文件
   */
  getFilesByPattern(dir, pattern) {
    const files = []
    
    if (!fs.existsSync(dir)) {
      return files
    }
    
    const items = fs.readdirSync(dir)
    
    items.forEach(item => {
      const itemPath = path.join(dir, item)
      const stats = fs.statSync(itemPath)
      
      if (stats.isDirectory()) {
        files.push(...this.getFilesByPattern(itemPath, pattern))
      } else if (pattern.test(item)) {
        files.push(itemPath)
      }
    })
    
    return files
  }

  /**
   * 获取文件分类
   */
  getFileCategory(filename) {
    if (filename.endsWith('.js')) return 'javascript'
    if (filename.endsWith('.css')) return 'css'
    if (filename.match(/\.(png|jpg|jpeg|gif|webp|ico|svg)$/)) return 'images'
    if (filename.match(/\.(woff|woff2|ttf|eot)$/)) return 'fonts'
    return 'other'
  }
}

// 执行测试
if (require.main === module) {
  const tester = new PerformanceTester()
  tester.test().catch(console.error)
}

module.exports = PerformanceTester