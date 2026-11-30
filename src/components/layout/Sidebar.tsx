import { personal, useAccount } from '@/features/account/backend'
import { useEffect, useRef } from 'react'
import { ChevronsUpDown, X } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { sections, settingsSection } from './navigation'

interface SidebarProps {
  collapsed?: boolean
  closeDrawer?: () => void
}

export function Sidebar({ collapsed = false, closeDrawer }: SidebarProps) {
  const { t } = useTranslation()
  const account = useAccount()
  const name = personal ? account.name || account.user?.email : t('shell.person')
  const profile = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    function dismiss(event: PointerEvent) {
      if (profile.current?.open && event.target instanceof Node && !profile.current.contains(event.target)) {
        profile.current.open = false
      }
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [])

  const navLink = (section: typeof sections[number] | typeof settingsSection) => {
    const label = t(`shell.routes.${section.key}`)
    return <NavLink
      key={section.path} to={section.path} end aria-label={label}
      title={collapsed ? label : undefined}
      className={({ isActive }) => isActive ? 'shell-nav-link active' : 'shell-nav-link'}
      onClick={closeDrawer}
    >
      <section.icon size={18} aria-hidden="true" />
      <span className="shell-link-label">{label}</span>
    </NavLink>
  }

  return (
    <div className={collapsed ? 'shell-sidebar is-collapsed' : 'shell-sidebar'}>
      <div className="shell-brand-area">
        <NavLink to="/" className="shell-brand" aria-label={t('shell.brand')} title={t('shell.brand')} onClick={closeDrawer}>
          <svg className="shell-mark" viewBox="0 0 36 32" fill="currentColor" aria-hidden="true">
            <path d="M1 29 15 3h7L8 29H1Zm14.3-5.4 3.1-5.7h4.3l-2.1-3.8 3.5-6.5L35 29h-7.4l-2.8-5.4h-9.5Z"/>
          </svg>
          <span>{t('shell.brand')}</span>
        </NavLink>
        <p className="shell-slogan">{t('shell.slogan')}</p>
        {closeDrawer && <Button variant="ghost" size="icon" className="shell-drawer-close" onClick={closeDrawer}
          aria-label={t('shell.closeNav')} title={t('shell.closeNav')}><X size={19} /></Button>}
      </div>

      <nav className="shell-navigation" aria-label={t('shell.navigation')}>
        <div className="shell-links-main">
          <p className="shell-nav-caption">{t('shell.workspace')}</p>
          {sections.map(navLink)}
        </div>
        <div className="shell-links-utility">{navLink(settingsSection)}</div>
      </nav>

      <details className="shell-profile" ref={profile} onKeyDown={event => {
        if (event.key !== 'Escape' || !profile.current?.open) return
        event.preventDefault()
        profile.current.open = false
        profile.current.querySelector('summary')?.focus()
      }}>
        <summary aria-label={t('shell.profileMenu')} title={t('shell.profileMenu')}>
          <span className="shell-avatar" aria-hidden="true">{personal ? name?.slice(0,2).toUpperCase() : t('shell.initials')}</span>
          <span className="shell-person"><strong>{name}</strong><small>{t(personal ? 'account.account' : 'shell.profile')}</small></span>
          <ChevronsUpDown className="shell-profile-chevron" size={15} aria-hidden="true" />
        </summary>
        <div className="shell-profile-box">
          <div className="shell-account-info"><strong>{name}</strong><span>{t(personal ? 'account.account' : 'shell.profile')}</span></div>
          <div className="shell-currency"><span>{t('shell.currency')}</span><strong>{t('shell.currencyValue')}</strong></div>
          <NavLink to="/settings" onClick={() => {
            if (profile.current) profile.current.open = false
            closeDrawer?.()
          }}><settingsSection.icon size={16} aria-hidden="true"/>{t('shell.routes.settings')}</NavLink>
        </div>
      </details>
    </div>
  )
}
