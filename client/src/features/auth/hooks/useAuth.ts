import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { authService } from "@/features/auth/services/auth.service";
import type { LoginInput, RegisterInput } from "@/services/contracts";
import { apiClient } from "@/services/api/client";
import { normalizeApiError } from "@/services/api/errors";
import { setupApiInterceptors } from "@/services/api/interceptors";
import { useAuthStore } from "@/stores/auth.store";
import { useWorkspaceStore } from "@/stores/workspace.store";

let bridgeInitialized = false;

export function initAuthApiBridge(): void {
  if (bridgeInitialized) return;
  bridgeInitialized = true;

  setupApiInterceptors(apiClient, {
    getAccessToken: () => useAuthStore.getState().accessToken,
    refreshAccessToken: async () => {
      try {
        const { accessToken } = await authService.refreshSession();
        useAuthStore.getState().setAccessToken(accessToken);
        return accessToken;
      } catch {
        return null;
      }
    },
    onSessionExpired: () => {
      useAuthStore.getState().markExpired();
    },
  });
}

export async function bootstrapAuthSession(): Promise<void> {
  initAuthApiBridge();
  const store = useAuthStore.getState();
  store.setLoading();

  try {
    const { accessToken } = await authService.refreshSession();
    useAuthStore.getState().setAccessToken(accessToken);
    const user = await authService.getMe();
    useAuthStore.getState().setSession(user, accessToken);
  } catch {
    useAuthStore.getState().clearSession();
  }
}

export function useLoginMutation() {
  const setSession = useAuthStore((s) => s.setSession);

  return useMutation({
    mutationFn: (input: LoginInput) => authService.login(input),
    onSuccess: ({ user, accessToken }) => {
      setSession(user, accessToken);
      toast.success(`Welcome back, ${user.firstName}!`);
    },
    onError: (err) => {
      toast.error(normalizeApiError(err).message);
    },
  });
}

export function useRegisterMutation() {
  return useMutation({
    mutationFn: (input: RegisterInput) => authService.register(input),
    onError: (err) => {
      toast.error(normalizeApiError(err).message);
    },
  });
}

export function useVerifyEmailMutation() {
  const setSession = useAuthStore((s) => s.setSession);

  return useMutation({
    mutationFn: (input: { token: string; email: string }) =>
      authService.verifyEmail(input),
    onSuccess: ({ user, accessToken }) => {
      setSession(user, accessToken);
      toast.success("Email verified! Welcome to ChatCollab.");
    },
    onError: (err) => {
      toast.error(normalizeApiError(err).message);
    },
  });
}

export function useForgotPasswordMutation() {
  return useMutation({
    mutationFn: (email: string) => authService.forgotPassword(email),
    onError: (err) => {
      toast.error(normalizeApiError(err).message);
    },
  });
}

export function useResendForgotPasswordMutation() {
  return useMutation({
    mutationFn: (email: string) => authService.resendForgotPasswordEmail(email),
    onSuccess: () => {
      toast.success("Password reset email resent.");
    },
    onError: (err) => {
      toast.error(normalizeApiError(err).message);
    },
  });
}

export function useResetPasswordMutation() {
  return useMutation({
    mutationFn: (input: { token: string; email: string; password: string }) =>
      authService.resetPassword(input),
    onSuccess: () => {
      toast.success("Password reset complete. Please log in.");
    },
    onError: (err) => {
      toast.error(normalizeApiError(err).message);
    },
  });
}

export function useLogoutMutation() {
  const queryClient = useQueryClient();
  const clearSession = useAuthStore((s) => s.clearSession);
  const resetWorkspaceUi = useWorkspaceStore((s) => s.resetWorkspaceUi);

  return useMutation({
    mutationFn: async (allDevices?: boolean) => {
      if (allDevices) {
        await authService.logoutAll();
      } else {
        await authService.logout();
      }
    },
    onSettled: () => {
      clearSession();
      resetWorkspaceUi();
      queryClient.clear();
    },
    onSuccess: () => {
      toast.success("Signed out.");
    },
  });
}
