"use server";

import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { downloadImage } from "@/lib/ai-image/blur-fit";
import { outpaintSquare } from "@/lib/ai-image/cloudflare-outpaint";
import { recordAttempt } from "@/lib/ai-text/router";
import { createSecretClient } from "@/lib/supabase/secret";

// "Make with AI" for the main (PC) thumbnail. The result is a wide 16:9 picture (1280 x 720). The title text of the picture is kept.
// Nothing is saved here: the editor shows the result and the admin presses "Save changes".

const JOB = { provider: "job", label: "all" } as const;
const AI_OFF_MESSAGE = "The Cloudflare image AI is switched off on the AI settings page.";
const MAX_BYTES = 5 * 1024 * 1024;
const WIDE = { width: 1280, height: 720, keepText: true }; // the title text stays

export type ThumbnailPreviewResult =
  { ok: true; base64: string; label: string; ai: boolean } | { ok: false; error: string };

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

export async function previewThumbnailImage(formData: FormData): Promise<ThumbnailPreviewResult> {
  // First line of every Server Action.
  await requireAdmin();

  if (await aiSwitchedOff()) return { ok: false, error: AI_OFF_MESSAGE };

  const file = formData.get("file");

  try {
    let source: Buffer;

    if (file instanceof File && file.size > 0) {
      // The picture the admin just chose (the editor already made it small).
      if (file.size > MAX_BYTES)
        return { ok: false, error: "The image must be smaller than 5 MB." };
      source = Buffer.from(await file.arrayBuffer());
    } else {
      // No new file: use the saved thumbnail of the game.
      const gameId = z.uuid().safeParse(formData.get("gameId"));
      if (!gameId.success) return { ok: false, error: "Invalid game." };

      const { data, error } = await createSecretClient()
        .from("games")
        .select("thumbnail_url")
        .eq("id", gameId.data)
        .maybeSingle();
      if (error || !data?.thumbnail_url) return { ok: false, error: "The game has no thumbnail." };
      source = await downloadImage(data.thumbnail_url as string);
    }

    const made = await outpaintSquare(source, WIDE);
    if ("skipped" in made) throw new Error(`AI failed: ${made.skipped}`);

    await recordAttempt("image", JOB.provider, JOB.label, true, null, 0);
    return { ok: true, base64: made.buffer.toString("base64"), label: made.label, ai: made.ai };
  } catch (err) {
    await recordAttempt("image", JOB.provider, JOB.label, false, messageOf(err), 0);
    return { ok: false, error: messageOf(err) };
  }
}
