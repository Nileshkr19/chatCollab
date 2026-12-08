export const DEFAULT_USER_PREFERENCES = {
  theme: "SYSTEM",
  messageDensity: "COMFORTABLE",
  sidebarCollapsed: false,
  soundEnabled: true,
  desktopNotifications: true,
  enterToSend: true,
  language: "en",
};

export const USER_PROFILE_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  username: true,
  email: true,
  avatar_url: true,
  bio: true,
  title: true,
  customStatus: true,
  statusEmoji: true,
  provider: true,
  status: true,
  is_verified: true,
  last_seen: true,
  created_at: true,
  updated_at: true,
};

export const PUBLIC_USER_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  username: true,
  avatar_url: true,
  bio: true,
  title: true,
  customStatus: true,
  statusEmoji: true,
  last_seen: true,
};

export const THEME_PREFERENCES = ["SYSTEM", "LIGHT", "DARK"];
export const MESSAGE_DENSITIES = ["COMFORTABLE", "COMPACT"];
