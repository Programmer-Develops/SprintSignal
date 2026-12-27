import { createContext, useContext, useEffect, useState } from 'react'
import { useWorkspace } from '../hooks/useWorkspace'

const THEME_KEY = 'sprintsignal_theme'
const WorkspaceContext = createContext(null)

export function WorkspaceProvider({ children }) {
  const workspace = useWorkspace()
  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_KEY) || 'light')

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem(THEME_KEY, theme)
  }, [theme])

  function toggleTheme() {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
  }

  return (
    <WorkspaceContext.Provider value={{ ...workspace, theme, setTheme, toggleTheme }}>
      {children}
    </WorkspaceContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useWorkspaceContext() {
  const ctx = useContext(WorkspaceContext)
  if (!ctx) throw new Error('useWorkspaceContext must be used inside WorkspaceProvider')
  return ctx
}
