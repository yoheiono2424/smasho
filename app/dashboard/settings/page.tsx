'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import ProtectedRoute from '@/components/auth/ProtectedRoute'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { useAuth } from '@/app/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import {
  BuildingOfficeIcon,
  UserCircleIcon,
  BellIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline'

function SettingsContent() {
  const router = useRouter()
  const { user } = useAuth()
  const [planType, setPlanType] = useState<string>('free')

  useEffect(() => {
    if (user) {
      loadPlanInfo()
    }
  }, [user])

  const loadPlanInfo = async () => {
    if (!user) return

    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('plan_type')
        .eq('user_id', user.id)
        .single()

      if (data) {
        setPlanType(data.plan_type || 'free')
      }
    } catch (error) {
      console.error('プラン情報取得エラー:', error)
    }
  }

  const settingsMenu = [
    {
      name: '自社情報設定',
      description: '会社名、ロゴ、住所、振込先情報などを設定',
      icon: BuildingOfficeIcon,
      href: '/dashboard/company',
      color: 'bg-blue-100 text-blue-600',
      show: true,
    },
    {
      name: 'アカウント設定',
      description: 'メールアドレス、パスワード、プラン管理',
      icon: UserCircleIcon,
      href: '/dashboard/settings/account',
      color: 'bg-green-100 text-green-600',
      show: true,
    },
    {
      name: 'チーム管理',
      description: 'メンバーの招待、権限管理、アカウント管理',
      icon: UserGroupIcon,
      href: '/dashboard/settings/team',
      color: 'bg-purple-100 text-purple-600',
      show: planType === 'standard' || planType === 'pro',
    },
    {
      name: '通知設定',
      description: 'メール通知、お知らせの受信設定',
      icon: BellIcon,
      href: '/dashboard/settings/notifications',
      color: 'bg-yellow-100 text-yellow-600',
      show: true,
    },
  ].filter(item => item.show)

  return (
    <DashboardLayout>
      <div className="space-y-4 md:space-y-6">
        {/* ヘッダー */}
        <div>
          <h1 className="text-lg md:text-xl font-bold text-gray-900">設定</h1>
          <p className="text-sm md:text-base text-gray-600 mt-1">
            アカウントとアプリケーションの設定を管理します
          </p>
        </div>

        {/* 設定メニュー */}
        <div className="grid grid-cols-1 gap-3 md:gap-4 sm:grid-cols-2">
          {settingsMenu.map((item) => (
            <button
              key={item.name}
              onClick={() => router.push(item.href)}
              className="relative bg-white shadow rounded-lg p-4 md:p-6 hover:shadow-md active:bg-gray-50 transition-all text-left"
            >

              <div className="flex items-start space-x-3 md:space-x-4">
                {/* アイコン */}
                <div className={`flex-shrink-0 p-3 rounded-lg ${item.color}`}>
                  <item.icon className="h-6 w-6" />
                </div>

                {/* コンテンツ */}
                <div className="flex-1">
                  <h3 className="text-base font-semibold text-gray-900 mb-1">
                    {item.name}
                  </h3>
                  <p className="text-sm text-gray-600">{item.description}</p>
                </div>

                {/* 矢印アイコン */}
                <div className="flex-shrink-0">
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
            </button>
          ))}
        </div>
      </div>
    </DashboardLayout>
  )
}

export default function SettingsPage() {
  return (
    <ProtectedRoute>
      <SettingsContent />
    </ProtectedRoute>
  )
}
