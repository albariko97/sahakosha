import { defaultShouldDehydrateQuery, QueryClient } from '@tanstack/react-query'
import superjson from 'superjson'

function isNonRetryableError(error: unknown) {
  const code = (error as { data?: { code?: string } } | null)?.data?.code
  return code === 'UNAUTHORIZED' || code === 'TOO_MANY_REQUESTS'
}

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30 * 1000,
        // A locked group (or a rate limit) will not change by retrying, and the
        // password prompt should appear at once.
        retry: (failureCount, error) =>
          !isNonRetryableError(error) && failureCount < 3,
      },
      dehydrate: {
        serializeData: superjson.serialize,
        shouldDehydrateQuery: (query) =>
          defaultShouldDehydrateQuery(query) ||
          query.state.status === 'pending',
      },
      hydrate: {
        deserializeData: superjson.deserialize,
      },
    },
  })
}
