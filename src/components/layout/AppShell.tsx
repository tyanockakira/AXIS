import { configured, personal, useAccount } from '@/features/account/backend'
import { useEffect, useRef, useState } from 'react'
import { LogIn, Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { Outlet, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { useTheme } from '@/hooks/useTheme'
import { LanguageControl, ThemeControl } from './Preferences'
import { Sidebar } from './Sidebar'
import { getSection } from './navigation'
import '@/styles/shell.css'

export function AppShell() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const account = useAccount()
  const preferences = useTheme()
  const [collapsed, setCollapsed] = useState(false)
  const drawer = useRef<HTMLDialogElement>(null)
  const main = useRef<HTMLElement>(null)
  const previousPath = useRef(pathname)
  const title = t(`shell.routes.${getSection(pathname)?.key ?? 'missing'}`)

  useEffect(() => {
    document.title = `${title} · ${t('shell.brand')}`
    if (previousPath.current !== pathname) {
      previousPath.current = pathname
      main.current?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
  }, [pathname, title, t])

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1000px)')
    const onResize = () => { if (desktop.matches) drawer.current?.close() }
    desktop.addEventListener('change', onResize)
    return () => desktop.removeEventListener('change', onResize)
  }, [])

  const toggleLabel = t(collapsed ? 'shell.expand' : 'shell.collapse')

  return (
    <div className={collapsed ? 'axis-shell sidebar-collapsed' : 'axis-shell'}>
      <a className="shell-skip" href="#workspace-content">{t('shell.skip')}</a>
      <aside id="desktop-navigation" className="shell-desktop-nav"><Sidebar collapsed={collapsed}/></aside>
      <dialog ref={drawer} id="mobile-navigation" className="shell-drawer" aria-label={t('shell.navigation')}
        onClick={event => {
          if (event.target === event.currentTarget) drawer.current?.close()
        }}>
        <Sidebar closeDrawer={() => drawer.current?.close()} />
      </dialog>
      <div className="shell-workspace">
        <header className="shell-topbar">
          <div className="shell-breadcrumb">
            <Button variant="ghost" size="icon" className="shell-desktop-toggle" title={toggleLabel}
              aria-label={toggleLabel} aria-expanded={!collapsed} aria-controls="desktop-navigation"
              onClick={() => setCollapsed(value => !value)}>
              {collapsed ? <PanelLeftOpen size={17}/> : <PanelLeftClose size={17}/>}
            </Button>
            <Button variant="ghost" size="icon" className="shell-mobile-toggle" title={t('shell.openNav')}
              aria-label={t('shell.openNav')} aria-haspopup="dialog" aria-controls="mobile-navigation"
              onClick={() => drawer.current?.showModal()}><Menu size={19}/></Button>
            <span className="shell-bar-separator" aria-hidden="true"/>
            <span className="shell-workspace-name">{t('shell.workspace')}</span>
            <span className="shell-crumb-slash" aria-hidden="true">/</span>
            <span className="shell-current">{title}</span>
          </div>
          <div className="shell-tools">
            <span className="shell-demo"><span aria-hidden="true" />{t(personal ? 'account.workspace' : 'shell.demo')}</span>
            {!personal && configured && <a className="shell-account-entry" href={account.user ? '/workspace/' : '/auth/login'}
              aria-label={t(account.user ? 'account.enter' : 'account.login')} title={t(account.user ? 'account.enter' : 'account.login')}>
              <LogIn size={16} aria-hidden="true" /><span>{t(account.user ? 'account.enter' : 'account.login')}</span>
            </a>}
            <span className="shell-tools-separator" aria-hidden="true"/>
            <ThemeControl {...preferences} compact />
            <LanguageControl compact />
          </div>
        </header>
        <main id="workspace-content" tabIndex={-1} className="shell-content" ref={main}>
          <Outlet context={preferences} />
        </main>
      </div>
    </div>
  )
}
