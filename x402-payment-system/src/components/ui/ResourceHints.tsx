import { useEffect } from 'react'

interface PreloadOptions {
  as: 'script' | 'style' | 'image' | 'font' | 'document'
  href?: string
  type?: string
  crossorigin?: boolean
  integrity?: string
}

/**
 * 静态资源预加载组件
 * 用于预加载关键资源以提升页面加载性能
 */
export function usePreloadResource(options: PreloadOptions) {
  useEffect(() => {
    if (!options.href) return

    const link = document.createElement('link')
    link.rel = 'preload'
    link.as = options.as
    link.href = options.href
    
    if (options.type) {
      link.type = options.type
    }
    
    if (options.crossorigin) {
      link.crossOrigin = 'anonymous'
    }
    
    if (options.integrity) {
      link.integrity = options.integrity
    }

    document.head.appendChild(link)

    return () => {
      document.head.removeChild(link)
    }
  }, [options])
}

/**
 * DNS预解析组件
 */
export function useDNSPrefetch(hostname: string) {
  useEffect(() => {
    const link = document.createElement('link')
    link.rel = 'dns-prefetch'
    link.href = hostname

    document.head.appendChild(link)

    return () => {
      document.head.removeChild(link)
    }
  }, [hostname])
}

/**
 * 预连接组件
 */
export function usePreconnect(hostname: string, crossorigin = false) {
  useEffect(() => {
    const link = document.createElement('link')
    link.rel = 'preconnect'
    link.href = hostname
    
    if (crossorigin) {
      link.crossOrigin = 'anonymous'
    }

    document.head.appendChild(link)

    return () => {
      document.head.removeChild(link)
    }
  }, [hostname, crossorigin])
}

/**
 * 资源提示组件
 * 整合多种资源提示策略
 */
export function ResourceHints() {
  // 预连接关键域名
  usePreconnect('https://fonts.googleapis.com')
  usePreconnect('https://fonts.gstatic.com', true)
  usePreconnect('https://api.supabase.io')
  
  // DNS预解析第三方服务
  useDNSPrefetch('https://fonts.googleapis.com')
  useDNSPrefetch('https://fonts.gstatic.com')
  useDNSPrefetch('https://api.supabase.io')
  useDNSPrefetch('https://cdn.supabase.io')

  return null
}

export default ResourceHints