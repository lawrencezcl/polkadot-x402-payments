// i18n国际化配置
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import LanguageDetector from 'i18next-browser-languagedetector'

// 导入翻译资源
import enCommon from './locales/en/common.json'
import enDashboard from './locales/en/dashboard.json'
import enTransactions from './locales/en/transactions.json'
import enPayments from './locales/en/payments.json'
import enDeveloper from './locales/en/developer.json'
import enPermissions from './locales/en/permissions.json'
import enMonitoring from './locales/en/monitoring.json'
import enBlockchain from './locales/en/blockchain.json'

import zhCommon from './locales/zh/common.json'
import zhDashboard from './locales/zh/dashboard.json'
import zhTransactions from './locales/zh/transactions.json'
import zhPayments from './locales/zh/payments.json'
import zhDeveloper from './locales/zh/developer.json'
import zhPermissions from './locales/zh/permissions.json'
import zhMonitoring from './locales/zh/monitoring.json'
import zhBlockchain from './locales/zh/blockchain.json'

const resources = {
  en: {
    common: enCommon,
    dashboard: enDashboard,
    transactions: enTransactions,
    payments: enPayments,
    developer: enDeveloper,
    permissions: enPermissions,
    monitoring: enMonitoring,
    blockchain: enBlockchain,
  },
  zh: {
    common: zhCommon,
    dashboard: zhDashboard,
    transactions: zhTransactions,
    payments: zhPayments,
    developer: zhDeveloper,
    permissions: zhPermissions,
    monitoring: zhMonitoring,
    blockchain: zhBlockchain,
  },
}

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    lng: 'zh', // 强制默认语言为中文
    fallbackLng: 'zh',
    defaultNS: 'common',
    ns: ['common', 'dashboard', 'transactions', 'payments', 'developer', 'permissions', 'monitoring', 'blockchain'],
    
    detection: {
      order: ['localStorage', 'navigator', 'htmlTag'],
      caches: ['localStorage'],
      lookupLocalStorage: 'i18nextLng',
    },

    interpolation: {
      escapeValue: false,
    },

    react: {
      useSuspense: false,
    },
  })

export default i18n
