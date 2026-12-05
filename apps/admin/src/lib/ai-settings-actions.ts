"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createSecretClient } from "@/lib/supabase/secret";
import { fetchModelList, generateJson } from "@/lib/ai-text/router";

const providerSchema = z.enum(["gemini", "groq"]);
const modelId = z
  .string()
  .trim()
  .max(120)
  .regex(/^[A-Za-z0-9._\/:@-]*$/, "A model id can only use letters, numbers and . _ / : @ -");

const saveSchema = z.object({
  mode: z.enum(["auto", "gemini", "groq"]),
  enabled: z.object({ gemini: z.boolean(), groq: z.boolean() }),
  models: z.object({ gemini: modelId, groq: modelId }),
  imageDailyCap: z.number().int().min(0).max(500),
});

export type SimpleResult = { ok: true; message: string } | { ok: false; error: string };

export async function saveAiSettings(raw: unknown): Promise<SimpleResult> {
  // First line of every Server Action.
  await requireAdmin();

  const parsed = saveSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const input = parsed.data;
  const supabase = createSecretClient();

  // Keep the other keys of "enabled" (for example the old cloudflare ones).
  const { data: row, error: loadError } = await supabase
    .from("ai_settings")
    .select("enabled")
    .eq("id", 1)
    .maybeSingle();
  if (loadError) {
    console.error("ai_settings load failed:", loadError.message);
    return { ok: false, error: "Could not load the settings. Did you run the P6 SQL?" };
  }
  const enabled = {
    ...((row?.enabled as Record<string, boolean> | null) ?? {}),
    gemini: input.enabled.gemini,
    groq: input.enabled.groq,
  };

  const { error } = await supabase
    .from("ai_settings")
    .update({
      mode: input.mode,
      enabled,
      models: input.models,
      image_daily_cap: input.imageDailyCap,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1);
  if (error) {
    console.error("ai_settings update failed:", error.message);
    return { ok: false, error: "Could not save the settings. Did you run the P6 SQL?" };
  }

  revalidatePath("/ai-models");
  return { ok: true, message: "Saved. The next AI request uses these settings." };
}

export async function listProviderModels(
  rawProvider: unknown,
): Promise<{ ok: true; models: string[] } | { ok: false; error: string }> {
  await requireAdmin();
  const provider = providerSchema.safeParse(rawProvider);
  if (!provider.success) return { ok: false, error: "Unknown provider." };
  return fetchModelList(provider.data);
}

const pingSchema = z.object({ ok: z.boolean() });

// Test button: one tiny request to this provider. Keys that are resting are tried too.
export async function testProvider(rawProvider: unknown): Promise<SimpleResult> {
  await requireAdmin();
  const provider = providerSchema.safeParse(rawProvider);
  if (!provider.success) return { ok: false, error: "Unknown provider." };

  const result = await generateJson({
    system: 'Reply with only this JSON object: {"ok": true}',
    user: "ping",
    schema: pingSchema,
    only: provider.data,
    ignoreCooldown: true,
  });
  revalidatePath("/ai-models");
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true, message: `Works. Answered by ${result.keyLabel}.` };
}
