export const SEARCH_TYPES = [
  "all",
  "messages",
  "files",
  "channels",
  "dms",
  "users",
];

export const DEFAULT_ALL_LIMIT = 5;
export const DEFAULT_SINGLE_LIMIT = 20;
export const MAX_SEARCH_LIMIT = 50;
export const MAX_SEARCH_OFFSET = 500;

export const escapeRegex = (value = "") => {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};
