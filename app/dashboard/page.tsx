'use client'

import ProtectedRoute from '@/components/auth/ProtectedRoute'
import DashboardLayout from '@/components/layout/DashboardLayout'
import AnnouncementBanner from '@/components/announcements/AnnouncementBanner'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useTeamRole } from '@/app/hooks/useTeamRole'
import {
  DocumentTextIcon,
  UsersIcon,
  BuildingOfficeIcon,
  BanknotesIcon,
} from '@heroicons/react/24/outline'

interface UsageStats {
  documentsCount: number
  customersCount: number
  documentsLimit: number
  customersLimit: number
  nextResetDate: string
  planType: string
}

function DashboardContent() {
  const [stats, setStats] = useState<UsageStats | null>(null)
  const [loading, setLoading] = useState(true)
  const { role, organizationId, loading: roleLoading } = useTeamRole()

  useEffect(() => {
    if (roleLoading) return

    async function fetchUsageStats() {
      try {
        console.log('📊 使用量データ取得開始')

        const { data: { user }, error: userError } = await supabase.auth.getUser()
        if (userError) {
          console.error('❌ ユーザー取得エラー:', userError)
          setLoading(false)
          return
        }
        if (!user) {
          console.warn('⚠️ ユーザーが見つかりません')
          setLoading(false)
          return
        }

        console.log('✅ ユーザー取得成功:', user.id)
        console.log('👤 ユーザー役割:', role)

        // TODO: Phase 2-2実装時に変更
        // 現在は作成数を表示しているが、将来的には送付済み数（メール送付またはPDFダウンロード）を表示する
        // document_usage_logsテーブルから集計する予定

        // 見積書の総数を取得（削除済み含む）
        // TODO: 将来的には送付済み数のみカウント
        // メンバーの場合は自分が作成したデータのみ、オーナー/管理者の場合は組織全体のデータ
        let estimatesQuery = supabase
          .from('estimates')
          .select('*', { count: 'exact', head: true })

        if (role === 'member') {
          estimatesQuery = estimatesQuery.eq('user_id', user.id)
        } else {
          estimatesQuery = estimatesQuery.eq('organization_id', organizationId)
        }

        const { count: estimatesCount, error: estimatesError } = await estimatesQuery

        if (estimatesError) {
          console.error('❌ 見積書取得エラー:', estimatesError)
        } else {
          console.log('✅ 見積書件数:', estimatesCount)
        }

        // 請求書の総数を取得（削除済み含む）
        // TODO: 将来的には送付済み数のみカウント
        let invoicesQuery = supabase
          .from('invoices')
          .select('*', { count: 'exact', head: true })

        if (role === 'member') {
          invoicesQuery = invoicesQuery.eq('user_id', user.id)
        } else {
          invoicesQuery = invoicesQuery.eq('organization_id', organizationId)
        }

        const { count: invoicesCount, error: invoicesError } = await invoicesQuery

        if (invoicesError) {
          console.error('❌ 請求書取得エラー:', invoicesError)
        } else {
          console.log('✅ 請求書件数:', invoicesCount)
        }

        // 顧客数を取得（削除済み除く）
        // 顧客は組織で共有なので、常に組織全体のデータを取得
        const { count: customersCount, error: customersError } = await supabase
          .from('customers')
          .select('*', { count: 'exact', head: true })
          .eq('organization_id', organizationId)
          .eq('is_deleted', false)

        if (customersError) {
          console.error('❌ 顧客取得エラー:', customersError)
        } else {
          console.log('✅ 顧客数:', customersCount)
        }

        // 見積書 + 請求書の合計
        // TODO: Phase 2-2実装時に送付済み数に変更
        const documentsCount = (estimatesCount || 0) + (invoicesCount || 0)

        // 仮で無料プランとして設定（Phase 3で実際のプラン情報を取得）
        const planType = 'free' as 'free' | 'standard' | 'pro'

        // プラン別の上限設定
        let documentsLimit = 10
        let customersLimit = 10

        if (planType === 'standard') {
          documentsLimit = 30
          customersLimit = 999999 // 無制限（実質的に大きな数）
        } else if (planType === 'pro') {
          documentsLimit = 999999 // 無制限（実質的に大きな数）
          customersLimit = 999999 // 無制限（実質的に大きな数）
        }

        // 次回リセット日を計算（ユーザー登録日 + 1ヶ月）
        const userCreatedAt = new Date(user.created_at)
        const nextReset = new Date(userCreatedAt)
        nextReset.setMonth(nextReset.getMonth() + 1)
        const nextResetDate = nextReset.toLocaleDateString('ja-JP', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit'
        })

        setStats({
          documentsCount,
          customersCount: customersCount || 0,
          documentsLimit,
          customersLimit,
          nextResetDate,
          planType
        })

        console.log('✅ 使用量データセット完了:', {
          documentsCount,
          customersCount: customersCount || 0,
          documentsLimit,
          customersLimit,
          nextResetDate,
          planType
        })
      } catch (error) {
        console.error('❌ 使用量データの取得エラー:', error)
      } finally {
        setLoading(false)
        console.log('✅ ローディング終了')
      }
    }

    fetchUsageStats()
  }, [roleLoading, role, organizationId])

  // プログレスバーの色を計算
  const getProgressColor = (current: number, limit: number) => {
    const percentage = (current / limit) * 100
    if (percentage >= 100) return 'bg-red-500'
    if (percentage >= 80) return 'bg-yellow-500'
    return 'bg-blue-500'
  }

  // プラン名の表示用テキスト
  const getPlanName = (planType: string) => {
    switch (planType) {
      case 'free':
        return '無料プラン'
      case 'standard':
        return 'Standardプラン'
      case 'pro':
        return 'Proプラン'
      default:
        return '無料プラン'
    }
  }

  // 無制限かどうかを判定
  const isDocumentsUnlimited = (planType: string) => {
    return planType === 'pro'
  }

  const isCustomersUnlimited = (planType: string) => {
    return planType === 'standard' || planType === 'pro'
  }

  return (
    <DashboardLayout>
      <div className="space-y-3 md:space-y-6">
        {/* お知らせバナー */}
        <AnnouncementBanner />

        {/* 使用量統計（概要） */}
        <div>
          <h3 className="text-sm md:text-lg font-semibold text-gray-900 mb-2 md:mb-4">
            概要
          </h3>
          {loading ? (
            <div className="bg-white rounded-lg shadow p-4 md:p-6">
              <p className="text-gray-500">読み込み中...</p>
            </div>
          ) : stats ? (
            <div className="grid grid-cols-2 gap-2 md:gap-4">
              {/* 見積書・請求書の使用量 */}
              <div className="bg-white rounded-lg shadow p-3 md:p-6 active:bg-gray-50 transition-colors">
                <div className="mb-2">
                  <p className="text-xs md:text-sm text-gray-600 mb-1">📊 見積・請求書</p>
                  <p className="text-lg md:text-2xl font-bold text-gray-900">
                    {isDocumentsUnlimited(stats.planType)
                      ? `${stats.documentsCount}件`
                      : `${stats.documentsCount} / ${stats.documentsLimit}件`
                    }
                  </p>
                </div>

                {/* プログレスバー（上限がある場合のみ） */}
                {!isDocumentsUnlimited(stats.planType) && (
                  <>
                    <div className="w-full bg-gray-200 rounded-full h-2 mb-1">
                      <div
                        className={`h-2 rounded-full ${getProgressColor(stats.documentsCount, stats.documentsLimit)}`}
                        style={{
                          width: `${Math.min((stats.documentsCount / stats.documentsLimit) * 100, 100)}%`
                        }}
                      ></div>
                    </div>
                    {stats.documentsCount >= stats.documentsLimit && (
                      <p className="text-xs text-red-600 mb-1">
                        上限到達
                      </p>
                    )}
                  </>
                )}

                {/* プラン名とリセット日 */}
                <p className="text-xs text-gray-500 mt-1">
                  {getPlanName(stats.planType)}
                  {isDocumentsUnlimited(stats.planType)
                    ? '（無制限）'
                    : ''
                  }
                </p>
              </div>

              {/* 顧客数の使用量 */}
              <div className="bg-white rounded-lg shadow p-3 md:p-6 active:bg-gray-50 transition-colors">
                <div className="mb-2">
                  <p className="text-xs md:text-sm text-gray-600 mb-1">👥 顧客</p>
                  <p className="text-lg md:text-2xl font-bold text-gray-900">
                    {isCustomersUnlimited(stats.planType)
                      ? `${stats.customersCount}社`
                      : `${stats.customersCount} / ${stats.customersLimit}社`
                    }
                  </p>
                </div>

                {/* プログレスバー（上限がある場合のみ） */}
                {!isCustomersUnlimited(stats.planType) && (
                  <div className="w-full bg-gray-200 rounded-full h-2 mb-1">
                    <div
                      className={`h-2 rounded-full ${getProgressColor(stats.customersCount, stats.customersLimit)}`}
                      style={{
                        width: `${Math.min((stats.customersCount / stats.customersLimit) * 100, 100)}%`
                      }}
                    ></div>
                  </div>
                )}

                {/* プラン名 */}
                <p className="text-xs text-gray-500 mt-1">
                  {getPlanName(stats.planType)}
                  {isCustomersUnlimited(stats.planType) ? '（無制限）' : ''}
                </p>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-lg shadow p-4 md:p-6">
              <p className="text-gray-500">データを取得できませんでした</p>
            </div>
          )}
        </div>

        {/* クイックアクション */}
        <div>
          <h3 className="text-sm md:text-lg font-semibold text-gray-900 mb-2 md:mb-4">
            クイックアクション
          </h3>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 md:gap-6">
            <Link
              href="/dashboard/estimates/new"
              className="bg-white rounded-lg shadow p-3 md:p-6 hover:shadow-lg active:bg-gray-50 transition-all min-h-[100px] md:min-h-[120px] flex flex-col items-center text-center justify-center"
            >
              <DocumentTextIcon className="h-6 w-6 text-purple-600 mb-2 md:mb-4" />
              <h4 className="text-sm md:text-lg font-semibold text-gray-900 mb-1">
                見積書作成
              </h4>
              <p className="text-gray-600 text-xs md:text-sm hidden md:block">
                見積書の作成・管理
              </p>
            </Link>

            <Link
              href="/dashboard/invoices/new"
              className="bg-white rounded-lg shadow p-3 md:p-6 hover:shadow-lg active:bg-gray-50 transition-all min-h-[100px] md:min-h-[120px] flex flex-col items-center text-center justify-center"
            >
              <BanknotesIcon className="h-6 w-6 text-orange-600 mb-2 md:mb-4" />
              <h4 className="text-sm md:text-lg font-semibold text-gray-900 mb-1">
                請求書作成
              </h4>
              <p className="text-gray-600 text-xs md:text-sm hidden md:block">
                請求書の作成・管理
              </p>
            </Link>

            <Link
              href="/dashboard/customers"
              className="bg-white rounded-lg shadow p-3 md:p-6 hover:shadow-lg active:bg-gray-50 transition-all min-h-[100px] md:min-h-[120px] flex flex-col items-center text-center justify-center"
            >
              <UsersIcon className="h-6 w-6 text-green-600 mb-2 md:mb-4" />
              <h4 className="text-sm md:text-lg font-semibold text-gray-900 mb-1">
                顧客管理
              </h4>
              <p className="text-gray-600 text-xs md:text-sm hidden md:block">
                顧客情報の登録・管理
              </p>
            </Link>

            <Link
              href="/dashboard/company"
              className="bg-white rounded-lg shadow p-3 md:p-6 hover:shadow-lg active:bg-gray-50 transition-all min-h-[100px] md:min-h-[120px] flex flex-col items-center text-center justify-center"
            >
              <BuildingOfficeIcon className="h-6 w-6 text-blue-600 mb-2 md:mb-4" />
              <h4 className="text-sm md:text-lg font-semibold text-gray-900 mb-1">
                自社情報設定
              </h4>
              <p className="text-gray-600 text-xs md:text-sm hidden md:block">
                会社情報やロゴを登録
              </p>
            </Link>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}

export default function DashboardPage() {
  return (
    <ProtectedRoute>
      <DashboardContent />
    </ProtectedRoute>
  )
}
