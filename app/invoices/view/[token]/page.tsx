'use client'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import InvoicePreview from '@/components/invoices/InvoicePreview'

interface Invoice {
  id: string
  invoice_number: string
  issue_date: string
  due_date: string
  title: string
  items: any
  subtotal: number
  tax_amount: number
  total_amount: number
  notes: string
  customer_id: string
  user_id: string
  viewed_at: string | null
}

interface Customer {
  id: string
  company_name: string
  postal_code: string | null
  address: string | null
  contact_name: string | null
  position: string | null
}

export default function PublicInvoiceViewPage() {
  const params = useParams()
  const [loading, setLoading] = useState(true)
  const [invoice, setInvoice] = useState<Invoice | null>(null)
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (params.token) {
      loadInvoice()
    }
  }, [params.token])

  const loadInvoice = async () => {
    try {
      // トークンで請求書を取得
      const { data: invoiceData, error: invoiceError } = await supabase
        .from('invoices')
        .select('*')
        .eq('public_token', params.token)
        .single()

      if (invoiceError) {
        if (invoiceError.code === 'PGRST116') {
          setError('請求書が見つかりません')
        } else {
          throw invoiceError
        }
        setLoading(false)
        return
      }

      setInvoice(invoiceData)

      // 顧客情報を取得
      const { data: customerData, error: customerError } = await supabase
        .from('customers')
        .select('*')
        .eq('id', invoiceData.customer_id)
        .single()

      if (customerError) throw customerError
      setCustomer(customerData)

      // 初回アクセス時にviewed_atを記録（エラーが発生しても続行）
      if (!invoiceData.viewed_at) {
        try {
          await supabase
            .from('invoices')
            .update({ viewed_at: new Date().toISOString() })
            .eq('id', invoiceData.id)
        } catch (updateError) {
          // 更新に失敗してもエラーは無視（閲覧には影響しない）
          console.log('viewed_at更新スキップ:', updateError)
        }
      }
    } catch (error) {
      console.error('請求書取得エラー:', error)
      setError('請求書の読み込みに失敗しました')
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4"></div>
          <p className="text-gray-600">読み込み中...</p>
        </div>
      </div>
    )
  }

  if (error || !invoice || !customer) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="bg-white shadow rounded-lg p-8 max-w-md w-full mx-4">
          <div className="text-center">
            <svg
              className="mx-auto h-12 w-12 text-red-500 mb-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">
              エラー
            </h2>
            <p className="text-gray-600">{error}</p>
          </div>
        </div>
      </div>
    )
  }

  // InvoicePreviewコンポーネント用のデータ形式に変換
  const previewData = {
    customer,
    invoice_number: invoice.invoice_number,
    issue_date: invoice.issue_date,
    payment_due_date: invoice.due_date,
    title: invoice.title,
    items: typeof invoice.items === 'string' ? JSON.parse(invoice.items) : invoice.items,
    subtotal: invoice.subtotal,
    tax_amount: invoice.tax_amount,
    total_amount: invoice.total_amount,
    notes: invoice.notes,
  }

  return (
    <div className="min-h-screen bg-gray-100 py-8">
      <div className="max-w-5xl mx-auto px-4">
        {/* ヘッダー */}
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            請求書
          </h1>
          <p className="text-gray-600">
            以下の内容でご請求させていただきます
          </p>
        </div>

        {/* 請求書プレビュー */}
        <InvoicePreview data={previewData} userId={invoice.user_id} />

        {/* フッター */}
        <div className="mt-8 text-center text-sm text-gray-500">
          <p>この請求書に関するお問い合わせは、発行元までご連絡ください。</p>
        </div>
      </div>
    </div>
  )
}
