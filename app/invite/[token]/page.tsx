'use client'

import { use, useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import { supabase } from '@/lib/supabase'

interface InvitationData {
  id: string
  organization_id: string
  email: string
  role: 'admin' | 'member'
  temporary_password: string
  expires_at: string
}

export default function InviteAcceptPage({ params }: { params: Promise<{ token: string }> }) {
  const resolvedParams = use(params)
  const token = resolvedParams.token
  const router = useRouter()

  const [step, setStep] = useState<'verify' | 'login' | 'setPassword' | 'complete'>('verify')
  const [invitation, setInvitation] = useState<InvitationData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Step 1: 仮パスワード入力
  const [inputPassword, setInputPassword] = useState('')
  const [verifying, setVerifying] = useState(false)

  // Step 2: 新しいパスワード設定
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    verifyInvitation()
  }, [token])

  const verifyInvitation = async () => {
    setLoading(true)
    setError('')

    try {
      // トークンで招待情報を取得
      const { data, error: fetchError } = await supabase
        .from('team_invitations')
        .select('*')
        .eq('token', token)
        .is('accepted_at', null)
        .single()

      if (fetchError || !data) {
        setError('招待が見つかりません。URLが正しいか、有効期限が切れている可能性があります。')
        setLoading(false)
        return
      }

      // 有効期限チェック
      const expiresAt = new Date(data.expires_at)
      if (expiresAt < new Date()) {
        setError('招待の有効期限が切れています。')
        setLoading(false)
        return
      }

      setInvitation(data)
      setStep('login')
    } catch (err: any) {
      console.error('招待確認エラー:', err)
      setError('招待の確認に失敗しました')
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!invitation) return

    setVerifying(true)
    setError('')

    try {
      // 仮パスワードの確認
      if (inputPassword !== invitation.temporary_password) {
        setError('仮パスワードが正しくありません')
        setVerifying(false)
        return
      }

      // パスワード設定ステップへ
      setStep('setPassword')
    } catch (err: any) {
      console.error('パスワード確認エラー:', err)
      setError('パスワードの確認に失敗しました')
    } finally {
      setVerifying(false)
    }
  }

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!invitation) return

    setCreating(true)
    setError('')

    try {
      // パスワードの確認
      if (newPassword !== confirmPassword) {
        setError('パスワードが一致しません')
        setCreating(false)
        return
      }

      if (newPassword.length < 8) {
        setError('パスワードは8文字以上で設定してください')
        setCreating(false)
        return
      }

      // Supabaseアカウントを作成
      const { data: authData, error: signUpError } = await supabase.auth.signUp({
        email: invitation.email,
        password: newPassword,
      })

      if (signUpError) throw signUpError
      if (!authData.user) throw new Error('アカウント作成に失敗しました')

      // team_membersテーブルに登録
      const { error: memberError } = await supabase
        .from('team_members')
        .insert({
          organization_id: invitation.organization_id,
          user_id: authData.user.id,
          email: invitation.email,
          role: invitation.role,
          invited_by: invitation.organization_id,
          invited_at: new Date().toISOString(),
          joined_at: new Date().toISOString(),
          is_active: true,
        })

      if (memberError) throw memberError

      // 招待を承認済みにマーク
      const { error: updateError } = await supabase
        .from('team_invitations')
        .update({ accepted_at: new Date().toISOString() })
        .eq('id', invitation.id)

      if (updateError) throw updateError

      // 自動ログイン
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: invitation.email,
        password: newPassword,
      })

      if (signInError) throw signInError

      setStep('complete')

      // 3秒後にダッシュボードへ
      setTimeout(() => {
        router.push('/dashboard')
      }, 3000)
    } catch (err: any) {
      console.error('アカウント作成エラー:', err)
      setError(err.message || 'アカウント作成に失敗しました')
    } finally {
      setCreating(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-gray-600">招待を確認しています...</p>
        </div>
      </div>
    )
  }

  if (error && step === 'verify') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white shadow rounded-lg p-8">
          <div className="text-center">
            <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4">
              <svg
                className="h-6 w-6 text-red-600"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">招待が無効です</h2>
            <p className="text-gray-600 mb-6">{error}</p>
            <Button onClick={() => router.push('/login')}>ログイン画面へ</Button>
          </div>
        </div>
      </div>
    )
  }

  if (step === 'complete') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white shadow rounded-lg p-8">
          <div className="text-center">
            <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-green-100 mb-4">
              <svg
                className="h-6 w-6 text-green-600"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">アカウント作成完了</h2>
            <p className="text-gray-600 mb-6">
              アカウントが作成されました。<br />
              まもなくダッシュボードにリダイレクトします...
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="max-w-md w-full">
        <div className="bg-white shadow rounded-lg p-8">
          <div className="text-center mb-6">
            <h1 className="text-2xl font-bold text-gray-900 mb-2">
              チームへの招待
            </h1>
            <p className="text-gray-600">
              {invitation?.email} としてチームに参加します
            </p>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
              <p className="text-red-800 text-sm">{error}</p>
            </div>
          )}

          {/* ステップインジケーター */}
          <div className="flex items-center justify-center mb-8">
            <div className="flex items-center">
              <div className={`flex items-center justify-center w-8 h-8 rounded-full ${
                step === 'login' ? 'bg-purple-600 text-white' : 'bg-gray-300 text-gray-600'
              }`}>
                1
              </div>
              <div className="w-16 h-1 bg-gray-300 mx-2"></div>
              <div className={`flex items-center justify-center w-8 h-8 rounded-full ${
                step === 'setPassword' ? 'bg-purple-600 text-white' : 'bg-gray-300 text-gray-600'
              }`}>
                2
              </div>
            </div>
          </div>

          {/* Step 1: 仮パスワード入力 */}
          {step === 'login' && (
            <form onSubmit={handleVerifyPassword} className="space-y-4">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  仮パスワードを入力してください
                </h3>
                <p className="text-sm text-gray-600 mb-4">
                  招待メールに記載されている仮パスワードを入力してください
                </p>
                <Input
                  type="text"
                  value={inputPassword}
                  onChange={(e) => setInputPassword(e.target.value)}
                  placeholder="仮パスワード"
                  required
                  autoFocus
                />
              </div>
              <Button type="submit" disabled={verifying} className="w-full">
                {verifying ? '確認中...' : '次へ'}
              </Button>
            </form>
          )}

          {/* Step 2: 新しいパスワード設定 */}
          {step === 'setPassword' && (
            <form onSubmit={handleCreateAccount} className="space-y-4">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  パスワードを設定してください
                </h3>
                <p className="text-sm text-gray-600 mb-4">
                  8文字以上のパスワードを設定してください
                </p>
              </div>
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="新しいパスワード（8文字以上）"
                required
                autoFocus
              />
              <Input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="新しいパスワード（確認）"
                required
              />
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-sm text-blue-800">
                  <strong>権限:</strong> {invitation?.role === 'admin' ? '管理者' : 'メンバー'}
                  <br />
                  {invitation?.role === 'member' && (
                    <span className="text-xs">
                      ※ メンバーは自分が作成した見積書・請求書のみ編集可能です
                    </span>
                  )}
                </p>
              </div>
              <Button type="submit" disabled={creating} className="w-full">
                {creating ? 'アカウント作成中...' : 'アカウントを作成'}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
