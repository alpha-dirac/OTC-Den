/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/** Dev only: serves /api/orders locally in dry-run mode (logs to the terminal, sends nothing). */
function devOrdersApi(env: Record<string, string>): Plugin {
  return {
    name: 'dev-orders-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/orders', async (req, res) => {
        const chunks: Buffer[] = []
        for await (const c of req) chunks.push(c as Buffer)
        const headers = new Headers()
        for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
        const request = new Request(`http://localhost${req.url}`, {
          method: req.method,
          headers,
          body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks),
        })
        const { handleOrder } = await server.ssrLoadModule('/server/orderHandler.ts')
        const out: Response = await handleOrder(request, { ORDER_DRY_RUN: '1', ...env, ALLOWED_ORIGIN: undefined })
        res.statusCode = out.status
        out.headers.forEach((v, k) => res.setHeader(k, v))
        res.end(await out.text())
      })
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), devOrdersApi(loadEnv(mode, process.cwd(), ''))],
  build: { sourcemap: false, target: 'es2022' },
  test: { environment: 'node', include: ['src/**/*.test.ts', 'server/**/*.test.ts'] },
}))
