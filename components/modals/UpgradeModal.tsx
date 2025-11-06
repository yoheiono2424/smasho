'use client'

import { Fragment } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { XMarkIcon, ArrowUpIcon } from '@heroicons/react/24/outline'

interface UpgradeModalProps {
  isOpen: boolean
  onClose: () => void
  currentCount: number
  limit: number
  planType: string
}

export default function UpgradeModal({
  isOpen,
  onClose,
  currentCount,
  limit,
  planType = 'free'
}: UpgradeModalProps) {
  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black bg-opacity-25" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4 text-center">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <Dialog.Panel className="w-full max-w-md transform overflow-hidden rounded-2xl bg-white p-6 text-left align-middle shadow-xl transition-all">
                <div className="flex items-center justify-between mb-4">
                  <Dialog.Title
                    as="h3"
                    className="text-lg font-semibold leading-6 text-gray-900"
                  >
                    上限に達しました
                  </Dialog.Title>
                  <button
                    type="button"
                    className="text-gray-400 hover:text-gray-500"
                    onClick={onClose}
                  >
                    <XMarkIcon className="h-6 w-6" />
                  </button>
                </div>

                <div className="mt-4 space-y-4">
                  {/* 現在のプラン情報 */}
                  <div className="bg-gray-50 rounded-lg p-4">
                    <p className="text-sm text-gray-600 mb-1">現在のプラン</p>
                    <p className="text-lg font-semibold text-gray-900">
                      {planType === 'free' ? '無料プラン' : planType === 'standard' ? 'Standardプラン' : 'Proプラン'}
                    </p>
                    <p className="text-sm text-gray-600 mt-2">
                      今月の作成数: <span className="font-semibold text-red-600">{currentCount} / {limit}件</span>
                    </p>
                  </div>

                  {/* メッセージ */}
                  <div className="text-center py-2">
                    <p className="text-gray-700">
                      見積書・請求書をさらに作成するには<br />
                      プランのアップグレードが必要です。
                    </p>
                  </div>

                  {/* プラン選択 */}
                  <div className="space-y-3">
                    {planType === 'free' && (
                      <>
                        {/* Standardプラン */}
                        <button
                          type="button"
                          className="w-full bg-blue-600 text-white rounded-lg p-4 hover:bg-blue-700 transition-colors text-left"
                          onClick={() => {
                            // Phase 3で実装: Stripeチェックアウトへリダイレクト
                            alert('Standardプランへのアップグレード機能はPhase 3で実装予定です')
                          }}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-semibold text-lg">Standardプラン</p>
                              <p className="text-sm opacity-90">月額 ¥2,980</p>
                            </div>
                            <ArrowUpIcon className="h-6 w-6" />
                          </div>
                          <p className="text-sm mt-2 opacity-90">
                            月30件まで作成可能
                          </p>
                        </button>

                        {/* Proプラン */}
                        <button
                          type="button"
                          className="w-full bg-purple-600 text-white rounded-lg p-4 hover:bg-purple-700 transition-colors text-left"
                          onClick={() => {
                            // Phase 3で実装: Stripeチェックアウトへリダイレクト
                            alert('Proプランへのアップグレード機能はPhase 3で実装予定です')
                          }}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-semibold text-lg">Proプラン</p>
                              <p className="text-sm opacity-90">月額 ¥5,980</p>
                            </div>
                            <ArrowUpIcon className="h-6 w-6" />
                          </div>
                          <p className="text-sm mt-2 opacity-90">
                            無制限で作成可能
                          </p>
                        </button>
                      </>
                    )}

                    {planType === 'standard' && (
                      <button
                        type="button"
                        className="w-full bg-purple-600 text-white rounded-lg p-4 hover:bg-purple-700 transition-colors text-left"
                        onClick={() => {
                          alert('Proプランへのアップグレード機能はPhase 3で実装予定です')
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-semibold text-lg">Proプラン</p>
                            <p className="text-sm opacity-90">月額 ¥5,980</p>
                          </div>
                          <ArrowUpIcon className="h-6 w-6" />
                        </div>
                        <p className="text-sm mt-2 opacity-90">
                          無制限で作成可能
                        </p>
                      </button>
                    )}
                  </div>

                  {/* 閉じるボタン */}
                  <div className="mt-6">
                    <button
                      type="button"
                      className="w-full bg-gray-100 text-gray-700 rounded-lg px-4 py-2 hover:bg-gray-200 transition-colors"
                      onClick={onClose}
                    >
                      閉じる
                    </button>
                  </div>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  )
}
