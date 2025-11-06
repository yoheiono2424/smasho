'use client'

import { useState, useEffect, use } from 'react'
import { useRouter } from 'next/navigation'
import ProtectedRoute from '@/components/auth/ProtectedRoute'
import DashboardLayout from '@/components/layout/DashboardLayout'
import StepIndicator from '@/components/estimates/StepIndicator'
import InvoiceInfo from '@/components/invoices/InvoiceInfo'
import ItemsInput from '@/components/estimates/ItemsInput'
import InvoicePreview from '@/components/invoices/InvoicePreview'
import Button from '@/components/ui/Button'
import ConfirmCountConsumptionModal from '@/components/modals/ConfirmCountConsumptionModal'
import CountLimitReachedModal from '@/components/modals/CountLimitReachedModal'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/app/contexts/AuthContext'
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline'

interface Customer {
  id: string
  company_name: string
  address: string | null
  contact_name: string | null
  position: string | null
  phone: string | null
  email: string | null
  postal_code: string | null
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

interface InvoiceEditInfo {
  confirmed_at: string | null
  is_customer_locked: boolean
  count_month: string | null
}

function InvoiceEditContent({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params)
  const invoiceId = resolvedParams.id

  const router = useRouter()
  const { user } = useAuth()
  const [currentStep, setCurrentStep] = useState(1)
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const steps = ['請求書情報', '明細入力', 'プレビュー']

  // 編集情報
  const [editInfo, setEditInfo] = useState<InvoiceEditInfo>({
    confirmed_at: null,
    is_customer_locked: false,
    count_month: null,
  })

  // 再カウント情報
  const [recountInfo, setRecountInfo] = useState<{
    is_recount_required: boolean
    days_remaining: number
    free_edit_deadline: string | null
  } | null>(null)

  // モーダル管理
  const [showConfirmModal, setShowConfirmModal] = useState(false)
  const [showLimitModal, setShowLimitModal] = useState(false)
  const [userPlan, setUserPlan] = useState<{
    plan_type: 'free' | 'standard' | 'pro'
    current_count: number
    limit: number
    days_until_reset: number
  } | null>(null)

  // Step1: 顧客データ
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)

  // Step2: 請求書情報
  const [invoiceInfo, setInvoiceInfo] = useState({
    invoice_number: '',
    issue_date: new Date().toISOString().split('T')[0],
    payment_due_date: '',
    title: '',
  })

  // Step3: 明細データ
  const [itemsData, setItemsData] = useState({
    items: [] as InvoiceItem[],
    notes: '',
    subtotal: 0,
    tax_amount: 0,
    total_amount: 0,
  })

  // 請求書データの読み込み
  useEffect(() => {
    if (user && invoiceId) {
      loadEstimateData()
    }
  }, [user, invoiceId])

  const loadEstimateData = async () => {
    if (!user) return

    setLoading(true)
    setError('')

    try {
      // 請求書データを取得
      const { data: invoice, error: invoiceError } = await supabase
        .from('invoices')
        .select(`
          *,
          customer:customers(*)
        `)
        .eq('id', invoiceId)
        .eq('user_id', user.id)
        .single()

      if (invoiceError) throw invoiceError

      if (!invoice) {
        throw new Error('請求書が見つかりません')
      }

      // 請求書明細を取得
      const { data: items, error: itemsError } = await supabase
        .from('invoice_items')
        .select('*')
        .eq('invoice_id', invoiceId)
        .order('item_order')

      if (itemsError) throw itemsError

      // データをステートに設定
      setSelectedCustomer(invoice.customer as Customer)
      setInvoiceInfo({
        invoice_number: invoice.invoice_number,
        issue_date: invoice.issue_date,
        payment_due_date: invoice.payment_due_date || '',
        title: invoice.title,
      })

      // 明細データを変換
      const mappedItems: InvoiceItem[] = items?.map((item) => ({
        id: item.id,
        type: item.type as 'item' | 'text' | 'discount',
        item_name: item.item_name || '',
        quantity: Number(item.quantity) || 0,
        unit: item.unit || '',
        unit_price: item.unit_price || 0,
        amount: item.amount || 0,
        text_content: item.text_content || undefined,
      })) || []

      setItemsData({
        items: mappedItems,
        notes: invoice.notes || '',
        subtotal: invoice.subtotal,
        tax_amount: invoice.tax_amount,
        total_amount: invoice.total_amount,
      })

      // 編集情報を設定
      setEditInfo({
        confirmed_at: invoice.confirmed_at,
        is_customer_locked: invoice.is_customer_locked || false,
        count_month: invoice.count_month,
      })

      // 再カウント情報を取得（確定済みの場合のみ）
      if (invoice.confirmed_at) {
        await loadRecountInfo()
      }

    } catch (error) {
      console.error('Error loading invoice:', error)
      setError('請求書の読み込みに失敗しました')
    } finally {
      setLoading(false)
    }
  }

