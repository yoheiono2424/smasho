'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/app/contexts/AuthContext'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Modal from '@/components/ui/Modal'
import { MagnifyingGlassIcon, PlusIcon } from '@heroicons/react/24/outline'

interface Customer {
  id: string
  company_name: string
  postal_code: string | null
  address: string | null
  contact_name: string | null
  position: string | null
  phone: string | null
  email: string | null
}

interface CustomerFormData {
  company_name: string
  address: string
  contact_name: string
  position: string
  phone: string
  email: string
}

interface CustomerSelectProps {
  onSelect: (customer: Customer) => void
  selectedCustomer: Customer | null
  disabled?: boolean
}

export default function CustomerSelect({ onSelect, selectedCustomer, disabled = false }: CustomerSelectProps) {
  const { user } = useAuth()
  const [customers, setCustomers] = useState<Customer[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const [formData, setFormData] = useState<CustomerFormData>({
    company_name: '',
    address: '',
    contact_name: '',
    position: '',
    phone: '',
    email: '',
  })

  // 顧客一覧の取得
  useEffect(() => {
    if (user) {
      loadCustomers()
    }
  }, [user])

  const loadCustomers = async () => {
    if (!user) return

    setLoading(true)
    try {
      // 組織の顧客を取得（RLSポリシーで自動フィルタリング）
      const { data, error } = await supabase
        .from('customers')
        .select('id, company_name, postal_code, address, contact_name, position, phone, email')
        .eq('organization_id', user.id)
        .eq('is_deleted', false)
        .order('company_name')

      if (error) throw error

      setCustomers(data || [])
    } catch (error) {
      console.error('Error loading customers:', error)
    } finally {
      setLoading(false)
    }
  }

  // 検索フィルター
  const filteredCustomers = customers.filter((customer) => {
    const query = searchQuery.toLowerCase()
    return (
      customer.company_name.toLowerCase().includes(query) ||
      customer.contact_name?.toLowerCase().includes(query)
    )
  })

  // フォーム入力変更
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  // 新規顧客登録
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return

    setSaving(true)
    setMessage('')

    try {
      const { data, error } = await supabase
        .from('customers')
        .insert({
          user_id: user.id,
          company_name: formData.company_name,
          address: formData.address,
          contact_name: formData.contact_name,
          position: formData.position,
          phone: formData.phone,
          email: formData.email,
        })
        .select()
        .single()

      if (error) throw error

      setMessage('登録しました')
      await loadCustomers()

      // 登録した顧客を自動選択
      if (data) {
        onSelect(data)
      }

      // モーダルを閉じる
      setTimeout(() => {
        setIsModalOpen(false)
        setMessage('')
        setFormData({
          company_name: '',
          address: '',
          contact_name: '',
          position: '',
          phone: '',
          email: '',
        })
      }, 1000)
    } catch (error) {
      console.error('Error saving customer:', error)
      setMessage('保存に失敗しました')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="bg-white shadow rounded-lg p-4 md:p-6">
      <h3 className="text-sm md:text-base font-semibold text-gray-900 mb-4">顧客を選択してください</h3>

      {/* 選択中の顧客表示 */}
      {selectedCustomer && (
        <div className="mb-4 p-4 border-2 border-blue-500 rounded-md bg-blue-50">
          <p className="text-xs font-medium text-blue-700 mb-1">選択中</p>
          <p className="text-sm font-semibold text-gray-900">{selectedCustomer.company_name}</p>
        </div>
      )}

      {/* 顧客変更ロックの説明 */}
      {disabled && (
        <div className="mb-4 p-3 bg-gray-50 border border-gray-200 rounded-md">
          <p className="text-xs text-gray-600">
            ※確定後は宛先変更できません
          </p>
        </div>
      )}

      {/* 検索バー */}
      <div className="mb-4">
        <div className="relative">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 md:h-4 md:w-4 text-gray-400" />
          <input
            type="text"
            placeholder="会社名、担当者名で検索..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            disabled={disabled}
            className={`pl-10 w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-base md:text-sm py-3 md:py-2 ${
              disabled ? 'bg-gray-100 cursor-not-allowed' : ''
            }`}
          />
        </div>
      </div>

      {/* 顧客一覧 */}
      {loading ? (
        <div className="text-center py-8">
          <p className="text-sm text-gray-600">読み込み中...</p>
        </div>
      ) : filteredCustomers.length === 0 ? (
        <div className="text-center py-8">
          <p className="text-sm text-gray-500 mb-4">
            {searchQuery ? '該当する顧客が見つかりません' : '顧客が登録されていません'}
          </p>
          <Button onClick={() => setIsModalOpen(true)} size="sm">
            <PlusIcon className="h-4 w-4 mr-2" />
            新規顧客を登録
          </Button>
        </div>
      ) : (
        <div>
          <div className="space-y-2 md:space-y-2 max-h-96 overflow-y-auto">
            {filteredCustomers.map((customer) => (
              <button
                key={customer.id}
                onClick={() => !disabled && onSelect(customer)}
                disabled={disabled}
                className={`
                  w-full text-left p-4 md:p-3 rounded-md border transition-colors
                  ${
                    selectedCustomer?.id === customer.id
                      ? 'border-blue-500 bg-blue-50'
                      : disabled
                      ? 'border-gray-200 bg-gray-50 cursor-not-allowed opacity-60'
                      : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50 active:bg-gray-100'
                  }
                `}
              >
                <div className="font-medium text-base md:text-sm text-gray-900">{customer.company_name}</div>
                {customer.contact_name && (
                  <div className="text-sm md:text-xs text-gray-600 mt-1 md:mt-0.5">{customer.contact_name}</div>
                )}
                {customer.address && (
                  <div className="text-sm md:text-xs text-gray-500 mt-1 md:mt-0.5">{customer.address}</div>
                )}
              </button>
            ))}
          </div>

          <div className="mt-4 pt-4 border-t border-gray-200">
            <Button onClick={() => setIsModalOpen(true)} variant="outline" size="sm" fullWidth disabled={disabled}>
              <PlusIcon className="h-4 w-4 mr-2" />
              新規顧客を登録
            </Button>
          </div>
        </div>
      )}

      {/* 新規顧客登録モーダル */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="新規顧客の登録"
      >
        <form onSubmit={handleSubmit} className="space-y-4 md:space-y-4">
          {message && (
            <div
              className={`p-3 rounded-md text-sm md:text-sm ${
                message.includes('失敗')
                  ? 'bg-red-50 text-red-800'
                  : 'bg-green-50 text-green-800'
              }`}
            >
              {message}
            </div>
          )}

          <Input
            label="会社名 / 個人名"
            name="company_name"
            value={formData.company_name}
            onChange={handleChange}
            required
            placeholder="例: 株式会社ABC"
          />

          <Input
            label="住所"
            name="address"
            value={formData.address}
            onChange={handleChange}
            required
            placeholder="例: 東京都渋谷区..."
          />

          <Input
            label="役職"
            name="position"
            value={formData.position}
            onChange={handleChange}
            placeholder="例: 営業部長"
            helperText="任意項目です"
          />

          <Input
            label="担当者名"
            name="contact_name"
            value={formData.contact_name}
            onChange={handleChange}
            required
            placeholder="例: 田中太郎"
          />

          <Input
            label="電話番号"
            name="phone"
            type="tel"
            value={formData.phone}
            onChange={handleChange}
            placeholder="例: 03-1234-5678"
          />

          <Input
            label="メールアドレス"
            name="email"
            type="email"
            value={formData.email}
            onChange={handleChange}
            placeholder="例: contact@example.com"
          />

          <div className="flex flex-col md:flex-row md:justify-end space-y-3 md:space-y-0 md:space-x-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsModalOpen(false)}
              className="w-full md:w-auto"
            >
              キャンセル
            </Button>
            <Button type="submit" loading={saving} className="w-full md:w-auto">
              登録して選択
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
