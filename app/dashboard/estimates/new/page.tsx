'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import ProtectedRoute from '@/components/auth/ProtectedRoute'
import DashboardLayout from '@/components/layout/DashboardLayout'
import StepIndicator from '@/components/estimates/StepIndicator'
import CustomerSelect from '@/components/estimates/CustomerSelect'
import EstimateInfo from '@/components/estimates/EstimateInfo'
import ItemsInput from '@/components/estimates/ItemsInput'
import Preview from '@/components/estimates/Preview'
import Button from '@/components/ui/Button'
import ConfirmCountConsumptionModal from '@/components/modals/ConfirmCountConsumptionModal'
import CountLimitReachedModal from '@/components/modals/CountLimitReachedModal'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/app/contexts/AuthContext'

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

function EstimateNewContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user } = useAuth()
  const [currentStep, setCurrentStep] = useState(1)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [loadingDuplicate, setLoadingDuplicate] = useState(false)

  const steps = ['顧客選択', '見積書情報', '明細入力', 'プレビュー']

  // Step1: 顧客データ
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)

  // Step2: 見積書情報
  const [estimateInfo, setEstimateInfo] = useState({
    estimate_number: '',
    issue_date: new Date().toISOString().split('T')[0],
    expiry_date: '',
    title: '',
  })

  // Step3: 明細データ
  const [itemsData, setItemsData] = useState({
    items: [] as EstimateItem[],
    notes: '',
    subtotal: 0,
    tax_amount: 0,
    total_amount: 0,
  })

  // モーダル管理
  const [showConfirmModal, setShowConfirmModal] = useState(false)
  const [showLimitModal, setShowLimitModal] = useState(false)
  const [userPlan, setUserPlan] = useState<{
    plan_type: 'free' | 'standard' | 'pro'
    current_count: number
    limit: number
    days_until_reset: number
  } | null>(null)

  // 複製データの読み込み
  useEffect(() => {
    const duplicateFrom = searchParams.get('duplicate_from')
    if (duplicateFrom && user) {
      loadDuplicateData(duplicateFrom)
    }
  }, [searchParams, user])

  const loadDuplicateData = async (estimateId: string) => {
    setLoadingDuplicate(true)
    try {
      // 見積書データを取得
      const { data: estimate, error: estimateError } = await supabase
        .from('estimates')
        .select(`
          id,
          title,
          notes,
          subtotal,
          tax_amount,
          total_amount,
          customer:customers!inner(
            id,
            company_name,
            postal_code,
            address,
            contact_name,
            position,
            phone,
            email
          )
        `)
        .eq('id', estimateId)
        .eq('user_id', user!.id)
        .single()

      if (estimateError) throw estimateError

      // 明細データを取得
      const { data: items, error: itemsError } = await supabase
        .from('estimate_items')
        .select('*')
        .eq('estimate_id', estimateId)
        .order('item_order')

      if (itemsError) throw itemsError

      // データを設定
      const customer = Array.isArray(estimate.customer) ? estimate.customer[0] : estimate.customer
      setSelectedCustomer(customer)

      setEstimateInfo({
        estimate_number: '',
        issue_date: '',
        expiry_date: '',
        title: estimate.title,
      })

      setItemsData({
        items: items.map((item) => ({
          id: item.id,
          type: item.type,
          item_name: item.item_name,
          quantity: item.quantity,
          unit: item.unit,
          unit_price: item.unit_price,
          amount: item.amount,
          text_content: item.text_content || undefined,
        })),
        notes: estimate.notes || '',
        subtotal: estimate.subtotal,
        tax_amount: estimate.tax_amount,
        total_amount: estimate.total_amount,
      })
    } catch (err) {
      console.error('複製データの読み込みエラー:', err)
      alert('複製データの読み込みに失敗しました')
    } finally {
      setLoadingDuplicate(false)
    }
  }

  // キャンセル
  const handleCancel = () => {
    if (window.confirm('入力内容が失われますが、よろしいですか？')) {
      router.push('/dashboard/estimates')
    }
  }

  // 次へ
  const handleNext = () => {
    // バリデーション
    if (currentStep === 1 && !selectedCustomer) {
      alert('顧客を選択してください')
      return
    }

    if (currentStep === 2) {
      if (!estimateInfo.estimate_number || !estimateInfo.issue_date || !estimateInfo.expiry_date || !estimateInfo.title) {
        alert('必須項目を入力してください')
        return
      }

      // 有効期限のバリデーション
      const issueDate = new Date(estimateInfo.issue_date)
      const expiryDate = new Date(estimateInfo.expiry_date)
      if (expiryDate <= issueDate) {
        alert('有効期限は発行日よりも後の日付を指定してください')
        return
      }
    }

    if (currentStep === 3) {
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

  // バリデーション: 「次へ」ボタンの有効/無効を判定
  const isNextButtonDisabled = () => {
    // Step 1: 顧客選択
    if (currentStep === 1) {
      return !selectedCustomer
    }

    // Step 2: 見積書情報
    if (currentStep === 2) {
      const { estimate_number, issue_date, expiry_date, title } = estimateInfo

      // 必須項目チェック
      if (!estimate_number.trim() || !issue_date || !expiry_date || !title.trim()) {
        return true
      }

      // 有効期限のバリデーション
      const issueDate = new Date(issue_date)
      const expiryDate = new Date(expiry_date)
      if (expiryDate <= issueDate) {
        return true
      }

      return false
    }

    // Step 3: 明細入力
    if (currentStep === 3) {
      // 明細が0件
      if (itemsData.items.length === 0) {
        return true
      }

      // 項目行の必須項目チェック
      const itemRows = itemsData.items.filter((item) => item.type === 'item')
      const hasEmptyItem = itemRows.some(
        (item) => !item.item_name || item.quantity <= 0 || item.unit_price < 0
      )

      if (hasEmptyItem) {
        return true
      }

      // テキスト行の必須項目チェック
      const textRows = itemsData.items.filter((item) => item.type === 'text')
      const hasEmptyTextRow = textRows.some((item) => !item.text_content)

      if (hasEmptyTextRow) {
        return true
      }

      // 割引行の必須項目チェック
      const discountRows = itemsData.items.filter((item) => item.type === 'discount')
      const hasEmptyDiscountRow = discountRows.some((item) => !item.text_content || item.text_content.trim() === '')

      if (hasEmptyDiscountRow) {
        return true
      }

      return false
    }

    // Step 4: プレビュー（常に有効）
    return false
  }

  // 確定保存（モーダル表示前のチェック）
  const handleSaveConfirmed = async () => {
    if (!user) return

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
      } else {
        // 上限未到達：確認モーダル表示
        setShowConfirmModal(true)
      }
    } catch (error) {
      console.error('Error checking plan:', error)
      setError('プラン情報の取得に失敗しました')
    }
  }

  // 確認モーダルで「確認」ボタンがクリックされた時
  const handleConfirmSave = async () => {
    setShowConfirmModal(false)
    await saveEstimate('confirmed')
  }

  // 見積書保存処理
  const saveEstimate = async (status: 'draft' | 'confirmed') => {
    if (!user || !selectedCustomer) {
      alert('顧客が選択されていません')
      return
    }

    setSaving(true)
    setError('')

    try {
      // 見積書データの保存
      const { data: estimateData, error: estimateError } = await supabase
        .from('estimates')
        .insert({
          user_id: user.id,
          customer_id: selectedCustomer.id,
          estimate_number: estimateInfo.estimate_number,
          issue_date: estimateInfo.issue_date,
          expiry_date: estimateInfo.expiry_date || null,
          title: estimateInfo.title,
          subtotal: itemsData.subtotal,
          discount_amount: 0,
          discount_rate: null,
          tax_amount: itemsData.tax_amount,
          total_amount: itemsData.total_amount,
          notes: itemsData.notes || null,
          status: 'draft', // 一旦draftで保存
          pdf_url: null, // Phase 1-3では未実装
        })
        .select()
        .single()

      if (estimateError) throw estimateError

      // 明細データの保存
      const itemsToInsert = itemsData.items.map((item, index) => ({
        estimate_id: estimateData.id,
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
        .from('estimate_items')
        .insert(itemsToInsert)

      if (itemsError) throw itemsError

      // 確定保存の場合はconfirm_estimate()を呼び出し
      if (status === 'confirmed') {
        const { error: confirmError } = await supabase
          .rpc('confirm_estimate', {
            p_estimate_id: estimateData.id
          })

        if (confirmError) throw confirmError
      }

      alert(
        status === 'draft'
          ? '下書きとして保存しました'
          : '見積書を確定しました'
      )

      // 見積書詳細画面へ遷移
      router.push(`/dashboard/estimates/${estimateData.id}`)
    } catch (error) {
      console.error('Error saving estimate:', error)
      setError('保存に失敗しました')
    } finally {
      setSaving(false)
    }
  }

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto">
        {/* ページヘッダー */}
        <div className="mb-4 md:mb-6">
          <h1 className="text-lg md:text-xl font-bold text-gray-900">見積書作成</h1>
          <p className="text-sm md:text-base text-gray-600 mt-1">
            ステップに従って見積書を作成してください
          </p>
        </div>

        {/* ステップインジケーター */}
        <StepIndicator currentStep={currentStep} steps={steps} />

        {/* ナビゲーションボタン（スマホ：上に表示） */}
        <div className="md:hidden bg-white shadow rounded-lg p-4 mb-4">
          <div className="flex flex-col gap-3">
            {/* 戻るボタン（スマホで最初） */}
            {currentStep > 1 && (
              <Button onClick={handleBack} variant="outline" className="w-full">
                戻る
              </Button>
            )}

            {/* キャンセルと次へを横並び */}
            <div className="flex flex-row gap-3">
              <Button onClick={handleCancel} variant="outline" className="flex-1">
                キャンセル
              </Button>
              {currentStep === 4 ? (
                <Button onClick={handleSaveConfirmed} loading={saving} className="flex-1">
                  保存して確定
                </Button>
              ) : (
                <Button
                  onClick={handleNext}
                  disabled={isNextButtonDisabled()}
                  className="flex-1"
                >
                  次へ
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* エラーメッセージ */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 rounded-md">
            <p className="text-sm text-red-800">{error}</p>
          </div>
        )}

        {/* ステップコンテンツ */}
        <div className="mb-6">
          {currentStep === 1 && (
            <CustomerSelect
              onSelect={setSelectedCustomer}
              selectedCustomer={selectedCustomer}
            />
          )}

          {currentStep === 2 && (
            <EstimateInfo data={estimateInfo} onChange={setEstimateInfo} />
          )}

          {currentStep === 3 && (
            <ItemsInput data={itemsData} onChange={setItemsData} />
          )}

          {currentStep === 4 && (
            <Preview
              data={{
                customer: selectedCustomer,
                estimate_number: estimateInfo.estimate_number,
                issue_date: estimateInfo.issue_date,
                expiry_date: estimateInfo.expiry_date,
                title: estimateInfo.title,
                items: itemsData.items,
                subtotal: itemsData.subtotal,
                tax_amount: itemsData.tax_amount,
                total_amount: itemsData.total_amount,
                notes: itemsData.notes,
              }}
            />
          )}
        </div>

        {/* ナビゲーションボタン（PC：下に表示） */}
        <div className="hidden md:block bg-white shadow rounded-lg p-4">
          <div className="flex flex-row justify-between items-center gap-3">
            {/* 戻るボタン */}
            {currentStep > 1 && (
              <Button onClick={handleBack} variant="outline" className="w-auto">
                戻る
              </Button>
            )}

            {/* 右側ボタングループ */}
            <div className="flex flex-row gap-3 ml-auto">
              <Button onClick={handleCancel} variant="outline" className="w-auto">
                キャンセル
              </Button>
              {currentStep === 4 ? (
                <Button onClick={handleSaveConfirmed} loading={saving} className="w-auto">
                  保存して確定
                </Button>
              ) : (
                <Button
                  onClick={handleNext}
                  disabled={isNextButtonDisabled()}
                  className="w-auto"
                >
                  次へ
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* カウント消費確認モーダル */}
      {userPlan && (
        <ConfirmCountConsumptionModal
          isOpen={showConfirmModal}
          onClose={() => setShowConfirmModal(false)}
          onConfirm={handleConfirmSave}
          documentType="estimate"
          currentCount={userPlan.current_count}
          limit={userPlan.limit}
          planType={userPlan.plan_type}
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

export default function EstimateNewPage() {
  return (
    <ProtectedRoute>
      <EstimateNewContent />
    </ProtectedRoute>
  )
}
