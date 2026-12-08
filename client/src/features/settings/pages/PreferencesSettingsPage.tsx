import { Bell, Monitor, SlidersHorizontal } from "lucide-react";
import { Link } from "react-router";
import { StatusState } from "@/components/common/StatusState";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useNotificationPreferencesQuery,
  useUpdateNotificationPreferencesMutation,
  useUpdateUserPreferencesMutation,
  useUserPreferencesQuery,
} from "@/features/settings/hooks/useProfileSettings";
import { normalizeApiError } from "@/services/api/errors";
import type {
  MessageDensity,
  NotificationPreference,
  ThemePreference,
} from "@/types/domain";

const NOTIFICATION_TOGGLES: Array<{
  key: keyof Pick<
    NotificationPreference,
    | "inAppEnabled"
    | "emailTaskAssigned"
    | "emailTaskUpdated"
    | "emailMessageMention"
    | "emailChannelInvite"
    | "emailDirectMessage"
    | "emailWorkspaceInvite"
    | "pushTaskAssigned"
    | "pushMessageMention"
    | "pushDirectMessage"
    | "pushMessageReply"
    | "pushChannelInvite"
    | "quietHoursEnabled"
  >;
  label: string;
  description: string;
}> = [
  {
    key: "inAppEnabled",
    label: "In-app notification alerts",
    description: "Show real-time unread counters and toasts inside ChatCollab.",
  },
  {
    key: "emailMessageMention",
    label: "Email on @mentions",
    description: "Send email alerts when someone mentions you in a channel.",
  },
  {
    key: "emailDirectMessage",
    label: "Email on direct messages",
    description: "Send email alerts for unread 1-to-1 direct messages.",
  },
  {
    key: "emailTaskAssigned",
    label: "Email when assigned a task",
    description: "Receive emails when a channel task is assigned to you.",
  },
  {
    key: "emailTaskUpdated",
    label: "Email on task updates",
    description: "Receive emails when tracked tasks change status or deadline.",
  },
  {
    key: "emailChannelInvite",
    label: "Email on channel invitations",
    description: "Get notified by email when invited to a private channel.",
  },
  {
    key: "pushMessageMention",
    label: "Push alerts on mentions",
    description: "Deliver push notifications for channel mentions.",
  },
  {
    key: "pushDirectMessage",
    label: "Push alerts on direct messages",
    description: "Deliver push notifications for incoming DMs.",
  },
  {
    key: "quietHoursEnabled",
    label: "Quiet hours",
    description: "Pause non-urgent push notifications during scheduled hours.",
  },
];

export function PreferencesSettingsPage() {
  const prefsQuery = useUserPreferencesQuery();
  const updatePrefsMutation = useUpdateUserPreferencesMutation();
  const notifPrefsQuery = useNotificationPreferencesQuery();
  const updateNotifPrefsMutation = useUpdateNotificationPreferencesMutation();

  if (prefsQuery.isLoading || notifPrefsQuery.isLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 p-6">
        <Skeleton className="h-10 w-60" />
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
    );
  }

  if (prefsQuery.isError || !prefsQuery.data) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <StatusState
          variant="error"
          title="Couldn't load preferences"
          description={
            prefsQuery.error
              ? normalizeApiError(prefsQuery.error).message
              : "User preferences are unavailable."
          }
          action={
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => void prefsQuery.refetch()}
            >
              Retry
            </Button>
          }
        />
      </div>
    );
  }

  const prefs = prefsQuery.data;
  const notifPrefs = notifPrefsQuery.data;

  return (
    <div className="h-full overflow-y-auto px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-5">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-semibold text-[var(--text-primary)]">
              <SlidersHorizontal
                className="h-5 w-5 text-indigo-400"
                aria-hidden="true"
              />
              User Preferences
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Customize theme, message density, composer behavior, and notification delivery.
            </p>
          </div>
          <Button asChild size="sm" variant="secondary">
            <Link to="/app/settings/profile">Profile & Password</Link>
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Monitor className="h-4 w-4 text-indigo-400" aria-hidden="true" />
              Appearance & Composer
            </CardTitle>
            <CardDescription>
              Theme and message density apply immediately across the workspace.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="pref-theme"
                  className="text-xs font-medium text-[var(--text-secondary)]"
                >
                  Theme
                </label>
                <select
                  id="pref-theme"
                  value={prefs.theme}
                  disabled={updatePrefsMutation.isPending}
                  onChange={(e) =>
                    updatePrefsMutation.mutate({
                      theme: e.target.value as ThemePreference,
                    })
                  }
                  className="flex h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                >
                  <option value="DARK">Dark (Default)</option>
                  <option value="LIGHT">Light</option>
                  <option value="SYSTEM">System</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="pref-density"
                  className="text-xs font-medium text-[var(--text-secondary)]"
                >
                  Message density
                </label>
                <select
                  id="pref-density"
                  value={prefs.messageDensity}
                  disabled={updatePrefsMutation.isPending}
                  onChange={(e) =>
                    updatePrefsMutation.mutate({
                      messageDensity: e.target.value as MessageDensity,
                    })
                  }
                  className="flex h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                >
                  <option value="COMFORTABLE">Comfortable</option>
                  <option value="COMPACT">Compact</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="pref-language"
                  className="text-xs font-medium text-[var(--text-secondary)]"
                >
                  Language
                </label>
                <select
                  id="pref-language"
                  value={prefs.language}
                  disabled={updatePrefsMutation.isPending}
                  onChange={(e) =>
                    updatePrefsMutation.mutate({ language: e.target.value })
                  }
                  className="flex h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                >
                  <option value="en">English (en)</option>
                  <option value="es">Español (es)</option>
                  <option value="fr">Français (fr)</option>
                  <option value="de">Deutsch (de)</option>
                  <option value="hi">हिन्दी (hi)</option>
                </select>
              </div>
            </div>

            <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)]">
              {(
                [
                  {
                    key: "enterToSend",
                    label: "Press Enter to send messages",
                    desc: "Use Shift+Enter for new lines when enabled.",
                  },
                  {
                    key: "soundEnabled",
                    label: "Notification sounds",
                    desc: "Play subtle audio cues for incoming messages.",
                  },
                  {
                    key: "desktopNotifications",
                    label: "Desktop browser notifications",
                    desc: "Allow OS-level alerts when ChatCollab is in the background.",
                  },
                  {
                    key: "sidebarCollapsed",
                    label: "Collapse sidebar by default",
                    desc: "Start workspace sessions with a compact navigation rail.",
                  },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      {item.label}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {item.desc}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(prefs[item.key])}
                    disabled={updatePrefsMutation.isPending}
                    onChange={(e) =>
                      updatePrefsMutation.mutate({
                        [item.key]: e.target.checked,
                      })
                    }
                    className="h-4 w-4 rounded accent-indigo-500"
                  />
                </label>
              ))}
            </div>
          </CardContent>
        </Card>

        {notifPrefs ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-amber-400" aria-hidden="true" />
                Notification Delivery
              </CardTitle>
              <CardDescription>
                Choose which workspace events trigger in-app, email, or push alerts.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)]">
                {NOTIFICATION_TOGGLES.map((toggle) => (
                  <label
                    key={toggle.key}
                    className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        {toggle.label}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {toggle.description}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(notifPrefs[toggle.key])}
                      disabled={updateNotifPrefsMutation.isPending}
                      onChange={(e) =>
                        updateNotifPrefsMutation.mutate({
                          [toggle.key]: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded accent-indigo-500"
                    />
                  </label>
                ))}
              </div>
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
