'use client'

import { use, useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import ProtectedRoute from '@/components/auth/ProtectedRoute'
import DashboardLayout from '@/components/layout/DashboardLayout'
import InvoicePreview from '@/components/invoices/InvoicePreview'
import Button from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { useAuth } from '@/app/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import {
  ArrowLeftIcon,
  PencilIcon,
  DocumentDuplicateIcon,
  TrashIcon,
  DocumentTextIcon,
  PaperAirplaneIcon,
} from '@heroicons/react/24/outline'

interface PageProps {
  params: Promise<{
    id: string
  }>
}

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

interface InvoiceData {
  id: string
  invoice_number: string
  issue_date: string
  payment_due_date: string
  title: string
  subtotal: number
  tax_amount: number
  total_amount: number
  notes: string | null
  customer: Customer
  items: InvoiceItem[]
}

function InvoiceDetailContent({ params }: PageProps) {
  const router = useRouter()
  const { user } = useAuth()
  const resolvedParams = use(params)
  const invoiceId = resolvedParams.id

  const [loading, setLoading] = useState(true)
  const [invoiceData, setInvoiceData] = useState<InvoiceData | null>(null)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // 請求書データの取得
  useEffect(() => {
    if (user) {
      loadInvoiceData()
    }
  }, [user, invoiceId])

  const loadInvoiceData = async () => {
    if (!user) return

    setLoading(true)
    try {
      // 請求書データを取得
      const { data: invoice, error: invoiceError } = await supabase
        .from('invoices')
        .select(`
          *,
          customer:customers!inner(
            id,
            company_name,
            postal_code,
            address,
            contact_name,
            position
          )
        `)
        .eq('id', invoiceId)
        .eq('user_id', user.id)
        .single()

      if (invoiceError) throw invoiceError

      // 明細データを取得
      const { data: items, error: itemsError } = await supabase
        .from('invoice_items')
        .select('*')
        .eq('invoice_id', invoiceId)
        .order('item_order')

      if (itemsError) throw itemsError

      // データ構造を変換
      const customer = Array.isArray(invoice.customer) ? invoice.customer[0] : invoice.customer
      const transformedInvoice: InvoiceData = {
        id: invoice.id,
        invoice_number: invoice.invoice_number,
        issue_date: invoice.issue_date,
        payment_due_date: invoice.payment_due_date,
        title: invoice.title,
        subtotal: invoice.subtotal,
        tax_amount: invoice.tax_amount,
        total_amount: invoice.total_amount,
        notes: invoice.notes,
        customer: customer,
        items: items || []
      }

      setInvoiceData(transformedInvoice)
    } catch (error) {
      console.error('Error loading invoice:', error)
      alert('請求書の読み込みに失敗しました')
      router.push('/dashboard/invoices')
    } finally {
      setLoading(false)
    }
  }

  // 削除処理
  const handleDelete = async () => {
    if (!user || !invoiceData) return

    setDeleting(true)
    try {
      const { error } = await supabase
        .from('invoices')
        .update({ is_deleted: true, updated_at: new Date().toISOString() })
        .eq('id', invoiceId)
        .eq('user_id', user.id)

      if (error) throw error

      alert('請求書を削除しました')
      router.push('/dashboard/invoices')
    } catch (error) {
      console.error('Error deleting invoice:', error)
      alert('削除に失敗しました')
    } finally {
      setDeleting(false)
      setShowDeleteModal(false)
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

  if (!invoiceData) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <p className="text-gray-600">請求書が見つかりません</p>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="space-y-4 md:space-y-6">
        {/* ヘッダーボタン */}
        <div className="bg-white shadow rounded-lg p-3 md:p-4">
          {/* スマホ：縦並び、PC：横並び */}
          <div className="flex flex-col md:flex-row md:flex-wrap gap-2 md:gap-3">
            {/* 一覧に戻る（常に最初） */}
            <Button
              variant="outline"
              onClick={() => router.push('/dashboard/invoices')}
              className="w-full md:w-auto"
            >
              <ArrowLeftIcon className="h-4 w-4 mr-2" />
              一覧に戻る
            </Button>

            {/* スマホ：2列グリッド、PC：横並び */}
            <div className="grid grid-cols-2 md:flex gap-2 md:gap-3">
              {/* 編集 */}
              <Button
                variant="outline"
                onClick={() => router.push(`/dashboard/invoices/${invoiceId}/edit`)}
                className="w-full md:w-auto"
              >
                <PencilIcon className="h-4 w-4 md:mr-2" />
                <span className="hidden md:inline">編集</span>
              </Button>

              {/* 複製 */}
              <Button
                variant="outline"
                onClick={() => router.push(`/dashboard/invoices/new?duplicate_from=${invoiceId}`)}
                className="w-full md:w-auto"
              >
                <DocumentDuplicateIcon className="h-4 w-4 md:mr-2" />
                <span className="hidden md:inline">複製</span>
              </Button>

              {/* 削除 */}
              <Button
                variant="outline"
                onClick={() => setShowDeleteModal(true)}
                className="text-red-600 border-red-300 hover:bg-red-50 w-full md:w-auto"
              >
                <TrashIcon className="h-4 w-4 md:mr-2" />
                <span className="hidden md:inline">削除</span>
              </Button>

              {/* PDF表示（無効化） */}
              <div className="relative group w-full md:w-auto">
                <Button
                  variant="outline"
                  disabled
                  className="opacity-50 cursor-not-allowed w-full"
                >
                  <DocumentTextIcon className="h-4 w-4 md:mr-2" />
                  <span className="hidden md:inline">PDF表示</span>
                </Button>
                <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-md opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10">
                  Phase 2-2で実装予定
                </div>
              </div>

              {/* URL送信（無効化） */}
              <div className="relative group w-full md:w-auto">
                <Button
                  variant="outline"
                  disabled
                  className="opacity-50 cursor-not-allowed w-full"
                >
                  <PaperAirplaneIcon className="h-4 w-4 md:mr-2" />
                  <span className="hidden md:inline">URL送信</span>
                </Button>
                <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-md opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10">
                  Phase 2-2で実装予定
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* プレビュー表示 */}
        <InvoicePreview
          data={{
            customer: invoiceData.customer,
            invoice_number: invoiceData.invoice_number,
            issue_date: invoiceData.issue_date,
            payment_due_date: invoiceData.payment_due_date,
            title: invoiceData.title,
            items: invoiceData.items,
            subtotal: invoiceData.subtotal,
            tax_amount: invoiceData.tax_amount,
            total_amount: invoiceData.total_amount,
            notes: invoiceData.notes || '',
          }}
        />
      </div>

      {/* 削除確認モーダル */}
      <Modal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title="請求書の削除"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-700">
            請求書番号: <span className="font-semibold">{invoiceData.invoice_number}</span> を削除してもよろしいですか？
          </p>
          <p className="text-sm text-gray-600">
            削除した請求書は一覧に表示されなくなります。
          </p>

          <div className="flex justify-end space-x-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowDeleteModal(false)}
              disabled={deleting}
            >
              キャンセル
            </Button>
            <Button
              type="button"
              onClick={handleDelete}
              loading={deleting}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              削除
            </Button>
          </div>
        </div>
      </Modal>
    </DashboardLayout>
  )
}

export default function InvoiceDetailPage({ params }: PageProps) {
  return (
    <ProtectedRoute>
      <InvoiceDetailContent params={params} />
    </ProtectedRoute>
  )
}
