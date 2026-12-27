import path from "node:path";
import fs from "node:fs";
import { tryGetStorageAdapter } from "../modules/storage/storage.registry.js";
import { logger } from "../utils/logger.js";

/**
 * Uploads a local demo image through the configured StorageAdapter when available.
 * Falls back cleanly to the provided public URL so seeding works without cloud keys.
 */
export async function uploadDemoImage(
  localPath: string,
  fallbackUrl: string,
  contentType = "image/webp"
): Promise<{ key: string; provider: "cloudinary" | "s3" | "local"; alt?: string }> {
  const adapter = tryGetStorageAdapter();
  if (!adapter || !fs.existsSync(localPath)) {
    return { key: fallbackUrl, provider: "local" };
  }

  try {
    const stat = fs.statSync(localPath);
    const filename = path.basename(localPath);
    const signed = await adapter.getUploadUrl({
      filename,
      contentType,
      sizeBytes: stat.size
    });
    const buffer = fs.readFileSync(localPath);
    const res = await fetch(signed.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": contentType },
      body: buffer
    });
    if (!res.ok) {
      throw new Error(`Upload responded with ${res.status}`);
    }
    return { key: signed.key, provider: adapter.provider as "cloudinary" | "s3" | "local" };
  } catch (err) {
    logger.warn(
      { localPath, err: err instanceof Error ? err.message : err },
      "Demo image upload failed; falling back to local demo URL"
    );
    return { key: fallbackUrl, provider: "local" };
  }
}
