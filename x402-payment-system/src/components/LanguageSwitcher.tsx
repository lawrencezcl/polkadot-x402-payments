// 语言切换组件
import React, { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Languages } from 'lucide-react'

export function LanguageSwitcher() {
  const { i18n } = useTranslation()
  const [currentLang, setCurrentLang] = useState(i18n.language)
  
  useEffect(() => {
    // 监听语言变化事件，更新本地状态
    const handleLanguageChange = (lng: string) => {
      setCurrentLang(lng)
    }
    
    i18n.on('languageChanged', handleLanguageChange)
    
    return () => {
      i18n.off('languageChanged', handleLanguageChange)
    }
  }, [i18n])
  
  const toggleLanguage = async () => {
    const newLang = currentLang.startsWith('zh') ? 'en' : 'zh'
    console.log('[LanguageSwitcher] Switching from', currentLang, 'to', newLang)
    
    try {
      await i18n.changeLanguage(newLang)
      console.log('[LanguageSwitcher] Language changed successfully')
      // 强制重新加载页面以确保所有组件都更新
      window.location.reload()
    } catch (error) {
      console.error('[LanguageSwitcher] Failed to change language:', error)
    }
  }

  const displayLang = currentLang.startsWith('zh') ? 'zh' : 'en'

  return (
    <button
      onClick={toggleLanguage}
      className="flex items-center space-x-2 px-4 py-2 rounded-md bg-white hover:bg-neutral-100 transition-colors border border-neutral-300 shadow-sm"
      title={displayLang === 'zh' ? '切换到英文' : 'Switch to Chinese'}
      type="button"
    >
      <Languages className="w-4 h-4 text-neutral-600" />
      <span className="text-sm font-medium text-neutral-700">
        {displayLang === 'zh' ? 'EN' : '中文'}
      </span>
    </button>
  )
}
