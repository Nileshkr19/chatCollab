import { create } from "zustand";
import type { User } from "@/types/domain";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated" | "expired";

interface AuthState {
  status: AuthStatus;
  user: User | null;
  accessToken: string | null;
  setSession: (user: User, accessToken: string) => void;
  setAccessToken: (accessToken: string) => void;
  setUser: (user: User | null) => void;
  markExpired: () => void;
  clearSession: () => void;
  setLoading: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  status: "unauthenticated",
  user: null,
  accessToken: null,
  setSession: (user, accessToken) =>
    set({ status: "authenticated", user, accessToken }),
  setAccessToken: (accessToken) => set({ accessToken }),
  setUser: (user) =>
    set((state) => ({
      user,
      status: user ? state.status : "unauthenticated",
    })),
  markExpired: () => set({ status: "expired", user: null, accessToken: null }),
  clearSession: () =>
    set({ status: "unauthenticated", user: null, accessToken: null }),
  setLoading: () => set({ status: "loading" }),
}));
