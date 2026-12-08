import { apiClient } from "@/services/api/client";
import type { ProfileService } from "@/services/contracts";
import type { ApiResponse } from "@/types/api";
import type { PublicUser, User, UserPreference } from "@/types/domain";

class HttpProfileService implements ProfileService {
  async getMyProfile(): Promise<User> {
    const res = await apiClient.get<ApiResponse<User>>("/users/me");
    return res.data.data;
  }

  async getPublicProfile(userId: string): Promise<PublicUser> {
    const res = await apiClient.get<ApiResponse<PublicUser>>(`/users/${userId}`);
    return res.data.data;
  }

  async updateMyProfile(
    input: Partial<{
      firstName: string;
      lastName: string;
      username: string;
      bio: string | null;
      title: string | null;
      customStatus: string | null;
      statusEmoji: string | null;
    }>,
  ): Promise<User> {
    const res = await apiClient.patch<ApiResponse<User>>("/users/me", input);
    return res.data.data;
  }

  async uploadAvatar(file: File): Promise<User> {
    const formData = new FormData();
    formData.append("file", file);
    const res = await apiClient.post<ApiResponse<User>>(
      "/users/me/avatar",
      formData,
      { headers: { "Content-Type": "multipart/form-data" } },
    );
    return res.data.data;
  }

  async removeAvatar(): Promise<User> {
    const res = await apiClient.delete<ApiResponse<User>>("/users/me/avatar");
    return res.data.data;
  }

  async changePassword(input: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{ message: string }> {
    const res = await apiClient.patch<ApiResponse<null>>(
      "/users/me/password",
      input,
    );
    return { message: res.data.message };
  }

  async getPreferences(): Promise<UserPreference> {
    const res = await apiClient.get<ApiResponse<UserPreference>>(
      "/users/me/preferences",
    );
    return res.data.data;
  }

  async updatePreferences(
    input: Partial<UserPreference>,
  ): Promise<UserPreference> {
    const res = await apiClient.patch<ApiResponse<UserPreference>>(
      "/users/me/preferences",
      input,
    );
    return res.data.data;
  }
}

export const profileService = new HttpProfileService();
