import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { env } from '../config'
import { applyTheme, initialTheme, type Theme } from '../lib/theme'
import { Logo } from './Logo'

const link = ({ isActive }: { isActive: boolean }) =>
  `px-3 py-2 text-sm font-medium rounded-sm ${isActive ? 'text-primary' : 'text-base-content/70 hover:text-base-content'}`

export function Navbar() {
  const [theme, setTheme] = useState<Theme>(() => initialTheme())
  const toggle = () => {
    const next: Theme = theme === 'otcden' ? 'otcden-light' : 'otcden'
    setTheme(next)
    applyTheme(next)
  }
  return (
    <header className="border-b border-base-content/10 bg-base-100/80 backdrop-blur pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3">
        <NavLink to="/" className="mr-2" aria-label="OTC-Den home"><Logo /></NavLink>
        <nav className="flex items-center" aria-label="Main">
          <NavLink to="/" end className={link}>Buy</NavLink>
          <NavLink to="/orders" className={link}>Orders</NavLink>
          <NavLink to="/terms" className={link}>Terms</NavLink>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <button className="btn btn-ghost btn-sm btn-square" onClick={toggle} aria-label={`Switch to ${theme === 'otcden' ? 'light' : 'dark'} theme`}>
            <span aria-hidden>{theme === 'otcden' ? '☀' : '☾'}</span>
          </button>
          {env.supportUrl && (
            <a className="btn btn-primary btn-sm" href={env.supportUrl} target="_blank" rel="noopener noreferrer">Support</a>
          )}
        </div>
      </div>
    </header>
  )
}
