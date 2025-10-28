// 语言切换组件
import React from 'react'
import { useTranslation } from 'react-i18next'
import { Languages } from 'lucide-react'

export function LanguageSwitcher() {
  const { i18n } = useTranslation()
  
  // 获取当前语言,确保有效值
  const currentLang = i18n.language?.startsWith('zh') ? 'zh' : 'en'
  
  const toggleLanguage = async () => {
    const newLang = currentLang === 'zh' ? 'en' : 'zh'
    console.log('Switching language from', currentLang, 'to', newLang)
    
    try {
      await i18n.changeLanguage(newLang)
      localStorage.setItem('i18nextLng', newLang)
      console.log('Language changed successfully to', newLang)
    } catch (error) {
      console.error('Failed to change language:', error)
    }
  }

  return (
    <button
      onClick={toggleLanguage}
      className="flex items-center space-x-2 px-4 py-2 rounded-md hover:bg-neutral-100 transition-colors border border-neutral-300"
      title={currentLang === 'zh' ? '切换到英文' : 'Switch to Chinese'}
      type="button"
    >
      <Languages className="w-4 h-4 text-neutral-600" />
      <span className="text-sm font-medium text-neutral-700">
        {currentLang === 'zh' ? 'EN' : '中文'}
      </span>
    </button>
  )
}
