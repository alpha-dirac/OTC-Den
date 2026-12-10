// Vercel adapter (Fetch-style handler). Secrets come from the project's Environment Variables.
import { handleOrder } from '../server/orderHandler'

export async function POST(request: Request) {
  return handleOrder(request, process.env)
}
export async function GET(request: Request) {
  return handleOrder(request, process.env) // returns 405
}
