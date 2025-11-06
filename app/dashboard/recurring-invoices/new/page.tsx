'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import ProtectedRoute from '@/components/auth/ProtectedRoute'
import DashboardLayout from '@/components/layout/DashboardLayout'
import Button from '@/components/ui/Button'
import Input, { Textarea } from '@/components/ui/Input'
import { useAuth } from '@/app/contexts/AuthContext'
import { supabase } from '@/lib/supabase'

interface Customer {
  id: string
  company_name: string
  email: string | null
}

interface BankAccount {
  id: string
  bank_name: string
  branch_name: string
  account_type: string
  account_number: string
  account_holder: string
}

interface TemplateItem {
  id: string
  type: 'item' | 'text' | 'discount'
  item_name: string
  quantity: number
  unit: string
  unit_price: number
  amount: number
  text_content?: string
}

function RecurringInvoiceNewContent() {
  const router = useRouter()
  const { user } = useAuth()
  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  // データ
  const [customers, setCustomers] = useState<Customer[]>([])
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([])

  // フォームデータ
  const [selectedCustomerId, setSelectedCustomerId] = useState('')
  const [title, setTitle] = useState('')
  const [sendDay, setSendDay] = useState('')
  const [dueDateType, setDueDateType] = useState<'days_after' | 'fixed_date'>('days_after')
  const [dueDateDays, setDueDateDays] = useState('30')
  const [dueDateFixed, setDueDateFixed] = useState('next_month_end')
  const [selectedBankAccountId, setSelectedBankAccountId] = useState('')
  const [notes, setNotes] = useState('')
  const [items, setItems] = useState<TemplateItem[]>([
    {
      id: '1',
      type: 'item',
      item_name: '',
      quantity: 1,
      unit: '式',
      unit_price: 0,
      amount: 0,
    },
  ])

  // 顧客と振込先を取得
  useEffect(() => {
    if (user) {
      loadCustomers()
      loadBankAccounts()
    }
  }, [user])

  const loadCustomers = async () => {
    if (!user) return

    try {
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (error) throw error
      setCustomers(data || [])
    } catch (error) {
      console.error('顧客情報取得エラー:', error)
    }
  }

  const loadBankAccounts = async () => {
    if (!user) return

    try {
      const { data, error } = await supabase
        .from('bank_accounts')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_active', true)
        .order('is_default', { ascending: false })

      if (error) throw error
      setBankAccounts(data || [])

      // デフォルト振込先を自動選択
      const defaultAccount = data?.find((account) => account.is_default)
      if (defaultAccount) {
        setSelectedBankAccountId(defaultAccount.id)
      }
    } catch (error) {
      console.error('振込先情報取得エラー:', error)
    }
  }

  // Step1: 顧客選択
  const handleStep1Next = () => {
    if (!selectedCustomerId) {
      setMessage('顧客を選択してください')
      return
    }
    setMessage('')
    setStep(2)
  }

  // Step2: テンプレート情報入力
  const handleStep2Next = () => {
    if (!title) {
      setMessage('件名を入力してください')
      return
    }
    if (!sendDay) {
      setMessage('送付日を選択してください')
      return
    }
    if (dueDateType === 'days_after' && !dueDateDays) {
      setMessage('支払期限（日数）を入力してください')
      return
    }
    if (dueDateType === 'fixed_date' && !dueDateFixed) {
      setMessage('支払期限（固定日）を選択してください')
      return
    }
    setMessage('')
    setStep(3)
  }

  // 明細の追加
  const addItem = () => {
    const newItem: TemplateItem = {
      id: Date.now().toString(),
      type: 'item',
      item_name: '',
      quantity: 1,
      unit: '式',
      unit_price: 0,
      amount: 0,
    }
    setItems([...items, newItem])
  }

  // 明細の削除
  const removeItem = (id: string) => {
    setItems(items.filter((item) => item.id !== id))
  }

  // 明細の更新
  const updateItem = (id: string, field: string, value: any) => {
    setItems(
      items.map((item) => {
        if (item.id === id) {
          const updated = { ...item, [field]: value }
          if (field === 'quantity' || field === 'unit_price') {
            updated.amount = updated.quantity * updated.unit_price
          }
          return updated
        }
        return item
      })
    )
  }

  // Step3: 明細入力
  const handleStep3Next = () => {
    const hasValidItem = items.some(
      (item) => item.type === 'item' && item.item_name && item.amount > 0
    )
    if (!hasValidItem) {
      setMessage('明細を1つ以上入力してください')
      return
    }
    setMessage('')
    setStep(4)
  }

  // 金額計算
  const calculateTotals = () => {
    const itemTotal = items
      .filter((item) => item.type === 'item')
      .reduce((sum, item) => sum + item.amount, 0)

    const discountTotal = items
      .filter((item) => item.type === 'discount')
      .reduce((sum, item) => sum + item.amount, 0)

    const subtotal = itemTotal + discountTotal
    const taxAmount = Math.floor(subtotal * 0.1)
    const totalAmount = subtotal + taxAmount

    return { subtotal, taxAmount, totalAmount }
  }

  // 保存
  const handleSave = async () => {
    setLoading(true)
    setMessage('')

    try {
      const { subtotal, taxAmount, totalAmount } = calculateTotals()

      const { error } = await supabase
        .from('recurring_invoice_templates')
        .insert({
          organization_id: user?.id,
          user_id: user?.id,
          customer_id: selectedCustomerId,
          title,
          items: JSON.stringify(items),
          subtotal,
          tax_amount: taxAmount,
          total_amount: totalAmount,
          due_date_type: dueDateType,
          due_date_days: dueDateType === 'days_after' ? parseInt(dueDateDays) : null,
          due_date_fixed: dueDateType === 'fixed_date' ? dueDateFixed : null,
          send_day: sendDay === 'month_end' ? 0 : parseInt(sendDay),
          bank_account_id: selectedBankAccountId || null,
          notes,
          is_active: true,
        })

      if (error) throw error

      setMessage('テンプレートを保存しました')
      setTimeout(() => {
        router.push('/dashboard/recurring-invoices')
      }, 1500)
    } catch (error) {
      console.error('保存エラー:', error)
      setMessage('保存に失敗しました')
    } finally {
      setLoading(false)
    }
  }

  const { subtotal, taxAmount, totalAmount } = calculateTotals()

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto">
        <div className="mb-6">
          <h1 className="text-xl font-bold text-gray-900">
            新規テンプレート作成
          </h1>
          <p className="text-gray-600 mt-1">
            毎月自動で請求書を作成するテンプレートを設定します
          </p>
        </div>

        {/* ステップインジケーター */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            {[1, 2, 3, 4].map((s) => (
              <div key={s} className="flex items-center">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold ${
                    step >= s
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-200 text-gray-600'
                  }`}
                >
                  {s}
                </div>
                {s < 4 && (
                  <div
                    className={`w-20 h-1 mx-2 ${
                      step > s ? 'bg-blue-600' : 'bg-gray-200'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
          <div className="flex justify-between mt-2">
            <span className="text-xs text-gray-600">顧客選択</span>
            <span className="text-xs text-gray-600">テンプレート情報</span>
            <span className="text-xs text-gray-600">明細入力</span>
            <span className="text-xs text-gray-600">確認</span>
          </div>
        </div>

        {message && (
          <div
            className={`mb-6 p-4 rounded-md ${
              message.includes('失敗') || message.includes('してください')
                ? 'bg-red-50 text-red-800'
                : 'bg-green-50 text-green-800'
            }`}
          >
            {message}
          </div>
        )}

        {/* Step 1: 顧客選択 */}
        {step === 1 && (
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              Step 1: 顧客選択
            </h2>
            <div className="space-y-4">
              {customers.length === 0 ? (
                <p className="text-gray-500">
                  顧客が登録されていません。先に顧客を登録してください。
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {customers.map((customer) => (
                    <div
                      key={customer.id}
                      onClick={() => setSelectedCustomerId(customer.id)}
                      className={`p-4 border-2 rounded-lg cursor-pointer transition-colors ${
                        selectedCustomerId === customer.id
                          ? 'border-blue-600 bg-blue-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <p className="font-semibold text-gray-900">
                        {customer.company_name}
                      </p>
                      {customer.email && (
                        <p className="text-sm text-gray-600 mt-1">
                          {customer.email}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <div className="flex justify-end space-x-3 mt-6">
                <Button variant="outline" onClick={() => router.back()}>
                  キャンセル
                </Button>
                <Button onClick={handleStep1Next}>次へ</Button>
              </div>
            </div>
          </div>
        )}

        {/* Step 2: テンプレート情報 */}
        {step === 2 && (
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              Step 2: テンプレート情報
            </h2>
            <div className="space-y-4">
              <Input
                label="件名"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                placeholder="例: 月額保守料"
              />

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  送付日 <span className="text-red-500">*</span>
                </label>
                <select
                  value={sendDay}
                  onChange={(e) => setSendDay(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">選択してください</option>
                  {[...Array(31)].map((_, i) => (
                    <option key={i + 1} value={i + 1}>
                      毎月{i + 1}日
                    </option>
                  ))}
                  <option value="month_end">月末</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  支払期限設定 <span className="text-red-500">*</span>
                </label>
                <div className="space-y-3">
                  <label className="flex items-center">
                    <input
                      type="radio"
                      value="days_after"
                      checked={dueDateType === 'days_after'}
                      onChange={(e) => setDueDateType(e.target.value as any)}
                      className="mr-2"
                    />
                    <span>発行日から</span>
                    <input
                      type="number"
                      value={dueDateDays}
                      onChange={(e) => setDueDateDays(e.target.value)}
                      disabled={dueDateType !== 'days_after'}
                      className="mx-2 w-20 px-2 py-1 border border-gray-300 rounded-md"
                      min="1"
                    />
                    <span>日後</span>
                  </label>

                  <label className="flex items-center">
                    <input
                      type="radio"
                      value="fixed_date"
                      checked={dueDateType === 'fixed_date'}
                      onChange={(e) => setDueDateType(e.target.value as any)}
                      className="mr-2"
                    />
                    <span>固定日：</span>
                    <select
                      value={dueDateFixed}
                      onChange={(e) => setDueDateFixed(e.target.value)}
                      disabled={dueDateType !== 'fixed_date'}
                      className="ml-2 px-2 py-1 border border-gray-300 rounded-md"
                    >
                      <option value="next_month_end">翌月末日</option>
                      <option value="next_month_25">翌月25日</option>
                      <option value="next_month_20">翌月20日</option>
                      <option value="next_month_15">翌月15日</option>
                      <option value="next_month_10">翌月10日</option>
                    </select>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  振込先
                </label>
                <select
                  value={selectedBankAccountId}
                  onChange={(e) => setSelectedBankAccountId(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">選択してください</option>
                  {bankAccounts.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.bank_name} {account.branch_name} {account.account_type} {account.account_number}
                    </option>
                  ))}
                </select>
              </div>

              <Textarea
                label="備考"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                placeholder="任意のメモを入力してください"
              />

              <div className="flex justify-end space-x-3 mt-6">
                <Button variant="outline" onClick={() => setStep(1)}>
                  戻る
                </Button>
                <Button onClick={handleStep2Next}>次へ</Button>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: 明細入力 */}
        {step === 3 && (
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              Step 3: 明細入力
            </h2>
            <div className="space-y-4">
              {items.map((item, index) => (
                <div key={item.id} className="border border-gray-200 rounded-lg p-4">
                  <div className="grid grid-cols-12 gap-3">
                    <div className="col-span-5">
                      <Input
                        label="項目名"
                        value={item.item_name}
                        onChange={(e) =>
                          updateItem(item.id, 'item_name', e.target.value)
                        }
                        placeholder="例: 月額保守料"
                      />
                    </div>
                    <div className="col-span-2">
                      <Input
                        label="数量"
                        type="number"
                        value={item.quantity}
                        onChange={(e) =>
                          updateItem(item.id, 'quantity', parseFloat(e.target.value) || 0)
                        }
                        min="0"
                      />
                    </div>
                    <div className="col-span-2">
                      <Input
                        label="単位"
                        value={item.unit}
                        onChange={(e) => updateItem(item.id, 'unit', e.target.value)}
                      />
                    </div>
                    <div className="col-span-3">
                      <Input
                        label="単価"
                        type="number"
                        value={item.unit_price}
                        onChange={(e) =>
                          updateItem(item.id, 'unit_price', parseFloat(e.target.value) || 0)
                        }
                        min="0"
                      />
                    </div>
                  </div>
                  <div className="flex justify-between items-center mt-3">
                    <p className="text-sm text-gray-600">
                      金額: ¥{item.amount.toLocaleString()}
                    </p>
                    {items.length > 1 && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => removeItem(item.id)}
                      >
                        削除
                      </Button>
                    )}
                  </div>
                </div>
              ))}

              <Button variant="outline" onClick={addItem} className="w-full">
                + 明細を追加
              </Button>

              <div className="border-t pt-4 mt-6">
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-gray-600">小計</span>
                  <span className="text-gray-900">¥{subtotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-gray-600">消費税（10%）</span>
                  <span className="text-gray-900">¥{taxAmount.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-base font-semibold border-t pt-2">
                  <span className="text-gray-900">合計金額</span>
                  <span className="text-blue-600">¥{totalAmount.toLocaleString()}</span>
                </div>
              </div>

              <div className="flex justify-end space-x-3 mt-6">
                <Button variant="outline" onClick={() => setStep(2)}>
                  戻る
                </Button>
                <Button onClick={handleStep3Next}>次へ</Button>
              </div>
            </div>
          </div>
        )}

        {/* Step 4: 確認 */}
        {step === 4 && (
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              Step 4: 確認
            </h2>
            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-2">顧客</h3>
                <p className="text-gray-900">
                  {customers.find((c) => c.id === selectedCustomerId)?.company_name}
                </p>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-2">
                  テンプレート情報
                </h3>
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  <dt className="text-gray-600">件名:</dt>
                  <dd className="text-gray-900">{title}</dd>
                  <dt className="text-gray-600">送付日:</dt>
                  <dd className="text-gray-900">
                    {sendDay === 'month_end' ? '月末' : `毎月${sendDay}日`}
                  </dd>
                  <dt className="text-gray-600">支払期限:</dt>
                  <dd className="text-gray-900">
                    {dueDateType === 'days_after'
                      ? `発行日から${dueDateDays}日後`
                      : dueDateFixed === 'next_month_end'
                      ? '翌月末日'
                      : `翌月${dueDateFixed.replace('next_month_', '')}日`}
                  </dd>
                </dl>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-2">明細</h3>
                <div className="space-y-2">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="flex justify-between text-sm border-b pb-2"
                    >
                      <span className="text-gray-900">{item.item_name}</span>
                      <span className="text-gray-600">
                        ¥{item.amount.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between font-semibold text-base mt-4 pt-4 border-t">
                  <span className="text-gray-900">合計金額</span>
                  <span className="text-blue-600">¥{totalAmount.toLocaleString()}</span>
                </div>
              </div>

              <div className="flex justify-end space-x-3 mt-6">
                <Button variant="outline" onClick={() => setStep(3)}>
                  戻る
                </Button>
                <Button onClick={handleSave} loading={loading}>
                  保存して完了
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}

export default function RecurringInvoiceNewPage() {
  return (
    <ProtectedRoute>
      <RecurringInvoiceNewContent />
    </ProtectedRoute>
  )
}
