'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import ProtectedRoute from '@/components/auth/ProtectedRoute'
import DashboardLayout from '@/components/layout/DashboardLayout'
import Input, { Textarea } from '@/components/ui/Input'
import Button from '@/components/ui/Button'
import { useAuth } from '@/app/contexts/AuthContext'
import { useTeamRole } from '@/app/hooks/useTeamRole'
import { supabase } from '@/lib/supabase'
import { PhotoIcon } from '@heroicons/react/24/outline'
import { fetchAddressFromZipcode } from '@/lib/zipcloud'
import BankAccountManager from '@/components/settings/BankAccountManager'

interface CompanyData {
  company_name: string
  contact_name: string
  position: string
  logo_url: string
  company_seal_url: string
  postal_code: string
  address: string
  phone: string
  email: string
  invoice_number_registration: string
}

function CompanySettingsContent() {
  const router = useRouter()
  const { user } = useAuth()
  const { isMember, loading: roleLoading } = useTeamRole()
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [logoPreview, setLogoPreview] = useState<string | null>(null)
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [sealPreview, setSealPreview] = useState<string | null>(null)
  const [sealFile, setSealFile] = useState<File | null>(null)
  const [searchingAddress, setSearchingAddress] = useState(false)
  const [activeTab, setActiveTab] = useState<'basic' | 'bank'>('basic')

  const [formData, setFormData] = useState<CompanyData>({
    company_name: '',
    contact_name: '',
    position: '',
    logo_url: '',
    company_seal_url: '',
    postal_code: '',
    address: '',
    phone: '',
    email: '',
    invoice_number_registration: '',
  })

  // 自社情報の取得
  useEffect(() => {
    if (user) {
      loadCompanyData()
    }
  }, [user])

  const loadCompanyData = async () => {
    if (!user) return

    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('companies')
        .select('*')
        .eq('user_id', user.id)
        .single()

      if (error && error.code !== 'PGRST116') {
        throw error
      }

      if (data) {
        setFormData({
          company_name: data.company_name || '',
          contact_name: data.contact_name || '',
          position: data.position || '',
          logo_url: data.logo_url || '',
          company_seal_url: data.company_seal_url || '',
          postal_code: data.postal_code || '',
          address: data.address || '',
          phone: data.phone || '',
          email: data.email || '',
          invoice_number_registration: data.invoice_number_registration || '',
        })
        setLogoPreview(data.logo_url || null)
        setSealPreview(data.company_seal_url || null)
      }
    } catch (error) {
      console.error('Error loading company data:', error)
      setMessage('データの読み込みに失敗しました')
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setLogoFile(file)
      const reader = new FileReader()
      reader.onloadend = () => {
        setLogoPreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleSealChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setSealFile(file)
      const reader = new FileReader()
      reader.onloadend = () => {
        setSealPreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return

    setSaving(true)
    setMessage('')

    try {
      let logoUrl = formData.logo_url
      let sealUrl = formData.company_seal_url

      // ロゴファイルがある場合はアップロード
      if (logoFile) {
        const fileExt = logoFile.name.split('.').pop()
        const fileName = `${user.id}-${Date.now()}.${fileExt}`
        const filePath = `logos/${fileName}`

        const { error: uploadError } = await supabase.storage
          .from('company-logos')
          .upload(filePath, logoFile)

        if (uploadError) throw uploadError

        const { data: urlData } = supabase.storage
          .from('company-logos')
          .getPublicUrl(filePath)

        logoUrl = urlData.publicUrl
      }

      // 会社印ファイルがある場合はアップロード
      if (sealFile) {
        const fileExt = sealFile.name.split('.').pop()
        const fileName = `${user.id}-seal-${Date.now()}.${fileExt}`
        const filePath = `logos/${fileName}`

        const { error: uploadError } = await supabase.storage
          .from('company-logos')
          .upload(filePath, sealFile)

        if (uploadError) throw uploadError

        const { data: urlData } = supabase.storage
          .from('company-logos')
          .getPublicUrl(filePath)

        sealUrl = urlData.publicUrl
      }

      // 既存データの確認
      const { data: existingData } = await supabase
        .from('companies')
        .select('id')
        .eq('user_id', user.id)
        .single()

      if (existingData) {
        // 更新
        const { error: updateError } = await supabase
          .from('companies')
          .update({
            company_name: formData.company_name,
            contact_name: formData.contact_name,
            position: formData.position,
            logo_url: logoUrl,
            company_seal_url: sealUrl,
            postal_code: formData.postal_code,
            address: formData.address,
            phone: formData.phone,
            email: formData.email,
            invoice_number_registration: formData.invoice_number_registration,
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', user.id)

        if (updateError) throw updateError
      } else {
        // 新規登録
        const { error: insertError } = await supabase
          .from('companies')
          .insert({
            user_id: user.id,
            company_name: formData.company_name,
            contact_name: formData.contact_name,
            position: formData.position,
            logo_url: logoUrl,
            company_seal_url: sealUrl,
            postal_code: formData.postal_code,
            address: formData.address,
            phone: formData.phone,
            email: formData.email,
            invoice_number_registration: formData.invoice_number_registration,
          })

        if (insertError) throw insertError
      }

      setMessage('保存しました')
      setFormData((prev) => ({ ...prev, logo_url: logoUrl, company_seal_url: sealUrl }))
      setLogoFile(null)
      setSealFile(null)

      // データを再読み込み
      await loadCompanyData()
    } catch (error) {
      console.error('Error saving company data:', error)
      setMessage('保存に失敗しました')
    } finally {
      setSaving(false)
    }
  }

  if (roleLoading || loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <p className="text-gray-600">読み込み中...</p>
        </div>
      </DashboardLayout>
    )
  }

  // メンバーはアクセス不可
  if (isMember) {
    return (
      <DashboardLayout>
        <div className="max-w-2xl mx-auto">
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 md:p-6">
            <h2 className="text-lg font-semibold text-yellow-900 mb-2">
              アクセス制限
            </h2>
            <p className="text-yellow-800 mb-4">
              この機能は管理者のみが利用できます。<br />
              自社情報の変更が必要な場合は、管理者にお問い合わせください。
            </p>
            <Button onClick={() => router.push('/dashboard')}>
              ダッシュボードに戻る
            </Button>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="max-w-4xl">
        <div className="mb-4 md:mb-6">
          <h1 className="text-lg md:text-xl font-bold text-gray-900">自社情報設定</h1>
          <p className="text-sm md:text-base text-gray-600 mt-1">
            見積書に表示される会社情報を登録してください
          </p>
        </div>

        {/* タブメニュー（スマホのみ表示） */}
        <div className="md:hidden mb-4">
          <div className="bg-white shadow rounded-lg p-1 flex">
            <button
              onClick={() => setActiveTab('basic')}
              className={`flex-1 py-3 px-4 text-sm font-medium rounded-md transition-colors ${
                activeTab === 'basic'
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              基本情報
            </button>
            <button
              onClick={() => setActiveTab('bank')}
              className={`flex-1 py-3 px-4 text-sm font-medium rounded-md transition-colors ${
                activeTab === 'bank'
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              銀行口座
            </button>
          </div>
        </div>

        {message && (
          <div
            className={`mb-6 p-4 rounded-md ${
              message.includes('失敗')
                ? 'bg-red-50 text-red-800'
                : 'bg-green-50 text-green-800'
            }`}
          >
            {message}
          </div>
        )}

        <div>
          {/* 基本情報フォーム（スマホ：タブで切り替え、PC：常に表示） */}
          <form
            onSubmit={handleSubmit}
            className={`bg-white shadow rounded-lg p-4 md:p-6 ${
              activeTab === 'basic' ? 'block' : 'hidden md:block'
            }`}
          >
              <div className="space-y-6">
                {/* 会社名 */}
                <Input
                  label="会社名"
                  name="company_name"
                  value={formData.company_name}
                  onChange={handleChange}
                  required
                  placeholder="例: 株式会社QuickBill"
                />

                {/* ロゴアップロード */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    ロゴ
                  </label>
                  <div className="flex items-center space-x-4">
                    {logoPreview ? (
                      <img
                        src={logoPreview}
                        alt="Logo preview"
                        className="h-16 w-16 object-contain border border-gray-300 rounded"
                      />
                    ) : (
                      <div className="h-16 w-16 flex items-center justify-center border-2 border-dashed border-gray-300 rounded">
                        <PhotoIcon className="h-6 w-6 text-gray-400" />
                      </div>
                    )}
                    <div className="flex-1">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoChange}
                        className="block w-full text-sm text-gray-500
                          file:mr-4 file:py-2 file:px-4
                          file:rounded-md file:border-0
                          file:text-sm file:font-semibold
                          file:bg-blue-50 file:text-blue-700
                          hover:file:bg-blue-100"
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        PNG, JPG, SVG（最大2MB）
                      </p>
                    </div>
                  </div>
                </div>

                {/* 会社印アップロード */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    会社印（社印）
                  </label>
                  <div className="flex items-center space-x-4">
                    {sealPreview ? (
                      <img
                        src={sealPreview}
                        alt="Company seal preview"
                        className="h-16 w-16 object-contain border border-gray-300 rounded"
                      />
                    ) : (
                      <div className="h-16 w-16 flex items-center justify-center border-2 border-dashed border-gray-300 rounded">
                        <PhotoIcon className="h-6 w-6 text-gray-400" />
                      </div>
                    )}
                    <div className="flex-1">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleSealChange}
                        className="block w-full text-sm text-gray-500
                          file:mr-4 file:py-2 file:px-4
                          file:rounded-md file:border-0
                          file:text-sm file:font-semibold
                          file:bg-blue-50 file:text-blue-700
                          hover:file:bg-blue-100"
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        PNG, JPG（背景透過推奨、最大2MB）
                      </p>
                    </div>
                  </div>
                </div>

                {/* 郵便番号 */}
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

                {/* 住所 */}
                <Textarea
                  label="住所"
                  name="address"
                  value={formData.address}
                  onChange={handleChange}
                  required
                  rows={3}
                  placeholder="例: 東京都渋谷区..."
                  helperText="番地・建物名は手動で入力してください"
                />

                {/* 役職 */}
                <Input
                  label="役職"
                  name="position"
                  value={formData.position}
                  onChange={handleChange}
                  placeholder="例: 代表取締役"
                  helperText="任意項目です"
                />

                {/* 担当者名 */}
                <Input
                  label="担当者名"
                  name="contact_name"
                  value={formData.contact_name}
                  onChange={handleChange}
                  required
                  placeholder="例: 山田太郎"
                />

                {/* 電話番号 */}
                <Input
                  label="電話番号"
                  name="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="例: 03-1234-5678"
                />

                {/* メールアドレス */}
                <Input
                  label="メールアドレス"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="例: info@example.com"
                />

                {/* 登録番号 */}
                <div className="border-t pt-6 mt-6">
                  <h3 className="text-base font-semibold text-gray-900 mb-4">
                    適格請求書発行事業者情報（請求書用）
                  </h3>
                  <Input
                    label="登録番号"
                    name="invoice_number_registration"
                    value={formData.invoice_number_registration}
                    onChange={handleChange}
                    placeholder="例: T1234567890123"
                    helperText="適格請求書（インボイス）発行事業者の登録番号（T + 13桁の数字）"
                  />
                </div>


                {/* 保存ボタン */}
                <div className="flex flex-col md:flex-row justify-end space-y-3 md:space-y-0 md:space-x-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => loadCompanyData()}
                    className="w-full md:w-auto"
                  >
                    リセット
                  </Button>
                  <Button type="submit" loading={saving} className="w-full md:w-auto">
                    保存
                  </Button>
                </div>
              </div>
            </form>
        </div>

        {/* 振込先管理セクション（スマホ：タブで切り替え、PC：常に表示） */}
        <div className={`mt-6 md:mt-8 ${activeTab === 'bank' ? 'block' : 'hidden md:block'}`}>
          <div className="bg-white shadow rounded-lg p-4 md:p-6">
            <BankAccountManager />
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}

export default function CompanySettingsPage() {
  return (
    <ProtectedRoute>
      <CompanySettingsContent />
    </ProtectedRoute>
  )
}
