import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { notificationService } from "@/features/notifications/services/notification.service";
import { profileService } from "@/features/settings/services/profile.service";
import { shellQueryKeys } from "@/features/shell/hooks/useShellData";
import { applyThemePreference } from "@/lib/theme";
import { normalizeApiError } from "@/services/api/errors";
import { useAuthStore } from "@/stores/auth.store";
import { useUiStore } from "@/stores/ui.store";
import type { NotificationPreference, UserPreference } from "@/types/domain";

export const settingsQueryKeys = {
  myProfile: ["users", "me"] as const,
  userPreferences: ["users", "me", "preferences"] as const,
  notificationPreferences: ["notifications", "preferences"] as const,
};

export function useMyProfileQuery() {
  return useQuery({
    queryKey: settingsQueryKeys.myProfile,
    queryFn: () => profileService.getMyProfile(),
  });
}

export function useUpdateMyProfileMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: Parameters<typeof profileService.updateMyProfile>[0]) =>
      profileService.updateMyProfile(input),
    onSuccess: (updatedUser) => {
      queryClient.setQueryData(settingsQueryKeys.myProfile, updatedUser);
      const token = useAuthStore.getState().accessToken;
      if (token) {
        useAuthStore.getState().setSession(updatedUser, token);
      }
      void queryClient.invalidateQueries({ queryKey: ["workspace"] });
      toast.success("Profile updated.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useUploadAvatarMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (file: File) => profileService.uploadAvatar(file),
    onSuccess: (updatedUser) => {
      queryClient.setQueryData(settingsQueryKeys.myProfile, updatedUser);
      const token = useAuthStore.getState().accessToken;
      if (token) {
        useAuthStore.getState().setSession(updatedUser, token);
      }
      toast.success("Avatar updated.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useRemoveAvatarMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => profileService.removeAvatar(),
    onSuccess: (updatedUser) => {
      queryClient.setQueryData(settingsQueryKeys.myProfile, updatedUser);
      const token = useAuthStore.getState().accessToken;
      if (token) {
        useAuthStore.getState().setSession(updatedUser, token);
      }
      toast.success("Avatar removed.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useChangePasswordMutation() {
  return useMutation({
    mutationFn: (input: { currentPassword: string; newPassword: string }) =>
      profileService.changePassword(input),
    onSuccess: (res) => {
      toast.success(res.message || "Password updated.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useUserPreferencesQuery() {
  return useQuery({
    queryKey: settingsQueryKeys.userPreferences,
    queryFn: async () => {
      const prefs = await profileService.getPreferences();
      applyThemePreference(prefs.theme);
      useUiStore.getState().setMessageDensity(prefs.messageDensity);
      return prefs;
    },
  });
}

export function useUpdateUserPreferencesMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: Partial<UserPreference>) =>
      profileService.updatePreferences(input),
    onSuccess: (updated) => {
      queryClient.setQueryData(settingsQueryKeys.userPreferences, updated);
      applyThemePreference(updated.theme);
      useUiStore.getState().setMessageDensity(updated.messageDensity);
      if (typeof updated.sidebarCollapsed === "boolean") {
        useUiStore.getState().setLeftSidebarOpen(!updated.sidebarCollapsed);
      }
      void queryClient.invalidateQueries({ queryKey: shellQueryKeys.workspaces });
      toast.success("Preferences saved.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useNotificationPreferencesQuery() {
  return useQuery({
    queryKey: settingsQueryKeys.notificationPreferences,
    queryFn: () => notificationService.getNotificationPreferences(),
  });
}

export function useUpdateNotificationPreferencesMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: Partial<NotificationPreference>) =>
      notificationService.updateNotificationPreferences(input),
    onSuccess: (updated) => {
      queryClient.setQueryData(
        settingsQueryKeys.notificationPreferences,
        updated,
      );
      toast.success("Notification preferences saved.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}
