'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { XMarkIcon } from '@heroicons/react/24/outline'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/app/contexts/AuthContext'

interface Announcement {
  id: string
  title: string
  priority: 'urgent' | 'important' | 'normal'
}

export default function AnnouncementBanner() {
  const { user } = useAuth()
  const [announcement, setAnnouncement] = useState<Announcement | null>(null)
  const [isVisible, setIsVisible] = useState(true)

  useEffect(() => {
    if (user) {
      fetchLatestAnnouncement()
    }
  }, [user])

  const fetchLatestAnnouncement = async () => {
    if (!user) return

    try {
      // 公開中のお知らせを取得（公開期限内かつ未読）
      const { data: announcements, error } = await supabase
        .from('announcements')
        .select('id, title, priority')
        .eq('is_published', true)
        .lte('published_at', new Date().toISOString())
        .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
        .order('published_at', { ascending: false })
        .limit(1)

      if (error) {
        console.error('お知らせ取得エラー:', error)
        return
      }

      if (announcements && announcements.length > 0) {
        // 既読チェック
        const { data: readData } = await supabase
          .from('announcement_reads')
          .select('id')
          .eq('announcement_id', announcements[0].id)
          .eq('user_id', user.id)
          .single()

        // 未読の場合のみ表示
        if (!readData) {
          setAnnouncement(announcements[0] as Announcement)
        }
      }
    } catch (error) {
      console.error('お知らせ取得エラー:', error)
    }
  }

  const handleClose = async () => {
    if (!announcement || !user) return

    // 既読としてマーク
    try {
      await supabase.from('announcement_reads').insert({
        announcement_id: announcement.id,
        user_id: user.id,
      })
    } catch (error) {
      console.error('既読登録エラー:', error)
    }

    setIsVisible(false)
  }

  if (!isVisible || !announcement) return null

  // 重要度別のスタイル
  const getBackgroundColor = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return 'bg-red-50 border-red-200'
      case 'important':
        return 'bg-yellow-50 border-yellow-200'
      case 'normal':
        return 'bg-blue-50 border-blue-200'
      default:
        return 'bg-gray-50 border-gray-200'
    }
  }

  const getTextColor = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return 'text-red-800'
      case 'important':
        return 'text-yellow-800'
      case 'normal':
        return 'text-blue-800'
      default:
        return 'text-gray-800'
    }
  }

  const getIcon = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return '🔴'
      case 'important':
        return '🟡'
      case 'normal':
        return '🔵'
      default:
        return '📢'
    }
  }

  return (
    <div
      className={`relative rounded-lg border p-4 mb-6 ${getBackgroundColor(
        announcement.priority
      )}`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3 flex-1">
          <span className="text-xl">{getIcon(announcement.priority)}</span>
          <div className="flex-1">
            <p className={`font-semibold ${getTextColor(announcement.priority)}`}>
              {announcement.title}
            </p>
          </div>
          <Link
            href={`/dashboard/announcements/${announcement.id}`}
            className={`text-sm font-medium hover:underline ${getTextColor(
              announcement.priority
            )}`}
          >
            詳細を見る →
          </Link>
        </div>
        <button
          onClick={handleClose}
          className={`ml-4 p-1 rounded hover:bg-white/50 transition-colors ${getTextColor(
            announcement.priority
          )}`}
          aria-label="閉じる"
        >
          <XMarkIcon className="h-5 w-5" />
        </button>
      </div>
    </div>
  )
}
