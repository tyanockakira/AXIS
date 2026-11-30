import { AccountSettings } from '@/features/account/Account'
import { ArrowLeft, CircleDashed } from 'lucide-react'
import { Link, useLocation, useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { getSection } from '@/components/layout/navigation'
import { LanguageControl, ThemeControl } from '@/components/layout/Preferences'
import type { ThemePreferences } from '@/hooks/useTheme'

export function SectionPage() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const preferences = useOutletContext<ThemePreferences>()
  const section = getSection(pathname)
  const key = section?.key ?? 'missing'
  const Icon = section?.icon ?? CircleDashed

  return <section className="shell-section">
    <h1>{t(`shell.routes.${key}`)}</h1>
    {key === 'settings' ? <>
      <p className="shell-section-caption">{t('shell.settingsCaption')}</p>
      <div className="shell-settings">
        <div className="shell-settings-row"><div><h2>{t('shell.theme')}</h2><p>{t('shell.themeHint')}</p></div>
          <ThemeControl {...preferences} /></div>
        <div className="shell-settings-row"><div><h2>{t('shell.language')}</h2><p>{t('shell.languageHint')}</p></div>
          <LanguageControl /></div>
      </div>
      <AccountSettings />
    </> : <div className="shell-empty">
      <Icon size={30} strokeWidth={1.5} aria-hidden="true"/>
      {section && <h2>{t('shell.sectionTitle')}</h2>}
      <p>{t(`shell.descriptions.${key}`)}</p>
      <Link to="/"><ArrowLeft size={16} aria-hidden="true"/>{t('shell.back')}</Link>
    </div>}
  </section>
}
