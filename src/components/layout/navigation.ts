import {
  ChartColumn, FolderKanban, LayoutDashboard, ReceiptText,
  Settings, UsersRound, Wallet,
} from 'lucide-react'

export const sections = [
  { key: 'overview', path: '/', icon: LayoutDashboard },
  { key: 'finance', path: '/finance', icon: Wallet },
  { key: 'clients', path: '/clients', icon: UsersRound },
  { key: 'projects', path: '/projects', icon: FolderKanban },
  { key: 'invoices', path: '/invoices', icon: ReceiptText },
  { key: 'analytics', path: '/analytics', icon: ChartColumn },
] as const

export const settingsSection = { key: 'settings', path: '/settings', icon: Settings } as const

export function getSection(path: string) {
  const current = path.toLowerCase().replace(/\/+$/, '') || '/'
  return current === settingsSection.path
    ? settingsSection
    : sections.find(section => section.path === current)
}
