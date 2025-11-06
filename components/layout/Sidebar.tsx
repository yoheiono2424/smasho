'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  HomeIcon,
  UsersIcon,
  DocumentTextIcon,
  BanknotesIcon,
  BellIcon,
  QuestionMarkCircleIcon,
  Cog6ToothIcon,
  ClockIcon
} from '@heroicons/react/24/outline'
import { useAuth } from '@/app/contexts/AuthContext'
import { supabase } from '@/lib/supabase'

interface NavItem {
  name: string
  href: string
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>
  show?: boolean
}

export default function Sidebar() {
  const pathname = usePathname()
  const { user } = useAuth()
  const [planType, setPlanType] = useState<string>('free')

  // プラン情報を取得
  useEffect(() => {
    if (user) {
      loadPlanInfo()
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
    }
  }

  const navigation: NavItem[] = [
    { name: 'ダッシュボード', href: '/dashboard', icon: HomeIcon },
    { name: '見積書', href: '/dashboard/estimates', icon: DocumentTextIcon },
    { name: '請求書', href: '/dashboard/invoices', icon: BanknotesIcon },
    { name: '定期請求管理', href: '/dashboard/recurring-invoices', icon: ClockIcon, show: planType === 'pro' },
    { name: '顧客管理', href: '/dashboard/customers', icon: UsersIcon },
    { name: 'お知らせ', href: '/dashboard/announcements', icon: BellIcon },
    { name: 'お問い合わせ', href: '/dashboard/contact', icon: QuestionMarkCircleIcon },
    { name: '設定', href: '/dashboard/settings', icon: Cog6ToothIcon },
  ].filter(item => item.show !== false)

  return (
    <div className="flex flex-col w-64 bg-gray-900">
      {/* ロゴ */}
      <div className="flex items-center h-16 flex-shrink-0 px-4 bg-gray-900">
        <h1 className="text-xl font-bold text-white">QuickBill AI</h1>
      </div>

      {/* ナビゲーション */}
      <nav className="flex-1 px-2 py-4 space-y-1">
        {navigation.map((item) => {
          const isActive = pathname === item.href
          const Icon = item.icon

          return (
            <Link
              key={item.name}
              href={item.href}
              className={`
                group flex items-center px-2 py-2 text-sm font-medium rounded-md
                ${isActive
                  ? 'bg-gray-800 text-white'
                  : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                }
              `}
            >
              <Icon
                className={`
                  mr-3 h-6 w-6 flex-shrink-0
                  ${isActive ? 'text-white' : 'text-gray-400 group-hover:text-gray-300'}
                `}
              />
              {item.name}
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
