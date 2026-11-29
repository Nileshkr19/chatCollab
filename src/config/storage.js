import { createClient } from "@supabase/supabase-js";
import logger from "@utils/logger";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    "Supabase URL or Service Role Key is not defined in environment variables",
  );
}

const supabase = createClient(supabaseUrl, supabaseKey);
const BUCKET_NAME = "attachments";
const DELETE_CHUNK_SIZE = 100;

const validateStorageKey = (key) => {
  if (
    typeof key !== "string" ||
    !key.trim() ||
    key.startsWith("/") ||
    key.includes("..")
  ) {
    throw new Error("Invalid storage key");
  }
};

export const storageProvider = {
  async upload(key, file, mimeType) {
    validateStorageKey(key);

    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(key, file, {
        contentType: mimeType,
        upsert: false,
      });

    if (error || !data) {
      logger.error(
        `Failed to upload file to Supabase Storage: ${
          error?.message || "No upload data returned"
        }`,
      );

      throw error || new Error("Storage upload returned no data");
    }

    logger.info(`File uploaded to Supabase Storage with key: ${key}`);

    return data;
  },

  getPublicUrl(key) {
    validateStorageKey(key);

    const { data } = supabase.storage.from(BUCKET_NAME).getPublicUrl(key);

    if (!data?.publicUrl) {
      throw new Error("Failed to generate attachment public URL");
    }

    return data.publicUrl;
  },

  async delete(key) {
    validateStorageKey(key);

    const { error } = await supabase.storage.from(BUCKET_NAME).remove([key]);

    if (error) {
      logger.error(
        `Failed to delete file from Supabase Storage: ${error.message}`,
      );

      throw error;
    }

    logger.info(`File deleted from Supabase Storage with key: ${key}`);
  },

  async deleteMany(keys) {
    if (!Array.isArray(keys) || keys.length === 0) {
      return;
    }

    const uniqueKeys = [...new Set(keys)];

    uniqueKeys.forEach(validateStorageKey);

    for (let i = 0; i < uniqueKeys.length; i += DELETE_CHUNK_SIZE) {
      const chunk = uniqueKeys.slice(i, i + DELETE_CHUNK_SIZE);

      const { error } = await supabase.storage.from(BUCKET_NAME).remove(chunk);

      if (error) {
        logger.error(
          `Failed to delete files from Supabase Storage: ${error.message}`,
        );

        throw error;
      }
    }

    logger.info(`Files deleted from Supabase Storage: ${uniqueKeys.length}`);
  },
};
