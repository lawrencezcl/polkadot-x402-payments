/**
 * 前端性能优化配置
 * 集中管理所有性能相关的配置参数
 */

export interface PerformanceConfig {
  // 缓存配置
  cache: {
    staticAssetsMaxAge: number
    apiCacheMaxAge: number
    imageCacheMaxAge: number
    enableServiceWorker: boolean
    enableCacheAPI: boolean
  }
  
  // 图片优化配置
  image: {
    quality: number
    formats: string[]
    lazyLoading: boolean
    placeholderEnabled: boolean
    webpEnabled: boolean
  }
  
  // 资源预加载配置
  preload: {
    enabled: boolean
    criticalResources: string[]
    dnsPrefetch: string[]
    preconnect: string[]
  }
  
  // 代码分割配置
  codeSplitting: {
    enabled: boolean
    chunkSizeWarning: number
    manualChunks: boolean
  }
  
  // 压缩配置
  compression: {
    gzipEnabled: boolean
    brotliEnabled: boolean
    compressionLevel: number
  }
  
  // 监控配置
  monitoring: {
    enabled: boolean
    reportToAnalytics: boolean
    consoleOutput: boolean
    alertThresholds: {
      lcp: number
      fid: number
      cls: number
      pageLoadTime: number
    }
  }
}

// 默认性能配置
export const defaultPerformanceConfig: PerformanceConfig = {
  cache: {
    staticAssetsMaxAge: 365 * 24 * 60 * 60 * 1000, // 1年
    apiCacheMaxAge: 24 * 60 * 60 * 1000, // 1天
    imageCacheMaxAge: 30 * 24 * 60 * 60 * 1000, // 30天
    enableServiceWorker: true,
    enableCacheAPI: true
  },
  
  image: {
    quality: 85,
    formats: ['webp', 'avif', 'jpeg', 'png'],
    lazyLoading: true,
    placeholderEnabled: true,
    webpEnabled: true
  },
  
  preload: {
    enabled: true,
    criticalResources: [
      '/src/main.tsx',
      '/src/App.tsx'
    ],
    dnsPrefetch: [
      'https://fonts.googleapis.com',
      'https://fonts.gstatic.com',
      'https://api.supabase.io'
    ],
    preconnect: [
      'https://fonts.googleapis.com',
      'https://fonts.gstatic.com',
      'https://api.supabase.io'
    ]
  },
  
  codeSplitting: {
    enabled: true,
    chunkSizeWarning: 500 * 1024, // 500KB
    manualChunks: true
  },
  
  compression: {
    gzipEnabled: true,
    brotliEnabled: true,
    compressionLevel: 6
  },
  
  monitoring: {
    enabled: true,
    reportToAnalytics: import.meta.env.PROD,
    consoleOutput: import.meta.env.DEV,
    alertThresholds: {
      lcp: 2500, // 2.5s
      fid: 100, // 100ms
      cls: 0.1, // 0.1
      pageLoadTime: 3000 // 3s
    }
  }
}

// 环境特定配置
export const getPerformanceConfig = (): PerformanceConfig => {
  const config = { ...defaultPerformanceConfig }
  
  if (import.meta.env.DEV) {
    // 开发环境配置
    config.cache.staticAssetsMaxAge = 0 // 不缓存
    config.monitoring.consoleOutput = true
    config.monitoring.reportToAnalytics = false
  }
  
  if (import.meta.env.PROD) {
    // 生产环境配置
    config.cache.staticAssetsMaxAge = defaultPerformanceConfig.cache.staticAssetsMaxAge
    config.monitoring.consoleOutput = false
    config.monitoring.reportToAnalytics = true
  }
  
  return config
}

// 性能优化工具函数
export class PerformanceOptimizer {
  private config: PerformanceConfig

  constructor(config?: Partial<PerformanceConfig>) {
    this.config = { ...defaultPerformanceConfig, ...config }
  }

