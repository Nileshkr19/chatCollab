import { QueryClient } from "@tanstack/react-query";
import { normalizeApiError } from "@/services/api/errors";

export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          const normalized = normalizeApiError(error);
          if (normalized.isUnauthorized || normalized.isForbidden || normalized.status === 404) {
            return false;
          }
          return failureCount < 2;
        },
      },
      mutations: {
        retry: false,
      },
    },
  });
}
