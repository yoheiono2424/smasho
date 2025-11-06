'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import ProtectedRoute from '@/components/auth/ProtectedRoute'
import DashboardLayout from '@/components/layout/DashboardLayout'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import { useAuth } from '@/app/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { PlusIcon, PencilIcon, TrashIcon, ClockIcon } from '@heroicons/react/24/outline'

interface RecurringTemplate {
  id: string
  title: string
  customer_id: string
  send_day: number
  total_amount: number
  is_active: boolean
  created_at: string
  customers: {
    company_name: string
  }
}

function RecurringInvoicesContent() {
  const router = useRouter()
  const { user } = useAuth()
  const [planType, setPlanType] = useState<string>('free')
  const [loading, setLoading] = useState(true)
  const [templates, setTemplates] = useState<RecurringTemplate[]>([])
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null)

  useEffect(() => {
    if (user) {
      loadPlanInfo()
      loadTemplates()
    }
  }, [user])

  const loadPlanInfo = async () => {
    if (!user) return

    try {
      const { data } = await supabase
        .from('user_profiles')
        .select('plan_type')
        .eq('user_id', user.id)
        .single()

      if (data) {
        setPlanType(data.plan_type || 'free')
      }
    } catch (error) {
      console.error('プラン情報取得エラー:', error)
    } finally {
      setLoading(false)
    }
  }

  const loadTemplates = async () => {
    if (!user) return

    try {
      const { data, error } = await supabase
        .from('recurring_invoice_templates')
        .select('*, customers(company_name)')
        .eq('organization_id', user.id)
        .order('created_at', { ascending: false })

      if (error) throw error
      setTemplates(data || [])
    } catch (error) {
      console.error('テンプレート取得エラー:', error)
    }
  }

  // ステータス切り替え（停止/再開）
  const toggleStatus = async (id: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('recurring_invoice_templates')
        .update({ is_active: !currentStatus })
        .eq('id', id)

      if (error) throw error
      await loadTemplates()
    } catch (error) {
      console.error('ステータス更新エラー:', error)
    }
  }

  // 削除
  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase
        .from('recurring_invoice_templates')
        .delete()
        .eq('id', id)

      if (error) throw error
      setDeleteConfirm(null)
      await loadTemplates()
    } catch (error) {
      console.error('削除エラー:', error)
    }
  }

  // フィルター処理
  const filteredTemplates = templates.filter((template) => {
    // ステータスフィルター
    if (filterStatus === 'active' && !template.is_active) return false
    if (filterStatus === 'inactive' && template.is_active) return false

    // 検索クエリフィルター
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      const matchTitle = template.title.toLowerCase().includes(query)
      const matchCustomer = template.customers.company_name.toLowerCase().includes(query)
      if (!matchTitle && !matchCustomer) return false
    }

    return true
  })

  // 送付日の表示フォーマット
  const formatSendDay = (day: number) => {
    return day === 0 ? '月末' : `毎月${day}日`
  }

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <p className="text-gray-600">読み込み中...</p>
        </div>
      </DashboardLayout>
    )
  }

  // プロプラン以外はアクセス制限
  if (planType !== 'pro') {
    return (
      <DashboardLayout>
        <div className="max-w-2xl mx-auto">
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
            <h2 className="text-lg font-semibold text-yellow-900 mb-2">
              プロプラン限定機能
            </h2>
            <p className="text-yellow-800 mb-4">
              定期請求管理機能はプロプラン以上でご利用いただけます。<br />
              プロプランにアップグレードすると、毎月自動で請求書を作成・送信できます。
            </p>
            <Button onClick={() => router.push('/dashboard/settings/account')}>
              プランをアップグレード
            </Button>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="max-w-7xl">
        <div className="mb-6 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold text-gray-900">定期請求管理</h1>
            <p className="text-gray-600 mt-1">
              毎月自動で請求書を作成するテンプレートを管理します
            </p>
          </div>
          <Button
            onClick={() => router.push('/dashboard/recurring-invoices/new')}
            className="flex items-center"
          >
            <PlusIcon className="h-5 w-5 mr-2" />
            新規テンプレート作成
          </Button>
        </div>

        {/* フィルター */}
        <div className="bg-white shadow rounded-lg p-4 mb-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                ステータス
              </label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">すべて</option>
                <option value="active">有効のみ</option>
                <option value="inactive">停止中のみ</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                検索
              </label>
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="件名または顧客名で検索"
              />
            </div>
          </div>
        </div>

        {/* テンプレート一覧 */}
        <div className="bg-white shadow rounded-lg overflow-hidden">
          {filteredTemplates.length === 0 ? (
            <div className="p-6">
              <p className="text-gray-500 text-center py-8">
                {templates.length === 0 ? (
                  <>
                    テンプレートがまだありません。<br />
                    「新規テンプレート作成」から最初のテンプレートを作成しましょう。
                  </>
                ) : (
                  '検索条件に一致するテンプレートがありません。'
                )}
              </p>
            </div>
          ) : (
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    件名
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    顧客名
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    送付日
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    金額
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    ステータス
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredTemplates.map((template) => (
                  <tr key={template.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">
                        {template.title}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        {template.customers.company_name}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        {formatSendDay(template.send_day)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <div className="text-sm text-gray-900">
                        ¥{template.total_amount.toLocaleString()}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          template.is_active
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {template.is_active ? '有効' : '停止中'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex justify-end space-x-2">
                        <button
                          onClick={() =>
                            router.push(`/dashboard/recurring-invoices/${template.id}/edit`)
                          }
                          className="text-blue-600 hover:text-blue-900"
                          title="編集"
                        >
                          <PencilIcon className="h-5 w-5" />
                        </button>
                        <button
                          onClick={() =>
                            router.push(`/dashboard/recurring-invoices/${template.id}/history`)
                          }
                          className="text-gray-600 hover:text-gray-900"
                          title="履歴表示"
                        >
                          <ClockIcon className="h-5 w-5" />
                        </button>
                        <button
                          onClick={() => toggleStatus(template.id, template.is_active)}
                          className={`${
                            template.is_active
                              ? 'text-yellow-600 hover:text-yellow-900'
                              : 'text-green-600 hover:text-green-900'
                          }`}
                          title={template.is_active ? '停止' : '再開'}
                        >
                          {template.is_active ? '停止' : '再開'}
                        </button>
                        <button
                          onClick={() => setDeleteConfirm(template.id)}
                          className="text-red-600 hover:text-red-900"
                          title="削除"
                        >
                          <TrashIcon className="h-5 w-5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* 削除確認ダイアログ */}
        {deleteConfirm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                テンプレートの削除
              </h3>
              <p className="text-gray-700 mb-6">
                このテンプレートを削除してもよろしいですか？<br />
                削除すると、今後の自動送信は行われなくなります。
              </p>
              <div className="flex justify-end space-x-3">
                <Button variant="outline" onClick={() => setDeleteConfirm(null)}>
                  キャンセル
                </Button>
                <Button
                  onClick={() => handleDelete(deleteConfirm)}
                  className="bg-red-600 hover:bg-red-700"
                >
                  削除する
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}

export default function RecurringInvoicesPage() {
  return (
    <ProtectedRoute>
      <RecurringInvoicesContent />
    </ProtectedRoute>
  )
}
