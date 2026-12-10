// Generates security headers for Vercel (vercel.json) and Cloudflare Pages (public/_headers).
// Runs automatically before `npm run build` (prebuild). Reads .env / .env.local / process.env.
//   CSP_MODE=enforce (default) | report-only (use while trialling a change)
//   CSP_REPORT_URI=https://...  optional
// The app has no wallet SDKs and no third-party scripts, so the policy is tight. The only outbound
// calls are the public price APIs (and your order endpoint if it is on another origin).
import { readFileSync, writeFileSync, existsSync } from 'node:fs'

function loadEnv() {
  const out = {}
  for (const f of ['.env', '.env.local', '.env.production']) {
    if (!existsSync(f)) continue
    for (const line of readFileSync(f, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
      if (m && !line.trim().startsWith('#')) out[m[1]] = m[2].replace(/^["']|["']$/g, '')
    }
  }
  return { ...out, ...process.env }
}

const env = loadEnv()
const mode = env.CSP_MODE === 'report-only' ? 'report-only' : 'enforce'

// Keep in sync with SOURCES in src/lib/priceSources.ts
const priceOrigins = ['https://data-api.binance.vision', 'https://api.coinbase.com', 'https://api.coingecko.com']
const endpoint = env.VITE_ORDER_ENDPOINT || '/api/orders'
const orderOrigin = /^https?:\/\//.test(endpoint) ? [new URL(endpoint).origin] : []

const csp = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'", // React style attributes
  "img-src 'self' data:", // QR code is a data: URL
  "font-src 'self'",
  `connect-src ${["'self'", ...priceOrigins, ...orderOrigin].join(' ')}`,
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  ...(env.CSP_REPORT_URI ? [`report-uri ${env.CSP_REPORT_URI}`] : []),
].join('; ')

const headers = {
  [mode === 'enforce' ? 'Content-Security-Policy' : 'Content-Security-Policy-Report-Only']: csp,
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
}

const vercel = {
  rewrites: [{ source: '/((?!api/|assets/|favicon.svg|logo-symbol.svg|icon-512.png|apple-touch-icon.png).*)', destination: '/index.html' }],
  headers: [
    { source: '/(.*)', headers: Object.entries(headers).map(([key, value]) => ({ key, value })) },
    { source: '/assets/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
  ],
}
writeFileSync('vercel.json', JSON.stringify(vercel, null, 2) + '\n')

// Cloudflare Pages: SPA fallback is automatic when there is no 404.html; /api/* is served by functions/.
const cf = ['/*', ...Object.entries(headers).map(([k, v]) => `  ${k}: ${v}`), '', '/assets/*', '  Cache-Control: public, max-age=31536000, immutable', ''].join('\n')
writeFileSync('public/_headers', cf)

console.log(`[gen-headers] CSP mode: ${mode}; connect-src: ${["'self'", ...priceOrigins, ...orderOrigin].join(' ')}`)
