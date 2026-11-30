import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Field } from '../business/ui'
import { LanguageControl, ThemeControl } from '@/components/layout/Preferences'
import { useTheme } from '@/hooks/useTheme'
import { api, configured, loadAccount, personal, useAccount } from './backend'

export function WorkspaceGate({ children }: { children: ReactNode }) {
  const state = useAccount()
  const { t } = useTranslation()
  if (!personal) return children
  if (state.ready && !state.user) {
    return <AuthRedirect />
  }
  if (!state.data) return <main className="axis-account" role="status">
    <p>{t(state.failed ? 'account.offline' : 'account.loading')}</p>
    {state.failed && <><Button onClick={() => void loadAccount()}>{t('account.retry')}</Button> <a href="/auth/login">{t('account.login')}</a></>}
  </main>
  return <div key={state.user?.id}>{children}</div>
}
function AuthRedirect() {
  useEffect(() => { location.replace('/auth/login') }, [])
  return null
}

export function AuthPage() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const theme = useTheme()
  const state = useAccount()
  const mode = pathname.split('/').pop() || 'login'
  const [notice,setNotice] = useState('')
  const [busy,setBusy] = useState(false)
  if (!configured) return <main className="axis-account">
    <header><a href="/">AXIS</a><div><ThemeControl {...theme} compact /><LanguageControl compact /></div></header>
    <section><h1>{t('account.unavailable')}</h1><p>{t('account.unavailableHint')}</p><nav><a href="/">{t('account.demo')}</a></nav></section>
  </main>
  if (!['login','register','forgot','reset'].includes(mode)) return <Navigate to="/auth/login" replace />
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!api || busy) return
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') ?? '').trim()
    const password = String(form.get('password') ?? '')
    setBusy(true); setNotice('')
    try {
      const base = location.origin
      const result = mode === 'register' ? await api.auth.signUp({ email,password, options:{emailRedirectTo:base+'/auth/login'} })
        : mode === 'forgot' ? await api.auth.resetPasswordForEmail(email,{redirectTo:base+'/auth/reset'})
        : mode === 'reset' ? await api.auth.updateUser({password})
        : await api.auth.signInWithPassword({email,password})
      if (result.error) throw result.error
      if (mode === 'register' || mode === 'forgot') setNotice('mail')
      else location.assign('/workspace/')
    } catch { setNotice('error') } finally { setBusy(false) }
  }
  return <main className="axis-account">
    <header><a href="/">AXIS</a><div><ThemeControl {...theme} compact /><LanguageControl compact /></div></header>
    <section><h1>{t('account.'+mode)}</h1>
      <form onSubmit={submit}>
        {mode !== 'reset' && <Field label={t('account.email')}><input type="email" required autoComplete="email" name="email" /></Field>}
        {mode !== 'forgot' && <Field label={t(mode==='reset'?'account.newPassword':'account.password')}>
          <input type="password" required minLength={mode==='login'?1:8} autoComplete={mode==='login'?'current-password':'new-password'} name="password" /></Field>}
        {['register','reset'].includes(mode) && <small>{t('account.hint')}</small>}
        <Button type="submit" disabled={!api || busy || (mode==='reset' && !state.user)}>{t('account.'+mode)}</Button>
      </form>
      <p role="status">{!state.ready ? t('account.loading') : !api ? t('account.config') : notice ? t('account.'+notice) : mode === 'reset' && !state.user ? t('account.expired') : ''}</p>
      <nav>{['login','register','forgot'].filter(x=>x!==mode).map(x=><a key={x} href={'/auth/'+x}>{t('account.'+x)}</a>)}
        {state.user && <a href="/workspace/">{t('account.enter')}</a>}<a href="/">{t('account.demo')}</a></nav>
    </section>
  </main>
}

export function AccountSettings() {
  const { t } = useTranslation()
  const state = useAccount()
  const [notice,setNotice] = useState('')
  const [busy,setBusy] = useState(false)
  const user = state.user
  if (!personal || !user) return <p className="axis-account-link"><a href={user?'/workspace/':'/auth/login'}>{t(user?'account.enter':'account.login')}</a></p>
  async function perform(action: 'name'|'sample'|'logout', name = '') {
    if (!api || !user || busy) return
    setBusy(true); setNotice('')
    try {
      const result = action==='name' ? await api.from('profiles').update({ display_name:name.trim() }).eq('owner',user.id).select().single()
        : action==='sample' ? await api.rpc('axis_sample',{expected_owner:user.id}) : await api.auth.signOut({scope:'local'})
      if (result.error) throw result.error
      if (action==='logout') location.replace('/auth/login')
      else { await loadAccount(); setNotice('saved') }
    } catch { setNotice('error') } finally { setBusy(false) }
  }
  return <section className="axis-account-settings"><h2>{t('account.account')}</h2><p>{user.email}</p>
    <form onSubmit={event=>{event.preventDefault(); void perform('name',String(new FormData(event.currentTarget).get('name') || ''))}}>
      <Field label={t('account.name')}><input name="name" maxLength={160} defaultValue={state.name} /></Field>
      <Button type="submit" disabled={busy}>{t('account.save')}</Button>
    </form>
    <p>{t('account.sampleHint')}</p><Button variant="outline" disabled={busy||state.sampled} onClick={()=>void perform('sample')}>{t(state.sampled?'account.sampled':'account.sample')}</Button>
    <div><a href="/auth/reset">{t('account.reset')}</a> <Button variant="outline" disabled={busy} onClick={()=>void perform('logout')}>{t('account.logout')}</Button></div>
    <p role="status">{notice && t('account.'+notice)}</p>
  </section>
}
