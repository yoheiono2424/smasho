'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/app/contexts/AuthContext'
import { formatPostalCode } from '@/lib/formatPostalCode'

interface Customer {
  id: string
  company_name: string
  postal_code: string | null
  address: string | null
  contact_name: string | null
  position: string | null
}

interface InvoiceItem {
  id: string
  type: 'item' | 'text' | 'discount'
  item_name: string
  quantity: number
  unit: string
  unit_price: number
  amount: number
  text_content?: string
}

interface InvoicePreviewData {
  customer: Customer | null
  invoice_number: string
  issue_date: string
  payment_due_date: string
  title: string
  items: InvoiceItem[]
  subtotal: number
  tax_amount: number
  total_amount: number
  notes: string
  bank_account_id?: string
}

interface InvoicePreviewProps {
  data: InvoicePreviewData
  userId?: string // 公開ページ用：ログインなしで表示する場合に使用
}

interface CompanyData {
  company_name: string
  contact_name: string | null
  position: string | null
  logo_url: string | null
  company_seal_url: string | null
  postal_code: string | null
  address: string | null
  phone: string | null
  email: string | null
  invoice_number_registration: string | null
}

interface BankAccountData {
  account_name: string
  bank_name: string
  branch_name: string
  account_type: 'ordinary' | 'current'
  account_number: string
  account_holder: string
}

