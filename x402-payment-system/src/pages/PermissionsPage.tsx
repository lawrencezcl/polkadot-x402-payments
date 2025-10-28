import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { supabase } from '@/lib/supabase'
import { Users, Shield, Eye, Edit, Trash } from 'lucide-react'

export function PermissionsPage() {
  const [profiles, setProfiles] = useState<any[]>([])
  const [auditLogs, setAuditLogs] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadPermissionsData()
  }, [])

  async function loadPermissionsData() {
    try {
      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false })

      if (profileData) setProfiles(profileData)

      const { data: logs } = await supabase
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20)

      if (logs) setAuditLogs(logs)
    } catch (error) {
      console.error('Error loading permissions data:', error)
    } finally {
      setLoading(false)
    }
  }

  const roles = [
    { name: '管理员', value: 'admin', color: 'bg-error-50 text-error-500', description: '完全访问权限' },
    { name: '开发者', value: 'developer', color: 'bg-primary-50 text-primary-500', description: 'API和开发工具访问' },
    { name: '运营', value: 'operator', color: 'bg-warning-50 text-warning-500', description: '交易和监控访问' },
    { name: '审计员', value: 'auditor', color: 'bg-info-50 text-info-500', description: '只读访问权限' },
  ]

  const getRoleBadge = (role: string) => {
    const roleConfig = roles.find(r => r.value === role)
    return roleConfig ? roleConfig.color : 'bg-neutral-100 text-neutral-600'
  }

  const getRoleName = (role: string) => {
    const roleConfig = roles.find(r => r.value === role)
    return roleConfig ? roleConfig.name : role
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-neutral-800">权限管理</h1>
        <p className="text-neutral-600 mt-2">管理用户角色和访问权限</p>
      </div>

      {/* Roles Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {roles.map((role) => (
          <div key={role.value} className="bg-white p-6 rounded-lg shadow-card">
            <div className="flex items-center justify-between mb-4">
              <Shield className="w-6 h-6 text-neutral-600" />
              <span className={`px-3 py-1 text-xs font-semibold rounded-full ${role.color}`}>
                {role.name}
              </span>
            </div>
            <h3 className="text-sm font-medium text-neutral-700 mb-2">{role.description}</h3>
            <p className="text-2xl font-bold text-neutral-800">
              {profiles.filter(p => p.role === role.value).length}
            </p>
          </div>
        ))}
      </div>

      {/* Permission Matrix */}
      <div className="bg-white p-6 rounded-lg shadow-card">
        <h2 className="text-xl font-semibold text-neutral-800 mb-6">权限矩阵</h2>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-neutral-100">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 uppercase">资源</th>
                <th className="px-6 py-3 text-center text-xs font-medium text-neutral-600 uppercase">管理员</th>
                <th className="px-6 py-3 text-center text-xs font-medium text-neutral-600 uppercase">开发者</th>
                <th className="px-6 py-3 text-center text-xs font-medium text-neutral-600 uppercase">运营</th>
                <th className="px-6 py-3 text-center text-xs font-medium text-neutral-600 uppercase">审计员</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-neutral-200">
              {[
                { resource: '仪表板', admin: '全部', developer: '查看', operator: '查看', auditor: '查看' },
                { resource: '交易记录', admin: '全部', developer: '查看', operator: '全部', auditor: '查看' },
                { resource: '支付配置', admin: '全部', developer: '编辑', operator: '查看', auditor: '查看' },
                { resource: '开发者工具', admin: '全部', developer: '全部', operator: '无', auditor: '无' },
                { resource: '权限管理', admin: '全部', developer: '无', operator: '无', auditor: '查看' },
                { resource: '监控告警', admin: '全部', developer: '查看', operator: '全部', auditor: '查看' },
                { resource: '区块链集成', admin: '全部', developer: '编辑', operator: '查看', auditor: '查看' },
              ].map((row) => (
                <tr key={row.resource} className="hover:bg-neutral-50">
                  <td className="px-6 py-4 text-sm font-medium text-neutral-800">{row.resource}</td>
                  <td className="px-6 py-4 text-center text-sm text-neutral-600">{row.admin}</td>
                  <td className="px-6 py-4 text-center text-sm text-neutral-600">{row.developer}</td>
                  <td className="px-6 py-4 text-center text-sm text-neutral-600">{row.operator}</td>
                  <td className="px-6 py-4 text-center text-sm text-neutral-600">{row.auditor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Assignment */}
      <div className="bg-white p-6 rounded-lg shadow-card">
        <h2 className="text-xl font-semibold text-neutral-800 mb-6">用户分配</h2>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-neutral-100">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 uppercase">用户</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 uppercase">组织</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 uppercase">角色</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 uppercase">创建时间</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-neutral-600 uppercase">操作</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-neutral-200">
              {profiles.map((profile) => (
                <tr key={profile.id} className="hover:bg-neutral-50">
                  <td className="px-6 py-4">
                    <div className="flex items-center space-x-3">
                      <Users className="w-5 h-5 text-neutral-400" />
                      <span className="text-sm font-medium text-neutral-800">
                        {profile.full_name || '未设置'}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-neutral-600">
                    {profile.organization || '-'}
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-3 py-1 inline-flex text-xs font-semibold rounded-full ${getRoleBadge(profile.role)}`}>
                      {getRoleName(profile.role)}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-neutral-600">
                    {new Date(profile.created_at).toLocaleDateString('zh-CN')}
                  </td>
                  <td className="px-6 py-4 text-right text-sm font-medium">
                    <button className="text-primary-500 hover:text-primary-700 mr-4">
                      <Edit className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Logs */}
      <div className="bg-white p-6 rounded-lg shadow-card">
        <h2 className="text-xl font-semibold text-neutral-800 mb-6">审计日志</h2>
        <div className="space-y-4">
          {auditLogs.map((log) => (
            <div key={log.id} className="flex items-start space-x-4 p-4 border border-neutral-200 rounded-lg">
              <div className="w-2 h-2 bg-primary-500 rounded-full mt-2"></div>
              <div className="flex-1">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-neutral-800">{log.action_type}</span>
                  <span className="text-xs text-neutral-500">
                    {new Date(log.created_at).toLocaleString('zh-CN')}
                  </span>
                </div>
                <p className="text-sm text-neutral-600">
                  资源类型: {log.resource_type || '-'} | IP: {log.ip_address || '-'}
                </p>
              </div>
            </div>
          ))}
          {auditLogs.length === 0 && (
            <div className="text-center py-8 text-neutral-500">
              暂无审计日志
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
