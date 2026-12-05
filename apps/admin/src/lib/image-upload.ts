import { createHash } from "node:crypto";
import sharp from "sharp";
import { createSecretClient } from "@/lib/supabase/secret";

// An error whose message is safe to show to the admin.
export class UserError extends Error {}

const MAX_INPUT_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);

export type ImageSpec = {
  bucket: "banners" | "thumbnails";
  /** Folder inside the bucket, "" for the root. */
  folder: string;
  /** File name starts with this, so old files of the same kind can be recognised. */
  namePrefix: string;
  width: number;
  height: number;
  quality: number;
  /** "cover" crops to exactly width x height. "inside" keeps the whole image, scaled down to fit. */
  fit: "cover" | "inside";
};

export const BANNER_IMAGE: ImageSpec = {
  bucket: "banners",
  folder: "",
  namePrefix: "",
  width: 1600,
  height: 800,
  quality: 80,
  fit: "cover",
};

export function thumbnailImage(gameId: string): ImageSpec {
  // The card is portrait (4:5), the home slider is wide, the game page is 16:9. So the image is not
  // cropped here: it keeps its shape and is only scaled down to 1200 px. The site crops it when showing.
  return {
    bucket: "thumbnails",
    folder: `games/${gameId}`,
    namePrefix: "manual-",
    width: 1200,
    height: 1200,
    quality: 85,
    fit: "inside",
  };
}

// Square image for phones. Its own folder, because the thumbnail job cleans up games/<id>/.
export function mobileThumbnailImage(gameId: string): ImageSpec {
  return {
    bucket: "thumbnails",
    folder: `mobile/${gameId}`,
    namePrefix: "mobile-",
    width: 800,
    height: 800,
    quality: 85,
    fit: "cover",
  };
}

export function isRealFile(value: FormDataEntryValue | null): value is File {
  return value instanceof File && value.size > 0;
}

// Resizes (cover crop) to WebP and uploads. Returns the public URL.
export async function processAndUpload(file: File, spec: ImageSpec): Promise<string> {
  if (file.size > MAX_INPUT_BYTES) throw new UserError("The image must be smaller than 5 MB.");
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new UserError("Use a JPG, PNG, WebP, GIF or AVIF image.");
  }

  let output: Buffer;
  try {
    output = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 50_000_000 })
      .rotate()
      .resize(spec.width, spec.height, { fit: spec.fit, withoutEnlargement: true })
      .webp({ quality: spec.quality })
      .toBuffer();
  } catch {
    throw new UserError("That file could not be read as an image.");
  }

  const hash = createHash("sha256").update(output).digest("hex").slice(0, 12);
  const name = `${spec.namePrefix}${hash}-${spec.width}x${spec.height}.webp`;
  const path = spec.folder ? `${spec.folder}/${name}` : name;

  const storage = createSecretClient().storage.from(spec.bucket);
  const { error } = await storage.upload(path, output, {
    contentType: "image/webp",
    // The name contains a hash of the content, so a file never changes.
    cacheControl: "31536000",
    upsert: true,
  });
  if (error) {
    console.error("image upload failed:", error.message);
    throw new UserError("Could not upload the image. Try again.");
  }

  return storage.getPublicUrl(path).data.publicUrl;
}

// Best effort: deletes a file that THIS admin tool uploaded earlier. Anything else is left alone.
export async function removeUploadedImage(spec: ImageSpec, url: string | null | undefined) {
  if (!url) return;

  const marker = `/storage/v1/object/public/${spec.bucket}/`;
  const at = url.indexOf(marker);
  if (at === -1) return;

  const path = decodeURIComponent(url.slice(at + marker.length));
  const name = path.split("/").pop() ?? "";
  if (spec.namePrefix && !name.startsWith(spec.namePrefix)) return;

  const { error } = await createSecretClient().storage.from(spec.bucket).remove([path]);
  if (error) console.warn("could not remove old image:", error.message);
}

// ---------- Preview video (MP4 / WebM) ----------

const MAX_VIDEO_BYTES = 12 * 1024 * 1024;
const VIDEO_TYPES: Record<string, "mp4" | "webm"> = { "video/mp4": "mp4", "video/webm": "webm" };
export const PREVIEW_BUCKET = "previews";

// The first bytes say what the file really is (the browser's file type can be wrong or faked).
function videoKind(bytes: Uint8Array): "mp4" | "webm" | null {
  if (bytes.length > 12 && String.fromCharCode(...bytes.slice(4, 8)) === "ftyp") return "mp4";
  if (
    bytes.length > 4 &&
    bytes[0] === 0x1a &&
    bytes[1] === 0x45 &&
    bytes[2] === 0xdf &&
    bytes[3] === 0xa3
  ) {
    return "webm";
  }
  return null;
}

// Uploads the video as it is (no re-encoding). Returns the public URL.
export async function uploadPreviewVideo(file: File, gameId: string): Promise<string> {
  if (file.size > MAX_VIDEO_BYTES) throw new UserError("The video must be smaller than 12 MB.");
  const declared = VIDEO_TYPES[file.type];
  if (!declared) throw new UserError("Use an MP4 or WebM video.");

  const buffer = Buffer.from(await file.arrayBuffer());
  if (videoKind(buffer) !== declared)
    throw new UserError("That file could not be read as a video.");

  const hash = createHash("sha256").update(buffer).digest("hex").slice(0, 12);
  const path = `games/${gameId}/manual-${hash}.${declared}`;

  const storage = createSecretClient().storage.from(PREVIEW_BUCKET);
  const { error } = await storage.upload(path, buffer, {
    contentType: file.type,
    // The name contains a hash of the content, so a file never changes.
    cacheControl: "31536000",
    upsert: true,
  });
  if (error) {
    console.error("video upload failed:", error.message);
    throw new UserError("Could not upload the video. Try again.");
  }

  return storage.getPublicUrl(path).data.publicUrl;
}

// Best effort: deletes a video that THIS admin tool uploaded earlier. Anything else is left alone.
export async function removeUploadedVideo(url: string | null | undefined) {
  if (!url) return;

  const marker = `/storage/v1/object/public/${PREVIEW_BUCKET}/`;
  const at = url.indexOf(marker);
  if (at === -1) return;

  const path = decodeURIComponent(url.slice(at + marker.length));
  const name = path.split("/").pop() ?? "";
  if (!name.startsWith("manual-")) return;

  const { error } = await createSecretClient().storage.from(PREVIEW_BUCKET).remove([path]);
  if (error) console.warn("could not remove old video:", error.message);
}
