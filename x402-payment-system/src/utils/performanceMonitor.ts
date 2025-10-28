/**
 * 前端性能监控工具
 * 监控页面加载性能、资源加载和用户体验指标
 */

interface PerformanceMetrics {
  // 页面加载指标
  pageLoadTime: number
  domContentLoaded: number
  timeToFirstByte: number
  firstContentfulPaint: number
  largestContentfulPaint: number
  firstInputDelay: number
  cumulativeLayoutShift: number
  
  // 资源加载指标
  resourceTimings: ResourceTiming[]
  
  // 用户体验指标
  connectionType?: string
  deviceMemory?: number
  effectiveType?: string
}

interface ResourceTiming {
  name: string
  duration: number
  size: number
  type: string
  initiatorType: string
}

/**
 * 性能监控类
 */
class PerformanceMonitor {
  private metrics: PerformanceMetrics
  private observers: PerformanceObserver[] = []

  constructor() {
    this.metrics = {
      pageLoadTime: 0,
      domContentLoaded: 0,
      timeToFirstByte: 0,
      firstContentfulPaint: 0,
      largestContentfulPaint: 0,
      firstInputDelay: 0,
      cumulativeLayoutShift: 0,
      resourceTimings: []
    }
    
    this.init()
  }

  private init() {
    this.measurePageLoad()
    this.measureResourceTiming()
    this.measureCoreWebVitals()
    this.measureConnectionInfo()
  }

  /**
   * 测量页面加载性能
   */
  private measurePageLoad() {
    window.addEventListener('load', () => {
      setTimeout(() => {
        const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
        
        this.metrics.pageLoadTime = navigation.loadEventEnd - navigation.loadEventStart
        this.metrics.domContentLoaded = navigation.domContentLoadedEventEnd - navigation.domContentLoadedEventStart
        this.metrics.timeToFirstByte = navigation.responseStart - navigation.requestStart
        
        this.reportMetrics('pageLoad')
      }, 0)
    })
  }

  /**
   * 测量资源加载性能
   */
  private measureResourceTiming() {
    if ('PerformanceObserver' in window) {
      const observer = new PerformanceObserver((list) => {
        const entries = list.getEntries()
        entries.forEach((entry) => {
          if (entry.entryType === 'resource') {
            const resource = entry as PerformanceResourceTiming
            this.metrics.resourceTimings.push({
              name: resource.name,
              duration: resource.duration,
              size: resource.transferSize || 0,
              type: this.getResourceType(resource.name),
              initiatorType: resource.initiatorType
            })
          }
        })
      })
      
      observer.observe({ entryTypes: ['resource'] })
      this.observers.push(observer)
    }
  }

  /**
   * 测量核心Web指标
   */
  private measureCoreWebVitals() {
    // First Contentful Paint
    if ('PerformanceObserver' in window) {
      const fcpObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries()
        entries.forEach((entry) => {
          if (entry.name === 'first-contentful-paint') {
            this.metrics.firstContentfulPaint = entry.startTime
          }
        })
      })
      
