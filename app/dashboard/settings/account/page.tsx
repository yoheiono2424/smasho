'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import ProtectedRoute from '@/components/auth/ProtectedRoute'
import DashboardLayout from '@/components/layout/DashboardLayout'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import { useAuth } from '@/app/contexts/AuthContext'
import { supabase } from '@/lib/supabase'

function AccountSettingsContent() {
  const router = useRouter()
  const { user } = useAuth()

  // 基本情報
  const [email, setEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  // プラン情報
  const [planInfo, setPlanInfo] = useState({
    planType: 'free',
    estimatesCount: 0,
    estimatesLimit: 10,
    invoicesCount: 0,
    invoicesLimit: 10,
    customersCount: 0,
    customersLimit: 50
  })

  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (user) {
      setEmail(user.email || '')
      loadPlanInfo()
    }
  }, [user])

  const loadPlanInfo = async () => {
    if (!user) return

    try {
      // TODO: Phase 2-2実装時に変更
      // 現在は作成数を表示しているが、将来的には送付済み数（メール送付またはPDFダウンロード）を表示する
      // document_usage_logsテーブルから集計する予定

      // 見積書の作成数を取得（将来的には送付済み数に変更）
      const { count: estimatesCount } = await supabase
        .from('estimates')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .gte('created_at', new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString())

      // 請求書の作成数を取得（将来的には送付済み数に変更）
      const { count: invoicesCount } = await supabase
        .from('invoices')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .gte('created_at', new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString())

      // 顧客数を取得
      const { count: customersCount } = await supabase
        .from('customers')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('is_deleted', false)

      setPlanInfo(prev => ({
        ...prev,
        estimatesCount: estimatesCount || 0,
        invoicesCount: invoicesCount || 0,
        customersCount: customersCount || 0
      }))
    } catch (error) {
      console.error('プラン情報取得エラー:', error)
    }
  }

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setMessage('')

    if (newPassword !== confirmPassword) {
      setError('新しいパスワードが一致しません')
      setLoading(false)
      return
    }

    if (newPassword.length < 8) {
      setError('パスワードは8文字以上で設定してください')
      setLoading(false)
      return
    }

    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword
      })

      if (updateError) throw updateError

      setMessage('パスワードを変更しました。再度ログインしてください。')
      setNewPassword('')
      setConfirmPassword('')

      // 3秒後にログアウト
      setTimeout(async () => {
        await supabase.auth.signOut()
        router.push('/login')
      }, 3000)
    } catch (err: any) {
      setError(err.message || 'パスワード変更に失敗しました')
    } finally {
      setLoading(false)
    }
  }

  const handleEmailChange = () => {
    alert('メールアドレス変更機能はPhase 3で実装予定です（認証メール送信機能が必要）')
  }

  const handlePlanChange = () => {
    alert('プラン変更機能はPhase 3で実装予定です（Stripe統合が必要）')
  }

  const handleAccountDelete = () => {
    const confirmed = window.confirm(
      'アカウントを削除すると、すべてのデータが削除されます。この操作は取り消せません。\n本当に削除しますか？'
    )
    if (confirmed) {
      alert('アカウント削除機能はPhase 3で実装予定です')
    }
  }

  const getProgressPercentage = (current: number, limit: number) => {
    return Math.min((current / limit) * 100, 100)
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
          <h1 className="text-xl font-bold text-gray-900">アカウント設定</h1>
          <p className="text-sm text-gray-600 mt-1">
            アカウント情報とプランの管理
          </p>
        </div>

        {/* メッセージ */}
        {message && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <p className="text-green-800">{message}</p>
          </div>
        )}

        {/* エラーメッセージ */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-800">{error}</p>
          </div>
        )}

        {/* A. 基本情報の変更 */}
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">基本情報</h2>

          <div className="space-y-6">
            {/* メールアドレス */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                メールアドレス
              </label>
              <div className="flex items-center space-x-4">
                <Input
                  type="email"
                  value={email}
                  readOnly
                  className="flex-1 bg-gray-50"
                />
                <Button
                  variant="outline"
                  onClick={handleEmailChange}
                >
                  変更
                </Button>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                ※ メールアドレス変更はPhase 3で実装予定です
              </p>
            </div>

            {/* パスワード変更 */}
            <div>
              <h3 className="text-sm font-medium text-gray-700 mb-3">パスワード変更</h3>
              <form onSubmit={handlePasswordChange} className="space-y-4">
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="新しいパスワード（8文字以上）"
                />
                <Input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="新しいパスワード（確認）"
                />
                <Button
                  type="submit"
                  disabled={loading || !newPassword || !confirmPassword}
                >
                  {loading ? 'パスワード変更中...' : 'パスワードを変更'}
                </Button>
              </form>
              <p className="text-xs text-gray-500 mt-2">
                ※ パスワード変更後は再ログインが必要です
              </p>
            </div>
          </div>
        </div>

        {/* B. プラン管理 */}
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">プラン管理</h2>

          <div className="space-y-6">
            {/* 現在のプラン */}
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-600">現在のプラン</span>
                <Button variant="outline" size="sm" onClick={handlePlanChange}>
                  プラン変更
                </Button>
              </div>
              <p className="text-2xl font-bold text-gray-900">
                {planInfo.planType === 'free' ? '無料プラン' :
                 planInfo.planType === 'standard' ? 'Standardプラン' : 'Proプラン'}
              </p>
              <p className="text-sm text-gray-600 mt-1">
                月額 {planInfo.planType === 'free' ? '¥0' :
                      planInfo.planType === 'standard' ? '¥2,980' : '¥5,980'}
              </p>
            </div>

            {/* 今月の使用量 */}
            <div>
              <h3 className="text-sm font-medium text-gray-700 mb-3">今月の使用量</h3>

              {/* 見積書 */}
              <div className="mb-4">
                <div className="flex items-center justify-between text-sm mb-1">
                  <span className="text-gray-600">見積書送付（送付済み）</span>
                  <span className="font-semibold text-gray-900">
                    {planInfo.estimatesCount} / {planInfo.estimatesLimit}件
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all"
                    style={{ width: `${getProgressPercentage(planInfo.estimatesCount, planInfo.estimatesLimit)}%` }}
                  />
                </div>
              </div>

              {/* 請求書 */}
              <div className="mb-4">
                <div className="flex items-center justify-between text-sm mb-1">
                  <span className="text-gray-600">請求書送付（送付済み）</span>
                  <span className="font-semibold text-gray-900">
                    {planInfo.invoicesCount} / {planInfo.invoicesLimit}件
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-green-600 h-2 rounded-full transition-all"
                    style={{ width: `${getProgressPercentage(planInfo.invoicesCount, planInfo.invoicesLimit)}%` }}
                  />
                </div>
              </div>

              {/* 顧客登録 */}
              <div>
                <div className="flex items-center justify-between text-sm mb-1">
                  <span className="text-gray-600">顧客登録</span>
                  <span className="font-semibold text-gray-900">
                    {planInfo.customersCount} / {planInfo.customersLimit}件
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-purple-600 h-2 rounded-full transition-all"
                    style={{ width: `${getProgressPercentage(planInfo.customersCount, planInfo.customersLimit)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* C. アカウント管理 */}
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">アカウント管理</h2>

          <div className="space-y-4">
            {/* アカウント削除 */}
            <div>
              <h3 className="text-sm font-medium text-red-600 mb-2">アカウント削除</h3>
              <p className="text-sm text-gray-600 mb-3">
                アカウントを削除すると、すべてのデータが削除されます。この操作は取り消せません。
              </p>
              <Button
                variant="outline"
                onClick={handleAccountDelete}
                className="text-red-600 border-red-600 hover:bg-red-50"
              >
                アカウントを削除
              </Button>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}

export default function AccountSettingsPage() {
  return (
    <ProtectedRoute>
      <AccountSettingsContent />
    </ProtectedRoute>
  )
}
