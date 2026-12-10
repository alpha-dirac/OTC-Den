import { useSyncExternalStore } from 'react'
import { orderSchema, type Order } from './orderSchema'

const KEY = 'otcden-orders-v1'
const MAX = 50
let cache: Order[] | null = null
const listeners = new Set<() => void>()

function read(): Order[] {
  if (cache) return cache
  try {
    const raw = localStorage.getItem(KEY)
    const parsed = raw ? orderSchema.array().safeParse(JSON.parse(raw)) : undefined
    cache = parsed?.success ? parsed.data : []
  } catch {
    cache = [] // storage blocked (some in-app browsers) or corrupt
  }
  return cache
}

function write(list: Order[]) {
  cache = list.slice(0, MAX)
  try {
    localStorage.setItem(KEY, JSON.stringify(cache))
  } catch {
    /* keep in memory only */
  }
  listeners.forEach((l) => l())
}

export const orderStore = {
  getAll: read,
  get: (ref: string) => read().find((o) => o.ref === ref),
  upsert(o: Order) {
    write([o, ...read().filter((x) => x.ref !== o.ref)])
  },
  remove(ref: string) {
    write(read().filter((o) => o.ref !== ref))
  },
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
}

export function useStoredOrders(): Order[] {
  return useSyncExternalStore(orderStore.subscribe, orderStore.getAll)
}
