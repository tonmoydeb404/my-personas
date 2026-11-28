import { QueryClient } from '@tanstack/react-query'

/**
 * Creates the TanStack Query client. Called once per router instance
 * (see `src/router.tsx`) so server renders never share cache between requests.
 *
 * `refetchOnWindowFocus` is off because Appwrite Realtime keeps data fresh;
 * a refetch on every focus would only duplicate that traffic.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: 1 },
    },
  })
}
