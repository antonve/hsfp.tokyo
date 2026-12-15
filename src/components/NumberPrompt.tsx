import { NumberPrompt as NumberPromptType, SectionName } from '@lib/domain/form'
import { QualificationUpdater } from './VisaFormSection'
import { VisaType } from '@lib/domain'
import { Qualifications } from '@lib/domain/qualifications'
import { useState, useEffect, useRef } from 'react'
import { isPromptCompleted, withCompletedPrompt } from '@lib/domain/prompts'
import {
  ArrowRightIcon,
  ChevronDoubleRightIcon,
  ExclamationCircleIcon,
} from '@heroicons/react/20/solid'
import { useTranslations } from 'next-intl'
import classNames from 'classnames'

export function NumberPrompt({
  prompt,
  onSubmit,
  overallPromptIndex,
  qualifications,
  visaType,
  section,
  isLoading = false,
}: {
  qualifications: Qualifications
  visaType: VisaType
  section: SectionName
  prompt: NumberPromptType
  overallPromptIndex: number
  onSubmit: (updateQualifications: QualificationUpdater) => void
  isLoading?: boolean
}) {
  const [value, setValue] = useState<number | undefined>(() => {
    if (isPromptCompleted(overallPromptIndex, qualifications)) {
      const value = qualifications[prompt.id as keyof Qualifications]
      if (!value) {
        return undefined
      }

      const numeric = parseInt(value.toString())
      if (isNaN(numeric)) {
        return undefined
      }

      return numeric
    }

    return undefined
  })

  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  function formatWithCommas(value: number) {
    if (Number.isNaN(value)) {
      return '0'
    }
    return value.toLocaleString('en-US')
  }

  const promptKey = `${visaType}.sections.${section}.${prompt.id}`
  const t = useTranslations(`visa_form`)
  const showLabel = (prompt.config.hideLabel ?? false) === false
  const [validationError, setValidationError] = useState(
    undefined as string | undefined,
  )
  const hasError = validationError !== undefined

  function validate() {
    if (value === undefined) {
      setValidationError(t('validation.required'))
      return false
    }

    if (prompt.config.min !== undefined && prompt.config.min > value) {
      setValidationError(
        t('validation.min', { min: formatWithCommas(prompt.config.min) }),
      )
      return false
    }

    if (prompt.config.max !== undefined && prompt.config.max < value) {
      setValidationError(
        t('validation.max', { max: formatWithCommas(prompt.config.max) }),
      )
      return false
    }

    setValidationError(undefined)
    return true
  }

  return (
    <form
      onSubmit={e => {
        e.preventDefault()
        if (!validate()) {
          return
        }

        onSubmit(q => ({
          ...withCompletedPrompt(overallPromptIndex, q),
          [prompt.id]: value,
        }))
      }}
    >
      <div className="space-y-3 mb-8">
        <div className="relative h-9 w-full md:max-w-[200px]">
          <input
            ref={inputRef}
            type="text"
            className={classNames(
              'box-border h-full w-full pl-2 py-2 bg-white dark:bg-zinc-950 rounded shadow-sm ring-1 ring-zinc-200 dark:ring-zinc-800 absolute left-0 right-0 top-0 bottom-0 overflow-hidden !outline-none focus-within:ring-2 focus-within:ring-accent appearance-none',
              {
                'pr-16': showLabel,
                'pr-2': !showLabel,
                '!ring-2 !ring-red-600 dark:!ring-red-400 !bg-red-50 dark:!bg-red-950/40':
                  hasError,
              },
            )}
            min={prompt.config.min}
            max={prompt.config.max}
            pattern="[0-9,]*"
            inputMode="numeric"
            onChange={e => {
              const { value } = e.target
              const numberValue = Number(value.replace(/,/g, ''))
              setValue(
                value === '' && prompt.required ? undefined : numberValue,
              )
              setValidationError(undefined)
            }}
            onKeyDown={e => {
              const okKey = [
                'Tab',
                'Backspace',
                'ArrowLeft',
                'ArrowRight',
              ].some(key => e.key === key)

              // This prevents NaN from proceeding with onChange
              if (!okKey && Number.isNaN(Number(e.key))) {
                e.preventDefault()
              }
            }}
            value={value === undefined ? '' : formatWithCommas(value)}
            name={prompt.id}
          />
          {showLabel ? (
            <span className="mx-1 absolute right-0 top-1 h-7 flex items-center font-bold text-xs bg-zinc-200/70 dark:bg-zinc-600/70 px-2 py-1 rounded-sm">
              {t(`${promptKey}.input_label`)}
            </span>
          ) : null}
        </div>
        {hasError ? (
          <span className="flex items-center gap-1 text-red-700 dark:text-red-400 text-xs">
            <ExclamationCircleIcon className="h-4 w-4 shrink-0" />
            {validationError}
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap -m-2">
        <button type="submit" className="button m-2" disabled={isLoading}>
          <span className={isLoading ? 'invisible' : ''}>
            {t(`actions.continue`)}
          </span>
          <ArrowRightIcon
            className={`h-5 w-5 ml-2 ${isLoading ? 'invisible' : ''}`}
          />
          {isLoading && (
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="h-5 w-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
            </span>
          )}
        </button>
        <button
          type="button"
          className="button secondary m-2"
          disabled={prompt.required || isLoading}
          title={prompt.required ? t(`actions.cannot_skip_hint`) : undefined}
          onClick={() =>
            onSubmit(q => ({
              ...withCompletedPrompt(overallPromptIndex, q),
            }))
          }
        >
          {prompt.required ? t(`actions.cannot_skip`) : t(`actions.skip`)}
          <ChevronDoubleRightIcon className="h-5 w-5 ml-2" />
        </button>
      </div>
    </form>
  )
}
