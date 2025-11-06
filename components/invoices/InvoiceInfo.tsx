'use client'

import { useState, useEffect } from 'react'
import Input from '@/components/ui/Input'
import Button from '@/components/ui/Button'
import { useAuth } from '@/app/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { PlusIcon } from '@heroicons/react/24/outline'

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

interface InvoiceInfoProps {
  data: {
    invoice_number: string
    issue_date: string
    payment_due_date: string
    title: string
    bank_account_id?: string
  }
  onChange: (data: {
    invoice_number: string
    issue_date: string
    payment_due_date: string
    title: string
    bank_account_id?: string
  }) => void
}

export default function InvoiceInfo({ data, onChange }: InvoiceInfoProps) {
  const { user } = useAuth()
  const [numberDuplicate, setNumberDuplicate] = useState(false)
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([])
  const [selectedBankAccount, setSelectedBankAccount] = useState<BankAccount | null>(null)
  const [showBankAccountModal, setShowBankAccountModal] = useState(false)
  const [invoiceNumberRegistration, setInvoiceNumberRegistration] = useState<string | null>(null)
  const [showInvoiceNumberModal, setShowInvoiceNumberModal] = useState(false)

  // 請求書番号の自動生成（初回のみ）
  useEffect(() => {
    if (!data.invoice_number && user) {
      generateInvoiceNumber()
    }
  }, [user])

  // 振込先一覧の取得
  useEffect(() => {
    if (user) {
      loadBankAccounts()
    }
  }, [user])

  // 適格請求番号の取得
  useEffect(() => {
    if (user) {
      loadInvoiceNumberRegistration()
    }
  }, [user])

  // デフォルト振込先の自動選択
  useEffect(() => {
    if (bankAccounts.length > 0 && !data.bank_account_id) {
      const defaultAccount = bankAccounts.find((account) => account.is_default)
      if (defaultAccount) {
        onChange({ ...data, bank_account_id: defaultAccount.id })
        setSelectedBankAccount(defaultAccount)
      }
    }
  }, [bankAccounts])

  // 選択中の振込先情報を更新
  useEffect(() => {
    if (data.bank_account_id) {
      const account = bankAccounts.find((acc) => acc.id === data.bank_account_id)
      setSelectedBankAccount(account || null)
    }
  }, [data.bank_account_id, bankAccounts])

  const loadBankAccounts = async () => {
    if (!user) return

    try {
      const { data: accounts, error } = await supabase
        .from('bank_accounts')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_deleted', false)
        .order('is_default', { ascending: false })
        .order('created_at', { ascending: true })

      if (error) throw error

      setBankAccounts(accounts || [])
    } catch (error) {
      console.error('Error loading bank accounts:', error)
    }
  }

  const loadInvoiceNumberRegistration = async () => {
    if (!user) return

    try {
      const { data: company, error } = await supabase
        .from('companies')
        .select('invoice_number_registration')
        .eq('user_id', user.id)
        .single()

      if (error) throw error

      setInvoiceNumberRegistration(company?.invoice_number_registration || null)
    } catch (error) {
      console.error('Error loading invoice number registration:', error)
    }
  }

  const generateInvoiceNumber = async () => {
    if (!user) return

    const now = new Date()
    const year = now.getFullYear()
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const prefix = `${year}${month}-`

    try {
      // 今月の最後の請求書番号を取得
      const { data: lastInvoice, error } = await supabase
        .from('invoices')
        .select('invoice_number')
        .eq('user_id', user.id)
        .like('invoice_number', `${prefix}%`)
        .order('invoice_number', { ascending: false })
        .limit(1)
        .single()

      if (error && error.code !== 'PGRST116') throw error

      let nextNumber = 1
      if (lastInvoice) {
        const lastNumber = parseInt(
          lastInvoice.invoice_number.split('-').pop() || '0'
        )
        nextNumber = lastNumber + 1
      }

      const invoiceNumber = `${prefix}${String(nextNumber).padStart(3, '0')}`
      onChange({ ...data, invoice_number: invoiceNumber })
    } catch (error) {
      console.error('Error generating invoice number:', error)
    }
  }

  // 請求書番号の重複チェック
  const checkDuplicateNumber = async (number: string) => {
    if (!user || !number) return

    try {
      const { data: existingInvoice, error } = await supabase
        .from('invoices')
        .select('id')
        .eq('user_id', user.id)
        .eq('invoice_number', number)
        .single()

      if (error && error.code !== 'PGRST116') throw error

      setNumberDuplicate(!!existingInvoice)
    } catch (error) {
      console.error('Error checking duplicate:', error)
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    const newData = { ...data, [name]: value }
    onChange(newData)

    if (name === 'invoice_number') {
      checkDuplicateNumber(value)
    }
  }

  const handleBankAccountChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const accountId = e.target.value
    onChange({ ...data, bank_account_id: accountId })
  }

  // 振込期限のバリデーション
  const getPaymentDueDateError = () => {
    if (!data.payment_due_date || !data.issue_date) return ''

    const issueDate = new Date(data.issue_date)
    const paymentDueDate = new Date(data.payment_due_date)

    if (paymentDueDate <= issueDate) {
      return '振込期限は発行日よりも後の日付を指定してください'
    }

    return ''
  }

  return (
    <div className="bg-white shadow rounded-lg p-4 md:p-6">
      <h2 className="text-sm md:text-base font-semibold text-gray-900 mb-4 md:mb-6">
        請求書情報
      </h2>

      <div className="space-y-4">
        {/* 請求書番号 */}
        <div>
          <Input
            label="請求書番号"
            name="invoice_number"
            value={data.invoice_number}
            onChange={handleChange}
            required
            placeholder="202510-001"
          />
          {numberDuplicate && (
            <p className="text-sm text-red-600 mt-1">
              この請求書番号は既に使用されています
            </p>
          )}
        </div>

        {/* 発行日 */}
        <Input
          label="発行日"
          name="issue_date"
          type="date"
          value={data.issue_date}
          onChange={handleChange}
          required
        />

        {/* 振込期限 */}
        <div>
          <Input
            label="振込期限"
            name="payment_due_date"
            type="date"
            value={data.payment_due_date}
            onChange={handleChange}
            required
          />
          {getPaymentDueDateError() && (
            <p className="mt-1 text-xs text-red-600">{getPaymentDueDateError()}</p>
          )}
        </div>

        {/* 件名 */}
        <Input
          label="件名"
          name="title"
          value={data.title}
          onChange={handleChange}
          required
          placeholder="例: 2025年1月分 システム開発費用"
        />

        {/* 適格請求番号 */}
        <div className="border-t pt-6 mt-6">
          <h3 className="text-sm font-semibold text-gray-900 mb-4">
            適格請求書発行事業者の登録番号
          </h3>

          {invoiceNumberRegistration ? (
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
              <p className="text-sm text-gray-600 mb-1">登録番号</p>
              <p className="text-base font-medium text-gray-900">
                {invoiceNumberRegistration}
              </p>
            </div>
          ) : (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <p className="text-sm text-gray-700 mb-3">
                適格請求番号が未設定です
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowInvoiceNumberModal(true)}
              >
                設定する
              </Button>
            </div>
          )}
        </div>

        {/* 振込先情報 */}
        <div className="border-t pt-6 mt-6">
          <h3 className="text-sm font-semibold text-gray-900 mb-4">
            振込先情報
          </h3>

          <div className="space-y-4">
            {/* 振込先選択ドロップダウン */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                振込先を選択
              </label>
              <select
                value={data.bank_account_id || ''}
                onChange={handleBankAccountChange}
                className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 bg-white"
                required
              >
                <option value="">選択してください</option>
                {bankAccounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.account_name}
                    {account.is_default ? ' (デフォルト)' : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* 新規振込先登録ボタン */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowBankAccountModal(true)}
            >
              <PlusIcon className="h-4 w-4 mr-2" />
              新規振込先を登録
            </Button>

            {/* 選択中の振込先詳細 */}
            {selectedBankAccount && (
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                <h4 className="text-sm font-medium text-gray-900 mb-2">
                  選択中の振込先
                </h4>
                <div className="text-sm text-gray-600 space-y-1">
                  <p>
                    {selectedBankAccount.bank_name} {selectedBankAccount.branch_name}
                  </p>
                  <p>
                    {selectedBankAccount.account_type === 'ordinary' ? '普通' : '当座'}{' '}
                    {selectedBankAccount.account_number}
                  </p>
                  <p>{selectedBankAccount.account_holder}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 振込先新規登録モーダル */}
      {showBankAccountModal && (
        <BankAccountModal
          onClose={() => setShowBankAccountModal(false)}
          onSave={(newAccountId) => {
            setShowBankAccountModal(false)
            loadBankAccounts().then(() => {
              onChange({ ...data, bank_account_id: newAccountId })
            })
          }}
        />
      )}

      {/* 適格請求番号設定モーダル */}
      {showInvoiceNumberModal && (
        <InvoiceNumberRegistrationModal
          onClose={() => setShowInvoiceNumberModal(false)}
          onSave={() => {
            setShowInvoiceNumberModal(false)
            loadInvoiceNumberRegistration()
          }}
        />
      )}
    </div>
  )
}

// 振込先新規登録モーダル
interface BankAccountModalProps {
  onClose: () => void
  onSave: (accountId: string) => void
}

function BankAccountModal({ onClose, onSave }: BankAccountModalProps) {
  const { user } = useAuth()
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState({
    account_name: '',
    bank_name: '',
    branch_name: '',
    account_type: 'ordinary' as 'ordinary' | 'current',
    account_number: '',
    account_holder: '',
    is_default: false,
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
      const { data: newAccount, error } = await supabase
        .from('bank_accounts')
        .insert({
          user_id: user.id,
          account_name: formData.account_name,
          bank_name: formData.bank_name,
          branch_name: formData.branch_name,
          account_type: formData.account_type,
          account_number: formData.account_number,
          account_holder: formData.account_holder,
          is_default: formData.is_default,
        })
        .select()
        .single()

      if (error) throw error

      onSave(newAccount.id)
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
              新規振込先を登録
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
          <div className="px-4 md:px-6 py-4 border-t border-gray-200 flex flex-col md:flex-row justify-end space-y-3 md:space-y-0 md:space-x-3">
            <Button type="button" variant="outline" onClick={onClose} className="w-full md:w-auto">
              キャンセル
            </Button>
            <Button type="submit" loading={saving} className="w-full md:w-auto">
              保存
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

// 適格請求番号設定モーダル
interface InvoiceNumberRegistrationModalProps {
  onClose: () => void
  onSave: () => void
}

function InvoiceNumberRegistrationModal({ onClose, onSave }: InvoiceNumberRegistrationModalProps) {
  const { user } = useAuth()
  const [saving, setSaving] = useState(false)
  const [registrationNumber, setRegistrationNumber] = useState('')
  const [error, setError] = useState('')

  const validateRegistrationNumber = (value: string): boolean => {
    // T + 13桁の数字の形式をチェック
    const regex = /^T\d{13}$/
    return regex.test(value)
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setRegistrationNumber(value)

    // リアルタイムバリデーション
    if (value && !validateRegistrationNumber(value)) {
      setError('「T」に続けて13桁の数字を入力してください（例：T1234567890123）')
    } else {
      setError('')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return

    // 最終バリデーション
    if (!validateRegistrationNumber(registrationNumber)) {
      setError('「T」に続けて13桁の数字を入力してください（例：T1234567890123）')
      return
    }

    setSaving(true)
    try {
      const { error: updateError } = await supabase
        .from('companies')
        .update({
          invoice_number_registration: registrationNumber,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', user.id)

      if (updateError) throw updateError

      onSave()
    } catch (err) {
      console.error('Error saving invoice number registration:', err)
      setError('保存に失敗しました')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-md w-full">
        <form onSubmit={handleSubmit}>
          {/* ヘッダー */}
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">
              適格請求書発行事業者の登録番号を設定
            </h2>
          </div>

          {/* フォーム */}
          <div className="px-6 py-4">
            <Input
              label="登録番号"
              name="registration_number"
              value={registrationNumber}
              onChange={handleChange}
              required
              placeholder="T1234567890123"
              helperText="「T」に続けて13桁の数字を入力してください"
              maxLength={14}
            />
            {error && (
              <p className="mt-2 text-sm text-red-600">{error}</p>
            )}
          </div>

          {/* フッター */}
          <div className="px-4 md:px-6 py-4 border-t border-gray-200 flex flex-col md:flex-row justify-end space-y-3 md:space-y-0 md:space-x-3">
            <Button type="button" variant="outline" onClick={onClose} className="w-full md:w-auto">
              キャンセル
            </Button>
            <Button type="submit" loading={saving} disabled={!!error || !registrationNumber} className="w-full md:w-auto">
              保存
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
