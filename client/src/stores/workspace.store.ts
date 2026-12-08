import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEMO_STORAGE_PREFIX } from "@/constants/app";

interface WorkspaceUiState {
  activeWorkspaceId: string | null;
  activeChannelIdByWorkspace: Record<string, string>;
  setActiveWorkspaceId: (workspaceId: string | null) => void;
  setActiveChannelId: (workspaceId: string, channelId: string) => void;
  resetWorkspaceUi: () => void;
}

export const useWorkspaceStore = create<WorkspaceUiState>()(
  persist(
    (set) => ({
      activeWorkspaceId: null,
      activeChannelIdByWorkspace: {},
      setActiveWorkspaceId: (workspaceId) =>
        set({ activeWorkspaceId: workspaceId }),
      setActiveChannelId: (workspaceId, channelId) =>
        set((state) => ({
          activeChannelIdByWorkspace: {
            ...state.activeChannelIdByWorkspace,
            [workspaceId]: channelId,
          },
        })),
      resetWorkspaceUi: () =>
        set({ activeWorkspaceId: null, activeChannelIdByWorkspace: {} }),
    }),
    {
      name: `${DEMO_STORAGE_PREFIX}workspace_ui`,
    },
  ),
);
