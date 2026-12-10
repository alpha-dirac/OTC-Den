import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import './index.css'
import { parseEnv } from './lib/env'
import { applyTheme, initialTheme } from './lib/theme'

applyTheme(initialTheme())
const root = createRoot(document.getElementById('root')!)

;(async () => {
  try {
    parseEnv(import.meta.env as Record<string, unknown>) // fail fast on misconfiguration
    const { default: App } = await import('./App')
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
  } catch (e) {
    root.render(
      <div className="mx-auto max-w-xl p-8">
        <h1 className="text-xl font-semibold">Configuration error</h1>
        <pre className="mt-4 whitespace-pre-wrap rounded-sm bg-base-300 p-4 text-sm">{(e as Error).message}</pre>
        <p className="mt-3 text-sm opacity-70">Copy .env.example to .env.local and fill in the required values.</p>
      </div>,
    )
  }
})()
