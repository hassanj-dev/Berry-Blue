"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { blurFitSquare, downloadImage } from "@/lib/ai-image/blur-fit";
import { recordAttempt } from "@/lib/ai-text/router";
import { mobileThumbnailImage, processAndUpload, removeUploadedImage } from "@/lib/image-upload";
import { refreshSite } from "@/lib/refresh-site";
import { createSecretClient } from "@/lib/supabase/secret";

const PROVIDER = "sharp";
const LABEL = "local";
const BATCH_MAX = 10; // per click, so one request stays short

export type PreviewResult = { ok: true; base64: string } | { ok: false; error: string };

export type BulkResult =
  | { ok: true; done: number; failed: number; errors: string[]; capLeft: number }
  | { ok: false; error: string };

function messageOf(error: unknown) {
  return error instanceof Error ? error.message.slice(0, 200) : "Unknown error.";
}

async function usedToday(): Promise<number> {
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await createSecretClient()
    .from("ai_usage")
    .select("requests")
    .eq("day", today)
    .eq("kind", "image");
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

// One game, nothing saved: returns a WebP (base64) for the editor to preview.
export async function previewMobileImage(rawGameId: unknown): Promise<PreviewResult> {
  // First line of every Server Action.
  await requireAdmin();

  const gameId = z.uuid().safeParse(rawGameId);
  if (!gameId.success) return { ok: false, error: "Invalid game." };

  const { data, error } = await createSecretClient()
    .from("games")
    .select("thumbnail_url")
    .eq("id", gameId.data)
    .maybeSingle();
  if (error || !data?.thumbnail_url) return { ok: false, error: "The game has no thumbnail." };

  try {
    const source = await downloadImage(data.thumbnail_url as string);
    const output = await blurFitSquare(source);
    await recordAttempt("image", PROVIDER, LABEL, true, null, 0);
    return { ok: true, base64: output.toString("base64") };
  } catch (err) {
    await recordAttempt("image", PROVIDER, LABEL, false, messageOf(err), 0);
    return { ok: false, error: messageOf(err) };
  }
}

// Games without a mobile image: make one for the next few, up to the daily cap. Saves right away.
export async function generateMissingMobileImages(): Promise<BulkResult> {
  await requireAdmin();

  const [cap, used] = await Promise.all([dailyCap(), usedToday()]);
  const left = cap - used;
  if (left <= 0) {
    return {
      ok: false,
      error: `The daily cap (${cap}) is used up. Try again tomorrow or raise it on the AI models page.`,
    };
  }

  const supabase = createSecretClient();
  const take = Math.min(left, BATCH_MAX);
  const { data: rows, error } = await supabase
    .from("games")
    .select("id, thumbnail_url")
    .is("mobile_thumbnail_url", null)
    .not("thumbnail_url", "is", null)
    .order("id")
    .limit(take);
  if (error) return { ok: false, error: `Could not load the games: ${error.message}` };

  let done = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const row of rows ?? []) {
    const id = row.id as string;
    const spec = mobileThumbnailImage(id);
    let uploadedUrl: string | null = null;
    try {
      const source = await downloadImage(row.thumbnail_url as string);
      const output = await blurFitSquare(source);
      const file = new File([new Uint8Array(output)], "mobile.webp", { type: "image/webp" });
      uploadedUrl = await processAndUpload(file, spec);

      // Only fill it if nobody set one in the meantime.
      const { error: updateError } = await supabase
        .from("games")
        .update({ mobile_thumbnail_url: uploadedUrl })
        .eq("id", id)
        .is("mobile_thumbnail_url", null);
      if (updateError) throw new Error(updateError.message);

      await recordAttempt("image", PROVIDER, LABEL, true, null, 0);
      done += 1;
    } catch (err) {
      if (uploadedUrl) await removeUploadedImage(spec, uploadedUrl);
      await recordAttempt("image", PROVIDER, LABEL, false, messageOf(err), 0);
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
    failed,
    errors: errors.slice(0, 5),
    capLeft: Math.max(0, left - (rows?.length ?? 0)),
  };
}
