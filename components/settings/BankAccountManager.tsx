'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/app/contexts/AuthContext'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import { PlusIcon, PencilIcon, TrashIcon, StarIcon } from '@heroicons/react/24/outline'
import { StarIcon as StarIconSolid } from '@heroicons/react/24/solid'

interface BankAccount {
  id: string
  account_name: string
  bank_name: string
  branch_name: string
  account_type: 'ordinary' | 'current'
  account_number: string
  account_holder: string
  is_default: boolean
}

interface BankAccountManagerProps {
  onBankAccountsChange?: () => void
}

export default function BankAccountManager({ onBankAccountsChange }: BankAccountManagerProps) {
  const { user } = useAuth()
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editingAccount, setEditingAccount] = useState<BankAccount | null>(null)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (user) {
      loadBankAccounts()
    }
  }, [user])

  const loadBankAccounts = async () => {
    if (!user) return

    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('bank_accounts')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_deleted', false)
        .order('is_default', { ascending: false })
        .order('created_at', { ascending: true })

      if (error) throw error

      setBankAccounts(data || [])
      onBankAccountsChange?.()
    } catch (error) {
      console.error('Error loading bank accounts:', error)
      setMessage('振込先情報の読み込みに失敗しました')
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = () => {
    setEditingAccount(null)
    setShowModal(true)
  }

  const handleEdit = (account: BankAccount) => {
    setEditingAccount(account)
    setShowModal(true)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('この振込先を削除してもよろしいですか？')) return

    try {
      const { error } = await supabase
        .from('bank_accounts')
        .update({ is_deleted: true, updated_at: new Date().toISOString() })
        .eq('id', id)

      if (error) throw error

      setMessage('振込先を削除しました')
      loadBankAccounts()
    } catch (error) {
      console.error('Error deleting bank account:', error)
      setMessage('削除に失敗しました')
    }
  }

  const handleSetDefault = async (id: string) => {
    try {
      const { error } = await supabase
        .from('bank_accounts')
        .update({ is_default: true, updated_at: new Date().toISOString() })
        .eq('id', id)

      if (error) throw error

      setMessage('デフォルト振込先を設定しました')
      loadBankAccounts()
    } catch (error) {
      console.error('Error setting default:', error)
      setMessage('デフォルト設定に失敗しました')
    }
  }

  if (loading) {
    return <div className="text-gray-600">読み込み中...</div>
  }

  return (
    <div className="space-y-4">
      {/* メッセージ */}
      {message && (
        <div
          className={`p-4 rounded-md ${
            message.includes('失敗')
              ? 'bg-red-50 text-red-800'
              : 'bg-green-50 text-green-800'
          }`}
        >
          {message}
        </div>
      )}

      {/* ヘッダー */}
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-gray-900">振込先管理</h3>
        <Button
          type="button"
          size="sm"
          onClick={handleCreate}
        >
          <PlusIcon className="h-4 w-4 mr-2" />
          新規振込先を登録
        </Button>
      </div>

      {/* 振込先一覧 */}
      <div className="space-y-3">
        {bankAccounts.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            振込先が登録されていません
          </div>
        ) : (
          bankAccounts.map((account) => (
            <div
              key={account.id}
              className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  {/* アカウント名 + デフォルトバッジ */}
                  <div className="flex items-center space-x-2 mb-2">
                    <h4 className="font-semibold text-gray-900">
                      {account.account_name}
                    </h4>
                    {account.is_default && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-yellow-100 text-yellow-800">
                        <StarIconSolid className="h-3 w-3 mr-1" />
                        デフォルト
                      </span>
                    )}
                  </div>

                  {/* 振込先詳細 */}
                  <div className="text-sm text-gray-600 space-y-1">
                    <p>
                      {account.bank_name} {account.branch_name}
                    </p>
                    <p>
                      {account.account_type === 'ordinary' ? '普通' : '当座'}{' '}
                      {account.account_number}
                    </p>
                    <p>{account.account_holder}</p>
                  </div>
                </div>

                {/* アクションボタン */}
                <div className="flex items-center space-x-2 ml-4">
                  {!account.is_default && (
                    <button
                      onClick={() => handleSetDefault(account.id)}
                      className="p-2 text-gray-400 hover:text-yellow-600 transition-colors"
                      title="デフォルトに設定"
                    >
                      <StarIcon className="h-5 w-5" />
                    </button>
                  )}
                  <button
                    onClick={() => handleEdit(account)}
                    className="p-2 text-gray-400 hover:text-blue-600 transition-colors"
                    title="編集"
                  >
                    <PencilIcon className="h-5 w-5" />
                  </button>
                  <button
                    onClick={() => handleDelete(account.id)}
                    className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                    title="削除"
                  >
                    <TrashIcon className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* モーダル */}
      {showModal && (
        <BankAccountModal
          account={editingAccount}
          onClose={() => {
            setShowModal(false)
            setEditingAccount(null)
          }}
          onSave={() => {
            setShowModal(false)
            setEditingAccount(null)
            loadBankAccounts()
          }}
        />
      )}
    </div>
  )
}