export default function InvoicePreview({ data, userId }: InvoicePreviewProps) {
  const { user } = useAuth()
  const [companyData, setCompanyData] = useState<CompanyData | null>(null)
  const [bankAccountData, setBankAccountData] = useState<BankAccountData | null>(null)
  const [loading, setLoading] = useState(true)

  // 自社情報の取得
  useEffect(() => {
    const effectiveUserId = userId || user?.id
    if (effectiveUserId) {
      loadCompanyData(effectiveUserId)
    }
  }, [user, userId])

  // 振込先情報の取得
  useEffect(() => {
    if (data.bank_account_id) {
      loadBankAccountData(data.bank_account_id)
    }
  }, [data.bank_account_id])

  const loadCompanyData = async (effectiveUserId: string) => {
    if (!effectiveUserId) return

    try {
      const { data: company, error } = await supabase
        .from('companies')
        .select('*')
        .eq('user_id', effectiveUserId)
        .single()

      if (error) throw error

      setCompanyData(company)
    } catch (error) {
      console.error('Error loading company data:', error)
    } finally {
      setLoading(false)
    }
  }

  const loadBankAccountData = async (bankAccountId: string) => {
    try {
      const { data: bankAccount, error } = await supabase
        .from('bank_accounts')
        .select('*')
        .eq('id', bankAccountId)
        .single()

      if (error) throw error

      setBankAccountData(bankAccount)
    } catch (error) {
      console.error('Error loading bank account data:', error)
    }
  }

  // 金額フォーマット
  const formatAmount = (amount: number) => {
    return amount.toLocaleString('ja-JP')
  }

  // 日付フォーマット
  const formatDate = (dateString: string) => {
    if (!dateString) return ''
    const date = new Date(dateString)
    return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
  }

  // 明細テーブルに空行を追加（最低10行表示）
  const displayItems = [...data.items]
  const minRows = 10
  while (displayItems.length < minRows) {
    displayItems.push({
      id: `empty-${displayItems.length}`,
      type: 'item',
      item_name: '',
      quantity: 0,
      unit: '',
      unit_price: 0,
      amount: 0,
    })
  }

  // 項目合計と割引合計を計算
  const itemTotal = data.items
    .filter((item) => item.type === 'item')
    .reduce((sum, item) => sum + item.amount, 0)

  const discountTotal = data.items
    .filter((item) => item.type === 'discount')
    .reduce((sum, item) => sum + item.amount, 0)

  if (loading) {
    return (
      <div className="bg-white shadow rounded-lg p-6">
        <p className="text-sm text-gray-600 text-center">読み込み中...</p>
      </div>
    )
  }

  return (
    <div className="bg-white shadow rounded-lg p-4 md:p-8">
      <div className="mb-4 md:mb-6">
        <h3 className="text-sm md:text-base font-semibold text-gray-900 mb-2">プレビュー</h3>
        <p className="text-xs text-gray-600 md:hidden">
          横にスクロールして全体を確認できます
        </p>
      </div>

      {/* A4サイズイメージ（スマホでは横スクロール可能） */}
      <div className="overflow-x-auto md:overflow-visible -mx-4 md:mx-0 px-4 md:px-0">
        <div className="border-2 border-gray-300 rounded-lg p-4 md:p-8 bg-white inline-block md:block" style={{ minWidth: '650px', maxWidth: '650px', margin: '0 auto' }}>
        {/* タイトル */}
        <div className="text-center mb-6">
          <h1 className="text-3xl font-bold text-gray-900">請求書</h1>
        </div>

        {/* 2カラムレイアウト */}
        <div className="grid grid-cols-2 gap-8 mb-6">
          {/* 左側：顧客情報 */}
          <div>
            <div className="mb-4">
              <p className="text-lg font-bold text-gray-900">
                {data.customer?.company_name} 御中
              </p>
              {data.customer?.postal_code && (
                <p className="text-xs text-gray-600 mt-1">〒{formatPostalCode(data.customer.postal_code)}</p>
              )}
              {data.customer?.address && (
                <p className="text-xs text-gray-600">{data.customer.address}</p>
              )}
              {data.customer?.position && data.customer?.contact_name && (
                <p className="text-xs text-gray-600 mt-1">
                  {data.customer.position} {data.customer.contact_name} 様
                </p>
              )}
            </div>
          </div>

          {/* 右側：請求書情報 + 自社情報 */}
          <div>
            {/* 請求書情報 */}
            <div className="text-xs mb-4">
              <div className="flex justify-between mb-1">
                <span className="text-gray-600 mr-4">請求書番号</span>
                <span className="text-gray-900">{data.invoice_number}</span>
              </div>
              <div className="flex justify-between mb-1">
                <span className="text-gray-600 mr-4">発行日</span>
                <span className="text-gray-900">{formatDate(data.issue_date)}</span>
              </div>
              {companyData && companyData.invoice_number_registration && (
                <div className="flex justify-between">
                  <span className="text-gray-600 mr-4">登録番号</span>
                  <span className="text-gray-900">{companyData.invoice_number_registration}</span>
                </div>
              )}
            </div>

            {/* 自社情報 + 会社印 */}
            {companyData && (
              <div className="border-t border-gray-300 pt-4">
                <div className="flex items-start">
                  <div className="text-xs flex-1">
                    <p className="font-bold text-gray-900">{companyData.company_name}</p>
                    {companyData.postal_code && (
                      <p className="text-gray-600 mt-0.5">〒{formatPostalCode(companyData.postal_code)}</p>
                    )}
                    {companyData.address && (
                      <p className="text-gray-600">{companyData.address}</p>
                    )}
                    {companyData.contact_name && (
                      <p className="text-gray-600 mt-0.5">
                        {companyData.contact_name}
                      </p>
                    )}
                  </div>

                  {/* 会社印 */}
                  {companyData.company_seal_url && (
                    <div className="ml-4">
                      <img
                        src={companyData.company_seal_url}
                        alt="Company seal"
                        className="h-20 w-20 object-contain"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 挨拶文と件名 */}
        <div className="mb-6">
          <p className="text-sm text-gray-700 mb-3">下記の通りご請求申し上げます。</p>
          <p className="text-sm font-semibold text-gray-900 mb-4">件名　　　{data.title}</p>

          {/* 金額サマリーテーブル */}
          <table className="border border-gray-300" style={{ width: 'auto' }}>
            <thead>
              <tr className="bg-gray-50">
                <th className="border-r border-gray-300 py-1 px-3 text-center text-xs font-medium text-gray-700">
                  小計
                </th>
                <th className="border-r border-gray-300 py-1 px-3 text-center text-xs font-medium text-gray-700">
                  消費税
                </th>
                <th className="py-1 px-3 text-center text-xs font-medium text-gray-700" style={{ minWidth: '180px' }}>
                  請求金額（税込）
                </th>
              </tr>
            </thead>
            <tbody>
              <tr className="bg-white">
                <td className="border-r border-gray-300 py-1 px-3 text-right text-sm text-gray-900">
                  {formatAmount(data.subtotal)}円
                </td>
                <td className="border-r border-gray-300 py-1 px-3 text-right text-sm text-gray-900">
                  {formatAmount(data.tax_amount)}円
                </td>
                <td className="py-1 px-3 text-right text-base font-bold text-gray-900" style={{ minWidth: '180px' }}>
                  {formatAmount(data.total_amount)}円
                </td>
              </tr>
            </tbody>
          </table>

          {/* 入金期日・振込先テーブル */}
          <table className="border border-gray-300 mt-3" style={{ width: 'auto' }}>
            <thead>
              <tr className="bg-gray-50">
                <th className="border-r border-gray-300 py-1 px-3 text-center text-xs font-medium text-gray-700">
                  入金期日
                </th>
                <th className="py-1 px-3 text-center text-xs font-medium text-gray-700" style={{ minWidth: '250px' }}>
                  振込先
                </th>
              </tr>
            </thead>
            <tbody>
              <tr className="bg-white">
                <td className="border-r border-gray-300 py-1 px-3 text-center text-sm text-gray-900">
                  {data.payment_due_date ? formatDate(data.payment_due_date) : ''}
                </td>
                <td className="py-1 px-3 text-sm text-gray-900" style={{ minWidth: '250px' }}>
                  {bankAccountData ? (
                    <div className="text-xs text-gray-700 space-y-0.5">
                      <p>{bankAccountData.bank_name} {bankAccountData.branch_name}</p>
                      <p>
                        {bankAccountData.account_type === 'ordinary' ? '普通' : '当座'}{' '}
                        {bankAccountData.account_number}
                      </p>
                    </div>
                  ) : null}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* 明細テーブル（最低10行表示） */}
        <div className="mb-6">
          <table className="min-w-full border border-gray-300">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-2 py-2 text-left text-xs font-medium text-gray-700 border-r border-gray-300">
                  項目名
                </th>
                <th className="px-2 py-2 text-center text-xs font-medium text-gray-700 border-r border-gray-300 w-16">
                  数量
                </th>
                <th className="px-2 py-2 text-center text-xs font-medium text-gray-700 border-r border-gray-300 w-16">
                  単位
                </th>
                <th className="px-2 py-2 text-right text-xs font-medium text-gray-700 border-r border-gray-300 w-24">
                  単価
                </th>
                <th className="px-2 py-2 text-right text-xs font-medium text-gray-700 w-24">
                  金額
                </th>
              </tr>
            </thead>
            <tbody className="bg-white">
              {displayItems.map((item, index) => (
                item.type === 'text' ? (
                  // テキスト行
                  <tr key={item.id} className="border-t border-gray-200" style={{ height: '24px' }}>
                    <td colSpan={5} className="px-2 text-xs text-gray-900" style={{ height: '24px', verticalAlign: 'middle', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.text_content}
                    </td>
                  </tr>
                ) : item.type === 'discount' ? (
                  // 割引行
                  <tr key={item.id} className="border-t border-gray-200" style={{ height: '24px' }}>
                    <td colSpan={4} className="px-2 text-xs text-red-600 font-medium border-r border-gray-300" style={{ height: '24px', verticalAlign: 'middle', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.text_content}
                    </td>
                    <td className="px-2 text-xs text-red-600 font-medium text-right" style={{ height: '24px', verticalAlign: 'middle' }}>
                      {item.amount !== 0 && `¥${formatAmount(item.amount)}`}
                    </td>
                  </tr>
                ) : (
                  // 項目行
                  <tr key={item.id} className="border-t border-gray-200" style={{ height: '24px' }}>
                    <td className="px-2 text-xs text-gray-900 border-r border-gray-300" style={{ height: '24px', verticalAlign: 'middle', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.item_name}
                    </td>
                    <td className="px-2 text-xs text-gray-900 text-center border-r border-gray-300" style={{ height: '24px', verticalAlign: 'middle' }}>
                      {item.quantity > 0 ? item.quantity : ''}
                    </td>
                    <td className="px-2 text-xs text-gray-900 text-center border-r border-gray-300" style={{ height: '24px', verticalAlign: 'middle', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.unit}
                    </td>
                    <td className="px-2 text-xs text-gray-900 text-right border-r border-gray-300" style={{ height: '24px', verticalAlign: 'middle' }}>
                      {item.unit_price > 0 ? `¥${formatAmount(item.unit_price)}` : ''}
                    </td>
                    <td className="px-2 text-xs text-gray-900 text-right" style={{ height: '24px', verticalAlign: 'middle' }}>
                      {item.amount > 0 ? `¥${formatAmount(item.amount)}` : ''}
                    </td>
                  </tr>
                )
              ))}
            </tbody>
          </table>
        </div>

        {/* 金額内訳（右下配置） */}
        <div className="flex justify-end mb-6">
          <div className="w-64">
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-600">項目合計</span>
                <span className="text-gray-900">¥{formatAmount(itemTotal)}</span>
              </div>
              {discountTotal !== 0 && (
                <div className="flex justify-between">
                  <span className="text-red-600">割引</span>
                  <span className="text-red-600">¥{formatAmount(discountTotal)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-gray-600">小計</span>
                <span className="text-gray-900">¥{formatAmount(data.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">消費税（10%）</span>
                <span className="text-gray-900">¥{formatAmount(data.tax_amount)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-gray-300">
                <span className="text-gray-900 font-bold">合計金額</span>
                <span className="text-blue-600 font-bold">¥{formatAmount(data.total_amount)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* 備考 */}
        <div>
          <p className="text-xs font-semibold text-gray-900 mb-1">備考</p>
          <div className="text-xs text-gray-700 whitespace-pre-wrap min-h-[60px] border border-gray-200 rounded p-2">
            {data.notes || ''}
          </div>
        </div>
        </div>
      </div>
    </div>
  )
}
