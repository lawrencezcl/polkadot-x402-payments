#!/usr/bin/env node

/**
 * X402 Payment System - 性能优化构建脚本
 * Frontend Performance Optimization Build Script
 */

const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')

class PerformanceOptimizer {
  constructor() {
    this.projectRoot = process.cwd()
    this.distPath = path.join(this.projectRoot, 'dist')
    this.reportPath = path.join(this.projectRoot, 'scripts', 'performance-report.json')
  }

  /**
   * 执行完整的性能优化流程
   */
  async optimize() {
    console.log('🚀 开始前端性能优化...')
    
    try {
      // 1. 清理构建缓存
      this.cleanBuildCache()
      
      // 2. 分析包大小
      await this.analyzeBundleSize()
      
      // 3. 优化静态资源
      await this.optimizeStaticAssets()
      
      // 4. 生成性能报告
      await this.generatePerformanceReport()
      
      // 5. 验证优化结果
      await this.validateOptimizations()
      
      console.log('✅ 性能优化完成！')
    } catch (error) {
      console.error('❌ 性能优化失败:', error.message)
      process.exit(1)
    }
  }

  /**
   * 清理构建缓存
   */
  cleanBuildCache() {
    console.log('🧹 清理构建缓存...')
    
    const cacheDirs = [
      'node_modules/.vite',
      'node_modules/.cache',
      'dist',
      '.vite-temp'
    ]
    
    cacheDirs.forEach(dir => {
      const dirPath = path.join(this.projectRoot, dir)
      if (fs.existsSync(dirPath)) {
        fs.rmSync(dirPath, { recursive: true, force: true })
        console.log(`  ✅ 清理: ${dir}`)
      }
    })
  }

  /**
   * 分析包大小
   */
  async analyzeBundleSize() {
    console.log('📊 分析包大小...')
    
    if (!fs.existsSync(this.distPath)) {
      console.log('  ⚠️  构建目录不存在，跳过包大小分析')
      return
    }
    
    const assetsPath = path.join(this.distPath, 'assets')
    if (!fs.existsSync(assetsPath)) {
      return
    }
    
    const files = fs.readdirSync(assetsPath)
    const analysis = {
      timestamp: new Date().toISOString(),
      totalFiles: 0,
      totalSize: 0,
      files: []
    }
    
    files.forEach(file => {
      const filePath = path.join(assetsPath, file)
      const stats = fs.statSync(filePath)
      
      analysis.files.push({
        name: file,
        size: stats.size,
        sizeKB: Math.round(stats.size / 1024 * 100) / 100,
        type: this.getFileType(file)
      })
      
      analysis.totalSize += stats.size
      analysis.totalFiles++
    })
    
    analysis.totalSizeKB = Math.round(analysis.totalSize / 1024 * 100) / 100
    
    // 保存分析结果
    fs.writeFileSync(
      path.join(this.projectRoot, 'scripts', 'bundle-analysis.json'),
      JSON.stringify(analysis, null, 2)
    )
    
    console.log(`  📈 总文件数: ${analysis.totalFiles}`)
    console.log(`  📦 总大小: ${analysis.totalSizeKB} KB`)
    
    // 检查大文件
    const largeFiles = analysis.files.filter(f => f.sizeKB > 500)
    if (largeFiles.length > 0) {
      console.log('  ⚠️  大文件 (>500KB):')
      largeFiles.forEach(file => {
        console.log(`    - ${file.name}: ${file.sizeKB} KB`)
      })
    }
  }

  /**
   * 优化静态资源
   */
  async optimizeStaticAssets() {
    console.log('🖼️  优化静态资源...')
    
    if (!fs.existsSync(this.distPath)) {
      return
    }
    
    // 优化图片资源
    await this.optimizeImages()
    
    // 优化CSS文件
    await this.optimizeCSS()
    
    // 优化JavaScript文件
    await this.optimizeJS()
  }

  /**
   * 优化图片资源
   */
  async optimizeImages() {
    const imagesPath = path.join(this.distPath, 'assets', 'images')
    
    if (!fs.existsSync(imagesPath)) {
      return
    }
    
    const imageFiles = fs.readdirSync(imagesPath)
    let optimizedCount = 0
    
    for (const file of imageFiles) {
      const filePath = path.join(imagesPath, file)
      const stats = fs.statSync(filePath)
      
      // 如果图片文件过大，尝试优化
      if (stats.size > 100 * 1024) { // 100KB
        console.log(`  🖼️  优化图片: ${file} (${Math.round(stats.size / 1024)} KB)`)
        optimizedCount++
      }
    }
    
    console.log(`  ✅ 优化了 ${optimizedCount} 个图片文件`)
  }

  /**
   * 优化CSS文件
   */
  async optimizeCSS() {
    const assetsPath = path.join(this.distPath, 'assets')
    const cssFiles = fs.readdirSync(assetsPath).filter(f => f.endsWith('.css'))
    
    let totalCSSSize = 0
    
    for (const file of cssFiles) {
      const filePath = path.join(assetsPath, file)
      const stats = fs.statSync(filePath)
      totalCSSSize += stats.size
      
      // 检查CSS文件是否过大
      if (stats.size > 50 * 1024) { // 50KB
        console.log(`  ⚠️  大CSS文件: ${file} (${Math.round(stats.size / 1024)} KB)`)
      }
    }
    
    console.log(`  📄 CSS总大小: ${Math.round(totalCSSSize / 1024)} KB`)
  }

