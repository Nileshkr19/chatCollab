import { useQuery } from "@tanstack/react-query";
import {
  searchService,
  type ExtendedSearchParams,
} from "@/features/search/services/search.service";

export const searchQueryKeys = {
  workspace: (workspaceId: string, params: ExtendedSearchParams) =>
    ["workspace", workspaceId, "search", params] as const,
};

export function useWorkspaceSearchQuery(
  workspaceId: string | undefined,
  params: ExtendedSearchParams,
) {
  const trimmedQuery = params.q.trim();

  return useQuery({
    queryKey: searchQueryKeys.workspace(workspaceId ?? "", {
      ...params,
      q: trimmedQuery,
    }),
    queryFn: ({ signal }) =>
      searchService.searchWorkspace(
        workspaceId!,
        { ...params, q: trimmedQuery },
        signal,
      ),
    enabled: Boolean(workspaceId && trimmedQuery.length >= 2),
  });
}
