'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import ProtectedRoute from '@/components/auth/ProtectedRoute'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/app/contexts/AuthContext'

interface Announcement {
  id: string
  title: string
  content: string
  priority: 'urgent' | 'important' | 'normal'
  published_at: string
  is_read: boolean
}

function AnnouncementsContent() {
  const router = useRouter()
  const { user } = useAuth()
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (user) {
      loadAnnouncements()
    }
  }, [user])

  const loadAnnouncements = async () => {
    if (!user) return

    setLoading(true)
    try {
      // 公開中のお知らせを取得
      const { data: announcementsData, error } = await supabase
        .from('announcements')
        .select('id, title, content, priority, published_at')
        .eq('is_published', true)
        .lte('published_at', new Date().toISOString())
        .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
        .order('published_at', { ascending: false })

      if (error) throw error

      // 既読情報を取得
      const { data: readsData } = await supabase
        .from('announcement_reads')
        .select('announcement_id')
        .eq('user_id', user.id)

      const readIds = new Set(readsData?.map((r) => r.announcement_id) || [])

      // 既読フラグを付与
      const announcementsWithReadStatus = (announcementsData || []).map(
        (announcement) => ({
          ...announcement,
          is_read: readIds.has(announcement.id),
        })
      )

      setAnnouncements(announcementsWithReadStatus)
    } catch (error) {
      console.error('お知らせ取得エラー:', error)
    } finally {
      setLoading(false)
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
    return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`
  }

  const handleAnnouncementClick = (id: string) => {
    router.push(`/dashboard/announcements/${id}`)
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* ヘッダー */}
        <div>
          <h1 className="text-xl font-bold text-gray-900">お知らせ</h1>
          <p className="text-sm text-gray-600 mt-1">
            重要なお知らせや新機能のご案内
          </p>
        </div>

        {/* お知らせ一覧 */}
        <div className="bg-white shadow rounded-lg overflow-hidden">
          {loading ? (
            <div className="text-center py-12">
              <p className="text-sm text-gray-600">読み込み中...</p>
            </div>
          ) : announcements.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-sm text-gray-500">
                現在、お知らせはありません
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-200">
              {announcements.map((announcement) => (
                <div
                  key={announcement.id}
                  onClick={() => handleAnnouncementClick(announcement.id)}
                  className="p-6 hover:bg-gray-50 cursor-pointer transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3 mb-2">
                        {/* 重要度バッジ */}
                        <span
                          className={`inline-flex px-2 py-1 text-xs font-semibold rounded ${getPriorityColor(
                            announcement.priority
                          )}`}
                        >
                          {getPriorityLabel(announcement.priority)}
                        </span>
                        {/* 未読バッジ */}
                        {!announcement.is_read && (
                          <span className="inline-flex px-2 py-1 text-xs font-semibold rounded bg-green-100 text-green-800">
                            未読
                          </span>
                        )}
                        {/* 公開日 */}
                        <span className="text-xs text-gray-500">
                          {formatDate(announcement.published_at)}
                        </span>
                      </div>
                      {/* タイトル */}
                      <h3
                        className={`text-base font-semibold mb-1 ${
                          announcement.is_read
                            ? 'text-gray-700'
                            : 'text-gray-900'
                        }`}
                      >
                        {announcement.title}
                      </h3>
                      {/* 本文プレビュー（最初の100文字） */}
                      <p className="text-sm text-gray-600 line-clamp-2">
                        {announcement.content.substring(0, 100)}
                        {announcement.content.length > 100 && '...'}
                      </p>
                    </div>
                    {/* 矢印アイコン */}
                    <div className="ml-4 flex-shrink-0">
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
        {announcements.length > 0 && (
          <div className="text-sm text-gray-600 text-right">
            全{announcements.length}件
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}

export default function AnnouncementsPage() {
  return (
    <ProtectedRoute>
      <AnnouncementsContent />
    </ProtectedRoute>
  )
}
