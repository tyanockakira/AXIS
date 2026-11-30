import { accountEn, accountUk } from '@/locales/account'
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { analyticsEn, analyticsUk } from '@/locales/analytics'
import { businessEn, businessUk } from '@/locales/business'
import { demoEn, demoUk } from '@/locales/demo'
import { overviewEn, overviewUk } from '@/locales/overview'
import { shellEn, shellUk } from '@/locales/shell'

const resources = {
  uk: { translation: { account: accountUk, shell: shellUk, overview: overviewUk, demo: demoUk, business: businessUk, analytics: analyticsUk, description: 'Фінанси, клієнти та проєкти вашої студії в одному робочому просторі.' } },
  en: { translation: { account: accountEn, shell: shellEn, overview: overviewEn, demo: demoEn, business: businessEn, analytics: analyticsEn, description: 'A workspace for your studio’s finances, clients and projects.' } },
}

i18n.on('languageChanged', (language) => {
  document.documentElement.lang = language
  document.querySelector('meta[name="description"]')?.setAttribute('content', i18n.t('description'))
  try {
    localStorage.setItem('axis-language', language)
  } catch {
    // The current tab can still apply a preference when storage is unavailable.
  }
})

void i18n.use(initReactI18next).init({
  resources,
  lng: document.documentElement.lang,
  supportedLngs: ['uk', 'en'],
  fallbackLng: 'uk',
  initAsync: false,
  interpolation: { escapeValue: false },
})
