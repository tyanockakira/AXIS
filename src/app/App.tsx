import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { Overview } from '@/pages/Overview'
import { SectionPage } from '@/pages/SectionPage'

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Overview />} />
          <Route path="*" element={<SectionPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
