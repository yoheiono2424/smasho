'use client'

import { useState, useEffect } from 'react'
import ProtectedRoute from '@/components/auth/ProtectedRoute'
import DashboardLayout from '@/components/layout/DashboardLayout'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Modal from '@/components/ui/Modal'
import { useAuth } from '@/app/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { fetchAddressFromZipcode } from '@/lib/zipcloud'
import {
  MagnifyingGlassIcon,
  PlusIcon,
  PencilIcon,
  TrashIcon,
} from '@heroicons/react/24/outline'

interface Customer {
  id: string
  company_name: string
  postal_code: string | null
  address: string | null
  contact_name: string | null
  position: string | null
  phone: string | null
  email: string | null
  created_at: string
}

interface CustomerFormData {
  company_name: string
  postal_code: string
  address: string
  contact_name: string
  position: string
  phone: string
  email: string
}

function CustomersContent() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(false)
  const [customers, setCustomers] = useState<Customer[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null)
  const [formData, setFormData] = useState<CustomerFormData>({
    company_name: '',
    postal_code: '',
    address: '',
    contact_name: '',
    position: '',
    phone: '',
    email: '',
  })
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [searchingAddress, setSearchingAddress] = useState(false)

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
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .eq('organization_id', user.id)
        .eq('is_deleted', false)
        .order('created_at', { ascending: false })

      if (error) throw error

      setCustomers(data || [])
    } catch (error) {
      console.error('Error loading customers:', error)
    } finally {
      setLoading(false)
    }
  }

  // 検索フィルター（会社名、担当者名、電話番号、メールアドレスで検索）
  const filteredCustomers = customers.filter((customer) => {
    const query = searchQuery.toLowerCase()
    // 電話番号はハイフンを除去して検索
    const phoneWithoutHyphen = customer.phone?.replace(/-/g, '') || ''
    const queryWithoutHyphen = query.replace(/-/g, '')

    return (
      customer.company_name.toLowerCase().includes(query) ||
      customer.contact_name?.toLowerCase().includes(query) ||
      customer.phone?.toLowerCase().includes(query) ||
      phoneWithoutHyphen.includes(queryWithoutHyphen) ||
      customer.email?.toLowerCase().includes(query)
    )
  })

  // モーダルを開く（新規登録）
  const handleOpenModal = () => {
    setEditingCustomer(null)
    setFormData({
      company_name: '',
      postal_code: '',
      address: '',
      contact_name: '',
      position: '',
      phone: '',
      email: '',
    })
    setIsModalOpen(true)
    setMessage('')
  }

  // モーダルを開く（編集）
  const handleEditCustomer = (customer: Customer) => {
    setEditingCustomer(customer)
    setFormData({
      company_name: customer.company_name,
      postal_code: customer.postal_code || '',
      address: customer.address || '',
      contact_name: customer.contact_name || '',
      position: customer.position || '',
      phone: customer.phone || '',
      email: customer.email || '',
    })
    setIsModalOpen(true)
    setMessage('')
  }

  // フォーム入力変更
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  // 郵便番号から住所を検索
  const handlePostalCodeBlur = async () => {
    const postalCode = formData.postal_code
    if (!postalCode || postalCode.length < 7) return

    setSearchingAddress(true)
    setMessage('')

    try {
      const address = await fetchAddressFromZipcode(postalCode)
      if (address) {
        setFormData((prev) => ({ ...prev, address }))
        setMessage('住所を自動入力しました')
      } else {
        setMessage('郵便番号から住所が見つかりませんでした')
      }
    } catch (error) {
      console.error('Error searching address:', error)
      setMessage('住所の検索に失敗しました')
    } finally {
      setSearchingAddress(false)
    }
  }

  // 保存処理
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return

    setSaving(true)
    setMessage('')

    try {
      if (editingCustomer) {
        // 更新
        const { error } = await supabase
          .from('customers')
          .update({
            company_name: formData.company_name,
            postal_code: formData.postal_code,
            address: formData.address,
            contact_name: formData.contact_name,
            position: formData.position,
            phone: formData.phone,
            email: formData.email,
            updated_at: new Date().toISOString(),
          })
          .eq('id', editingCustomer.id)
          .eq('organization_id', user.id)

        if (error) throw error
      } else {
        // 新規登録
        const { error } = await supabase.from('customers').insert({
          user_id: user.id,
          organization_id: user.id,
          company_name: formData.company_name,
          postal_code: formData.postal_code,
          address: formData.address,
          contact_name: formData.contact_name,
          position: formData.position,
          phone: formData.phone,
          email: formData.email,
        })

        if (error) throw error
      }

      setMessage('保存しました')
      await loadCustomers()

      // モーダルを閉じる
      setTimeout(() => {
        setIsModalOpen(false)
        setMessage('')
      }, 1000)
    } catch (error) {
      console.error('Error saving customer:', error)
      setMessage('保存に失敗しました')
    } finally {
      setSaving(false)
    }
  }

  // 削除処理（論理削除）
  const handleDeleteCustomer = async (customer: Customer) => {
    if (!user) return

    const confirmed = window.confirm(
      `${customer.company_name}を削除してもよろしいですか？`
    )
    if (!confirmed) return

    try {
      const { error } = await supabase
        .from('customers')
        .update({ is_deleted: true, updated_at: new Date().toISOString() })
        .eq('id', customer.id)
        .eq('organization_id', user.id)

      if (error) throw error

      await loadCustomers()
    } catch (error) {
      console.error('Error deleting customer:', error)
      alert('削除に失敗しました')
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

  return (
    <DashboardLayout>
      <div className="space-y-4 md:space-y-6">
        {/* ヘッダー */}
        <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-3 md:gap-0">
          <div>
            <h1 className="text-lg md:text-xl font-bold text-gray-900">顧客管理</h1>
            <p className="text-sm md:text-base text-gray-600 mt-1">顧客情報の登録・管理</p>
          </div>
          <Button onClick={handleOpenModal} className="w-full md:w-auto">
            <PlusIcon className="h-4 w-4 mr-2" />
            新規登録
          </Button>
        </div>

        {/* 検索バー */}
        <div className="bg-white shadow rounded-lg p-4">
          <div className="relative">
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              placeholder="会社名、担当者名、電話番号、メールアドレスで検索..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* 顧客一覧 */}
        <div className="bg-white shadow rounded-lg overflow-hidden">
          {filteredCustomers.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-500">
                {searchQuery
                  ? '該当する顧客が見つかりません'
                  : '顧客が登録されていません'}
              </p>
              {!searchQuery && (
                <Button onClick={handleOpenModal} className="mt-4">
                  <PlusIcon className="h-4 w-4 mr-2" />
                  最初の顧客を登録
                </Button>
              )}
            </div>
          ) : (
            <>
              {/* PC/タブレット用テーブル表示 */}
              <div className="hidden md:block overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        会社名
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        役職
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        担当者
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        電話番号
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        メールアドレス
                      </th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        操作
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {filteredCustomers.map((customer) => (
                      <tr key={customer.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm font-medium text-gray-900">
                            {customer.company_name}
                          </div>
                          {customer.address && (
                            <div className="text-sm text-gray-500">
                              {customer.address}
                            </div>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">
                            {customer.position || '-'}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">
                            {customer.contact_name || '-'}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">
                            {customer.phone || '-'}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">
                            {customer.email || '-'}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                          <button
                            onClick={() => handleEditCustomer(customer)}
                            className="text-blue-600 hover:text-blue-900 mr-4"
                          >
                            <PencilIcon className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteCustomer(customer)}
                            className="text-red-600 hover:text-red-900"
                          >
                            <TrashIcon className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* スマホ用カード表示 */}
              <div className="md:hidden divide-y divide-gray-200">
                {filteredCustomers.map((customer) => (
                  <div
                    key={customer.id}
                    className="p-4 hover:bg-gray-50 active:bg-gray-100 transition-colors"
                  >
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex-1">
                        <p className="text-base font-bold text-gray-900">
                          {customer.company_name}
                        </p>
                        {customer.address && (
                          <p className="text-xs text-gray-500 mt-1">
                            {customer.address}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center space-x-3 ml-3">
                        <button
                          onClick={() => handleEditCustomer(customer)}
                          className="text-blue-600 hover:text-blue-900 p-2 active:bg-blue-50 rounded-full transition-colors"
                        >
                          <PencilIcon className="h-5 w-5" />
                        </button>
                        <button
                          onClick={() => handleDeleteCustomer(customer)}
                          className="text-red-600 hover:text-red-900 p-2 active:bg-red-50 rounded-full transition-colors"
                        >
                          <TrashIcon className="h-5 w-5" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {(customer.contact_name || customer.position) && (
                        <div className="flex items-center text-sm">
                          <span className="text-gray-600 w-16">担当者:</span>
                          <span className="text-gray-900">
                            {customer.contact_name || '-'}
                            {customer.position && (
                              <span className="text-gray-500 ml-2">
                                ({customer.position})
                              </span>
                            )}
                          </span>
                        </div>
                      )}

                      {customer.phone && (
                        <div className="flex items-center text-sm">
                          <span className="text-gray-600 w-16">電話:</span>
                          <a
                            href={`tel:${customer.phone}`}
                            className="text-blue-600 hover:text-blue-800"
                          >
                            {customer.phone}
                          </a>
                        </div>
                      )}

                      {customer.email && (
                        <div className="flex items-center text-sm">
                          <span className="text-gray-600 w-16">Email:</span>
                          <a
                            href={`mailto:${customer.email}`}
                            className="text-blue-600 hover:text-blue-800 truncate"
                          >
                            {customer.email}
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* 顧客数表示 */}
        {filteredCustomers.length > 0 && (
          <div className="text-sm text-gray-600 text-right">
            {searchQuery && `検索結果: ${filteredCustomers.length}件 / `}
            全{customers.length}件
          </div>
        )}
      </div>

      {/* 顧客登録・編集モーダル */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingCustomer ? '顧客情報の編集' : '顧客の新規登録'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {message && (
            <div
              className={`p-3 rounded-md text-sm ${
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

          <div>
            <Input
              label="郵便番号"
              name="postal_code"
              value={formData.postal_code}
              onChange={handleChange}
              onBlur={handlePostalCodeBlur}
              placeholder="例: 103-0027 または 1030027"
              helperText="郵便番号を入力すると自動的に住所が入力されます"
              disabled={searchingAddress}
            />
            {searchingAddress && (
              <p className="text-xs text-blue-600 mt-1">住所を検索中...</p>
            )}
          </div>

          <Input
            label="住所"
            name="address"
            value={formData.address}
            onChange={handleChange}
            required
            placeholder="例: 東京都渋谷区..."
            helperText="番地・建物名は手動で入力してください"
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

          <div className="flex justify-end space-x-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsModalOpen(false)}
            >
              キャンセル
            </Button>
            <Button type="submit" loading={saving}>
              {editingCustomer ? '更新' : '登録'}
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  )
}

export default function CustomersPage() {
  return (
    <ProtectedRoute>
      <CustomersContent />
    </ProtectedRoute>
  )
}
