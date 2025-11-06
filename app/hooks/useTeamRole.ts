import { useState, useEffect } from 'react'
import { useAuth } from '@/app/contexts/AuthContext'
import { supabase } from '@/lib/supabase'

export type UserRole = 'owner' | 'admin' | 'member' | null

interface TeamRoleData {
  role: UserRole
  organizationId: string | null
  isOwner: boolean
  isAdmin: boolean
  isMember: boolean
  loading: boolean
}

/**
 * チームにおけるユーザーの役割を取得するHook
 *
 * - owner: 組織のオーナー（自分がorganization_id）
 * - admin: チームの管理者（team_members.role = 'admin'）
 * - member: チームのメンバー（team_members.role = 'member'）
 */
export function useTeamRole(): TeamRoleData {
  const { user } = useAuth()
  const [role, setRole] = useState<UserRole>(null)
  const [organizationId, setOrganizationId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (user) {
      loadRole()
    } else {
      setRole(null)
      setOrganizationId(null)
      setLoading(false)
    }
  }, [user])

  const loadRole = async () => {
    if (!user) return

    setLoading(true)
    try {
      // まず、自分が組織のオーナーかチェック
      // team_membersテーブルで自分がorganization_idとして登録されているかチェック
      const { data: ownerData, error: ownerError } = await supabase
        .from('team_members')
        .select('organization_id')
        .eq('organization_id', user.id)
        .limit(1)

      if (ownerData && ownerData.length > 0) {
        // 自分がオーナー
        setRole('owner')
        setOrganizationId(user.id)
        setLoading(false)
        return
      }

      // 次に、自分がチームメンバーとして登録されているかチェック
      const { data: memberData, error: memberError } = await supabase
        .from('team_members')
        .select('role, organization_id')
        .eq('user_id', user.id)
        .eq('is_active', true)
        .maybeSingle()

      if (memberData) {
        // チームメンバーとして登録されている
        setRole(memberData.role as UserRole)
        setOrganizationId(memberData.organization_id)
      } else {
        // どちらでもない = 個人ユーザー（オーナー扱い）
        setRole('owner')
        setOrganizationId(user.id)
      }
    } catch (error) {
      console.error('役割取得エラー:', error)
      // エラー時はオーナー扱い（安全側に倒す）
      setRole('owner')
      setOrganizationId(user?.id || null)
    } finally {
      setLoading(false)
    }
  }

  return {
    role,
    organizationId,
    isOwner: role === 'owner',
    isAdmin: role === 'admin',
    isMember: role === 'member',
    loading,
  }
}