  // 再カウント情報を取得
  const loadRecountInfo = async () => {
    try {
      const { data, error } = await supabase
        .rpc('check_edit_recount', {
          p_document_id: invoiceId,
          p_document_type: 'invoice'
        })

      if (error) throw error

      setRecountInfo(data as {
        is_recount_required: boolean
        days_remaining: number
        free_edit_deadline: string | null
      })
    } catch (error) {
      console.error('Error loading recount info:', error)
    }
  }

  // 次へ
  const handleNext = () => {
    // バリデーション
    if (currentStep === 1) {
      if (!invoiceInfo.invoice_number || !invoiceInfo.issue_date || !invoiceInfo.payment_due_date || !invoiceInfo.title) {
        alert('必須項目を入力してください')
        return
      }

      // 振込期限のバリデーション
      const issueDate = new Date(invoiceInfo.issue_date)
      const expiryDate = new Date(invoiceInfo.payment_due_date)
      if (expiryDate <= issueDate) {
        alert('振込期限は発行日よりも後の日付を指定してください')
        return
      }
    }

    if (currentStep === 2) {
      if (itemsData.items.length === 0) {
        alert('明細を入力してください')
        return
      }

      // 明細の必須項目チェック（項目行のみ）
      const itemRows = itemsData.items.filter((item) => item.type === 'item')
      const hasEmptyItem = itemRows.some(
        (item) => !item.item_name || item.quantity <= 0 || item.unit_price < 0
      )

      if (hasEmptyItem) {
        alert('項目行の必須項目を入力してください')
        return
      }

      // テキスト行の必須項目チェック
      const textRows = itemsData.items.filter((item) => item.type === 'text')
      const hasEmptyTextRow = textRows.some((item) => !item.text_content)

      if (hasEmptyTextRow) {
        alert('テキスト行の内容を入力してください')
        return
      }

      // 割引行の必須項目チェック
      const discountRows = itemsData.items.filter((item) => item.type === 'discount')
      const hasEmptyDiscountRow = discountRows.some((item) => !item.text_content || item.text_content.trim() === '')

      if (hasEmptyDiscountRow) {
        alert('割引行の項目名を入力してください')
        return
      }
    }

    setCurrentStep((prev) => Math.min(prev + 1, steps.length))
  }

