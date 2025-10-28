import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/contexts/AuthContext'

export function LoginPage() {
  const { t } = useTranslation('common')
  const [isLogin, setIsLogin] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { signIn, signUp } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      if (isLogin) {
        const { error } = await signIn(email, password)
        if (error) throw error
        navigate('/dashboard')
      } else {
        const { error } = await signUp(email, password, { role: 'developer' })
        if (error) throw error
        setError(t('auth.registerSuccess'))
      }
    } catch (err: any) {
      setError(err.message || t('auth.loginFailed'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-neutral-50 flex items-center justify-center px-4">
      <div className="max-w-md w-full">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-primary-500 rounded-lg flex items-center justify-center mx-auto mb-4">
            <span className="text-white text-2xl font-bold">X</span>
          </div>
          <h1 className="text-3xl font-bold text-neutral-800">{t('appName')}</h1>
          <p className="text-neutral-600 mt-2">{t('auth.subtitle')}</p>
        </div>

        <div className="bg-white p-8 rounded-lg shadow-card">
          <div className="flex border-b border-neutral-200 mb-6">
            <button
              onClick={() => setIsLogin(true)}
              className={`flex-1 py-3 text-sm font-medium border-b-2 transition-colors ${
                isLogin
                  ? 'border-primary-500 text-primary-700'
                  : 'border-transparent text-neutral-600 hover:text-neutral-800'
              }`}
            >
              {t('auth.login')}
            </button>
            <button
              onClick={() => setIsLogin(false)}
              className={`flex-1 py-3 text-sm font-medium border-b-2 transition-colors ${
                !isLogin
                  ? 'border-primary-500 text-primary-700'
                  : 'border-transparent text-neutral-600 hover:text-neutral-800'
              }`}
            >
              {t('auth.register')}
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-neutral-700 mb-2">
                {t('auth.email')}
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-4 py-3 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-colors"
                placeholder={t('auth.emailPlaceholder')}
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-neutral-700 mb-2">
                {t('auth.password')}
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full px-4 py-3 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-colors"
                placeholder={t('auth.passwordPlaceholder')}
              />
            </div>

            {error && (
              <div className={`p-3 rounded-md text-sm ${
                error.includes(t('common:messages.success')) || error.includes('successful')
                  ? 'bg-success-50 text-success-500' 
                  : 'bg-error-50 text-error-500'
              }`}>
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-primary-500 text-white font-semibold rounded-md hover:bg-primary-700 transition-colors disabled:bg-neutral-400 disabled:cursor-not-allowed"
            >
              {loading ? t('auth.processing') : isLogin ? t('auth.login') : t('auth.register')}
            </button>
          </form>
        </div>

        <p className="text-center text-sm text-neutral-600 mt-6">
          {t('auth.footer')}
        </p>
      </div>
    </div>
  )
}
