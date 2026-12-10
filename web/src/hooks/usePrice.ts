import { useQuery } from '@tanstack/react-query'
import { fetchPrice } from '../lib/priceSources'

export const PRICE_REFRESH_MS = 30_000

export function usePrice() {
  return useQuery({
    queryKey: ['bnb-price'],
    queryFn: () => fetchPrice(),
    refetchInterval: PRICE_REFRESH_MS,
    staleTime: 10_000,
    retry: 1,
  })
}
