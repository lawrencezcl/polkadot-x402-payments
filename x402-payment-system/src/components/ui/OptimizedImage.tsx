import React, { useState, useRef, useEffect } from 'react'
import { cn } from '@/lib/utils'

interface OptimizedImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string
  alt: string
  width?: number
  height?: number
  quality?: number
  placeholder?: string
  loading?: 'lazy' | 'eager'
  className?: string
  onLoad?: () => void
  onError?: () => void
}

/**
 * 优化图片组件
 * - 支持懒加载
 * - 支持WebP格式
 * - 支持占位符
 * - 支持错误处理
 * - 支持响应式图片
 */
export function OptimizedImage({
  src,
  alt,
  width,
  height,
  quality = 80,
  placeholder,
  loading = 'lazy',
  className,
  onLoad,
  onError,
  ...props
}: OptimizedImageProps) {
  const [isLoaded, setIsLoaded] = useState(false)
  const [hasError, setHasError] = useState(false)
  const [currentSrc, setCurrentSrc] = useState('')
  const imgRef = useRef<HTMLImageElement>(null)

  // 检查浏览器是否支持WebP
  const supportsWebP = useRef(false)
  useEffect(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1
    canvas.height = 1
    supportsWebP.current = canvas.toDataURL('image/webp').indexOf('data:image/webp') === 0
  }, [])

  // 生成优化的图片URL
  const generateOptimizedSrc = (originalSrc: string) => {
    if (!originalSrc) return ''
    
    // 如果是外部URL，直接返回
    if (originalSrc.startsWith('http://') || originalSrc.startsWith('https://')) {
      return originalSrc
    }
    
    // 本地图片添加WebP支持
    const ext = originalSrc.split('.').pop()?.toLowerCase()
    if (ext && ['jpg', 'jpeg', 'png'].includes(ext)) {
      const basePath = originalSrc.substring(0, originalSrc.lastIndexOf('.'))
      const webpSrc = `${basePath}.webp`
      return supportsWebP.current ? webpSrc : originalSrc
    }
    
    return originalSrc
  }

  // 懒加载Intersection Observer
  useEffect(() => {
    const img = imgRef.current
    if (!img || loading !== 'lazy') return

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const optimizedSrc = generateOptimizedSrc(src)
            setCurrentSrc(optimizedSrc)
            observer.unobserve(img)
          }
        })
      },
      {
        rootMargin: '50px', // 提前50px开始加载
        threshold: 0.01
      }
    )

    observer.observe(img)
    return () => observer.disconnect()
  }, [src, loading])

  const handleLoad = () => {
    setIsLoaded(true)
    onLoad?.()
  }

  const handleError = () => {
    setHasError(true)
    onError?.()
  }

  // 如果是懒加载且还没有触发加载
  if (loading === 'lazy' && !currentSrc) {
    return (
      <div
        className={cn(
          'bg-neutral-200 animate-pulse flex items-center justify-center',
          className
        )}
        style={{ width, height }}
        ref={imgRef}
      >
        {placeholder && (
          <img
            src={placeholder}
            alt=""
            className="w-full h-full object-cover opacity-50"
          />
        )}
      </div>
    )
  }

  return (
    <div className="relative overflow-hidden">
      {!isLoaded && !hasError && (
        <div
          className={cn(
            'absolute inset-0 bg-neutral-200 animate-pulse',
            className
          )}
        />
      )}
      
      {hasError ? (
        <div
          className={cn(
            'bg-neutral-100 flex items-center justify-center text-neutral-400',
            className
          )}
          style={{ width, height }}
        >
          <div className="text-center">
            <svg
              className="w-8 h-8 mx-auto mb-2"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z"
                clipRule="evenodd"
              />
            </svg>
            <p className="text-xs">图片加载失败</p>
          </div>
        </div>
      ) : (
        <img
          ref={imgRef}
          src={currentSrc || generateOptimizedSrc(src)}
          alt={alt}
          width={width}
          height={height}
          loading={loading}
          onLoad={handleLoad}
          onError={handleError}
          className={cn(
            'transition-opacity duration-300',
            isLoaded ? 'opacity-100' : 'opacity-0',
            className
          )}
          {...props}
        />
      )}
    </div>
  )
}