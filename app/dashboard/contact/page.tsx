'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import ProtectedRoute from '@/components/auth/ProtectedRoute'
import DashboardLayout from '@/components/layout/DashboardLayout'
import Button from '@/components/ui/Button'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/app/contexts/AuthContext'

interface Contact {
  id: string
  subject: string
  category: string
  status: string
  created_at: string
  has_reply: boolean
}

function ContactListContent() {
  const router = useRouter()
  const { user } = useAuth()
  const [contacts, setContacts] = useState<Contact[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (user) {
      loadContacts()
    }
  }, [user])

  const loadContacts = async () => {
    if (!user) return

    setLoading(true)
    try {
      // お問い合わせ一覧を取得
      const { data: contactsData, error } = await supabase
        .from('contacts')
        .select('id, subject, category, status, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (error) throw error

      // 各お問い合わせに返信があるかチェック
      const contactsWithReplyStatus = await Promise.all(
        (contactsData || []).map(async (contact) => {
          const { count } = await supabase
            .from('contact_replies')
            .select('*', { count: 'exact', head: true })
            .eq('contact_id', contact.id)
            .eq('is_internal_note', false)

          return {
            ...contact,
            has_reply: (count || 0) > 0,
          }
        })
      )

      setContacts(contactsWithReplyStatus)
    } catch (error) {
      console.error('お問い合わせ履歴取得エラー:', error)
    } finally {
      setLoading(false)
    }
  }

  const getCategoryLabel = (category: string) => {
    switch (category) {
      case 'feature':
        return '機能について'
      case 'bug':
        return '不具合報告'
      case 'billing':
        return '料金について'
      case 'other':
        return 'その他'
      default:
        return category
    }
  }

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'pending':
        return '🟡 未対応'
      case 'in_progress':
        return '🔵 対応中'
      case 'resolved':
        return '✅ 完了'
      default:
        return status
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'text-yellow-600 bg-yellow-50'
      case 'in_progress':
        return 'text-blue-600 bg-blue-50'
      case 'resolved':
        return 'text-green-600 bg-green-50'
      default:
        return 'text-gray-600 bg-gray-50'
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`
  }

  const handleContactClick = (id: string) => {
    router.push(`/dashboard/contact/${id}`)
  }

  return (
    <DashboardLayout>
      <div className="space-y-4 md:space-y-6">
        {/* ヘッダー */}
        <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-3 md:gap-0">
          <div>
            <h1 className="text-lg md:text-xl font-bold text-gray-900">お問い合わせ</h1>
            <p className="text-sm md:text-base text-gray-600 mt-1">
              お問い合わせ一覧と返信を確認できます
            </p>
          </div>
          <Button
            onClick={() => router.push('/dashboard/contact/new')}
            className="w-full md:w-auto"
          >
            新規お問い合わせ
          </Button>
        </div>

        {/* お問い合わせ一覧 */}
        <div className="bg-white shadow rounded-lg overflow-hidden">
          {loading ? (
            <div className="text-center py-12">
              <p className="text-sm text-gray-600">読み込み中...</p>
            </div>
          ) : contacts.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-sm text-gray-500 mb-4">
                お問い合わせがありません
              </p>
              <Button onClick={() => router.push('/dashboard/contact/new')}>
                最初のお問い合わせを送信
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-gray-200">
              {contacts.map((contact) => (
                <div
                  key={contact.id}
                  onClick={() => handleContactClick(contact.id)}
                  className="p-4 md:p-6 hover:bg-gray-50 active:bg-gray-100 cursor-pointer transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        {/* ステータスバッジ */}
                        <span
                          className={`inline-flex px-2 py-1 text-xs font-semibold rounded ${getStatusColor(
                            contact.status
                          )}`}
                        >
                          {getStatusLabel(contact.status)}
                        </span>
                        {/* カテゴリバッジ */}
                        <span className="inline-flex px-2 py-1 text-xs font-semibold rounded bg-gray-100 text-gray-700">
                          {getCategoryLabel(contact.category)}
                        </span>
                        {/* 返信ありバッジ */}
                        {contact.has_reply && (
                          <span className="inline-flex px-2 py-1 text-xs font-semibold rounded bg-blue-100 text-blue-800">
                            返信あり
                          </span>
                        )}
                        {/* 送信日 */}
                        <span className="text-xs text-gray-500">
                          {formatDate(contact.created_at)}
                        </span>
                      </div>
                      {/* 件名 */}
                      <h3 className="text-sm md:text-base font-semibold text-gray-900 mb-1">
                        {contact.subject}
                      </h3>
                    </div>
                    {/* 矢印アイコン */}
                    <div className="ml-3 md:ml-4 flex-shrink-0">
                      <svg
                        className="h-5 w-5 text-gray-400"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 5l7 7-7 7"
                        />
                      </svg>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 件数表示 */}
        {contacts.length > 0 && (
          <div className="text-sm text-gray-600 text-right">
            全{contacts.length}件
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}

export default function ContactListPage() {
  return (
    <ProtectedRoute>
      <ContactListContent />
    </ProtectedRoute>
  )
}
