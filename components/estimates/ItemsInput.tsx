'use client'

import { useState, useEffect } from 'react'
import Button from '@/components/ui/Button'
import Input, { Textarea } from '@/components/ui/Input'
import { PlusIcon, TrashIcon } from '@heroicons/react/24/outline'

interface EstimateItem {
  id: string
  type: 'item' | 'text' | 'discount' // 項目行 or テキスト行 or 割引行
  item_name: string
  quantity: number
  unit: string
  unit_price: number
  amount: number
  text_content?: string // テキスト行・割引行用
}

interface ItemsData {
  items: EstimateItem[]
  notes: string
  subtotal: number
  tax_amount: number
  total_amount: number
}

interface ItemsInputProps {
  data: ItemsData
  onChange: (data: ItemsData) => void
}

export default function ItemsInput({ data, onChange }: ItemsInputProps) {
  // 項目行を追加
  const addItem = () => {
    const newItem: EstimateItem = {
      id: `item-${Date.now()}`,
      type: 'item',
      item_name: '',
      quantity: 1,
      unit: '',
      unit_price: 0,
      amount: 0,
    }

    const updatedData = {
      ...data,
      items: [...data.items, newItem],
    }

    recalculate(updatedData)
  }

  // テキスト行を追加
  const addTextRow = () => {
    const newItem: EstimateItem = {
      id: `text-${Date.now()}`,
      type: 'text',
      item_name: '',
      quantity: 0,
      unit: '',
      unit_price: 0,
      amount: 0,
      text_content: '',
    }

    const updatedData = {
      ...data,
      items: [...data.items, newItem],
    }

    onChange(updatedData) // テキスト行は金額計算不要
  }

  // 割引行を追加
  const addDiscountRow = () => {
    const newItem: EstimateItem = {
      id: `discount-${Date.now()}`,
      type: 'discount',
      item_name: '',
      quantity: 0,
      unit: '',
      unit_price: 0,
      amount: 0,
      text_content: '',
    }

    const updatedData = {
      ...data,
      items: [...data.items, newItem],
    }

    recalculate(updatedData)
  }

  // 明細行を削除
  const removeItem = (id: string) => {
    const updatedData = {
      ...data,
      items: data.items.filter((item) => item.id !== id),
    }

    recalculate(updatedData)
  }

  // 明細項目の変更
  const handleItemChange = (id: string, field: keyof EstimateItem, value: string | number) => {
    const updatedItems = data.items.map((item) => {
      if (item.id === id) {
        const updatedItem = { ...item, [field]: value }

        // 数量または単価が変更された場合、金額を再計算
        if (field === 'quantity' || field === 'unit_price') {
          updatedItem.amount = updatedItem.quantity * updatedItem.unit_price
        }

        // 割引行の金額が変更された場合、マイナス値に変換
        if (item.type === 'discount' && field === 'amount') {
          updatedItem.amount = -Math.abs(Number(value))
        }

        return updatedItem
      }
      return item
    })

    const updatedData = {
      ...data,
      items: updatedItems,
    }

    recalculate(updatedData)
  }

  // 備考の変更
  const handleNotesChange = (notes: string) => {
    onChange({
      ...data,
      notes,
    })
  }

  // 金額の再計算
  const recalculate = (updatedData: ItemsData) => {
    // 項目合計 = Σ(項目行の金額)
    const itemTotal = updatedData.items
      .filter((item) => item.type === 'item')
      .reduce((sum, item) => sum + item.amount, 0)

    // 割引合計 = Σ(割引行の金額) ※マイナス値
    const discountTotal = updatedData.items
      .filter((item) => item.type === 'discount')
      .reduce((sum, item) => sum + item.amount, 0)

    // 小計 = 項目合計 + 割引合計
    const subtotal = itemTotal + discountTotal

    // 消費税（10%、切り捨て）
    const tax_amount = Math.floor(subtotal * 0.1)

    // 合計金額 = 小計 + 消費税
    const total_amount = subtotal + tax_amount

    onChange({
      ...updatedData,
      subtotal,
      tax_amount,
      total_amount,
    })
  }

  // 初期値なし（初回マウント時に自動追加しない）

  // 金額フォーマット
  const formatAmount = (amount: number) => {
    return amount.toLocaleString('ja-JP')
  }

  // 表示用の計算（金額内訳で使用）
  const itemTotal = data.items
    .filter((item) => item.type === 'item')
    .reduce((sum, item) => sum + item.amount, 0)

  const discountTotal = data.items
    .filter((item) => item.type === 'discount')
    .reduce((sum, item) => sum + item.amount, 0)

  return (
    <div className="bg-white shadow rounded-lg p-4 md:p-6">
      <h3 className="text-sm md:text-base font-semibold text-gray-900 mb-4">明細入力</h3>

      {/* PC/タブレット用：明細テーブル */}
      <div className="hidden md:block overflow-x-auto mb-6">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                項目名
              </th>
              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase w-20">
                数量
              </th>
              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase w-20">
                単位
              </th>
              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase w-28">
                単価
              </th>
              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase w-28">
                金額
              </th>
              <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase w-12">
                削除
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {data.items.map((item, index) => (
              item.type === 'text' ? (
                // テキスト行
                <tr key={item.id} className="bg-gray-50">
                  <td colSpan={5} className="px-3 py-2">
                    <input
                      type="text"
                      value={item.text_content || ''}
                      onChange={(e) => handleItemChange(item.id, 'text_content', e.target.value)}
                      className="w-full text-sm rounded-md border-gray-300 focus:border-blue-500 focus:ring-blue-500 bg-white"
                      placeholder="例: 【システム開発】、※初期費用を含みます"
                    />
                  </td>
                  <td className="px-3 py-2 text-center">
                    <button
                      onClick={() => removeItem(item.id)}
                      className="text-red-600 hover:text-red-900"
                    >
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ) : item.type === 'discount' ? (
                // 割引行
                <tr key={item.id} className="bg-red-50">
                  <td colSpan={5} className="px-3 py-2">
                    <div className="flex items-center space-x-3">
                      <input
                        type="text"
                        value={item.text_content || ''}
                        onChange={(e) => handleItemChange(item.id, 'text_content', e.target.value)}
                        className="flex-1 text-sm rounded-md border-gray-300 focus:border-blue-500 focus:ring-blue-500 bg-white"
                        placeholder="例: 早期割引"
                      />
                      <span className="text-sm text-gray-600">割引額:</span>
                      <input
                        type="number"
                        value={item.amount === 0 ? '' : Math.abs(item.amount)}
                        onChange={(e) => handleItemChange(item.id, 'amount', parseFloat(e.target.value) || 0)}
                        className="w-32 text-sm rounded-md border-gray-300 focus:border-blue-500 focus:ring-blue-500 text-right bg-white"
                        placeholder="0"
                        min="0"
                      />
                    </div>
                  </td>
                  <td className="px-3 py-2 text-center">
                    <button
                      onClick={() => removeItem(item.id)}
                      className="text-red-600 hover:text-red-900"
                    >
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ) : (
                // 項目行
                <tr key={item.id}>
                  <td className="px-3 py-2">
                    <input
                      type="text"
                      value={item.item_name}
                      onChange={(e) => handleItemChange(item.id, 'item_name', e.target.value)}
                      className="w-full text-sm rounded-md border-gray-300 focus:border-blue-500 focus:ring-blue-500"
                      placeholder="例: Webサイト制作"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      value={item.quantity}
                      onChange={(e) => handleItemChange(item.id, 'quantity', parseFloat(e.target.value) || 0)}
                      className="w-full text-sm rounded-md border-gray-300 focus:border-blue-500 focus:ring-blue-500"
                      min="0"
                      step="0.01"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="text"
                      value={item.unit}
                      onChange={(e) => handleItemChange(item.id, 'unit', e.target.value)}
                      className="w-full text-sm rounded-md border-gray-300 focus:border-blue-500 focus:ring-blue-500"
                      placeholder="例: 一式"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      value={item.unit_price === 0 ? '' : item.unit_price}
                      onChange={(e) => handleItemChange(item.id, 'unit_price', parseFloat(e.target.value) || 0)}
                      className="w-full text-sm rounded-md border-gray-300 focus:border-blue-500 focus:ring-blue-500"
                      min="0"
                      placeholder="0"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <div className="text-sm text-gray-900 text-right">
                      ¥{formatAmount(item.amount)}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-center">
                    <button
                      onClick={() => removeItem(item.id)}
                      className="text-red-600 hover:text-red-900"
                    >
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              )
            ))}
          </tbody>
        </table>
      </div>

      {/* スマホ用：明細カード表示 */}
      <div className="md:hidden mb-6 space-y-3">
        {data.items.length === 0 ? (
          <div className="text-center py-8 text-sm text-gray-500">
            明細がありません。下のボタンから追加してください。
          </div>
        ) : (
          data.items.map((item, index) => (
            item.type === 'text' ? (
              // テキスト行
              <div key={item.id} className="border border-gray-200 rounded-lg p-3 bg-gray-50">
                <div className="flex justify-between items-start mb-2">
                  <span className="text-xs font-medium text-gray-500">テキスト行</span>
                  <button
                    onClick={() => removeItem(item.id)}
                    className="text-red-600 hover:text-red-900 p-1"
                  >
                    <TrashIcon className="h-5 w-5" />
                  </button>
                </div>
                <input
                  type="text"
                  value={item.text_content || ''}
                  onChange={(e) => handleItemChange(item.id, 'text_content', e.target.value)}
                  className="w-full text-base rounded-md border-gray-300 focus:border-blue-500 focus:ring-blue-500 bg-white"
                  placeholder="例: 【システム開発】、※初期費用を含みます"
                />
              </div>
            ) : item.type === 'discount' ? (
              // 割引行
              <div key={item.id} className="border border-red-200 rounded-lg p-3 bg-red-50">
                <div className="flex justify-between items-start mb-2">
                  <span className="text-xs font-medium text-red-600">割引行</span>
                  <button
                    onClick={() => removeItem(item.id)}
                    className="text-red-600 hover:text-red-900 p-1"
                  >
                    <TrashIcon className="h-5 w-5" />
                  </button>
                </div>
                <input
                  type="text"
                  value={item.text_content || ''}
                  onChange={(e) => handleItemChange(item.id, 'text_content', e.target.value)}
                  className="w-full text-base rounded-md border-gray-300 focus:border-blue-500 focus:ring-blue-500 bg-white mb-3"
                  placeholder="例: 早期割引"
                />
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-gray-600">割引額:</span>
                  <input
                    type="number"
                    value={item.amount === 0 ? '' : Math.abs(item.amount)}
                    onChange={(e) => handleItemChange(item.id, 'amount', parseFloat(e.target.value) || 0)}
                    className="flex-1 text-base rounded-md border-gray-300 focus:border-blue-500 focus:ring-blue-500 text-right bg-white py-2"
                    placeholder="0"
                    min="0"
                  />
                </div>
              </div>
            ) : (
              // 項目行
              <div key={item.id} className="border border-gray-200 rounded-lg p-3 bg-white">
                <div className="flex justify-between items-start mb-3">
                  <span className="text-xs font-medium text-gray-500">項目 #{index + 1}</span>
                  <button
                    onClick={() => removeItem(item.id)}
                    className="text-red-600 hover:text-red-900 p-1"
                  >
                    <TrashIcon className="h-5 w-5" />
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs text-gray-600 mb-1">項目名</label>
                    <input
                      type="text"
                      value={item.item_name}
                      onChange={(e) => handleItemChange(item.id, 'item_name', e.target.value)}
                      className="w-full text-base rounded-md border-gray-300 focus:border-blue-500 focus:ring-blue-500 py-2"
                      placeholder="例: Webサイト制作"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-xs text-gray-600 mb-1">数量</label>
                      <input
                        type="number"
                        value={item.quantity}
                        onChange={(e) => handleItemChange(item.id, 'quantity', parseFloat(e.target.value) || 0)}
                        className="w-full text-base rounded-md border-gray-300 focus:border-blue-500 focus:ring-blue-500 py-2"
                        min="0"
                        step="0.01"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-600 mb-1">単位</label>
                      <input
                        type="text"
                        value={item.unit}
                        onChange={(e) => handleItemChange(item.id, 'unit', e.target.value)}
                        className="w-full text-base rounded-md border-gray-300 focus:border-blue-500 focus:ring-blue-500 py-2"
                        placeholder="一式"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-600 mb-1">単価</label>
                      <input
                        type="number"
                        value={item.unit_price === 0 ? '' : item.unit_price}
                        onChange={(e) => handleItemChange(item.id, 'unit_price', parseFloat(e.target.value) || 0)}
                        className="w-full text-base rounded-md border-gray-300 focus:border-blue-500 focus:ring-blue-500 py-2"
                        min="0"
                        placeholder="0"
                      />
                    </div>
                  </div>

                  <div className="flex justify-between items-center pt-2 border-t border-gray-200">
                    <span className="text-sm text-gray-600">金額</span>
                    <span className="text-lg font-semibold text-gray-900">
                      ¥{formatAmount(item.amount)}
                    </span>
                  </div>
                </div>
              </div>
            )
          ))
        )}
      </div>

      {/* 行追加ボタン */}
      <div className="mb-6 flex flex-col md:flex-row space-y-2 md:space-y-0 md:space-x-3">
        <Button onClick={addItem} variant="outline" size="sm" className="w-full md:w-auto">
          <PlusIcon className="h-4 w-4 mr-2" />
          項目行を追加
        </Button>
        <Button onClick={addTextRow} variant="outline" size="sm" className="w-full md:w-auto">
          <PlusIcon className="h-4 w-4 mr-2" />
          テキスト行を追加
        </Button>
        <Button onClick={addDiscountRow} variant="outline" size="sm" className="w-full md:w-auto">
          <PlusIcon className="h-4 w-4 mr-2" />
          割引行を追加
        </Button>
      </div>

      {/* 金額計算 */}
      <div className="border-t border-gray-200 pt-6">
        <div className="max-w-md md:ml-auto space-y-3">
          {/* 項目合計 */}
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">項目合計</span>
            <span className="font-medium text-gray-900">¥{formatAmount(itemTotal)}</span>
          </div>

          {/* 割引（割引がある場合のみ表示） */}
          {discountTotal !== 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-red-600">割引</span>
              <span className="font-medium text-red-600">¥{formatAmount(discountTotal)}</span>
            </div>
          )}

          {/* 小計 */}
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">小計</span>
            <span className="font-medium text-gray-900">¥{formatAmount(data.subtotal)}</span>
          </div>

          {/* 消費税 */}
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">消費税（10%）</span>
            <span className="font-medium text-gray-900">¥{formatAmount(data.tax_amount)}</span>
          </div>

          {/* 合計金額 */}
          <div className="flex justify-between text-base font-bold border-t-2 border-gray-300 pt-3">
            <span className="text-gray-900">合計金額</span>
            <span className="text-blue-600">¥{formatAmount(data.total_amount)}</span>
          </div>
        </div>
      </div>

      {/* 備考 */}
      <div className="border-t border-gray-200 pt-6 mt-6">
        <Textarea
          label="備考"
          name="notes"
          value={data.notes}
          onChange={(e) => handleNotesChange(e.target.value)}
          rows={4}
          placeholder="その他特記事項があれば記載してください"
          helperText="任意項目です"
        />
      </div>
    </div>
  )
}
