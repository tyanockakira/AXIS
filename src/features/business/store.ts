import { backendCommand, personal, useAccount } from '../account/backend'
import type { BusinessData } from '../../types/business'
const empty: BusinessData = {clients:[],projects:[],invoices:[],transactions:[],invoiceSequences:{}}
import { useEffect, useState, useSyncExternalStore } from 'react'
import { applyCommand, BusinessError, type Command } from './commands.ts'
import { todayDate } from './dates.ts'
import { decodeBusiness, encodeBusiness, storageKey } from './storage.ts'

function readStorage() {
  try {
    return localStorage.getItem(storageKey)
  } catch {
    return null
  }
}

let raw = personal ? null : readStorage()
let snapshot = personal ? {data:empty,recovered:false} : decodeBusiness(raw, todayDate())
const listeners = new Set<() => void>()

function refresh(nextRaw: string | null) {
  if (nextRaw === raw) return
  raw = nextRaw
  snapshot = decodeBusiness(raw, todayDate())
  for (const listener of listeners) listener()
}

window.addEventListener('storage', (event) => {
  if (!personal && (event.key === storageKey || event.key === null)) refresh(readStorage())
})

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

function getSnapshot() {
  return snapshot
}

export async function dispatchBusiness(command: Command) {
  if (personal) return backendCommand(command)
  const save = () => {
    refresh(readStorage())
    const newId = crypto.randomUUID?.() ??
      Array.from(crypto.getRandomValues(new Uint32Array(4)), (value) => value.toString(16).padStart(8, '0')).join('')
    const next = applyCommand(snapshot.data, command, todayDate(), newId)
    if (next === snapshot.data) return
    try {
      const encoded = encodeBusiness(next)
      localStorage.setItem(storageKey, encoded)
      raw = encoded
    } catch {
      throw new BusinessError('storage')
    }
    snapshot = { data: next, recovered: false }
    for (const listener of listeners) listener()
  }

  if (navigator.locks) await navigator.locks.request(storageKey, save)
  else save()
}

export function useBusiness() {
  const account = useAccount()
  const current = useSyncExternalStore(subscribe, getSnapshot)
  const [date, setDate] = useState(todayDate)
  useEffect(() => {
    const update = () => setDate(todayDate())
    const interval = window.setInterval(update, 30_000)
    window.addEventListener('focus', update)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', update)
    }
  }, [])
  return personal ? {data:account.data ?? empty,recovered:false,date} : { ...current, date }
}
