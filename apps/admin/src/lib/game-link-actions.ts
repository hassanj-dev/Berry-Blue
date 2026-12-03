"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { refreshSite } from "@/lib/refresh-site";
import { createSecretClient } from "@/lib/supabase/secret";

export type AddGameState = { error: string | null; values: Record<string, string> };

const DEVICES = ["desktop", "mobile", "tablet"];

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function isHttps(value: string) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

// "Zombie, co-op" -> ["zombie", "co-op"]. Same shape the rest of the admin uses for tags.
function parseTags(raw: string): { tags: string[] } | { error: string } {
  const tags = [
    ...new Set(
      raw
        .split(",")
        .map((tag) => tag.trim().toLowerCase().replace(/\s+/g, "-"))
        .filter(Boolean),
    ),
  ];
  if (tags.length > 15) return { error: "Use at most 15 tags." };
  if (tags.some((tag) => !/^[a-z0-9-]{1,30}$/.test(tag))) {
    return { error: "Tags can only use letters, numbers and dashes (30 characters max each)." };
  }
  return { tags };
}

const schema = z.object({
  provider: z.string().regex(/^[a-z0-9-]+$/, "Choose a provider."),
  title: z.string().min(1, "Title is required.").max(100, "Title is too long (100 max)."),
  slug: z
    .string()
    .min(1, "The slug is required.")
    .max(80, "The slug is too long (80 max).")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "The slug can only use lowercase letters, numbers and single dashes.",
    ),
  embedUrl: z
    .string()
    .max(2048, "The game link is too long.")
    .refine(isHttps, "The game link must start with https://"),
  thumbnailUrl: z
    .string()
    .max(2048, "The thumbnail link is too long.")
    .refine(
      (value) => value === "" || isHttps(value),
      "The thumbnail link must start with https://",
    ),
  description: z.string().max(2000, "Description is too long (2000 max)."),
  categoryId: z.uuid("Choose a category."),
});

export async function addGameByLink(
  _previous: AddGameState,
  formData: FormData,
): Promise<AddGameState> {
  // First line of every Server Action.
  const admin = await requireAdmin();

  const devices = formData
    .getAll("devices")
    .filter((value): value is string => typeof value === "string" && DEVICES.includes(value));

  const values: Record<string, string> = {
    provider: text(formData, "provider"),
    title: text(formData, "title"),
    slug: text(formData, "slug"),
    embedUrl: text(formData, "embedUrl"),
    thumbnailUrl: text(formData, "thumbnailUrl"),
    description: text(formData, "description"),
    categoryId: text(formData, "categoryId"),
    tags: text(formData, "tags"),
    devices: devices.join(","),
  };
  const fail = (error: string): AddGameState => ({ error, values });

  if (values.embedUrl.startsWith("<")) {
    return fail("Paste only the link (https://...), not the <iframe> code.");
  }
  if (devices.length === 0) return fail("Choose at least one device.");

  const slug = values.slug || slugify(values.title);
  const parsed = schema.safeParse({ ...values, slug });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid input.");
  const input = parsed.data;

  const tagResult = parseTags(values.tags);
  if ("error" in tagResult) return fail(tagResult.error);

  const supabase = createSecretClient();

  // The provider must exist and be active. "self-hosted" is left out on purpose: its feed import
  // treats games that are missing from games.json as gone.
  const { data: provider, error: providerError } = await supabase
    .from("providers")
    .select("provider, status")
    .eq("provider", input.provider)
    .maybeSingle();
  if (providerError) {
    console.error("provider lookup failed:", providerError.message);
    return fail("Could not check the provider.");
  }
  if (!provider || provider.status !== "active" || provider.provider === "self-hosted") {
    return fail("Choose an active provider (add it on the Providers page first).");
  }

  // The slug is already validated, so it is safe inside the filter.
  const { data: existing, error: existingError } = await supabase
    .from("games")
    .select("id")
    .or(
      `slug.eq.${input.slug},and(provider.eq.${input.provider},provider_game_id.eq.${input.slug})`,
    )
    .limit(1);
  if (existingError) {
    console.error("duplicate check failed:", existingError.message);
    return fail("Could not check for duplicates.");
  }
  if (existing && existing.length > 0) {
    return fail("A game with this slug already exists. Change the slug.");
  }

  const draft = {
    source: "manual-link",
    slug: input.slug,
    title: input.title,
    description: input.description,
    thumbnailUrl: input.thumbnailUrl,
    embedUrl: input.embedUrl,
    categoryId: input.categoryId,
    tags: tagResult.tags,
    devices,
  };
  const contentHash = createHash("sha256").update(JSON.stringify(draft)).digest("hex");

  // The review queue works on batches, so a one-game batch is created.
  const { data: batch, error: batchError } = await supabase
    .from("import_batches")
    .insert({
      provider: input.provider,
      status: "completed",
      finished_at: new Date().toISOString(),
      total_count: 1,
      new_count: 1,
    })
    .select("id")
    .single();
  if (batchError || !batch) {
    console.error("import batch failed:", batchError?.message);
    return fail("Could not start the import.");
  }

  const { data: staged, error: stagedError } = await supabase
    .from("staged_games")
    .insert({
      batch_id: batch.id,
      provider: input.provider,
      provider_game_id: input.slug,
      raw: draft,
      slug: input.slug,
      title: input.title,
      description: input.description,
      thumbnail_url: input.thumbnailUrl || null,
      embed_url: input.embedUrl,
      category_id: input.categoryId,
      tags: tagResult.tags,
      devices,
      content_hash: contentHash,
      status: "pending",
    })
    .select("id")
    .single();

  if (stagedError || !staged) {
    console.error("staged game failed:", stagedError?.message);
    await supabase.from("import_batches").delete().eq("id", batch.id);
    if (stagedError?.code === "23505") return fail("This game was already added.");
    return fail("Could not add the game.");
  }

  // Same database function as the Approve button in Moderation.
  const { error: approveError } = await supabase.rpc("approve_staged_game", {
    p_staged_id: staged.id,
    p_category_id: input.categoryId,
    p_admin_id: admin.id,
    p_slug: input.slug,
  });
  if (approveError) {
    console.error("approve failed:", approveError.message);
    // Deleting the batch also deletes its staged row.
    await supabase.from("import_batches").delete().eq("id", batch.id);
    return fail(approveError.message);
  }

  // Approve makes the game live. Hide it and put it in Games > Pending, like Moderation does.
  const { data: marked, error: markError } = await supabase
    .from("games")
    .update({ is_published: false, needs_review: true })
    .eq("slug", input.slug)
    .select("id");
  await refreshSite(["games"]);
  if (markError || !marked?.length) {
    console.error("could not mark the game as pending:", markError?.message);
    return fail(
      "Added, but it could not be set to Pending. Check it in Games before it stays live.",
    );
  }

  const { error: auditError } = await supabase.from("audit_logs").insert({
    admin_id: admin.id,
    action: "game.add_by_link",
    entity_type: "game",
    details: { provider: input.provider, slug: input.slug },
  });
  if (auditError) console.error("audit log failed:", auditError.message);

  revalidatePath("/games");
  revalidatePath("/moderation");
  revalidatePath("/overview");
  redirect("/games");
}
