"use server";

import { revalidatePath } from "next/cache";
import sharp from "sharp";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { downloadImage } from "@/lib/ai-image/blur-fit";
import { outpaintSquare } from "@/lib/ai-image/cloudflare-outpaint";
import { recordAttempt } from "@/lib/ai-text/router";
import { mobileThumbnailImage, processAndUpload, removeUploadedImage } from "@/lib/image-upload";
import { refreshSite } from "@/lib/refresh-site";
import { createSecretClient } from "@/lib/supabase/secret";

// Every finished image counts as one "job" in ai_usage (provider "job"). The daily cap counts jobs.
const JOB = { provider: "job", label: "all" } as const;
const BATCH = 3; // AI is slow, so a click does only a few
const AI_OFF_MESSAGE = "The Cloudflare image AI is switched off on the AI settings page.";

export type PreviewResult =
  { ok: true; base64: string; ai: boolean; label: string } | { ok: false; error: string };

export type BulkResult =
  | {
      ok: true;
      done: number;
      ai: number;
      resized: number;
      failed: number;
      errors: string[];
      capLeft: number;
    }
  | { ok: false; error: string };

function messageOf(error: unknown) {
  return error instanceof Error ? error.message.slice(0, 300) : "Unknown error.";
}

async function aiSwitchedOff(): Promise<boolean> {
  const { data } = await createSecretClient()
    .from("ai_settings")
    .select("enabled")
    .eq("id", 1)
    .maybeSingle();
  const enabled = (data?.enabled as Record<string, boolean> | null) ?? {};
  return enabled.image_cloudflare === false;
}

async function usedToday(): Promise<number> {
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await createSecretClient()
    .from("ai_usage")
    .select("requests")
    .eq("day", today)
    .eq("kind", "image")
    .eq("provider", JOB.provider);
  if (error) throw new Error(`usage failed: ${error.message}`);
  return (data ?? []).reduce((sum, row) => sum + ((row.requests as number) ?? 0), 0);
}

async function dailyCap(): Promise<number> {
  const { data } = await createSecretClient()
    .from("ai_settings")
    .select("image_daily_cap")
    .eq("id", 1)
    .maybeSingle();
  return (data?.image_daily_cap as number | null) ?? 20;
}

// The background is made by Cloudflare AI. There is no blur fallback: when the AI fails, this throws
// with the reason, and nothing is saved.
async function makeSquare(source: Buffer) {
  const result = await outpaintSquare(source);
  if ("skipped" in result) throw new Error(`AI failed: ${result.skipped}`);
  return result;
}

// One game, nothing saved: returns a WebP (base64) for the editor to preview.
export async function previewMobileImage(rawGameId: unknown): Promise<PreviewResult> {
  // First line of every Server Action.
  await requireAdmin();

  const gameId = z.uuid().safeParse(rawGameId);
  if (!gameId.success) return { ok: false, error: "Invalid game." };

  if (await aiSwitchedOff()) return { ok: false, error: AI_OFF_MESSAGE };

  const { data, error } = await createSecretClient()
    .from("games")
    .select("thumbnail_url")
    .eq("id", gameId.data)
    .maybeSingle();
  if (error || !data?.thumbnail_url) return { ok: false, error: "The game has no thumbnail." };

  try {
    const source = await downloadImage(data.thumbnail_url as string);
    const made = await makeSquare(source);
    await recordAttempt("image", JOB.provider, JOB.label, true, null, 0);
    return { ok: true, base64: made.buffer.toString("base64"), ai: made.ai, label: made.label };
  } catch (err) {
    await recordAttempt("image", JOB.provider, JOB.label, false, messageOf(err), 0);
    return { ok: false, error: messageOf(err) };
  }
}

