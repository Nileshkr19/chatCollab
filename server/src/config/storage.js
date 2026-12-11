import { createClient } from "@supabase/supabase-js";
import logger from "@utils/logger";

let supabase = null;
let supabaseConfigKey = null;

const getSupabaseClient = () => {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error(
      "Supabase URL or Service Role Key is not defined in environment variables",
    );
  }

  const nextKey = `${supabaseUrl}::${supabaseKey}`;
  if (!supabase || supabaseConfigKey !== nextKey) {
    supabase = createClient(supabaseUrl, supabaseKey);
    supabaseConfigKey = nextKey;
  }

  return supabase;
};

const ATTACHMENTS_BUCKET =
  process.env.SUPABASE_ATTACHMENTS_BUCKET || "attachments";
const AVATARS_BUCKET = process.env.SUPABASE_AVATARS_BUCKET || "avatars";
const DELETE_CHUNK_SIZE = 100;

const validateStorageKey = (key) => {
  if (
    typeof key !== "string" ||
    !key.trim() ||
    key.startsWith("/") ||
    key.endsWith("/") ||
    key.includes("\\") ||
    key.includes("\0") ||
    key
      .split("/")
      .some((segment) => !segment || segment === "." || segment === "..")
  ) {
    throw new Error("Invalid storage key");
  }
};

export const createStorageProvider = (
  bucketName,
  bucketOptions = { public: true },
) => {
  let bucketEnsured = false;
  let ensurePromise = null;

  const ensureBucket = async () => {
    if (bucketEnsured) return;
    if (ensurePromise) return ensurePromise;

    ensurePromise = (async () => {
      try {
        const { data, error } = await getSupabaseClient().storage.getBucket(bucketName);

        if (data && !error) {
          bucketEnsured = true;
          return;
        }

        const { error: createError } = await getSupabaseClient().storage.createBucket(
          bucketName,
          bucketOptions,
        );

        if (
          createError &&
          !createError.message?.toLowerCase().includes("already exists")
        ) {
          throw createError;
        }

        logger.info(`Created Supabase Storage bucket: ${bucketName}`);
        bucketEnsured = true;
      } finally {
        if (!bucketEnsured) {
          ensurePromise = null;
        }
      }
    })();

    return ensurePromise;
  };

  return {
    async upload(key, file, mimeType) {
      validateStorageKey(key);
      await ensureBucket();

      const { data, error } = await getSupabaseClient().storage
        .from(bucketName)
        .upload(key, file, {
          contentType: mimeType,
          upsert: false,
        });

      if (error || !data) {
        logger.error(
          `Failed to upload file to Supabase Storage (${bucketName}): ${
            error?.message || "No upload data returned"
          }`,
        );

        throw error || new Error("Storage upload returned no data");
      }

      logger.info(
        `File uploaded to Supabase Storage (${bucketName}) with key: ${key}`,
      );

      return data;
    },

    getPublicUrl(key) {
      validateStorageKey(key);

      const { data } = getSupabaseClient().storage.from(bucketName).getPublicUrl(key);

      if (!data?.publicUrl) {
        throw new Error("Failed to generate file public URL");
      }

      return data.publicUrl;
    },

    async delete(key) {
      return this.deleteMany([key]);
    },

    async deleteMany(keys) {
      if (!Array.isArray(keys) || keys.length === 0) {
        return;
      }

      const uniqueKeys = [...new Set(keys)];

      uniqueKeys.forEach(validateStorageKey);

      for (let i = 0; i < uniqueKeys.length; i += DELETE_CHUNK_SIZE) {
        const chunk = uniqueKeys.slice(i, i + DELETE_CHUNK_SIZE);

        const { error } = await getSupabaseClient().storage.from(bucketName).remove(chunk);

        if (error) {
          logger.error(
            `Failed to delete files from Supabase Storage (${bucketName}): ${error.message}`,
          );

          throw error;
        }
      }

      logger.info(
        `Files deleted from Supabase Storage (${bucketName}): ${uniqueKeys.length}`,
      );
    },
  };
};

export const storageProvider = createStorageProvider(ATTACHMENTS_BUCKET, {
  public: true,
});
export const avatarStorageProvider = createStorageProvider(AVATARS_BUCKET, {
  public: true,
  fileSizeLimit: 5 * 1024 * 1024,
  allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
});
