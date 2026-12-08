import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEMO_STORAGE_PREFIX } from "@/constants/app";
import type { MessageDensity } from "@/types/domain";

export type RightPanelTab = "details" | "members" | "pinned" | "thread" | null;

interface UiState {
  leftSidebarOpen: boolean;
  rightPanelOpen: boolean;
  rightPanelTab: RightPanelTab;
  activeThreadMessageId: string | null;
  mobileNavOpen: boolean;
  globalSearchOpen: boolean;
  messageDensity: MessageDensity;
  toggleLeftSidebar: () => void;
  setLeftSidebarOpen: (open: boolean) => void;
  toggleRightPanel: (tab?: Exclude<RightPanelTab, null>) => void;
  setRightPanelOpen: (open: boolean) => void;
  setRightPanelTab: (tab: RightPanelTab) => void;
  openThreadPanel: (messageId: string) => void;
  setMobileNavOpen: (open: boolean) => void;
  setGlobalSearchOpen: (open: boolean) => void;
  setMessageDensity: (density: MessageDensity) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      leftSidebarOpen: true,
      rightPanelOpen: false,
      rightPanelTab: "details",
      activeThreadMessageId: null,
      mobileNavOpen: false,
      globalSearchOpen: false,
      messageDensity: "COMFORTABLE",
      toggleLeftSidebar: () =>
        set((state) => ({ leftSidebarOpen: !state.leftSidebarOpen })),
      setLeftSidebarOpen: (open) => set({ leftSidebarOpen: open }),
      toggleRightPanel: (tab) =>
        set((state) => {
          if (tab && state.rightPanelOpen && state.rightPanelTab === tab) {
            return { rightPanelOpen: false };
          }
          return {
            rightPanelOpen: true,
            rightPanelTab: tab ?? state.rightPanelTab ?? "details",
          };
        }),
      setRightPanelOpen: (open) => set({ rightPanelOpen: open }),
      setRightPanelTab: (tab) =>
        set({ rightPanelTab: tab, rightPanelOpen: tab !== null }),
      openThreadPanel: (messageId) =>
        set({
          rightPanelOpen: true,
          rightPanelTab: "thread",
          activeThreadMessageId: messageId,
        }),
      setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
      setGlobalSearchOpen: (open) => set({ globalSearchOpen: open }),
      setMessageDensity: (density) => set({ messageDensity: density }),
    }),
    {
      name: `${DEMO_STORAGE_PREFIX}ui_prefs`,
      partialize: (state) => ({
        leftSidebarOpen: state.leftSidebarOpen,
        messageDensity: state.messageDensity,
      }),
    },
  ),
);
