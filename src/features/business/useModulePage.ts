import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { LocalizedText } from '@/types/business'
import { isDate } from './dates'
import { parseMoney } from './money'
import { dispatchBusiness } from './store'
import type { TFunction } from 'i18next'
import { BusinessError, type Command } from './commands'
import type { Confirmation, Module } from './ui'

export function useModulePage<T>() {
  const [query, setQuery] = useState('')
  const [feedback, setFeedback] = useState('')
  const [form, setForm] = useState<{ record?: T } | null>(null)
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  return {
    query, setQuery, feedback, setFeedback, form, setForm, confirmation, setConfirmation,
    formSaved: (message: string) => { setForm(null); setFeedback(message) },
    confirmed: (message: string) => { setConfirmation(null); setFeedback(message) },
  }
}

export function deletion(t: TFunction, name: string, command: Command): Confirmation {
  return {
    title: t('business.confirmDelete'), hint: t('business.deleteHint', { name }),
    action: t('business.remove'), message: 'business.removed', danger: true, command,
  }
}


export function recordHref(module: Module, id: string) {
  return `/${module}?record=${encodeURIComponent(id)}`
}

export function textMatches(query: string, language: string, ...fields: (string | undefined)[]) {
  const term = query.trim().toLocaleLowerCase(language)
  return !term || fields.some((field) => field?.toLocaleLowerCase(language).includes(term))
}

export function useRecord<T extends { id: string }>(records: T[]) {
  const [params, setParams] = useSearchParams()
  const id = params.get('record')
  return {
    id,
    record: records.find((entry) => entry.id === id),
    close: () => setParams((previous) => {
      const next = new URLSearchParams(previous)
      next.delete('record')
      return next
    }, { replace: true, preventScrollReset: true }),
  }
}

class FormIssue extends Error {
  readonly key: string
  readonly options?: Record<string, string | number>

  constructor(key: string, options?: Record<string, string | number>) {
    super(key)
    this.key = key
    this.options = options
  }
}

export function formIssue(key: string, options?: Record<string, string | number>): never {
  throw new FormIssue(key, options)
}

export function useMutation(onSuccess: (message: string) => void) {
  const { t } = useTranslation()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const active = useRef(false)
  const errorRef = useRef<HTMLParagraphElement>(null)
  const failed = error.length > 0

  useEffect(() => {
    if (failed) errorRef.current?.focus()
  }, [failed])

  async function run(command: () => Command, message: string) {
    if (active.current) return false
    active.current = true
    setBusy(true)
    setError('')
    try {
      await dispatchBusiness(command())
      onSuccess(message)
      return true
    } catch (problem) {
      if (problem instanceof FormIssue) setError(t(`business.errors.${problem.key}`, problem.options ?? {}))
      else setError(t(`business.errors.${problem instanceof BusinessError ? problem.code : 'storage'}`))
      return false
    } finally {
      active.current = false
      setBusy(false)
    }
  }

  return { busy, run, error, errorRef }
}

export function readField(fields: FormData, name: string) {
  const field = fields.get(name)
  return typeof field === 'string' ? field.trim() : ''
}

export function requiredField(fields: FormData, name: string, label: string) {
  const value = readField(fields, name)
  return value || formIssue('required', { field: label })
}

export function dateField(fields: FormData, name: string, label: string) {
  const value = readField(fields, name)
  return isDate(value) ? value : formIssue('date', { field: label })
}

export function moneyField(fields: FormData, name: string, label: string, minimum = 1) {
  const amount = parseMoney(readField(fields, name))
  return amount !== null && amount >= minimum ? amount : formIssue('money', { field: label })
}

export function nameOf(items: { id: string; name?: LocalizedText; title?: LocalizedText }[], id?: string) {
  const found = items.find((item) => item.id === id)
  return found?.name ?? found?.title
}
