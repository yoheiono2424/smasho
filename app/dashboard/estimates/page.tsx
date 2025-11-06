'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import ProtectedRoute from '@/components/auth/ProtectedRoute'
import DashboardLayout from '@/components/layout/DashboardLayout'
import Button from '@/components/ui/Button'
import { useAuth } from '@/app/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import {
  MagnifyingGlassIcon,
  EyeIcon,
  PlusIcon,
  ChevronDownIcon,
} from '@heroicons/react/24/outline'

interface EstimateWithCustomer {
  id: string
  estimate_number: string
  issue_date: string
  title: string
  total_amount: number
  customer: {
    id: string
    company_name: string
    address: string | null
    contact_name: string | null
    phone: string | null
  }
}

function EstimatesListContent() {
  const router = useRouter()
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [estimates, setEstimates] = useState<EstimateWithCustomer[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear())
  const [selectedMonths, setSelectedMonths] = useState<string[]>([])
  const [tempSelectedMonths, setTempSelectedMonths] = useState<string[]>([])
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc')
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 10
  const dropdownRef = useRef<HTMLDivElement>(null)

  // 見積書一覧の取得
  useEffect(() => {
    if (user) {
      loadEstimates()
    }
  }, [user, sortOrder])

  const loadEstimates = async () => {
    if (!user) return

    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('estimates')
        .select(`
          id,
          estimate_number,
          issue_date,
          title,
          total_amount,
          customer:customers!inner(
            id,
            company_name,
            address,
            contact_name,
            phone
          )
        `)
        .eq('user_id', user.id)
        .eq('is_deleted', false)
        .order('issue_date', { ascending: false })

      if (error) throw error

      // データ構造を変換（customerは配列で返るので1つ目を取得）
      const transformedData = (data || []).map((item: any) => ({
        ...item,
        customer: Array.isArray(item.customer) ? item.customer[0] : item.customer
      }))

      setEstimates(transformedData)
    } catch (error) {
      console.error('Error loading estimates:', error)
    } finally {
      setLoading(false)
    }
  }

  // 検索とフィルターを適用
  const filteredEstimates = estimates.filter((estimate) => {
    // フリーテキスト検索
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      const phoneWithoutHyphen = estimate.customer.phone?.replace(/-/g, '') || ''
      const queryWithoutHyphen = query.replace(/-/g, '')

      // 都道府県名検索のため、住所の最初の部分をチェック
      const addressMatch = estimate.customer.address?.toLowerCase().includes(query)

      const matches =
        estimate.customer.company_name.toLowerCase().includes(query) ||
        addressMatch ||
        estimate.customer.contact_name?.toLowerCase().includes(query) ||
        estimate.customer.phone?.toLowerCase().includes(query) ||
        phoneWithoutHyphen.includes(queryWithoutHyphen)

      if (!matches) return false
    }

    // 月別フィルター（複数月選択対応）
    if (selectedMonths.length > 0) {
      const estimateMonth = estimate.issue_date.substring(0, 7) // YYYY-MM形式
      if (!selectedMonths.includes(estimateMonth)) return false
    }

    return true
  })

  // ページネーション
  const totalPages = Math.ceil(filteredEstimates.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const paginatedEstimates = filteredEstimates.slice(startIndex, endIndex)

  // ページ変更時は先頭にスクロール
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [currentPage])

  // 検索条件変更時はページを1に戻す
  useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery, selectedMonths])

  // ポップアップ外クリックで閉じる
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false)
      }
    }

    if (isDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isDropdownOpen])

  // 金額のフォーマット
  const formatAmount = (amount: number) => {
    return `¥${amount.toLocaleString()}`
  }

  // 日付のフォーマット
  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}/${month}/${day}`
  }

  // 詳細画面へ遷移
  const handleViewDetail = (estimateId: string) => {
    router.push(`/dashboard/estimates/${estimateId}`)
  }

  // ドロップダウンの開閉
  const toggleDropdown = () => {
    if (!isDropdownOpen) {
      setTempSelectedMonths(selectedMonths)
    }
    setIsDropdownOpen(!isDropdownOpen)
  }

  // 月の選択/解除
  const toggleMonthSelection = (monthValue: string) => {
    if (tempSelectedMonths.includes(monthValue)) {
      setTempSelectedMonths(tempSelectedMonths.filter(m => m !== monthValue))
    } else {
      setTempSelectedMonths([...tempSelectedMonths, monthValue])
    }
  }

  // 全期間選択
  const selectAllPeriod = () => {
    setTempSelectedMonths([])
  }

  // クリア
  const clearSelection = () => {
    setTempSelectedMonths([])
  }

  // 適用
  const applySelection = () => {
    setSelectedMonths(tempSelectedMonths)
    setIsDropdownOpen(false)
  }

  // ボタンラベルの生成
  const getButtonLabel = () => {
    if (selectedMonths.length === 0) {
      return '全期間'
    } else if (selectedMonths.length === 1) {
      return '1ヶ月選択中'
    } else {
      return `${selectedMonths.length}ヶ月選択中`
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

  return (
    <DashboardLayout>
      <div className="space-y-3 md:space-y-4 pb-20 md:pb-6">
        {/* ヘッダー＋件数 */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-base md:text-xl font-bold text-gray-900">見積書一覧</h1>
            <p className="text-xs md:text-sm text-gray-600 mt-0.5">
              全{filteredEstimates.length}件
            </p>
          </div>
        </div>

        {/* 検索・フィルターバー */}
        <div className="bg-white shadow rounded-lg p-2 md:p-4 space-y-2 md:space-y-3">
          {/* 月選択と並び替えの横並び */}
          <div className="flex gap-2">
            {/* 月選択ドロップダウン */}
            <div className="relative" ref={dropdownRef}>
              <label className="text-xs md:text-sm font-medium text-gray-700 mb-1 block">
                発行月
              </label>
              <button
                onClick={toggleDropdown}
                className="w-auto px-3 py-1.5 text-xs md:text-sm text-left bg-white border border-gray-300 rounded-md shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 flex items-center justify-between"
              >
              <span>{getButtonLabel()}</span>
              <ChevronDownIcon className="h-4 w-4 text-gray-400 ml-2" />
            </button>

            {/* ポップアップカレンダー */}
            {isDropdownOpen && (
              <div className="absolute z-10 mt-2 w-64 bg-white border border-gray-300 rounded-lg shadow-lg">
                <div className="p-3">
                  {/* 年の選択 */}
                  <div className="flex items-center justify-between mb-3">
                    <button
                      onClick={() => setSelectedYear(selectedYear - 1)}
                      className="p-1 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded"
                    >
                      &lt;&lt;
                    </button>
                    <span className="text-sm font-semibold text-gray-900">
                      {selectedYear}年
                    </span>
                    <button
                      onClick={() => setSelectedYear(selectedYear + 1)}
                      className="p-1 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded"
                    >
                      &gt;&gt;
                    </button>
                  </div>

                  {/* 全期間ボタン */}
                  <div className="mb-2">
                    <button
                      onClick={selectAllPeriod}
                      className={`w-full px-3 py-1.5 rounded text-sm font-medium transition-colors ${
                        tempSelectedMonths.length === 0
                          ? 'bg-blue-600 text-white'
                          : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-100'
                      }`}
                    >
                      全期間
                    </button>
                  </div>

                  {/* 月選択ボタン（3列×4行） */}
                  <div className="grid grid-cols-3 gap-1.5 mb-3">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((month) => {
                      const monthValue = `${selectedYear}-${String(month).padStart(2, '0')}`
                      const isSelected = tempSelectedMonths.includes(monthValue)
                      return (
                        <button
                          key={month}
                          onClick={() => toggleMonthSelection(monthValue)}
                          className={`px-2 py-1.5 rounded text-xs font-medium transition-colors ${
                            isSelected
                              ? 'bg-blue-600 text-white'
                              : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-100'
                          }`}
                        >
                          {month}月
                        </button>
                      )
                    })}
                  </div>

                  {/* アクションボタン */}
                  <div className="flex items-center justify-end space-x-2 pt-2 border-t border-gray-200">
                    <button
                      onClick={clearSelection}
                      className="px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded hover:bg-gray-100"
                    >
                      クリア
                    </button>
                    <button
                      onClick={applySelection}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded hover:bg-blue-700"
                    >
                      適用
                    </button>
                  </div>
                </div>
              </div>
            )}
            </div>

            {/* 並び替えドロップダウン */}
            <div>
              <label className="text-xs md:text-sm font-medium text-gray-700 mb-1 block">
                並び替え
              </label>
              <div className="relative">
                <select
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value as 'desc' | 'asc')}
                  className="w-auto px-3 py-1.5 text-xs md:text-sm bg-white border border-gray-300 rounded-md shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 appearance-none pr-8"
                >
                  <option value="desc">新しい順</option>
                  <option value="asc">古い順</option>
                </select>
                <ChevronDownIcon className="absolute right-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* フリーテキスト検索 */}
          <div className="relative">
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              placeholder="顧客名・都道府県・住所・担当者・電話番号で検索..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* 見積書一覧 */}
        <div className="bg-white shadow rounded-lg overflow-hidden">
          {paginatedEstimates.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-500">
                {searchQuery || selectedMonths.length > 0
                  ? '該当する見積書が見つかりません'
                  : '見積書が登録されていません'}
              </p>
              {!searchQuery && selectedMonths.length === 0 && (
                <Button
                  onClick={() => router.push('/dashboard/estimates/new')}
                  className="mt-4"
                >
                  <PlusIcon className="h-4 w-4 mr-2" />
                  最初の見積書を作成
                </Button>
              )}
            </div>
          ) : (
            <>
              {/* PC/タブレット用テーブル表示 */}
              <div className="hidden md:block overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        発行日
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        見積書番号
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        顧客名
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        件名
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        合計金額
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                        操作
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {paginatedEstimates.map((estimate) => (
                      <tr key={estimate.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">
                            {formatDate(estimate.issue_date)}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm font-medium text-gray-900">
                            {estimate.estimate_number}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">
                            {estimate.customer.company_name}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-sm text-gray-900 max-w-xs truncate">
                            {estimate.title}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm font-semibold text-gray-900">
                            {formatAmount(estimate.total_amount)}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-center">
                          <button
                            onClick={() => handleViewDetail(estimate.id)}
                            className="inline-flex items-center px-3 py-1 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                          >
                            <EyeIcon className="h-4 w-4 mr-1" />
                            詳細
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* スマホ用カード表示 */}
              <div className="md:hidden divide-y divide-gray-200">
                {paginatedEstimates.map((estimate) => (
                  <div
                    key={estimate.id}
                    onClick={() => handleViewDetail(estimate.id)}
                    className="p-4 hover:bg-gray-50 active:bg-gray-100 transition-colors cursor-pointer"
                  >
                    {/* 1行目: 顧客名と日付 */}
                    <div className="flex justify-between items-baseline mb-2">
                      <p className="text-base font-semibold text-gray-900 flex-1 truncate mr-2">
                        {estimate.customer.company_name}
                      </p>
                      <p className="text-xs text-gray-500 whitespace-nowrap">
                        {formatDate(estimate.issue_date)}
                      </p>
                    </div>
                    {/* 2行目: 件名と金額 */}
                    <div className="flex justify-between items-baseline">
                      <p className="text-sm text-gray-600 flex-1 truncate mr-2">
                        {estimate.title}
                      </p>
                      <p className="text-base font-bold text-gray-900 whitespace-nowrap">
                        {formatAmount(estimate.total_amount)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* ページネーション */}
              {totalPages > 1 && (
                <div className="bg-gray-50 px-6 py-4 flex items-center justify-between border-t border-gray-200">
                  <div className="flex-1 flex justify-between sm:hidden">
                    <button
                      onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                      disabled={currentPage === 1}
                      className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      前へ
                    </button>
                    <button
                      onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                      disabled={currentPage === totalPages}
                      className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      次へ
                    </button>
                  </div>
                  <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm text-gray-700">
                        <span className="font-medium">{startIndex + 1}</span>
                        {' - '}
                        <span className="font-medium">
                          {Math.min(endIndex, filteredEstimates.length)}
                        </span>
                        {' / '}
                        <span className="font-medium">{filteredEstimates.length}</span>
                        件
                      </p>
                    </div>
                    <div>
                      <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                        <button
                          onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                          disabled={currentPage === 1}
                          className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          前へ
                        </button>
                        {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                          <button
                            key={page}
                            onClick={() => setCurrentPage(page)}
                            className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                              currentPage === page
                                ? 'z-10 bg-blue-50 border-blue-500 text-blue-600'
                                : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                            }`}
                          >
                            {page}
                          </button>
                        ))}
                        <button
                          onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                          disabled={currentPage === totalPages}
                          className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          次へ
                        </button>
                      </nav>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Floating Action Button */}
      <button
        onClick={() => router.push('/dashboard/estimates/new')}
        className="fixed bottom-20 md:bottom-6 right-4 md:right-6 w-14 h-14 bg-blue-600 hover:bg-blue-700 text-white rounded-full shadow-lg flex items-center justify-center z-50 transition-colors"
        aria-label="新規見積書作成"
      >
        <PlusIcon className="h-6 w-6" />
      </button>
    </DashboardLayout>
  )
}

export default function EstimatesListPage() {
  return (
    <ProtectedRoute>
      <EstimatesListContent />
    </ProtectedRoute>
  )
}
