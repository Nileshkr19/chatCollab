import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound, Trash2, Upload, User as UserIcon } from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router";
import { StatusState } from "@/components/common/StatusState";
import { UserAvatar } from "@/components/layout/UserAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  AVATAR_ACCEPT_ATTRIBUTE,
  validateAvatarCandidate,
} from "@/constants/attachments";
import {
  useChangePasswordMutation,
  useMyProfileQuery,
  useRemoveAvatarMutation,
  useUpdateMyProfileMutation,
  useUploadAvatarMutation,
} from "@/features/settings/hooks/useProfileSettings";
import {
  changePasswordFormSchema,
  profileFormSchema,
  type ChangePasswordFormValues,
  type ProfileFormValues,
} from "@/features/settings/schemas/settings.schemas";
import { normalizeApiError } from "@/services/api/errors";
import type { User } from "@/types/domain";

export function ProfileSettingsPage() {
  const profileQuery = useMyProfileQuery();
  const uploadAvatarMutation = useUploadAvatarMutation();
  const removeAvatarMutation = useRemoveAvatarMutation();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const handleAvatarFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const validation = validateAvatarCandidate(file);
    if (!validation.valid) {
      setAvatarError(validation.reason ?? "Invalid avatar file.");
      return;
    }

    setAvatarError(null);
    await uploadAvatarMutation.mutateAsync(file).catch(() => undefined);
  };

  if (profileQuery.isLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 p-6">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-44 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
    );
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <StatusState
          variant="error"
          title="Couldn't load your profile"
          description={
            profileQuery.error
              ? normalizeApiError(profileQuery.error).message
              : "Profile details are unavailable."
          }
          action={
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => void profileQuery.refetch()}
            >
              Retry
            </Button>
          }
        />
      </div>
    );
  }

  const profile = profileQuery.data;

  return (
    <div className="h-full overflow-y-auto px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-5">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-semibold text-[var(--text-primary)]">
              <UserIcon className="h-5 w-5 text-indigo-400" aria-hidden="true" />
              User Profile
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Manage your identity, custom status, avatar, and password.
            </p>
          </div>
          <Button asChild size="sm" variant="secondary">
            <Link to="/app/settings/preferences">Preferences</Link>
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Avatar</CardTitle>
            <CardDescription>
              Upload a JPG, JPEG, PNG, or WebP image up to 5 MB.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center gap-4">
              <UserAvatar
                firstName={profile.firstName}
                lastName={profile.lastName}
                username={profile.username}
                avatarUrl={profile.avatar_url}
                size="lg"
              />
              <div className="space-y-1">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  {profile.firstName} {profile.lastName}
                </p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                  <span>@{profile.username}</span>
                  <Badge variant="secondary">{profile.email}</Badge>
                </div>
              </div>
              <div className="ml-auto flex flex-wrap gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={AVATAR_ACCEPT_ATTRIBUTE}
                  aria-label="Upload avatar image"
                  onChange={(e) => void handleAvatarFileChange(e)}
                  className="hidden"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={uploadAvatarMutation.isPending}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  {uploadAvatarMutation.isPending
                    ? "Uploading…"
                    : "Upload avatar"}
                </Button>
                {profile.avatar_url ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={removeAvatarMutation.isPending}
                    onClick={() => removeAvatarMutation.mutate()}
                    className="text-rose-300 hover:text-rose-200"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </Button>
                ) : null}
              </div>
            </div>
            {avatarError ? (
              <p role="alert" className="text-xs text-rose-400">
                {avatarError}
              </p>
            ) : null}
          </CardContent>
        </Card>

        <ProfileDetailsCard
          key={`${profile.id}-${profile.updated_at ?? ""}`}
          profile={profile}
        />

        <ChangePasswordCard />
      </div>
    </div>
  );
}

