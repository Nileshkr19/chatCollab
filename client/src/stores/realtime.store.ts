import { create } from "zustand";
import type { PresenceStatus } from "@/types/domain";

interface RealtimeState {
  connected: boolean;
  presenceByUserId: Record<string, PresenceStatus>;
  typingUsersByChannel: Record<string, string[]>;
  setConnected: (connected: boolean) => void;
  setUserPresence: (userId: string, status: PresenceStatus) => void;
  setPresenceBulk: (entries: Record<string, PresenceStatus>) => void;
  addTypingUser: (channelId: string, userId: string) => void;
  removeTypingUser: (channelId: string, userId: string) => void;
  clearChannelTyping: (channelId: string) => void;
  resetRealtime: () => void;
}

export const useRealtimeStore = create<RealtimeState>((set) => ({
  connected: false,
  presenceByUserId: {},
  typingUsersByChannel: {},
  setConnected: (connected) => set({ connected }),
  setUserPresence: (userId, status) =>
    set((state) => ({
      presenceByUserId: { ...state.presenceByUserId, [userId]: status },
    })),
  setPresenceBulk: (entries) =>
    set((state) => ({
      presenceByUserId: { ...state.presenceByUserId, ...entries },
    })),
  addTypingUser: (channelId, userId) =>
    set((state) => {
      const current = state.typingUsersByChannel[channelId] ?? [];
      if (current.includes(userId)) return state;
      return {
        typingUsersByChannel: {
          ...state.typingUsersByChannel,
          [channelId]: [...current, userId],
        },
      };
    }),
  removeTypingUser: (channelId, userId) =>
    set((state) => {
      const current = state.typingUsersByChannel[channelId];
      if (!current) return state;
      const next = current.filter((id) => id !== userId);
      return {
        typingUsersByChannel: {
          ...state.typingUsersByChannel,
          [channelId]: next,
        },
      };
    }),
  clearChannelTyping: (channelId) =>
    set((state) => {
      if (!state.typingUsersByChannel[channelId]?.length) return state;
      const next = { ...state.typingUsersByChannel };
      delete next[channelId];
      return { typingUsersByChannel: next };
    }),
  resetRealtime: () =>
    set({ connected: false, presenceByUserId: {}, typingUsersByChannel: {} }),
}));
