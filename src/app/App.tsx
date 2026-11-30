import { lazy, Suspense } from 'react'
import { useTranslation } from 'react-i18next'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { Clients } from '@/pages/Clients'
import { Finance } from '@/pages/Finance'
import { Invoices } from '@/pages/Invoices'
import { Projects } from '@/pages/Projects'
import { Overview } from '@/pages/Overview'
import { SectionPage } from '@/pages/SectionPage'

const Analytics = lazy(() => import('@/pages/Analytics'))

export function App() {
  const { t } = useTranslation()
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Overview />} />
          <Route path="finance" element={<Finance />} />
          <Route path="clients" element={<Clients />} />
          <Route path="projects" element={<Projects />} />
          <Route path="invoices" element={<Invoices />} />
          <Route path="analytics" element={<Suspense fallback={<p role="status">{t('analytics.loading')}</p>}><Analytics /></Suspense>} />
          <Route path="*" element={<SectionPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