function ProfileDetailsCard({ profile }: { profile: User }) {
  const updateProfileMutation = useUpdateMyProfileMutation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      firstName: profile.firstName,
      lastName: profile.lastName,
      username: profile.username,
      title: profile.title ?? "",
      bio: profile.bio ?? "",
      customStatus: profile.customStatus ?? "",
      statusEmoji: profile.statusEmoji ?? "",
    },
  });

  const onSubmit = async (values: ProfileFormValues) => {
    await updateProfileMutation.mutateAsync({
      firstName: values.firstName,
      lastName: values.lastName,
      username: values.username,
      title: values.title?.trim() || null,
      bio: values.bio?.trim() || null,
      customStatus: values.customStatus?.trim() || null,
      statusEmoji: values.statusEmoji?.trim() || null,
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile Details</CardTitle>
        <CardDescription>
          This information is visible to teammates across your workspaces.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="profile-firstName"
                className="text-xs font-medium text-[var(--text-secondary)]"
              >
                First name
              </label>
              <Input id="profile-firstName" {...register("firstName")} />
              {errors.firstName ? (
                <p className="text-xs text-rose-400">
                  {errors.firstName.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-lastName"
                className="text-xs font-medium text-[var(--text-secondary)]"
              >
                Last name
              </label>
              <Input id="profile-lastName" {...register("lastName")} />
              {errors.lastName ? (
                <p className="text-xs text-rose-400">
                  {errors.lastName.message}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="profile-username"
                className="text-xs font-medium text-[var(--text-secondary)]"
              >
                Username
              </label>
              <Input id="profile-username" {...register("username")} />
              {errors.username ? (
                <p className="text-xs text-rose-400">
                  {errors.username.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-title"
                className="text-xs font-medium text-[var(--text-secondary)]"
              >
                Role / Title
              </label>
              <Input
                id="profile-title"
                placeholder="e.g., Engineering Lead"
                {...register("title")}
              />
              {errors.title ? (
                <p className="text-xs text-rose-400">{errors.title.message}</p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div className="space-y-1.5">
              <label
                htmlFor="profile-statusEmoji"
                className="text-xs font-medium text-[var(--text-secondary)]"
              >
                Status emoji
              </label>
              <Input
                id="profile-statusEmoji"
                placeholder="🚀"
                {...register("statusEmoji")}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-3">
              <label
                htmlFor="profile-customStatus"
                className="text-xs font-medium text-[var(--text-secondary)]"
              >
                Custom status
              </label>
              <Input
                id="profile-customStatus"
                placeholder="What are you working on?"
                {...register("customStatus")}
              />
              {errors.customStatus ? (
                <p className="text-xs text-rose-400">
                  {errors.customStatus.message}
                </p>
              ) : null}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-bio"
              className="text-xs font-medium text-[var(--text-secondary)]"
            >
              Bio
            </label>
            <Textarea
              id="profile-bio"
              rows={3}
              placeholder="Tell your team a bit about yourself…"
              {...register("bio")}
            />
            {errors.bio ? (
              <p className="text-xs text-rose-400">{errors.bio.message}</p>
            ) : null}
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={updateProfileMutation.isPending}>
              {updateProfileMutation.isPending ? "Saving…" : "Save profile"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function ChangePasswordCard() {
  const changePasswordMutation = useChangePasswordMutation();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (values: ChangePasswordFormValues) => {
    await changePasswordMutation.mutateAsync({
      currentPassword: values.currentPassword,
      newPassword: values.newPassword,
    });
    reset();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-amber-400" aria-hidden="true" />
          Change Password
        </CardTitle>
        <CardDescription>
          Requires at least 8 characters with uppercase, lowercase, and a number.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="pw-current"
              className="text-xs font-medium text-[var(--text-secondary)]"
            >
              Current password
            </label>
            <Input
              id="pw-current"
              type="password"
              autoComplete="current-password"
              {...register("currentPassword")}
            />
            {errors.currentPassword ? (
              <p className="text-xs text-rose-400">
                {errors.currentPassword.message}
              </p>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="pw-new"
                className="text-xs font-medium text-[var(--text-secondary)]"
              >
                New password
              </label>
              <Input
                id="pw-new"
                type="password"
                autoComplete="new-password"
                {...register("newPassword")}
              />
              {errors.newPassword ? (
                <p className="text-xs text-rose-400">
                  {errors.newPassword.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pw-confirm"
                className="text-xs font-medium text-[var(--text-secondary)]"
              >
                Confirm new password
              </label>
              <Input
                id="pw-confirm"
                type="password"
                autoComplete="new-password"
                {...register("confirmPassword")}
              />
              {errors.confirmPassword ? (
                <p className="text-xs text-rose-400">
                  {errors.confirmPassword.message}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="secondary"
              disabled={changePasswordMutation.isPending}
            >
              {changePasswordMutation.isPending
                ? "Updating…"
                : "Update password"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
