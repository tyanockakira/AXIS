import { useSyncExternalStore } from 'react'
import type { SupabaseClient, User } from '@supabase/supabase-js'
import type { BusinessData } from '@/types/business'
import { validData } from '../business/validation'
import { applyCommand, BusinessError, type Command } from '../business/commands'
import { todayDate } from '../business/dates'

export const personal = /^\/workspace(?:\/|$)/.test(location.pathname)
const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const configured = Boolean(url && key)
export let api: SupabaseClient | null = null

type AccountState = {
  ready: boolean; user: User | null; data: BusinessData | null; name: string; failed: boolean; sampled: boolean
}
const blank: AccountState = { ready: false, user: null, data: null, name: '', failed: false, sampled: false }
let state = { ...blank, ready: !configured }
let generation = 0
const listeners = new Set<() => void>()
function publish(next: AccountState) {
  state = next
  for (const listener of listeners) listener()
}
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
export function useAccount() {
  return useSyncExternalStore(subscribe, () => state)
}
export async function loadAccount() {
  const owner = state.user?.id
  if (!api || !owner || !personal) return
  const request = ++generation
  try {
    const [records, profile, workspace] = await Promise.all([
      api.rpc('axis_snapshot'), api.from('profiles').select('display_name').eq('owner', owner).single(),
      api.from('workspaces').select('sampled').eq('owner', owner).single(),
    ])
    if (request !== generation || state.user?.id !== owner) return
    if (records.error || profile.error || workspace.error || !validData(records.data)) throw new Error('workspace')
    publish({ ...state, data: records.data, name: profile.data.display_name, sampled: workspace.data.sampled, failed: false })
  } catch {
    if (request === generation) publish({ ...state, failed: true, data: null })
  }
}

async function initialize() {
  const { createClient } = await import('@supabase/supabase-js')
  api = createClient(url, key, { auth: { storageKey: 'axis-local-auth', flowType: 'pkce' } })
  api.auth.onAuthStateChange((_event, session) => {
    const user = session?.user ?? null
    if (!state.ready || state.user?.id !== user?.id) {
      generation++
      publish({ ...blank, ready: true, user })
      if (user && personal) setTimeout(() => void loadAccount(), 0)
    }
  })
}

if (configured) void initialize().catch(() => publish({ ...blank, ready: true, failed: true }))

if (personal) window.addEventListener('focus', () => void loadAccount())

export async function backendCommand(command: Command) {
  const owner = state.user?.id
  if (!api || !owner || !state.data) throw new BusinessError('backend')
  applyCommand(state.data, command, todayDate(), crypto.randomUUID())
  const { error } = await api.rpc('axis_command', { expected_owner: owner, command })
  if (state.user?.id !== owner) throw new BusinessError('missing')
  if (error) {
    await loadAccount()
    const codes = ['missing','invalid','invalidLink','projectLinked','clientLinked','invoiceLocked','futureIssue','invoiceLimit','linkedPayment','futureTransaction','invoiceYear','totalLimit'] as const
    throw new BusinessError(codes.find((code) => code === error.message) ?? 'backend')
  }
  await loadAccount()
}
