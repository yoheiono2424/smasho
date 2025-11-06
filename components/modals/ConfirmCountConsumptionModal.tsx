'use client'

import React from 'react'
import { useRouter } from 'next/navigation'
import Button from '@/components/ui/Button'

interface ConfirmCountConsumptionModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  documentType: 'estimate' | 'invoice'
  currentCount: number
  limit: number
  planType: 'free' | 'standard' | 'pro'
  isEdit?: boolean
}

export default function ConfirmCountConsumptionModal({
  isOpen,
  onClose,
  onConfirm,
  documentType,
  currentCount,
  limit,
  planType,
  isEdit = false,
}: ConfirmCountConsumptionModalProps) {
  const router = useRouter()

  // ESCキーでキャンセル（Hooksはearly returnの前に配置）
  React.useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose()
      }
    }

    if (isOpen) {
      document.addEventListener('keydown', handleEscape)
      document.body.style.overflow = 'hidden'
    }

    return () => {
      document.removeEventListener('keydown', handleEscape)
      document.body.style.overflow = 'unset'
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  const documentName = documentType === 'estimate' ? '見積書' : '請求書'
  const actionText = isEdit ? '保存' : '確定'

  // プラン名の取得
  const getPlanName = () => {
    switch (planType) {
      case 'free':
        return '無料プラン'
      case 'standard':
        return 'Standardプラン'
      case 'pro':
        return 'Proプラン'
      default:
        return '無料プラン'
    }
  }

  // プログレスバーの色を計算
  const getProgressColor = () => {
    const percentage = (currentCount / limit) * 100
    if (percentage >= 91) return 'bg-red-500'
    if (percentage >= 71) return 'bg-yellow-500'
    return 'bg-blue-500'
  }

  // 無制限かどうか
  const isUnlimited = planType === 'pro'

  // アカウント設定ページへ遷移
  const handleViewPlan = () => {
    router.push('/dashboard/settings/account')
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      {/* オーバーレイ */}
      <div
        className="fixed inset-0 bg-black bg-opacity-50 transition-opacity"
        onClick={onClose}
      />

      {/* モーダルコンテンツ */}
      <div className="flex min-h-full items-center justify-center p-4">
        <div
          className="relative bg-white rounded-lg shadow-xl w-full max-w-md animate-fadeIn"
          onClick={(e) => e.stopPropagation()}
        >
          {/* ヘッダー */}
          <div className="p-6">
            <div className="flex items-center mb-4">
              <span className="text-2xl mr-2">✅</span>
              <h3 className="text-lg font-semibold text-gray-900">
                {documentName}を{actionText}しますか？
              </h3>
            </div>

            {/* 使用状況 */}
            <div className="mb-4">
              <p className="text-sm text-gray-600 mb-2">📊 使用状況</p>

              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-gray-700">今月のカウント</span>
                  <span className="text-lg font-bold text-gray-900">
                    {isUnlimited ? `${currentCount}件` : `${currentCount} / ${limit}件`}
                  </span>
                </div>

                {/* プログレスバー */}
                {!isUnlimited && (
                  <div className="w-full bg-gray-200 rounded-full h-2.5 mb-3">
                    <div
                      className={`h-2.5 rounded-full ${getProgressColor()}`}
                      style={{
                        width: `${Math.min((currentCount / limit) * 100, 100)}%`
                      }}
                    ></div>
                  </div>
                )}

                {/* プラン情報 */}
                <div className="flex items-center justify-between text-sm border-t border-gray-200 pt-2">
                  <div>
                    <span className="text-gray-600">プラン: </span>
                    <span className="font-medium text-gray-900">{getPlanName()}</span>
                    <button
                      onClick={handleViewPlan}
                      className="ml-1 text-blue-600 hover:text-blue-700 underline text-xs"
                    >
                      (詳細を見る)
                    </button>
                  </div>
                </div>

                <div className="text-sm text-gray-600 mt-1">
                  リセット: 毎月1日
                </div>
              </div>
            </div>

            {/* 説明文 */}
            <p className="text-sm text-gray-600 mb-6">
              {actionText}すると今月のカウントが1件消費されます。
            </p>

            {/* ボタン */}
            <div className="flex justify-end space-x-3">
              <Button onClick={onClose} variant="outline">
                キャンセル
              </Button>
              <Button onClick={onConfirm}>
                確認
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
