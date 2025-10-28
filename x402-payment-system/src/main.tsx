import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ErrorBoundary } from './components/ErrorBoundary.tsx'
import ResourceHints from './components/ui/ResourceHints.tsx'
import { registerSW } from './utils/serviceWorker.ts'
import performanceMonitor from './utils/performanceMonitor.ts'
import './index.css'
import './i18n'
import App from './App.tsx'

// 注册Service Worker
registerSW()

// 性能监控初始化
if (import.meta.env.PROD) {
  console.log('🚀 性能监控已启动')
}

// 开发环境下输出性能报告
if (import.meta.env.DEV) {
  window.addEventListener('load', () => {
    setTimeout(() => {
      console.log(performanceMonitor.generateReport())
    }, 2000)
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      {/* 资源提示组件 */}
      <ResourceHints />
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
