'use client'

import { use, useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import ProtectedRoute from '@/components/auth/ProtectedRoute'
import DashboardLayout from '@/components/layout/DashboardLayout'
import Preview from '@/components/estimates/Preview'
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
  BanknotesIcon,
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

interface EstimateItem {
  id: string
  type: 'item' | 'text' | 'discount'
  item_name: string
  quantity: number
  unit: string
  unit_price: number
  amount: number
  text_content?: string
}

interface EstimateData {
  id: string
  estimate_number: string
  issue_date: string
  expiry_date: string
  title: string
  subtotal: number
  tax_amount: number
  total_amount: number
  notes: string | null
  customer: Customer
  items: EstimateItem[]
}

function EstimateDetailContent({ params }: PageProps) {
  const router = useRouter()
  const { user } = useAuth()
  const resolvedParams = use(params)
  const estimateId = resolvedParams.id

  const [loading, setLoading] = useState(true)
  const [estimateData, setEstimateData] = useState<EstimateData | null>(null)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // 見積書データの取得
  useEffect(() => {
    if (user) {
      loadEstimateData()
    }
  }, [user, estimateId])

  const loadEstimateData = async () => {
    if (!user) return

    setLoading(true)
    try {
      // 見積書データを取得
      const { data: estimate, error: estimateError } = await supabase
        .from('estimates')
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
        .eq('id', estimateId)
        .eq('user_id', user.id)
        .single()

      if (estimateError) throw estimateError

      // 明細データを取得
      const { data: items, error: itemsError } = await supabase
        .from('estimate_items')
        .select('*')
        .eq('estimate_id', estimateId)
        .order('item_order')

      if (itemsError) throw itemsError

      // データ構造を変換
      const customer = Array.isArray(estimate.customer) ? estimate.customer[0] : estimate.customer
      const transformedEstimate: EstimateData = {
        id: estimate.id,
        estimate_number: estimate.estimate_number,
        issue_date: estimate.issue_date,
        expiry_date: estimate.expiry_date,
        title: estimate.title,
        subtotal: estimate.subtotal,
        tax_amount: estimate.tax_amount,
        total_amount: estimate.total_amount,
        notes: estimate.notes,
        customer: customer,
        items: items || []
      }

      setEstimateData(transformedEstimate)
    } catch (error) {
      console.error('Error loading estimate:', error)
      alert('見積書の読み込みに失敗しました')
      router.push('/dashboard/estimates')
    } finally {
      setLoading(false)
    }
  }

  // 削除処理
  const handleDelete = async () => {
    if (!user || !estimateData) return

    setDeleting(true)
    try {
      const { error } = await supabase
        .from('estimates')
        .update({ is_deleted: true, updated_at: new Date().toISOString() })
        .eq('id', estimateId)
        .eq('user_id', user.id)

      if (error) throw error

      alert('見積書を削除しました')
      router.push('/dashboard/estimates')
    } catch (error) {
      console.error('Error deleting estimate:', error)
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

  if (!estimateData) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <p className="text-gray-600">見積書が見つかりません</p>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="space-y-4 md:space-y-6">
        {/* ヘッダーボタン */}
        <div className="bg-white shadow rounded-lg p-3 md:p-4">
          <div className="space-y-3">
            {/* 一覧に戻る */}
            <button
              onClick={() => router.push('/dashboard/estimates')}
              className="md:hidden p-2 hover:bg-gray-100 rounded-lg transition-colors"
              aria-label="一覧に戻る"
            >
              <ArrowLeftIcon className="h-5 w-5 text-gray-600" />
            </button>
            <Button
              variant="outline"
              onClick={() => router.push('/dashboard/estimates')}
              className="hidden md:inline-flex"
            >
              <ArrowLeftIcon className="h-4 w-4 mr-2" />
              一覧に戻る
            </Button>

            {/* メインボタングループ */}
            <div className="grid grid-cols-2 md:flex md:flex-wrap gap-2">
              {/* 編集 */}
              <Button
                variant="outline"
                onClick={() => router.push(`/dashboard/estimates/${estimateId}/edit`)}
                className="whitespace-nowrap text-xs md:text-sm"
              >
                <PencilIcon className="h-4 w-4 mr-1.5" />
                編集
              </Button>

              {/* 複製 */}
              <Button
                variant="outline"
                onClick={() => router.push(`/dashboard/estimates/new?duplicate_from=${estimateId}`)}
                className="whitespace-nowrap text-xs md:text-sm"
              >
                <DocumentDuplicateIcon className="h-4 w-4 mr-1.5" />
                複製
              </Button>

              {/* 請求書を作成 */}
              <Button
                variant="outline"
                onClick={() => router.push(`/dashboard/invoices/new?copy_from_estimate=${estimateId}`)}
                className="text-blue-600 border-blue-300 hover:bg-blue-50 whitespace-nowrap text-xs md:text-sm col-span-2 md:col-span-1"
              >
                <BanknotesIcon className="h-4 w-4 mr-1.5" />
                請求書作成
              </Button>

              {/* 削除 */}
              <Button
                variant="outline"
                onClick={() => setShowDeleteModal(true)}
                className="text-red-600 border-red-300 hover:bg-red-50 whitespace-nowrap text-xs md:text-sm col-span-2 md:col-span-1"
              >
                <TrashIcon className="h-4 w-4 mr-1.5" />
                削除
              </Button>
            </div>

            {/* サブボタングループ（PDF・URL） */}
            <div className="grid grid-cols-2 md:flex md:flex-wrap gap-2">
              {/* PDF表示（無効化） */}
              <div className="relative group">
                <Button
                  variant="outline"
                  disabled
                  className="opacity-50 cursor-not-allowed whitespace-nowrap text-xs md:text-sm w-full"
                >
                  <DocumentTextIcon className="h-4 w-4 mr-1.5" />
                  PDF表示
                </Button>
                <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-md opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10">
                  Phase 2-2で実装予定
                </div>
              </div>

              {/* URL送信（無効化） */}
              <div className="relative group">
                <Button
                  variant="outline"
                  disabled
                  className="opacity-50 cursor-not-allowed whitespace-nowrap text-xs md:text-sm w-full"
                >
                  <PaperAirplaneIcon className="h-4 w-4 mr-1.5" />
                  URL送信
                </Button>
                <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-md opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10">
                  Phase 2-2で実装予定
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* プレビュー表示 */}
        {/* モバイル：縮小表示（中央揃え） */}
        <div className="md:hidden bg-white shadow rounded-lg overflow-hidden">
          <div className="w-full overflow-hidden flex justify-center">
            <div className="transform scale-[0.48] origin-top" style={{ width: '208.33%' }}>
              <Preview
                data={{
                  customer: estimateData.customer,
                  estimate_number: estimateData.estimate_number,
                  issue_date: estimateData.issue_date,
                  expiry_date: estimateData.expiry_date,
                  title: estimateData.title,
                  items: estimateData.items,
                  subtotal: estimateData.subtotal,
                  tax_amount: estimateData.tax_amount,
                  total_amount: estimateData.total_amount,
                  notes: estimateData.notes || '',
                }}
              />
            </div>
          </div>
        </div>

        {/* PC：通常表示 */}
        <div className="hidden md:block">
          <Preview
            data={{
              customer: estimateData.customer,
              estimate_number: estimateData.estimate_number,
              issue_date: estimateData.issue_date,
              expiry_date: estimateData.expiry_date,
              title: estimateData.title,
              items: estimateData.items,
              subtotal: estimateData.subtotal,
              tax_amount: estimateData.tax_amount,
              total_amount: estimateData.total_amount,
              notes: estimateData.notes || '',
            }}
          />
        </div>
      </div>

      {/* 削除確認モーダル */}
      <Modal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title="見積書の削除"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-700">
            見積書番号: <span className="font-semibold">{estimateData.estimate_number}</span> を削除してもよろしいですか？
          </p>
          <p className="text-sm text-gray-600">
            削除した見積書は一覧に表示されなくなります。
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

export default function EstimateDetailPage({ params }: PageProps) {
  return (
    <ProtectedRoute>
      <EstimateDetailContent params={params} />
    </ProtectedRoute>
  )
}
