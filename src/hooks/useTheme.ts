import { useEffect, useState } from 'react'

export type Theme = 'light' | 'dark' | 'system'
export interface ThemePreferences {
  theme: Theme
  setTheme: (theme: Theme) => void
}

function readTheme(): Theme {
  try {
    const value = localStorage.getItem('axis-theme')
    if (value === 'light' || value === 'dark') return value
  } catch {
    // Preferences are still available for this session.
  }
  return 'system'
}

export function useTheme(): ThemePreferences {
  const [theme, setTheme] = useState<Theme>(readTheme)

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = () => {
      document.documentElement.dataset.theme =
        theme === 'system' ? (media.matches ? 'dark' : 'light') : theme
    }
    applyTheme()
    try {
      localStorage.setItem('axis-theme', theme)
    } catch {
      // Keep the in-memory selection if storage is unavailable.
    }
    if (theme !== 'system') return
    media.addEventListener('change', applyTheme)
    return () => media.removeEventListener('change', applyTheme)
  }, [theme])

  return { theme, setTheme }
}
