'use client'

import { useState, useEffect, use } from 'react'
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
  message: string
  status: string
  created_at: string
  user_id: string
}

interface Reply {
  id: string
  message: string
  created_at: string
  replied_by: string | null
  is_internal_note: boolean
}

function ContactDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter()
  const { user } = useAuth()
  const resolvedParams = use(params)
  const [contact, setContact] = useState<Contact | null>(null)
  const [replies, setReplies] = useState<Reply[]>([])
  const [loading, setLoading] = useState(true)
  const [replyMessage, setReplyMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (user && resolvedParams.id) {
      loadContact()
      loadReplies()
    }
  }, [user, resolvedParams.id])

  const loadContact = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('contacts')
        .select('*')
        .eq('id', resolvedParams.id)
        .eq('user_id', user?.id)
        .single()

      if (error) throw error

      setContact(data)
    } catch (error) {
      console.error('お問い合わせ取得エラー:', error)
    } finally {
      setLoading(false)
    }
  }

  const loadReplies = async () => {
    try {
      const { data, error } = await supabase
        .from('contact_replies')
        .select('*')
        .eq('contact_id', resolvedParams.id)
        .eq('is_internal_note', false)
        .order('created_at', { ascending: true })

      if (error) throw error

      setReplies(data || [])
    } catch (error) {
      console.error('返信取得エラー:', error)
    }
  }

  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !replyMessage.trim()) return

    setSubmitting(true)
    setError('')

    try {
      const { error: insertError } = await supabase
        .from('contact_replies')
        .insert({
          contact_id: resolvedParams.id,
          replied_by: user.id,
          message: replyMessage,
          is_internal_note: false,
        })

      if (insertError) throw insertError

      // 返信をリロード
      await loadReplies()
      setReplyMessage('')
    } catch (err) {
      console.error('返信送信エラー:', err)
      setError('返信の送信に失敗しました。もう一度お試しください。')
    } finally {
      setSubmitting(false)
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
    return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 ${date.getHours()}:${date.getMinutes().toString().padStart(2, '0')}`
  }

  const isUserReply = (reply: Reply) => {
    return reply.replied_by === contact?.user_id
  }

  if (loading) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <p className="text-sm text-gray-600">読み込み中...</p>
        </div>
      </DashboardLayout>
    )
  }

  if (!contact) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <p className="text-sm text-gray-500 mb-4">
            お問い合わせが見つかりませんでした
          </p>
          <Button onClick={() => router.push('/dashboard/contact')}>
            お問い合わせ一覧に戻る
          </Button>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* 戻るボタン */}
        <div>
          <button
            onClick={() => router.push('/dashboard/contact')}
            className="text-sm text-gray-600 hover:text-gray-900 flex items-center"
          >
            <svg
              className="h-4 w-4 mr-1"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
            お問い合わせ一覧に戻る
          </button>
        </div>

        {/* お問い合わせ詳細 */}
        <div className="bg-white shadow rounded-lg p-6">
          {/* ヘッダー */}
          <div className="mb-6 pb-6 border-b border-gray-200">
            <div className="flex items-center space-x-3 mb-3">
              {/* ステータスバッジ */}
              <span
                className={`inline-flex px-3 py-1 text-sm font-semibold rounded ${getStatusColor(
                  contact.status
                )}`}
              >
                {getStatusLabel(contact.status)}
              </span>
              {/* カテゴリバッジ */}
              <span className="inline-flex px-3 py-1 text-sm font-semibold rounded bg-gray-100 text-gray-700">
                {getCategoryLabel(contact.category)}
              </span>
            </div>
            {/* 件名 */}
            <h1 className="text-2xl font-bold text-gray-900 mb-2">
              {contact.subject}
            </h1>
            {/* 送信日 */}
            <p className="text-sm text-gray-500">
              送信日: {formatDate(contact.created_at)}
            </p>
          </div>

          {/* 対応履歴 */}
          <div className="space-y-6">
            {/* 最初のお問い合わせ */}
            <div className="border-l-4 border-blue-500 pl-4">
              <div className="flex items-center space-x-2 mb-2">
                <span className="inline-flex px-2 py-1 text-xs font-semibold rounded bg-blue-100 text-blue-800">
                  あなた
                </span>
                <span className="text-sm text-gray-500">
                  {formatDate(contact.created_at)}
                </span>
              </div>
              <div className="whitespace-pre-wrap text-gray-700">
                {contact.message}
              </div>
            </div>

            {/* 返信 */}
            {replies.map((reply) => (
              <div
                key={reply.id}
                className={`border-l-4 pl-4 ${
                  isUserReply(reply) ? 'border-blue-500' : 'border-green-500'
                }`}
              >
                <div className="flex items-center space-x-2 mb-2">
                  <span
                    className={`inline-flex px-2 py-1 text-xs font-semibold rounded ${
                      isUserReply(reply)
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-green-100 text-green-800'
                    }`}
                  >
                    {isUserReply(reply) ? 'あなた' : 'サポート'}
                  </span>
                  <span className="text-sm text-gray-500">
                    {formatDate(reply.created_at)}
                  </span>
                </div>
                <div className="whitespace-pre-wrap text-gray-700">
                  {reply.message}
                </div>
              </div>
            ))}

            {/* 返信がまだない場合 */}
            {replies.length === 0 && contact.status === 'pending' && (
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-center">
                <p className="text-gray-600">
                  担当者が確認中です。しばらくお待ちください。
                </p>
              </div>
            )}
          </div>
        </div>

        {/* 返信フォーム */}
        {contact.status !== 'resolved' && (
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              返信を送信
            </h2>

            {/* エラーメッセージ */}
            {error && (
              <div className="mb-4 bg-red-50 border border-red-200 rounded-lg p-4">
                <p className="text-red-800">{error}</p>
              </div>
            )}

            <form onSubmit={handleReplySubmit}>
              <div className="space-y-4">
                <div>
                  <textarea
                    value={replyMessage}
                    onChange={(e) => setReplyMessage(e.target.value)}
                    rows={4}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="返信内容を入力してください"
                    required
                  />
                </div>
                <div className="flex justify-end">
                  <Button type="submit" disabled={submitting}>
                    {submitting ? '送信中...' : '返信を送信'}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* 解決済みの場合のメッセージ */}
        {contact.status === 'resolved' && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <p className="text-green-800">
              このお問い合わせは解決済みです。新しいお問い合わせが必要な場合は、新規お問い合わせを作成してください。
            </p>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}

export default function ContactDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <ProtectedRoute>
      <ContactDetailContent params={params} />
    </ProtectedRoute>
  )
}