// One image link pasted by the admin, nothing saved: returns a WebP (base64) for the editor to preview.
// useAi false: the picture is only cropped to a square (800 x 800), no AI.
// useAi true: it goes through the same AI background as the thumbnail does.
export async function previewMobileImageFromUrl(
  rawUrl: unknown,
  rawUseAi: unknown,
): Promise<PreviewResult> {
  // First line of every Server Action.
  await requireAdmin();

  const text = z.string().trim().min(1).max(2000).safeParse(rawUrl);
  if (!text.success) return { ok: false, error: "Paste an image link first." };

  let url: URL;
  try {
    url = new URL(text.data);
  } catch {
    return { ok: false, error: "That is not a valid link." };
  }
  if (url.protocol !== "https:") return { ok: false, error: "The link must start with https://" };

  const useAi = rawUseAi === true;
  if (useAi && (await aiSwitchedOff())) return { ok: false, error: AI_OFF_MESSAGE };

  try {
    const source = await downloadImage(url.toString());

    if (!useAi) {
      const buffer = await sharp(source, { failOn: "none" })
        .rotate()
        .resize(800, 800, { fit: "cover" })
        .webp({ quality: 82 })
        .toBuffer();
      return { ok: true, base64: buffer.toString("base64"), ai: false, label: "link" };
    }

    const made = await makeSquare(source);
    await recordAttempt("image", JOB.provider, JOB.label, true, null, 0);
    return { ok: true, base64: made.buffer.toString("base64"), ai: made.ai, label: made.label };
  } catch (err) {
    if (useAi) await recordAttempt("image", JOB.provider, JOB.label, false, messageOf(err), 0);
    return { ok: false, error: messageOf(err) };
  }
}

// Games without a mobile image: make one for the next few, up to the daily cap. Saves right away.
// Only games whose thumbnail is a full https link are used (local placeholder files are skipped).
export async function generateMissingMobileImages(): Promise<BulkResult> {
  await requireAdmin();

  if (await aiSwitchedOff()) return { ok: false, error: AI_OFF_MESSAGE };

  const [cap, used] = await Promise.all([dailyCap(), usedToday()]);
  const left = cap - used;
  if (left <= 0) {
    return {
      ok: false,
      error: `The daily cap (${cap}) is used up. Try again tomorrow or raise it on the AI models page.`,
    };
  }

  const supabase = createSecretClient();
  const take = Math.min(left, BATCH);
  const { data: rows, error } = await supabase
    .from("games")
    .select("id, thumbnail_url")
    .is("mobile_thumbnail_url", null)
    .like("thumbnail_url", "https://%")
    .order("id")
    .limit(take);
  if (error) return { ok: false, error: `Could not load the games: ${error.message}` };

  let done = 0;
  let ai = 0;
  let resized = 0;
  let failed = 0;
  const errors: string[] = [];
  let attempted = 0;

  for (const row of rows ?? []) {
    // If the AI keeps failing, stop early instead of using up the daily cap.
    if (done === 0 && failed >= 2) break;
    attempted += 1;

    const id = row.id as string;
    const spec = mobileThumbnailImage(id);
    let uploadedUrl: string | null = null;
    try {
      const source = await downloadImage(row.thumbnail_url as string);
      const made = await makeSquare(source);
      const file = new File([new Uint8Array(made.buffer)], "mobile.webp", { type: "image/webp" });
      uploadedUrl = await processAndUpload(file, spec);

      // Only fill it if nobody set one in the meantime.
      const { error: updateError } = await supabase
        .from("games")
        .update({ mobile_thumbnail_url: uploadedUrl })
        .eq("id", id)
        .is("mobile_thumbnail_url", null);
      if (updateError) throw new Error(updateError.message);

      await recordAttempt("image", JOB.provider, JOB.label, true, null, 0);
      done += 1;
      if (made.ai) ai += 1;
      else resized += 1;
    } catch (err) {
      if (uploadedUrl) await removeUploadedImage(spec, uploadedUrl);
      await recordAttempt("image", JOB.provider, JOB.label, false, messageOf(err), 0);
      failed += 1;
      errors.push(`${id}: ${messageOf(err)}`);
    }
  }

  if (done > 0) {
    revalidatePath("/games");
    revalidatePath("/mobile-images");
    await refreshSite(["games"]);
  }

  return {
    ok: true,
    done,
    ai,
    resized,
    failed,
    errors: errors.slice(0, 5),
    capLeft: Math.max(0, left - attempted),
  };
}
