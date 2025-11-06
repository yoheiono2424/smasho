'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import ProtectedRoute from '@/components/auth/ProtectedRoute'
import DashboardLayout from '@/components/layout/DashboardLayout'
import Toggle from '@/components/ui/Toggle'
import { useAuth } from '@/app/contexts/AuthContext'
import { supabase } from '@/lib/supabase'

interface NotificationSettings {
  notify_all_announcements: boolean
  notify_urgent_announcements: boolean
  notify_contact_reply: boolean
  notify_contact_status_change: boolean
  notify_document_viewed: boolean
  notify_document_downloaded: boolean
}

function NotificationSettingsContent() {
  const router = useRouter()
  const { user } = useAuth()

  const [settings, setSettings] = useState<NotificationSettings>({
    notify_all_announcements: true,
    notify_urgent_announcements: true,
    notify_contact_reply: true,
    notify_contact_status_change: false,
    notify_document_viewed: true,
    notify_document_downloaded: true,
  })

  const [planType, setPlanType] = useState('free')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (user) {
      loadSettings()
    }
  }, [user])

  const loadSettings = async () => {
    if (!user) return

    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('notification_settings')
        .select('*')
        .eq('user_id', user.id)
        .single()

      if (error) {
        // 設定が存在しない場合はデフォルト値で作成
        if (error.code === 'PGRST116') {
          const { error: insertError } = await supabase
            .from('notification_settings')
            .insert({
              user_id: user.id,
              notify_all_announcements: true,
              notify_urgent_announcements: true,
              notify_contact_reply: true,
              notify_contact_status_change: false,
              notify_document_viewed: true,
              notify_document_downloaded: true,
            })

          if (insertError) throw insertError
        } else {
          throw error
        }
      } else {
        setSettings({
          notify_all_announcements: data.notify_all_announcements,
          notify_urgent_announcements: data.notify_urgent_announcements,
          notify_contact_reply: data.notify_contact_reply,
          notify_contact_status_change: data.notify_contact_status_change,
          notify_document_viewed: data.notify_document_viewed,
          notify_document_downloaded: data.notify_document_downloaded,
        })
      }
    } catch (error) {
      console.error('通知設定読み込みエラー:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleToggle = async (key: keyof NotificationSettings, value: boolean) => {
    setSaving(true)
    setMessage('')

    try {
      const { error } = await supabase
        .from('notification_settings')
        .update({ [key]: value })
        .eq('user_id', user?.id)

      if (error) throw error

      setSettings(prev => ({ ...prev, [key]: value }))
      setMessage('設定を保存しました')

      setTimeout(() => setMessage(''), 3000)
    } catch (error) {
      console.error('通知設定保存エラー:', error)
      alert('設定の保存に失敗しました')
    } finally {
      setSaving(false)
    }
  }

  const isPro = planType === 'pro'

  if (loading) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <p className="text-sm text-gray-600">読み込み中...</p>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* 戻るボタン */}
        <button
          onClick={() => router.push('/dashboard/settings')}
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
          設定に戻る
        </button>

        {/* ヘッダー */}
        <div>
          <h1 className="text-xl font-bold text-gray-900">通知設定</h1>
          <p className="text-sm text-gray-600 mt-1">
            メール通知の受信設定を管理します
          </p>
        </div>

        {/* 保存メッセージ */}
        {message && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <p className="text-green-800">{message}</p>
          </div>
        )}

        {/* メール機能未実装の注意 */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <p className="text-blue-800 text-sm">
            ※ メール通知機能はPhase 3で実装予定です。現在は設定の保存のみ可能です。
          </p>
        </div>

        {/* A. お知らせ通知 */}
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">お知らせ通知</h2>

          <div className="space-y-4">
            {/* 全てのお知らせ */}
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <h3 className="text-sm font-medium text-gray-900">
                  新しいお知らせが投稿されたら通知
                </h3>
                <p className="text-xs text-gray-500 mt-1">
                  全てのお知らせ（緊急、重要、通常）をメールで受信します
                </p>
              </div>
              <Toggle
                enabled={settings.notify_all_announcements}
                onChange={(value) => handleToggle('notify_all_announcements', value)}
                disabled={saving}
              />
            </div>

            {/* 緊急のみ */}
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <h3 className="text-sm font-medium text-gray-900">
                  緊急度の高いお知らせのみ通知
                </h3>
                <p className="text-xs text-gray-500 mt-1">
                  緊急度の高いお知らせのみメールで受信します
                </p>
              </div>
              <Toggle
                enabled={settings.notify_urgent_announcements}
                onChange={(value) => handleToggle('notify_urgent_announcements', value)}
                disabled={saving}
              />
            </div>
          </div>
        </div>

        {/* B. お問い合わせ通知 */}
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">お問い合わせ通知</h2>

          <div className="space-y-4">
            {/* 管理者返信 */}
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <h3 className="text-sm font-medium text-gray-900">
                  管理者から返信があったら通知
                </h3>
                <p className="text-xs text-gray-500 mt-1">
                  お問い合わせへの返信をメールで受信します
                </p>
              </div>
              <Toggle
                enabled={settings.notify_contact_reply}
                onChange={(value) => handleToggle('notify_contact_reply', value)}
                disabled={saving}
              />
            </div>

            {/* ステータス変更 */}
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <h3 className="text-sm font-medium text-gray-900">
                  ステータスが変更されたら通知
                </h3>
                <p className="text-xs text-gray-500 mt-1">
                  未対応→対応中→完了の変更時にメールで受信します
                </p>
              </div>
              <Toggle
                enabled={settings.notify_contact_status_change}
                onChange={(value) => handleToggle('notify_contact_status_change', value)}
                disabled={saving}
              />
            </div>
          </div>
        </div>

        {/* C. 見積書・請求書通知（Pro機能） */}
        <div className="bg-white shadow rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">
              見積書・請求書通知
            </h2>
            {!isPro && (
              <span className="inline-flex px-2 py-1 text-xs font-semibold rounded bg-purple-100 text-purple-600">
                Pro機能
              </span>
            )}
          </div>

          {!isPro && (
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 mb-4">
              <p className="text-sm text-gray-700">
                この機能はProプラン限定です。プランをアップグレードしてご利用ください。
              </p>
            </div>
          )}

          <div className="space-y-4">
            {/* 閲覧通知 */}
            <div className={`flex items-center justify-between ${!isPro ? 'opacity-50' : ''}`}>
              <div className="flex-1">
                <h3 className="text-sm font-medium text-gray-900">
                  見積書が閲覧されたら通知
                </h3>
                <p className="text-xs text-gray-500 mt-1">
                  共有した見積書が閲覧された時にメールで受信します
                </p>
              </div>
              <Toggle
                enabled={settings.notify_document_viewed}
                onChange={(value) => handleToggle('notify_document_viewed', value)}
                disabled={saving || !isPro}
              />
            </div>

            {/* ダウンロード通知 */}
            <div className={`flex items-center justify-between ${!isPro ? 'opacity-50' : ''}`}>
              <div className="flex-1">
                <h3 className="text-sm font-medium text-gray-900">
                  見積書がダウンロードされたら通知
                </h3>
                <p className="text-xs text-gray-500 mt-1">
                  共有した見積書がダウンロードされた時にメールで受信します
                </p>
              </div>
              <Toggle
                enabled={settings.notify_document_downloaded}
                onChange={(value) => handleToggle('notify_document_downloaded', value)}
                disabled={saving || !isPro}
              />
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}

export default function NotificationSettingsPage() {
  return (
    <ProtectedRoute>
      <NotificationSettingsContent />
    </ProtectedRoute>
  )
}