  // 戻る
  const handleBack = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 1))
  }

  // キャンセル
  const handleCancel = () => {
    if (window.confirm('編集内容が失われますが、よろしいですか？')) {
      router.push('/dashboard/invoices')
    }
  }

  // 保存（再カウントチェック）
  const handleSave = async () => {
    if (!user || !selectedCustomer) {
      alert('顧客が選択されていません')
      return
    }

    // 確定済みで再カウント必要な場合のみモーダル表示
    if (editInfo.confirmed_at && recountInfo) {
      if (recountInfo.is_recount_required) {
        try {
          // プラン情報を取得
          const { data: profile, error: profileError } = await supabase
            .from('user_profiles')
            .select('plan_type, current_month_estimate_count, current_month_invoice_count')
            .eq('user_id', user.id)
            .single()

          if (profileError) throw profileError

          // 合計カウントを計算
          const totalCount = (profile.current_month_estimate_count || 0) + (profile.current_month_invoice_count || 0)

          // プラン別の上限を設定
          let limit = 10 // 無料プラン
          if (profile.plan_type === 'standard') {
            limit = 30
          } else if (profile.plan_type === 'pro') {
            limit = 999999 // 無制限
          }

          // 次回リセットまでの日数を計算
          const now = new Date()
          const nextReset = new Date(now.getFullYear(), now.getMonth() + 1, 1)
          const daysUntilReset = Math.ceil((nextReset.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))

          // プラン情報をstateに保存
          setUserPlan({
            plan_type: profile.plan_type,
            current_count: totalCount,
            limit: limit,
            days_until_reset: daysUntilReset
          })

          // 上限チェック
          if (profile.plan_type !== 'pro' && totalCount >= limit) {
            // 上限到達：エラーモーダル表示
            setShowLimitModal(true)
            return
          } else {
            // 上限未到達：確認モーダル表示
            setShowConfirmModal(true)
            return
          }
        } catch (error) {
          console.error('Error checking plan:', error)
          setError('プラン情報の取得に失敗しました')
          return
        }
      }
    }

    // 再カウント不要の場合は直接保存
    await executeSave()
  }

  // 確認モーダルで「確認」ボタンがクリックされた時
  const handleConfirmSave = async () => {
    setShowConfirmModal(false)
    await executeSave()
  }

  // 実際の保存処理
  const executeSave = async () => {
    if (!user || !selectedCustomer) {
      alert('顧客が選択されていません')
      return
    }

    setSaving(true)
    setError('')

    try {
      // 請求書データの更新
      const { error: invoiceError } = await supabase
        .from('invoices')
        .update({
          invoice_number: invoiceInfo.invoice_number,
          issue_date: invoiceInfo.issue_date,
          payment_due_date: invoiceInfo.payment_due_date || null,
          title: invoiceInfo.title,
          subtotal: itemsData.subtotal,
          tax_amount: itemsData.tax_amount,
          total_amount: itemsData.total_amount,
          notes: itemsData.notes || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', invoiceId)

      if (invoiceError) throw invoiceError

      // 既存の明細を削除
      const { error: deleteError } = await supabase
        .from('invoice_items')
        .delete()
        .eq('invoice_id', invoiceId)

      if (deleteError) throw deleteError

      // 新しい明細を挿入
      const itemsToInsert = itemsData.items.map((item, index) => ({
        invoice_id: invoiceId,
        item_order: index + 1,
        type: item.type,
        item_name: item.type === 'text' || item.type === 'discount' ? '' : item.item_name,
        quantity: item.quantity,
        unit: item.unit || null,
        unit_price: item.unit_price,
        amount: item.amount,
        text_content: item.type === 'text' || item.type === 'discount' ? item.text_content : null,
      }))

      const { error: itemsError } = await supabase
        .from('invoice_items')
        .insert(itemsToInsert)

      if (itemsError) throw itemsError

      // 編集保存時の再カウント処理（確定済みの場合のみ）
      if (editInfo.confirmed_at) {
        const { data: recountResult, error: recountError } = await supabase
          .rpc('save_invoice_edit', {
            p_invoice_id: invoiceId
          })

        if (recountError) throw recountError

        if (recountResult?.is_recounted) {
          alert('請求書を保存しました（今月のカウントが1件消費されました）')
        } else {
          alert('請求書を保存しました')
        }
      } else {
        alert('請求書を保存しました')
      }

      // 請求書詳細画面へ遷移
      router.push(`/dashboard/invoices/${invoiceId}`)
    } catch (error) {
      console.error('Error saving invoice:', error)
      setError('保存に失敗しました')
    } finally {
      setSaving(false)
    }
  }

  // 日付フォーマット
  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
  }

  if (loading) {
    return (
      <DashboardLayout>
        <div className="max-w-5xl mx-auto">
          <div className="bg-white shadow rounded-lg p-6">
            <p className="text-sm text-gray-600 text-center">読み込み中...</p>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto">
        {/* ページヘッダー */}
        <div className="mb-6">
          <h1 className="text-xl font-bold text-gray-900">請求書編集</h1>
          <p className="text-sm text-gray-600 mt-1">
            ステップに従って請求書を編集してください
          </p>
        </div>

        {/* 再カウント警告（1ヶ月経過している場合） */}
        {recountInfo && recountInfo.is_recount_required && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
            <div className="flex items-start">
              <ExclamationTriangleIcon className="h-5 w-5 text-yellow-600 mr-3 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-yellow-800">
                  編集カウントについて
                </p>
                <p className="text-sm text-yellow-700 mt-1">
                  この請求書は作成から1ヶ月以上経過しています。保存すると、今月のカウントが1件消費されます。
                </p>
                {editInfo.confirmed_at && (
                  <p className="text-xs text-yellow-600 mt-2">
                    作成日: {formatDate(editInfo.confirmed_at)}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 無料編集期間内の表示 */}
        {recountInfo && !recountInfo.is_recount_required && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
            <p className="text-sm text-blue-700">
              あと{recountInfo.days_remaining}日間は編集無料です
              {recountInfo.free_edit_deadline && (
                <span className="ml-1">
                  （{formatDate(recountInfo.free_edit_deadline)}まで）
                </span>
              )}
            </p>
          </div>
        )}

        {/* ステップインジケーター */}
        <StepIndicator currentStep={currentStep} steps={steps} />

        {/* エラーメッセージ */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 rounded-md">
            <p className="text-sm text-red-800">{error}</p>
          </div>
        )}

        {/* ステップコンテンツ */}
        <div className="mb-6">
          {currentStep === 1 && (
            <InvoiceInfo data={invoiceInfo} onChange={setInvoiceInfo} />
          )}

          {currentStep === 2 && (
            <ItemsInput data={itemsData} onChange={setItemsData} />
          )}

          {currentStep === 3 && (
            <InvoicePreview
              data={{
                customer: selectedCustomer,
                invoice_number: invoiceInfo.invoice_number,
                issue_date: invoiceInfo.issue_date,
                payment_due_date: invoiceInfo.payment_due_date,
                title: invoiceInfo.title,
                items: itemsData.items,
                subtotal: itemsData.subtotal,
                tax_amount: itemsData.tax_amount,
                total_amount: itemsData.total_amount,
                notes: itemsData.notes,
              }}
            />
          )}
        </div>

        {/* ナビゲーションボタン */}
        <div className="flex justify-between items-center bg-white shadow rounded-lg p-4">
          <div>
            {currentStep > 1 && (
              <Button onClick={handleBack} variant="outline">
                戻る
              </Button>
            )}
          </div>

          <div className="flex space-x-3">
            <Button onClick={handleCancel} variant="outline">
              キャンセル
            </Button>
            {currentStep === 3 ? (
              <Button onClick={handleSave} loading={saving}>
                保存
              </Button>
            ) : (
              <Button onClick={handleNext}>次へ</Button>
            )}
          </div>
        </div>
      </div>

      {/* カウント消費確認モーダル */}
      {userPlan && (
        <ConfirmCountConsumptionModal
          isOpen={showConfirmModal}
          onClose={() => setShowConfirmModal(false)}
          onConfirm={handleConfirmSave}
          documentType="invoice"
          currentCount={userPlan.current_count}
          limit={userPlan.limit}
          planType={userPlan.plan_type}
          isEdit={true}
        />
      )}

      {/* 上限到達エラーモーダル */}
      {userPlan && (
        <CountLimitReachedModal
          isOpen={showLimitModal}
          onClose={() => setShowLimitModal(false)}
          currentCount={userPlan.current_count}
          limit={userPlan.limit}
          planType={userPlan.plan_type}
          daysUntilReset={userPlan.days_until_reset}
        />
      )}
    </DashboardLayout>
  )
}

export default function InvoiceEditPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <ProtectedRoute>
      <InvoiceEditContent params={params} />
    </ProtectedRoute>
  )
}
