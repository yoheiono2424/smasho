'use client'

import { useAuth } from '@/app/contexts/AuthContext'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Sidebar from './Sidebar'
import MobileTabBar from './MobileTabBar'
import { BellIcon } from '@heroicons/react/24/outline'

interface DashboardLayoutProps {
  children: React.ReactNode
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const { user, signOut } = useAuth()
  const router = useRouter()

  const handleSignOut = async () => {
    await signOut()
    router.push('/login')
  }

  return (
    <div className="flex h-screen bg-gray-100">
      {/* サイドバー（PC/タブレット - スマホでは非表示） */}
      <div className="hidden md:flex h-full">
        <Sidebar />
      </div>

      {/* メインコンテンツエリア */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* ヘッダー */}
        <header className="bg-white shadow-sm">
          <div className="px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
            {/* スマホ用ヘッダー（767px以下） */}
            <div className="md:hidden w-full flex justify-between items-center">
              {/* ロゴ */}
              <Link href="/dashboard" className="text-xl font-bold text-gray-900">
                QuickBill
              </Link>

              {/* ベルマーク */}
              <button
                onClick={() => router.push('/dashboard/announcements')}
                className="relative p-2 text-gray-600 hover:text-gray-900 transition-colors"
                aria-label="お知らせ"
              >
                <BellIcon className="h-6 w-6" />
              </button>
            </div>

            {/* PC/タブレット用ヘッダー（768px以上） - 元のまま */}
            <div className="hidden md:flex w-full justify-between items-center">
              <div className="flex-1"></div>
              <div className="flex items-center space-x-4">
                <span className="text-sm text-gray-600">{user?.email}</span>
                <button
                  onClick={handleSignOut}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors"
                >
                  ログアウト
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* メインコンテンツ */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-20 md:pb-8">
          {children}
        </main>
      </div>

      {/* 下部タブバー（スマホのみ） */}
      <MobileTabBar />
    </div>
  )
}