  // 图片优化
  optimizeImage(src: string, options?: { width?: number; height?: number; quality?: number }) {
    const { quality = this.config.image.quality } = options || {}
    
    // 检查WebP支持
    const supportsWebP = this.detectWebPSupport()
    
    if (supportsWebP && this.config.image.webpEnabled) {
      const webpSrc = src.replace(/\.(jpe?g|png)$/i, '.webp')
      return {
        src: webpSrc,
        quality,
        format: 'webp' as const
      }
    }
    
    return {
      src,
      quality,
      format: 'jpeg' as const
    }
  }

  // 检测WebP支持
  private detectWebPSupport(): boolean {
    const canvas = document.createElement('canvas')
    canvas.width = 1
    canvas.height = 1
    return canvas.toDataURL('image/webp').indexOf('data:image/webp') === 0
  }

  // 资源预加载
  preloadResource(href: string, as: string, type?: string) {
    if (!this.config.preload.enabled) return

    const link = document.createElement('link')
    link.rel = 'preload'
    link.href = href
    link.as = as
    
    if (type) link.type = type

    document.head.appendChild(link)
  }

  // DNS预解析
  dnsPrefetch(hostname: string) {
    if (!this.config.preload.enabled) return

    const link = document.createElement('link')
    link.rel = 'dns-prefetch'
    link.href = hostname

    document.head.appendChild(link)
  }

  // 预连接
  preconnect(hostname: string, crossorigin = false) {
    if (!this.config.preload.enabled) return

    const link = document.createElement('link')
    link.rel = 'preconnect'
    link.href = hostname
    
    if (crossorigin) {
      link.crossOrigin = 'anonymous'
    }

    document.head.appendChild(link)
  }

  // 懒加载检测
  shouldLazyLoad(element: HTMLElement): boolean {
    if (!this.config.image.lazyLoading) return false

    const rect = element.getBoundingClientRect()
    const windowHeight = window.innerHeight || document.documentElement.clientHeight
    
    // 元素在视口上方或下方超过100px时触发懒加载
    return rect.top > windowHeight + 100 || rect.bottom < -100
  }

  // 缓存策略
  getCacheStrategy(url: string): 'cache-first' | 'network-first' | 'stale-while-revalidate' {
    if (url.includes('/api/')) {
      return 'network-first'
    }
    
    if (url.match(/\.(js|css|woff2?|ttf|eot)$/)) {
      return 'cache-first'
    }
    
    if (url.match(/\.(png|jpg|jpeg|gif|svg|webp)$/)) {
      return 'stale-while-revalidate'
    }
    
    return 'network-first'
  }

  // 性能评分
  calculatePerformanceScore(metrics: any): number {
    let score = 100
    
    // LCP评分 (25分)
    if (metrics.largestContentfulPaint > 4000) score -= 15
    else if (metrics.largestContentfulPaint > 2500) score -= 10
    else if (metrics.largestContentfulPaint > this.config.monitoring.alertThresholds.lcp) score -= 5
    
    // FID评分 (25分)
    if (metrics.firstInputDelay > 300) score -= 15
    else if (metrics.firstInputDelay > 100) score -= 10
    else if (metrics.firstInputDelay > this.config.monitoring.alertThresholds.fid) score -= 5
    
    // CLS评分 (25分)
    if (metrics.cumulativeLayoutShift > 0.25) score -= 15
    else if (metrics.cumulativeLayoutShift > 0.1) score -= 10
    else if (metrics.cumulativeLayoutShift > this.config.monitoring.alertThresholds.cls) score -= 5
    
    // 页面加载时间评分 (25分)
    if (metrics.pageLoadTime > 5000) score -= 15
    else if (metrics.pageLoadTime > 3000) score -= 10
    else if (metrics.pageLoadTime > this.config.monitoring.alertThresholds.pageLoadTime) score -= 5
    
    return Math.max(0, Math.round(score))
  }

  // 获取配置
  getConfig(): PerformanceConfig {
    return { ...this.config }
  }

  // 更新配置
  updateConfig(newConfig: Partial<PerformanceConfig>) {
    this.config = { ...this.config, ...newConfig }
  }
}

// 创建全局性能优化器实例
export const performanceOptimizer = new PerformanceOptimizer()

// 导出配置实例
export default performanceOptimizer