interface BankAccountModalProps {
  account: BankAccount | null
  onClose: () => void
  onSave: () => void
}

function BankAccountModal({ account, onClose, onSave }: BankAccountModalProps) {
  const { user } = useAuth()
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState({
    account_name: account?.account_name || '',
    bank_name: account?.bank_name || '',
    branch_name: account?.branch_name || '',
    account_type: account?.account_type || 'ordinary',
    account_number: account?.account_number || '',
    account_holder: account?.account_holder || '',
    is_default: account?.is_default || false,
  })

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]:
        type === 'checkbox' ? (e.target as HTMLInputElement).checked : value,
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return

    setSaving(true)
    try {
      if (account) {
        // 更新
        const { error } = await supabase
          .from('bank_accounts')
          .update({
            account_name: formData.account_name,
            bank_name: formData.bank_name,
            branch_name: formData.branch_name,
            account_type: formData.account_type,
            account_number: formData.account_number,
            account_holder: formData.account_holder,
            is_default: formData.is_default,
            updated_at: new Date().toISOString(),
          })
          .eq('id', account.id)

        if (error) throw error
      } else {
        // 新規登録
        const { error } = await supabase.from('bank_accounts').insert({
          user_id: user.id,
          account_name: formData.account_name,
          bank_name: formData.bank_name,
          branch_name: formData.branch_name,
          account_type: formData.account_type,
          account_number: formData.account_number,
          account_holder: formData.account_holder,
          is_default: formData.is_default,
        })

        if (error) throw error
      }

      onSave()
    } catch (error) {
      console.error('Error saving bank account:', error)
      alert('保存に失敗しました')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-md w-full max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit}>
          {/* ヘッダー */}
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">
              {account ? '振込先を編集' : '新規振込先を登録'}
            </h2>
          </div>

          {/* フォーム */}
          <div className="px-6 py-4 space-y-4">
            <Input
              label="振込先名称"
              name="account_name"
              value={formData.account_name}
              onChange={handleChange}
              required
              placeholder="例: メイン口座"
              helperText="識別用の名前を入力してください"
            />

            <Input
              label="銀行名"
              name="bank_name"
              value={formData.bank_name}
              onChange={handleChange}
              required
              placeholder="例: 三菱UFJ銀行"
            />

            <Input
              label="支店名"
              name="branch_name"
              value={formData.branch_name}
              onChange={handleChange}
              required
              placeholder="例: 渋谷支店"
            />

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                口座種別
              </label>
              <select
                name="account_type"
                value={formData.account_type}
                onChange={handleChange}
                className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
                required
              >
                <option value="ordinary">普通</option>
                <option value="current">当座</option>
              </select>
            </div>

            <Input
              label="口座番号"
              name="account_number"
              value={formData.account_number}
              onChange={handleChange}
              required
              placeholder="例: 1234567"
              helperText="7桁の数字"
              maxLength={7}
            />

            <Input
              label="口座名義"
              name="account_holder"
              value={formData.account_holder}
              onChange={handleChange}
              required
              placeholder="例: カ）ヤマダタロウ"
              helperText="カタカナで入力してください"
            />

            <div className="flex items-center">
              <input
                type="checkbox"
                id="is_default"
                name="is_default"
                checked={formData.is_default}
                onChange={handleChange}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label htmlFor="is_default" className="ml-2 block text-sm text-gray-700">
                この振込先をデフォルトにする
              </label>
            </div>
          </div>

          {/* フッター */}
          <div className="px-6 py-4 border-t border-gray-200 flex justify-end space-x-3">
            <Button type="button" variant="outline" onClick={onClose}>
              キャンセル
            </Button>
            <Button type="submit" loading={saving}>
              保存
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
