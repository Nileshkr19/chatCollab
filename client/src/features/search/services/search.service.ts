import { apiClient } from "@/services/api/client";
import type { SearchService } from "@/services/contracts";
import type { ApiResponse } from "@/types/api";
import type { GlobalSearchResponse, GlobalSearchType } from "@/types/domain";

export interface ExtendedSearchParams {
  q: string;
  type?: GlobalSearchType;
  limit?: number;
  offset?: number;
  channelId?: string;
  senderId?: string;
  from?: string;
  to?: string;
}

export const searchService: SearchService = {
  async searchWorkspace(
    workspaceId: string,
    params: ExtendedSearchParams,
    signal?: AbortSignal,
  ): Promise<GlobalSearchResponse> {
    const res = await apiClient.get<ApiResponse<GlobalSearchResponse>>(
      `/workspaces/${workspaceId}/search`,
      {
        params,
        signal,
      },
    );
    return res.data.data;
  },
};
