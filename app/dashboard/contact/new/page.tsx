'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import ProtectedRoute from '@/components/auth/ProtectedRoute'
import DashboardLayout from '@/components/layout/DashboardLayout'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/app/contexts/AuthContext'

function NewContactContent() {
  const router = useRouter()
  const { user } = useAuth()
  const [formData, setFormData] = useState({
    subject: '',
    category: 'feature',
    message: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')

  const categories = [
    { value: 'feature', label: '機能について' },
    { value: 'bug', label: '不具合報告' },
    { value: 'billing', label: '料金について' },
    { value: 'other', label: 'その他' },
  ]

  const handleInputChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return

    // バリデーション
    if (!formData.subject.trim()) {
      setError('件名を入力してください')
      return
    }
    if (!formData.message.trim()) {
      setError('お問い合わせ内容を入力してください')
      return
    }

    setSubmitting(true)
    setError('')

    try {
      // お問い合わせを保存
      const { error: insertError } = await supabase.from('contacts').insert({
        user_id: user.id,
        subject: formData.subject,
        category: formData.category,
        message: formData.message,
        status: 'pending',
      })

      if (insertError) throw insertError

      // 成功
      setSuccess(true)
      setFormData({ subject: '', category: 'feature', message: '' })

      // 3秒後にお問い合わせ一覧へリダイレクト
      setTimeout(() => {
        router.push('/dashboard/contact')
      }, 3000)
    } catch (err) {
      console.error('送信エラー:', err)
      setError('送信に失敗しました。もう一度お試しください。')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* ヘッダー */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold text-gray-900">新規お問い合わせ</h1>
            <p className="text-sm text-gray-600 mt-1">
              ご不明な点やご要望をお聞かせください
            </p>
          </div>
        </div>

        {/* 成功メッセージ */}
        {success && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <p className="text-green-800">
              お問い合わせを受け付けました。ご確認いただきありがとうございます。
              <br />
              担当者が確認次第、ご返信いたします。
            </p>
          </div>
        )}

        {/* エラーメッセージ */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-800">{error}</p>
          </div>
        )}

        {/* お問い合わせフォーム */}
        <form onSubmit={handleSubmit} className="bg-white shadow rounded-lg p-6">
          <div className="space-y-6">
            {/* カテゴリ */}
            <div>
              <label
                htmlFor="category"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                カテゴリ <span className="text-red-500">*</span>
              </label>
              <select
                id="category"
                name="category"
                value={formData.category}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              >
                {categories.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            {/* 件名 */}
            <div>
              <label
                htmlFor="subject"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                件名 <span className="text-red-500">*</span>
              </label>
              <Input
                id="subject"
                name="subject"
                value={formData.subject}
                onChange={handleInputChange}
                placeholder="例: 見積書の印刷機能について"
                required
              />
            </div>

            {/* お問い合わせ内容 */}
            <div>
              <label
                htmlFor="message"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                お問い合わせ内容 <span className="text-red-500">*</span>
              </label>
              <textarea
                id="message"
                name="message"
                value={formData.message}
                onChange={handleInputChange}
                rows={8}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="詳細なお問い合わせ内容をご記入ください"
                required
              />
            </div>

            {/* 送信ボタン */}
            <div className="flex justify-end space-x-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push('/dashboard/contact')}
              >
                キャンセル
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? '送信中...' : '送信する'}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </DashboardLayout>
  )
}

export default function NewContactPage() {
  return (
    <ProtectedRoute>
      <NewContactContent />
    </ProtectedRoute>
  )
}
