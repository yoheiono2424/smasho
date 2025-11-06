'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/app/contexts/AuthContext'
import Input from '@/components/ui/Input'

interface EstimateInfoData {
  estimate_number: string
  issue_date: string
  expiry_date: string
  title: string
}

interface EstimateInfoProps {
  data: EstimateInfoData
  onChange: (data: EstimateInfoData) => void
}

export default function EstimateInfo({ data, onChange }: EstimateInfoProps) {
  const { user } = useAuth()
  const [numberWarning, setNumberWarning] = useState('')
  const [isCheckingNumber, setIsCheckingNumber] = useState(false)

  // 初回マウント時に見積書番号を自動生成
  useEffect(() => {
    if (!data.estimate_number && user) {
      generateEstimateNumber()
    }
  }, [user])

  // 見積書番号の自動採番（YYYYMM-NNN形式、月ごとにリセット）
  const generateEstimateNumber = async () => {
    if (!user) return

    try {
      const now = new Date()
      const year = now.getFullYear()
      const month = String(now.getMonth() + 1).padStart(2, '0')
      const prefix = `${year}${month}-`

      // 今月の最後の見積書番号を取得
      const { data: lastEstimate, error } = await supabase
        .from('estimates')
        .select('estimate_number')
        .eq('user_id', user.id)
        .like('estimate_number', `${prefix}%`)
        .order('created_at', { ascending: false })
        .limit(1)
        .single()

      let nextNumber = 1

      if (lastEstimate && !error) {
        // 最後の番号から連番を計算
        const lastNumber = parseInt(lastEstimate.estimate_number.split('-').pop() || '0')
        nextNumber = lastNumber + 1
      }

      // 202510-001 の形式
      const newNumber = `${prefix}${String(nextNumber).padStart(3, '0')}`

      onChange({
        ...data,
        estimate_number: newNumber,
      })
    } catch (error) {
      console.error('Error generating estimate number:', error)
    }
  }

  // 見積書番号の重複チェック
  const checkDuplicateNumber = async (number: string) => {
    if (!user || !number) return

    setIsCheckingNumber(true)
    try {
      const { data: existingEstimate, error } = await supabase
        .from('estimates')
        .select('id')
        .eq('user_id', user.id)
        .eq('estimate_number', number)
        .single()

      if (existingEstimate && !error) {
        setNumberWarning('この見積書番号は既に使用されています')
      } else {
        setNumberWarning('')
      }
    } catch (error) {
      // エラーの場合は重複なしと判断
      setNumberWarning('')
    } finally {
      setIsCheckingNumber(false)
    }
  }

  const handleChange = (field: keyof EstimateInfoData, value: string) => {
    onChange({
      ...data,
      [field]: value,
    })

    // 見積書番号が変更された場合は重複チェック
    if (field === 'estimate_number') {
      checkDuplicateNumber(value)
    }
  }

  // 有効期限のバリデーション
  const getExpiryDateError = () => {
    if (!data.expiry_date || !data.issue_date) return ''

    const issueDate = new Date(data.issue_date)
    const expiryDate = new Date(data.expiry_date)

    if (expiryDate <= issueDate) {
      return '有効期限は発行日よりも後の日付を指定してください'
    }

    return ''
  }

  return (
    <div className="bg-white shadow rounded-lg p-4 md:p-6">
      <h3 className="text-sm md:text-base font-semibold text-gray-900 mb-4">見積書情報</h3>

      <div className="space-y-4">
        {/* 見積書番号 */}
        <div>
          <Input
            label="見積書番号"
            name="estimate_number"
            value={data.estimate_number}
            onChange={(e) => handleChange('estimate_number', e.target.value)}
            required
            placeholder="202510-001"
            helperText="月ごとに自動採番されますが、手動で変更も可能です"
          />
          {isCheckingNumber && (
            <p className="mt-1 text-xs text-gray-500">確認中...</p>
          )}
          {numberWarning && (
            <p className="mt-1 text-xs text-yellow-600">{numberWarning}</p>
          )}
        </div>

        {/* 発行日 */}
        <Input
          label="発行日"
          name="issue_date"
          type="date"
          value={data.issue_date}
          onChange={(e) => handleChange('issue_date', e.target.value)}
          required
          helperText="デフォルトは本日の日付です"
          className="text-sm md:text-base cursor-pointer"
        />

        {/* 有効期限 */}
        <div>
          <Input
            label="有効期限"
            name="expiry_date"
            type="date"
            value={data.expiry_date}
            onChange={(e) => handleChange('expiry_date', e.target.value)}
            required
            className="text-sm md:text-base cursor-pointer"
          />
          {getExpiryDateError() && (
            <p className="mt-1 text-xs text-red-600">{getExpiryDateError()}</p>
          )}
        </div>

        {/* 件名 */}
        <Input
          label="件名 / タイトル"
          name="title"
          value={data.title}
          onChange={(e) => handleChange('title', e.target.value)}
          required
          placeholder="例: Webサイト制作のお見積り"
        />
      </div>
    </div>
  )
}
