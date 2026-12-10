// Cloudflare Pages Functions adapter. Secrets come from the Pages project's environment variables.
import { handleOrder } from '../../server/orderHandler'

export const onRequest = (ctx: { request: Request; env: Record<string, string | undefined> }) =>
  handleOrder(ctx.request, ctx.env)
