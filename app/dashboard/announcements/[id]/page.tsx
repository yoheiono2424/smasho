'use client'

import { useState, useEffect, use } from 'react'
import { useRouter } from 'next/navigation'
import ProtectedRoute from '@/components/auth/ProtectedRoute'
import DashboardLayout from '@/components/layout/DashboardLayout'
import Button from '@/components/ui/Button'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/app/contexts/AuthContext'

interface Announcement {
  id: string
  title: string
  content: string
  priority: 'urgent' | 'important' | 'normal'
  published_at: string
}

function AnnouncementDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter()
  const { user } = useAuth()
  const resolvedParams = use(params)
  const [announcement, setAnnouncement] = useState<Announcement | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (user && resolvedParams.id) {
      loadAnnouncement()
      markAsRead()
    }
  }, [user, resolvedParams.id])

  const loadAnnouncement = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('announcements')
        .select('id, title, content, priority, published_at')
        .eq('id', resolvedParams.id)
        .eq('is_published', true)
        .single()

      if (error) throw error

      setAnnouncement(data)
    } catch (error) {
      console.error('お知らせ取得エラー:', error)
    } finally {
      setLoading(false)
    }
  }

  const markAsRead = async () => {
    if (!user) return

    try {
      // 既読として登録（重複は無視）
      await supabase.from('announcement_reads').upsert(
        {
          announcement_id: resolvedParams.id,
          user_id: user.id,
        },
        {
          onConflict: 'announcement_id,user_id',
          ignoreDuplicates: true,
        }
      )
    } catch (error) {
      console.error('既読登録エラー:', error)
    }
  }

  const getPriorityLabel = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return '🔴 緊急'
      case 'important':
        return '🟡 重要'
      case 'normal':
        return '🔵 通常'
      default:
        return '📢'
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return 'text-red-600 bg-red-50'
      case 'important':
        return 'text-yellow-600 bg-yellow-50'
      case 'normal':
        return 'text-blue-600 bg-blue-50'
      default:
        return 'text-gray-600 bg-gray-50'
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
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

  if (!announcement) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <p className="text-sm text-gray-500 mb-4">
            お知らせが見つかりませんでした
          </p>
          <Button onClick={() => router.push('/dashboard/announcements')}>
            お知らせ一覧に戻る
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
            onClick={() => router.push('/dashboard/announcements')}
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
            お知らせ一覧に戻る
          </button>
        </div>

        {/* お知らせ詳細 */}
        <div className="bg-white shadow rounded-lg p-6">
          {/* ヘッダー */}
          <div className="mb-6">
            <div className="flex items-center space-x-3 mb-3">
              {/* 重要度バッジ */}
              <span
                className={`inline-flex px-3 py-1 text-sm font-semibold rounded ${getPriorityColor(
                  announcement.priority
                )}`}
              >
                {getPriorityLabel(announcement.priority)}
              </span>
              {/* 公開日 */}
              <span className="text-sm text-gray-500">
                {formatDate(announcement.published_at)}
              </span>
            </div>
            {/* タイトル */}
            <h1 className="text-2xl font-bold text-gray-900">
              {announcement.title}
            </h1>
          </div>

          {/* 本文 */}
          <div className="prose prose-sm max-w-none">
            <div className="whitespace-pre-wrap text-gray-700">
              {announcement.content}
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}

export default function AnnouncementDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <ProtectedRoute>
      <AnnouncementDetailContent params={params} />
    </ProtectedRoute>
  )
}