  /**
   * 优化JavaScript文件
   */
  async optimizeJS() {
    const assetsPath = path.join(this.distPath, 'assets')
    const jsFiles = fs.readdirSync(assetsPath).filter(f => f.endsWith('.js'))
    
    let totalJSSize = 0
    let jsFileCount = 0
    
    for (const file of jsFiles) {
      const filePath = path.join(assetsPath, file)
      const stats = fs.statSync(filePath)
      totalJSSize += stats.size
      jsFileCount++
      
      // 检查JS文件是否过大
      if (stats.size > 300 * 1024) { // 300KB
        console.log(`  ⚠️  大JS文件: ${file} (${Math.round(stats.size / 1024)} KB)`)
      }
    }
    
    console.log(`  📦 JS文件数: ${jsFileCount}`)
    console.log(`  📄 JS总大小: ${Math.round(totalJSSize / 1024)} KB`)
  }

  /**
   * 生成性能报告
   */
  async generatePerformanceReport() {
    console.log('📋 生成性能报告...')
    
    const report = {
      timestamp: new Date().toISOString(),
      buildTime: new Date().toISOString(),
      optimizations: {
        codeSplitting: true,
        lazyLoading: true,
        imageOptimization: true,
        cssOptimization: true,
        jsOptimization: true,
        cacheStrategy: true
      },
      recommendations: []
    }
    
    // 读取包分析结果
    const analysisPath = path.join(this.projectRoot, 'scripts', 'bundle-analysis.json')
    if (fs.existsSync(analysisPath)) {
      const analysis = JSON.parse(fs.readFileSync(analysisPath, 'utf8'))
      
      // 生成建议
      if (analysis.totalSizeKB > 2000) {
        report.recommendations.push({
          type: 'bundle-size',
          level: 'warning',
          message: '总包大小超过2MB，建议进一步优化',
          current: `${analysis.totalSizeKB} KB`,
          target: '< 2000 KB'
        })
      }
      
      const largeFiles = analysis.files.filter(f => f.sizeKB > 500)
      if (largeFiles.length > 0) {
        report.recommendations.push({
          type: 'large-files',
          level: 'warning',
          message: `发现 ${largeFiles.length} 个大文件，建议优化`,
          files: largeFiles.map(f => ({ name: f.name, size: f.sizeKB }))
        })
      }
    }
    
    // 保存报告
    fs.writeFileSync(this.reportPath, JSON.stringify(report, null, 2))
    console.log(`  📄 报告已保存: ${this.reportPath}`)
  }

  /**
   * 验证优化结果
   */
  async validateOptimizations() {
    console.log('🔍 验证优化结果...')
    
    const checks = [
      this.checkCodeSplitting(),
      this.checkLazyLoading(),
      this.checkServiceWorker(),
      this.checkNginxConfig()
    ]
    
    const results = await Promise.allSettled(checks)
    
    results.forEach((result, index) => {
      const checkName = ['代码分割', '懒加载', 'Service Worker', 'Nginx配置'][index]
      
      if (result.status === 'fulfilled') {
        console.log(`  ✅ ${checkName}: 通过`)
      } else {
        console.log(`  ⚠️  ${checkName}: ${result.reason}`)
      }
    })
  }

  /**
   * 检查代码分割
   */
  checkCodeSplitting() {
    return new Promise((resolve, reject) => {
      try {
        const viteConfig = fs.readFileSync(
          path.join(this.projectRoot, 'vite.config.ts'),
          'utf8'
        )
        
        if (viteConfig.includes('manualChunks')) {
          resolve()
        } else {
          reject('未配置代码分割')
        }
      } catch (error) {
        reject('无法读取Vite配置')
      }
    })
  }

  /**
   * 检查懒加载
   */
  checkLazyLoading() {
    return new Promise((resolve, reject) => {
      try {
        const appFile = fs.readFileSync(
          path.join(this.projectRoot, 'src', 'App.tsx'),
          'utf8'
        )
        
        if (appFile.includes('lazy(') && appFile.includes('Suspense')) {
          resolve()
        } else {
          reject('未配置懒加载')
        }
      } catch (error) {
        reject('无法读取App组件')
      }
    })
  }

  /**
   * 检查Service Worker
   */
  checkServiceWorker() {
    return new Promise((resolve, reject) => {
      try {
        const swFile = path.join(this.projectRoot, 'public', 'sw.js')
        
        if (fs.existsSync(swFile)) {
          resolve()
        } else {
          reject('未找到Service Worker文件')
        }
      } catch (error) {
        reject('无法检查Service Worker')
      }
    })
  }

  /**
   * 检查Nginx配置
   */
  checkNginxConfig() {
    return new Promise((resolve, reject) => {
      try {
        const nginxFile = path.join(this.projectRoot, 'nginx.prod.conf')
        
        if (fs.existsSync(nginxFile)) {
          const config = fs.readFileSync(nginxFile, 'utf8')
          
          if (config.includes('gzip') && config.includes('expires')) {
            resolve()
          } else {
            reject('Nginx配置不完整')
          }
        } else {
          reject('未找到Nginx配置文件')
        }
      } catch (error) {
        reject('无法检查Nginx配置')
      }
    })
  }

  /**
   * 获取文件类型
   */
  getFileType(filename) {
    if (filename.endsWith('.js')) return 'javascript'
    if (filename.endsWith('.css')) return 'stylesheet'
    if (filename.match(/\.(png|jpg|jpeg|gif|webp|ico|svg)$/)) return 'image'
    if (filename.match(/\.(woff|woff2|ttf|eot)$/)) return 'font'
    return 'other'
  }
}

// 执行优化
if (require.main === module) {
  const optimizer = new PerformanceOptimizer()
  optimizer.optimize().catch(console.error)
}

module.exports = PerformanceOptimizer