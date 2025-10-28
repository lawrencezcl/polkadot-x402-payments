import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { Suspense, lazy, useEffect, useState } from 'react'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { Layout } from './components/layout/Layout'
import './App.css'

// 优化的懒加载页面组件 - 按优先级分组
// 高优先级：核心页面
const LoginPage = lazy(() => 
  import('./pages/LoginPage').then(m => ({ default: m.LoginPage }))
)
const DashboardPage = lazy(() => 
  import('./pages/DashboardPage').then(m => ({ default: m.DashboardPage }))
)

// 中优先级：常用功能页面
const TransactionsPage = lazy(() => 
  import('./pages/TransactionsPage').then(m => ({ default: m.TransactionsPage }))
)
const PaymentSettingsPage = lazy(() => 
  import('./pages/PaymentSettingsPage').then(m => ({ default: m.PaymentSettingsPage }))
)

// 低优先级：管理功能页面
const DeveloperPage = lazy(() => 
  import('./pages/DeveloperPage').then(m => ({ default: m.DeveloperPage }))
)
const PermissionsPage = lazy(() => 
  import('./pages/PermissionsPage').then(m => ({ default: m.PermissionsPage }))
)
const MonitoringPage = lazy(() => 
  import('./pages/MonitoringPage').then(m => ({ default: m.MonitoringPage }))
)
const BlockchainPage = lazy(() => 
  import('./pages/BlockchainPage').then(m => ({ default: m.BlockchainPage }))
)

// 预加载关键页面
const preloadCriticalPages = () => {
  // 预加载用户可能访问的下一个页面
  if ('requestIdleCallback' in window) {
    requestIdleCallback(() => {
      // 预加载交易页面
      import('./pages/TransactionsPage')
      // 预加载支付设置页面
      import('./pages/PaymentSettingsPage')
    })
  } else {
    // 降级方案：延迟预加载
    setTimeout(() => {
      import('./pages/TransactionsPage')
      import('./pages/PaymentSettingsPage')
    }, 2000)
  }
}

// 优化的懒加载组件包装器
function LazyWrapper({ 
  children, 
  fallback = null 
}: { 
  children: React.ReactNode
  fallback?: React.ReactNode 
}) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  return (
    <Suspense 
      fallback={
        fallback || (
          <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
            <div className="text-center">
              <div className="w-16 h-16 border-4 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
              <p className="text-neutral-600">加载中...</p>
            </div>
          </div>
        )
      }
    >
      {mounted ? children : null}
    </Suspense>
  )
}

// 优化的Protected Route Component
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  const [showContent, setShowContent] = useState(false)

  useEffect(() => {
    if (!loading && user) {
      // 延迟显示内容以避免闪烁
      const timer = setTimeout(() => setShowContent(true), 100)
      return () => clearTimeout(timer)
    }
  }, [loading, user])

  if (loading) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-neutral-600">加载中...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return showContent ? <>{children}</> : null
}

function App() {
  // 预加载关键资源
  useEffect(() => {
    // 预加载Service Worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js')
    }

    // 预加载关键页面
    preloadCriticalPages()

    // 预加载关键CSS（如果需要）
    const preloadLink = document.createElement('link')
    preloadLink.rel = 'preload'
    preloadLink.href = '/manifest.json'
    preloadLink.as = 'manifest'
    document.head.appendChild(preloadLink)
  }, [])

  return (
    <AuthProvider>
      <Router>
        <Routes>
          {/* Public Routes */}
          <Route 
            path="/login" 
            element={
              <LazyWrapper>
                <LoginPage />
              </LazyWrapper>
            } 
          />

          {/* Protected Routes - 按访问频率排序 */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Layout>
                  <LazyWrapper>
                    <DashboardPage />
                  </LazyWrapper>
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/transactions"
            element={
              <ProtectedRoute>
                <Layout>
                  <LazyWrapper>
                    <TransactionsPage />
                  </LazyWrapper>
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings/payment"
            element={
              <ProtectedRoute>
                <Layout>
                  <LazyWrapper>
                    <PaymentSettingsPage />
                  </LazyWrapper>
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/developer"
            element={
              <ProtectedRoute>
                <Layout>
                  <LazyWrapper>
                    <DeveloperPage />
                  </LazyWrapper>
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/permissions"
            element={
              <ProtectedRoute>
                <Layout>
                  <LazyWrapper>
                    <PermissionsPage />
                  </LazyWrapper>
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/monitoring"
            element={
              <ProtectedRoute>
                <Layout>
                  <LazyWrapper>
                    <MonitoringPage />
                  </LazyWrapper>
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/blockchain"
            element={
              <ProtectedRoute>
                <Layout>
                  <LazyWrapper>
                    <BlockchainPage />
                  </LazyWrapper>
                </Layout>
              </ProtectedRoute>
            }
          />

          {/* Default redirect */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  )
}

export default App
