'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import ProtectedRoute from '@/components/auth/ProtectedRoute'
import DashboardLayout from '@/components/layout/DashboardLayout'
import Button from '@/components/ui/Button'
import { useAuth } from '@/app/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import {
  UserPlusIcon,
  ShieldCheckIcon,
  UserIcon,
  TrashIcon,
} from '@heroicons/react/24/outline'

interface TeamMember {
  id: string
  user_id: string
  email: string
  role: 'admin' | 'member'
  invited_at: string
  joined_at: string | null
  is_active: boolean
}

interface TeamInvitation {
  id: string
  email: string
  role: 'admin' | 'member'
  expires_at: string
  created_at: string
}

function TeamManagementContent() {
  const router = useRouter()
  const { user } = useAuth()

  const [planType, setPlanType] = useState<string>('free')
  const [members, setMembers] = useState<TeamMember[]>([])
  const [invitations, setInvitations] = useState<TeamInvitation[]>([])
  const [loading, setLoading] = useState(true)
  const [showInviteModal, setShowInviteModal] = useState(false)

  // 招待フォーム
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<'admin' | 'member'>('member')
  const [inviting, setInviting] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  // プラン別のアカウント数上限
  const getAccountLimit = () => {
    if (planType === 'standard') return 5
    if (planType === 'pro') return 30
    return 1 // free
  }

  useEffect(() => {
    if (user) {
      loadData()
    }
  }, [user])

  const loadData = async () => {
    if (!user) return

    setLoading(true)
    try {
      // プラン情報を取得
      const { data: profileData } = await supabase
        .from('user_profiles')
        .select('plan_type')
        .eq('user_id', user.id)
        .single()

      if (profileData) {
        setPlanType(profileData.plan_type || 'free')
      }

      // メンバー一覧を取得（RPC関数を使用予定、現在は直接クエリ）
      // TODO: Phase 4でRPC関数に切り替え
      const { data: membersData, error: membersError } = await supabase
        .from('team_members')
        .select('*')
        .eq('organization_id', user.id)
        .eq('is_active', true)

      if (membersError) throw membersError

      setMembers(membersData || [])

      // 招待一覧を取得
      const { data: invitationsData, error: invitationsError } = await supabase
        .from('team_invitations')
        .select('*')
        .eq('organization_id', user.id)
        .is('accepted_at', null)
        .gt('expires_at', new Date().toISOString())

      if (invitationsError) throw invitationsError

      setInvitations(invitationsData || [])
    } catch (error) {
      console.error('データ取得エラー:', error)
      setError('データの取得に失敗しました')
    } finally {
      setLoading(false)
    }
  }

  const handleInviteMember = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return

    setInviting(true)
    setError('')
    setMessage('')

    try {
      // アカウント数上限チェック
      const currentCount = members.length + 1 // +1は自分
      const limit = getAccountLimit()

      if (currentCount >= limit) {
        setError(`アカウント数の上限（${limit}件）に達しています`)
        setInviting(false)
        return
      }

      // 招待トークンと仮パスワードを生成
      const token = `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`
      const temporaryPassword = Math.random().toString(36).substring(2, 10).toUpperCase()
      const expiresAt = new Date()
      expiresAt.setDate(expiresAt.getDate() + 7) // 7日間有効

      // 招待レコードを作成
      const { error: inviteError } = await supabase
        .from('team_invitations')
        .insert({
          organization_id: user.id,
          email: inviteEmail,
          role: inviteRole,
          token,
          temporary_password: temporaryPassword,
          invited_by: user.id,
          expires_at: expiresAt.toISOString(),
        })

      if (inviteError) throw inviteError

      // 招待URL生成
      const inviteUrl = `${window.location.origin}/invite/${token}`

      // TODO: Phase 3で実際のメール送信機能を実装
      // 現在はコンソールに招待情報を表示
      console.log('=== 招待情報 ===')
      console.log('招待URL:', inviteUrl)
      console.log('メールアドレス:', inviteEmail)
      console.log('仮パスワード:', temporaryPassword)
      console.log('有効期限:', expiresAt.toLocaleDateString('ja-JP'))
      console.log('================')

      setMessage(`招待を送信しました。\n招待URL: ${inviteUrl}\n仮パスワード: ${temporaryPassword}\n（開発環境のため、コンソールに表示しています）`)
      setInviteEmail('')
      setInviteRole('member')
      setShowInviteModal(false)

      // データを再読み込み
      await loadData()
    } catch (err: any) {
      console.error('招待エラー:', err)
      setError(err.message || '招待に失敗しました')
    } finally {
      setInviting(false)
    }
  }

  const handleRoleChange = async (memberId: string, newRole: 'admin' | 'member') => {
    if (!user) return

    try {
      const { error } = await supabase
        .from('team_members')
        .update({ role: newRole, updated_at: new Date().toISOString() })
        .eq('id', memberId)
        .eq('organization_id', user.id)

      if (error) throw error

      setMessage('権限を変更しました')
      await loadData()
    } catch (err: any) {
      console.error('権限変更エラー:', err)
      setError(err.message || '権限変更に失敗しました')
    }
  }

  const handleRemoveMember = async (memberId: string, memberEmail: string) => {
    if (!user) return

    const confirmed = window.confirm(
      `${memberEmail} をチームから削除しますか？\nこの操作は取り消せません。`
    )

    if (!confirmed) return

    try {
      // 論理削除
      const { error } = await supabase
        .from('team_members')
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq('id', memberId)
        .eq('organization_id', user.id)

      if (error) throw error

      setMessage('メンバーを削除しました')
      await loadData()
    } catch (err: any) {
      console.error('メンバー削除エラー:', err)
      setError(err.message || 'メンバー削除に失敗しました')
    }
  }

  const handleCancelInvitation = async (invitationId: string) => {
    if (!user) return

    try {
      const { error } = await supabase
        .from('team_invitations')
        .delete()
        .eq('id', invitationId)
        .eq('organization_id', user.id)

      if (error) throw error

      setMessage('招待をキャンセルしました')
      await loadData()
    } catch (err: any) {
      console.error('招待キャンセルエラー:', err)
      setError(err.message || '招待のキャンセルに失敗しました')
    }
  }

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <p className="text-gray-600">読み込み中...</p>
        </div>
      </DashboardLayout>
    )
  }

  const currentCount = members.length + 1 // +1は自分
  const limit = getAccountLimit()
  const canInvite = currentCount < limit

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
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900">チーム管理</h1>
            <p className="text-sm text-gray-600 mt-1">
              メンバーの招待と権限管理
            </p>
          </div>
          <Button
            onClick={() => setShowInviteModal(true)}
            disabled={!canInvite}
          >
            <UserPlusIcon className="h-4 w-4 mr-1" />
            メンバーを招待
          </Button>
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

        {/* アカウント数情報 */}
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-base font-semibold text-gray-900 mb-4">
            アカウント使用状況
          </h2>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">現在のプラン</p>
              <p className="text-lg font-bold text-gray-900 mt-1">
                {planType === 'standard' ? 'Standardプラン' :
                 planType === 'pro' ? 'Proプラン' : '無料プラン'}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-600">アカウント数</p>
              <p className="text-lg font-bold text-gray-900 mt-1">
                {currentCount} / {limit}
              </p>
            </div>
          </div>
          <div className="mt-4">
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-purple-600 h-2 rounded-full transition-all"
                style={{ width: `${(currentCount / limit) * 100}%` }}
              />
            </div>
          </div>
          {!canInvite && (
            <p className="text-sm text-red-600 mt-2">
              アカウント数の上限に達しています。プランをアップグレードしてください。
            </p>
          )}
        </div>

        {/* メンバー一覧 */}
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-base font-semibold text-gray-900 mb-4">
            メンバー一覧
          </h2>

          {/* 自分（オーナー） */}
          <div className="border-b border-gray-200 pb-4 mb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="flex-shrink-0">
                  <div className="h-10 w-10 rounded-full bg-purple-100 flex items-center justify-center">
                    <UserIcon className="h-5 w-5 text-purple-600" />
                  </div>
                </div>
                <div>
                  <p className="font-medium text-gray-900">{user?.email}</p>
                  <p className="text-xs text-gray-500">あなた（オーナー）</p>
                </div>
              </div>
              <div>
                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                  <ShieldCheckIcon className="h-3 w-3 mr-1" />
                  オーナー
                </span>
              </div>
            </div>
          </div>

          {/* チームメンバー */}
          {members.length === 0 ? (
            <p className="text-sm text-gray-500 text-center py-8">
              まだメンバーがいません
            </p>
          ) : (
            <div className="space-y-4">
              {members.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between border-b border-gray-200 pb-4"
                >
                  <div className="flex items-center space-x-3">
                    <div className="flex-shrink-0">
                      <div className="h-10 w-10 rounded-full bg-gray-100 flex items-center justify-center">
                        <UserIcon className="h-5 w-5 text-gray-600" />
                      </div>
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{member.email}</p>
                      <p className="text-xs text-gray-500">
                        参加日: {member.joined_at ? new Date(member.joined_at).toLocaleDateString('ja-JP') : '未参加'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    {/* 権限変更 */}
                    <select
                      value={member.role}
                      onChange={(e) => handleRoleChange(member.id, e.target.value as 'admin' | 'member')}
                      className="text-sm border border-gray-300 rounded px-2 py-1"
                    >
                      <option value="admin">管理者</option>
                      <option value="member">メンバー</option>
                    </select>

                    {/* 削除ボタン */}
                    <button
                      onClick={() => handleRemoveMember(member.id, member.email)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded"
                      title="メンバーを削除"
                    >
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 招待中一覧 */}
        {invitations.length > 0 && (
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-base font-semibold text-gray-900 mb-4">
              招待中（{invitations.length}）
            </h2>
            <div className="space-y-4">
              {invitations.map((invitation) => (
                <div
                  key={invitation.id}
                  className="flex items-center justify-between border-b border-gray-200 pb-4"
                >
                  <div>
                    <p className="font-medium text-gray-900">{invitation.email}</p>
                    <p className="text-xs text-gray-500">
                      招待日: {new Date(invitation.created_at).toLocaleDateString('ja-JP')} |
                      有効期限: {new Date(invitation.expires_at).toLocaleDateString('ja-JP')}
                    </p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="text-sm text-gray-600">
                      {invitation.role === 'admin' ? '管理者' : 'メンバー'}
                    </span>
                    <button
                      onClick={() => handleCancelInvitation(invitation.id)}
                      className="text-sm text-red-600 hover:text-red-800"
                    >
                      キャンセル
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 招待モーダル */}
      {showInviteModal && (
        <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
            <div className="p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                メンバーを招待
              </h3>

              <form onSubmit={handleInviteMember} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    メールアドレス
                  </label>
                  <input
                    type="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                    placeholder="example@example.com"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    権限
                  </label>
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as 'admin' | 'member')}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="member">メンバー（見積書・請求書のみ）</option>
                    <option value="admin">管理者（全機能）</option>
                  </select>
                  <p className="text-xs text-gray-500 mt-1">
                    メンバーは自分が作成した見積書・請求書のみ編集可能です
                  </p>
                </div>

                <div className="flex space-x-3 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setShowInviteModal(false)
                      setInviteEmail('')
                      setInviteRole('member')
                    }}
                    className="flex-1"
                  >
                    キャンセル
                  </Button>
                  <Button
                    type="submit"
                    disabled={inviting}
                    className="flex-1"
                  >
                    {inviting ? '招待中...' : '招待を送信'}
                  </Button>
                </div>
              </form>

              <p className="text-xs text-gray-500 mt-4">
                ※ Phase 3で招待メール送信機能を実装予定です
              </p>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  )
}

export default function TeamManagementPage() {
  return (
    <ProtectedRoute>
      <TeamManagementContent />
    </ProtectedRoute>
  )
}
