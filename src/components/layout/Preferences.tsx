import { ChevronDown, Globe, Monitor, Moon, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { ThemePreferences } from '@/hooks/useTheme'

const themes = { light: Sun, dark: Moon, system: Monitor }

export function ThemeControl({ theme, setTheme, compact = false }: ThemePreferences & { compact?: boolean }) {
  const { t } = useTranslation()
  const Icon = themes[theme]
  return (
    <label className={compact ? 'shell-select shell-select-icon' : 'shell-select shell-select-full'}>
      <span className="sr-only">{t('shell.theme')}</span>
      <Icon size={17} aria-hidden="true" />
      {!compact && <span>{t(`shell.${theme}`)}</span>}
      {!compact && <ChevronDown size={14} aria-hidden="true" />}
      <select value={theme} title={t('shell.theme')} aria-label={t('shell.theme')} onChange={event => {
        const value = event.currentTarget.value
        if (value === 'light' || value === 'dark' || value === 'system') setTheme(value)
      }}>
        {(['light', 'dark', 'system'] as const).map(value => <option key={value} value={value}>{t(`shell.${value}`)}</option>)}
      </select>
    </label>
  )
}

export function LanguageControl({ compact = false }: { compact?: boolean }) {
  const { t, i18n } = useTranslation()
  const current = i18n.resolvedLanguage === 'en' ? 'en' : 'uk'
  return (
    <label className={compact ? 'shell-select shell-select-language' : 'shell-select shell-select-full'}>
      <span className="sr-only">{t('shell.language')}</span>
      <Globe size={16} aria-hidden="true" />
      <span>{t(compact ? 'shell.languageCode' : `shell.${current}`)}</span>
      <ChevronDown size={13} aria-hidden="true" />
      <select value={current} title={t('shell.language')} aria-label={t('shell.language')} onChange={event => {
        void i18n.changeLanguage(event.currentTarget.value)
      }}>
        <option value="uk">{t('shell.uk')}</option>
        <option value="en">{t('shell.en')}</option>
      </select>
    </label>
  )
}
