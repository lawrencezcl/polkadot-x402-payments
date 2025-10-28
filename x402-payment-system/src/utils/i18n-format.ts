// 本地化格式化工具
import { format as formatDateFns } from 'date-fns'
import { zhCN, enUS } from 'date-fns/locale'

// 获取当前语言
const getLocale = () => {
  const lang = localStorage.getItem('i18nextLng') || 'zh'
  return lang === 'zh' ? zhCN : enUS
}

// 数字格式化（千分位）
export function formatNumber(num: number, lang?: string): string {
  const currentLang = lang || localStorage.getItem('i18nextLng') || 'zh'
  return new Intl.NumberFormat(currentLang === 'zh' ? 'zh-CN' : 'en-US').format(num)
}

// 货币格式化
export function formatCurrency(amount: number, currency: string = 'USD', lang?: string): string {
  const currentLang = lang || localStorage.getItem('i18nextLng') || 'zh'
  const locale = currentLang === 'zh' ? 'zh-CN' : 'en-US'
  
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currency,
  }).format(amount)
}

// 日期格式化
export function formatDate(date: string | Date, formatStr?: string, lang?: string): string {
  const currentLang = lang || localStorage.getItem('i18nextLng') || 'zh'
  const locale = currentLang === 'zh' ? zhCN : enUS
  
  const dateObj = typeof date === 'string' ? new Date(date) : date
  
  // 默认格式：英文 "Oct 28, 2025" / 中文 "2025年10月28日"
  if (!formatStr) {
    formatStr = currentLang === 'zh' ? 'yyyy年MM月dd日' : 'MMM dd, yyyy'
  }
  
  return formatDateFns(dateObj, formatStr, { locale })
}

// 日期时间格式化
export function formatDateTime(date: string | Date, formatStr?: string, lang?: string): string {
  const currentLang = lang || localStorage.getItem('i18nextLng') || 'zh'
  const locale = currentLang === 'zh' ? zhCN : enUS
  
  const dateObj = typeof date === 'string' ? new Date(date) : date
  
  // 默认格式：英文 "Oct 28, 2025 3:30 PM" / 中文 "2025年10月28日 15:30"
  if (!formatStr) {
    formatStr = currentLang === 'zh' ? 'yyyy年MM月dd日 HH:mm' : 'MMM dd, yyyy h:mm a'
  }
  
  return formatDateFns(dateObj, formatStr, { locale })
}

// 相对时间格式化（如"2小时前"）
export function formatRelativeTime(date: string | Date, lang?: string): string {
  const currentLang = lang || localStorage.getItem('i18nextLng') || 'zh'
  const now = new Date()
  const dateObj = typeof date === 'string' ? new Date(date) : date
  const diffMs = now.getTime() - dateObj.getTime()
  
  const seconds = Math.floor(diffMs / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)
  
  if (currentLang === 'zh') {
    if (seconds < 60) return '刚刚'
    if (minutes < 60) return `${minutes}分钟前`
    if (hours < 24) return `${hours}小时前`
    if (days < 7) return `${days}天前`
    return formatDate(dateObj, undefined, lang)
  } else {
    if (seconds < 60) return 'just now'
    if (minutes < 60) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`
    if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`
    if (days < 7) return `${days} day${days > 1 ? 's' : ''} ago`
    return formatDate(dateObj, undefined, lang)
  }
}

// 百分比格式化
export function formatPercentage(value: number, decimals: number = 1): string {
  return `${value.toFixed(decimals)}%`
}

// 文件大小格式化
export function formatFileSize(bytes: number, lang?: string): string {
  const currentLang = lang || localStorage.getItem('i18nextLng') || 'zh'
  
  if (bytes === 0) return currentLang === 'zh' ? '0 字节' : '0 Bytes'
  
  const k = 1024
  const sizes = currentLang === 'zh' 
    ? ['字节', 'KB', 'MB', 'GB', 'TB'] 
    : ['Bytes', 'KB', 'MB', 'GB', 'TB']
  
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`
}