      try {
        fcpObserver.observe({ entryTypes: ['paint'] })
        this.observers.push(fcpObserver)
      } catch (e) {
        console.warn('FCP measurement not supported')
      }
    }

    // Largest Contentful Paint
    if ('PerformanceObserver' in window) {
      const lcpObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries()
        const lastEntry = entries[entries.length - 1]
        this.metrics.largestContentfulPaint = lastEntry.startTime
      })
      
      try {
        lcpObserver.observe({ entryTypes: ['largest-contentful-paint'] })
        this.observers.push(lcpObserver)
      } catch (e) {
        console.warn('LCP measurement not supported')
      }
    }

    // First Input Delay
    if ('PerformanceObserver' in window) {
      const fidObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries()
        entries.forEach((entry: any) => {
          this.metrics.firstInputDelay = entry.processingStart - entry.startTime
        })
      })
      
      try {
        fidObserver.observe({ entryTypes: ['first-input'] })
        this.observers.push(fidObserver)
      } catch (e) {
        console.warn('FID measurement not supported')
      }
    }

    // Cumulative Layout Shift
    if ('PerformanceObserver' in window) {
      const clsObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries()
        let clsValue = 0
        
        entries.forEach((entry: any) => {
          if (!entry.hadRecentInput) {
            clsValue += entry.value
          }
        })
        
        this.metrics.cumulativeLayoutShift = clsValue
      })
      
      try {
        clsObserver.observe({ entryTypes: ['layout-shift'] })
        this.observers.push(clsObserver)
      } catch (e) {
        console.warn('CLS measurement not supported')
      }
    }
  }

  /**
   * 测量网络连接信息
   */
  private measureConnectionInfo() {
    if ('connection' in navigator) {
      const connection = (navigator as any).connection
      this.metrics.connectionType = connection.effectiveType
      this.metrics.deviceMemory = connection.deviceMemory
      this.metrics.effectiveType = connection.effectiveType
    }
  }

  /**
   * 获取资源类型
   */
  private getResourceType(url: string): string {
    const extension = url.split('.').pop()?.toLowerCase()
    
    const typeMap: { [key: string]: string } = {
      'js': 'JavaScript',
      'css': 'CSS',
      'png': 'Image',
      'jpg': 'Image',
      'jpeg': 'Image',
      'gif': 'Image',
      'svg': 'Image',
      'webp': 'Image',
      'woff': 'Font',
      'woff2': 'Font',
      'ttf': 'Font',
      'eot': 'Font',
      'mp4': 'Video',
      'webm': 'Video',
      'mp3': 'Audio',
      'wav': 'Audio',
      'json': 'JSON',
      'html': 'HTML',
      'xml': 'XML'
    }
    
    return typeMap[extension || ''] || 'Other'
  }

  /**
   * 报告性能指标
   */
  private reportMetrics(type: string) {
    const report = {
      type,
      timestamp: Date.now(),
      metrics: this.metrics,
      url: window.location.href,
      userAgent: navigator.userAgent
    }
    
    // 发送到分析服务
    this.sendToAnalytics(report)
    
    // 控制台输出
    if (import.meta.env.DEV) {
      console.group('🚀 性能监控报告')
      console.log('页面加载时间:', this.metrics.pageLoadTime.toFixed(2), 'ms')
      console.log('DOM内容加载时间:', this.metrics.domContentLoaded.toFixed(2), 'ms')
      console.log('首字节时间:', this.metrics.timeToFirstByte.toFixed(2), 'ms')
      console.log('首次内容绘制:', this.metrics.firstContentfulPaint.toFixed(2), 'ms')
      console.log('最大内容绘制:', this.metrics.largestContentfulPaint.toFixed(2), 'ms')
      console.log('首次输入延迟:', this.metrics.firstInputDelay.toFixed(2), 'ms')
      console.log('累积布局偏移:', this.metrics.cumulativeLayoutShift.toFixed(3))
      console.log('资源数量:', this.metrics.resourceTimings.length)
      console.groupEnd()
    }
  }

  /**
   * 发送到分析服务
   */
  private sendToAnalytics(report: any) {
    // 这里可以发送到Google Analytics、自己的分析服务等
    if (typeof (window as any).gtag !== 'undefined') {
      (window as any).gtag('event', 'timing_complete', {
        name: 'page_load',
        value: Math.round(this.metrics.pageLoadTime)
      })
    }
    
    // 发送到自定义分析服务
    if (import.meta.env.PROD) {
      fetch('/api/analytics/performance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(report)
      }).catch(() => {
        // 静默失败
      })
    }
  }

  /**
   * 获取当前指标
   */
  getMetrics(): PerformanceMetrics {
    return { ...this.metrics }
  }

  /**
   * 生成性能报告
   */
  generateReport(): string {
    const metrics = this.metrics
    const score = this.calculatePerformanceScore(metrics)
    
    return `
性能监控报告
===============

页面加载性能:
- 页面加载时间: ${metrics.pageLoadTime.toFixed(2)}ms
- DOM内容加载: ${metrics.domContentLoaded.toFixed(2)}ms
- 首字节时间: ${metrics.timeToFirstByte.toFixed(2)}ms

核心Web指标:
- 首次内容绘制: ${metrics.firstContentfulPaint.toFixed(2)}ms
- 最大内容绘制: ${metrics.largestContentfulPaint.toFixed(2)}ms
- 首次输入延迟: ${metrics.firstInputDelay.toFixed(2)}ms
- 累积布局偏移: ${metrics.cumulativeLayoutShift.toFixed(3)}

资源统计:
- 资源总数: ${metrics.resourceTimings.length}
- 总大小: ${this.formatBytes(this.getTotalResourceSize())}

网络信息:
- 连接类型: ${metrics.connectionType || 'Unknown'}
- 设备内存: ${metrics.deviceMemory || 'Unknown'}GB
- 有效类型: ${metrics.effectiveType || 'Unknown'}

性能评分: ${score}/100
`
  }

  /**
   * 计算性能评分
   */
  private calculatePerformanceScore(metrics: PerformanceMetrics): number {
    let score = 100
    
    // 页面加载时间 (30分)
    if (metrics.pageLoadTime > 3000) score -= 15
    else if (metrics.pageLoadTime > 2000) score -= 10
    else if (metrics.pageLoadTime > 1000) score -= 5
    
    // LCP (25分)
    if (metrics.largestContentfulPaint > 2500) score -= 15
    else if (metrics.largestContentfulPaint > 2000) score -= 10
    else if (metrics.largestContentfulPaint > 1200) score -= 5
    
    // FID (25分)
    if (metrics.firstInputDelay > 100) score -= 15
    else if (metrics.firstInputDelay > 50) score -= 10
    else if (metrics.firstInputDelay > 10) score -= 5
    
    // CLS (20分)
    if (metrics.cumulativeLayoutShift > 0.25) score -= 15
    else if (metrics.cumulativeLayoutShift > 0.1) score -= 10
    else if (metrics.cumulativeLayoutShift > 0.05) score -= 5
    
    return Math.max(0, Math.round(score))
  }

  /**
   * 格式化字节数
   */
  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 Bytes'
    
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  /**
   * 获取总资源大小
   */
  private getTotalResourceSize(): number {
    return this.metrics.resourceTimings.reduce((total, resource) => total + resource.size, 0)
  }

  /**
   * 清理资源
   */
  destroy() {
    this.observers.forEach(observer => observer.disconnect())
    this.observers = []
  }
}

// 创建全局实例
export const performanceMonitor = new PerformanceMonitor()

// 导出工具函数
export function measureFunction<T>(fn: () => T, name: string): T {
  const start = performance.now()
  const result = fn()
  const end = performance.now()
  
  console.log(`⏱️ ${name} 执行时间: ${(end - start).toFixed(2)}ms`)
  return result
}

export async function measureAsyncFunction<T>(fn: () => Promise<T>, name: string): Promise<T> {
  const start = performance.now()
  const result = await fn()
  const end = performance.now()
  
  console.log(`⏱️ ${name} 执行时间: ${(end - start).toFixed(2)}ms`)
  return result
}

export function measureRender(componentName: string) {
  const start = performance.now()
  
  return () => {
    const end = performance.now()
    console.log(`🎨 ${componentName} 渲染时间: ${(end - start).toFixed(2)}ms`)
  }
}

export default performanceMonitor