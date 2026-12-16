import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { appBackground, defaults, loadPreferences, storePreferences, visualStyle } from './Settings'
import type { Preferences } from './Settings'

const ThemeContext = createContext<{
  preferences: Preferences
  systemDark: boolean
  apply: (value: Preferences | null) => boolean
} | null>(null)

export function ThemeProvider({ account, children }: { account: string; children: ReactNode }) {
  const [preferences, setPreferences] = useState(() => loadPreferences(account))
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  useEffect(() => {
    const query = matchMedia('(prefers-color-scheme: dark)')
    const update = () => setSystemDark(query.matches)
    const sync = (event: StorageEvent) => {
      if (event.key === null || event.key === `community:preferences:v1:${account}`) setPreferences(loadPreferences(account))
    }
    query.addEventListener('change', update)
    window.addEventListener('storage', sync)
    return () => { query.removeEventListener('change', update); window.removeEventListener('storage', sync) }
  }, [account])
  function apply(value: Preferences | null) {
    if (!storePreferences(account, value)) return false
    setPreferences(value ?? defaults)
    return true
  }
  return <ThemeContext.Provider value={{ preferences, systemDark, apply }}>
    <div data-app-theme={preferences.theme} className="min-h-dvh bg-canvas text-base text-ink" style={{ ...visualStyle(preferences, systemDark), ...appBackground(preferences) }}>{children}</div>
  </ThemeContext.Provider>
}

export function useTheme() {
  const state = useContext(ThemeContext)
  if (!state) throw Error('ThemeProvider is required')
  return state
}
