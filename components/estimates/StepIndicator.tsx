interface StepIndicatorProps {
  currentStep: number
  steps: string[]
}

export default function StepIndicator({ currentStep, steps }: StepIndicatorProps) {
  return (
    <div className="bg-white shadow rounded-lg p-3 md:p-4 mb-4 md:mb-6">
      <div className="flex items-center justify-between">
        {steps.map((step, index) => {
          const stepNumber = index + 1
          const isActive = stepNumber === currentStep
          const isCompleted = stepNumber < currentStep

          return (
            <div key={stepNumber} className="flex items-center flex-1">
              {/* ステップ */}
              <div className="flex flex-col items-center">
                <div
                  className={`
                    w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold
                    ${isActive ? 'bg-blue-600 text-white' : ''}
                    ${isCompleted ? 'bg-green-600 text-white' : ''}
                    ${!isActive && !isCompleted ? 'bg-gray-200 text-gray-600' : ''}
                  `}
                >
                  {isCompleted ? (
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                      <path
                        fillRule="evenodd"
                        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                        clipRule="evenodd"
                      />
                    </svg>
                  ) : (
                    stepNumber
                  )}
                </div>
                {/* スマホ：非表示、PC：表示 */}
                <span className={`mt-1 text-xs hidden md:block ${isActive ? 'text-blue-600 font-semibold' : 'text-gray-600'}`}>
                  {step}
                </span>
              </div>

              {/* 区切り線 */}
              {index < steps.length - 1 && (
                <div className="flex-1 h-0.5 mx-1 md:mx-2 bg-gray-200 relative top-[-10px] md:top-[-10px]">
                  <div
                    className={`h-full transition-all ${isCompleted ? 'bg-green-600' : 'bg-gray-200'}`}
                  />
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
