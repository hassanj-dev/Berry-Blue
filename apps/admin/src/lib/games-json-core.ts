// The import loop shared by "JSON file" and "ZIP of JSON files".
// Server only: it is imported by Server Actions, never by a client component.
import { createHash } from "node:crypto";
import { z } from "zod";
import type { ImportRowResult } from "@/lib/games-json-actions";
import { buildCategoryLookup, parseGameItem, type CategoryLookup } from "@/lib/games-json-parse";
import { createSecretClient } from "@/lib/supabase/secret";

type Supabase = ReturnType<typeof createSecretClient>;

export type ImportContext = {
  supabase: Supabase;
  provider: string;
  categories: CategoryLookup;
  defaultCategory: string | null;
};

// approve_staged_game makes a game live. This hides it again and puts it in Games > Pending.
// Tried twice: if it still fails, the game is live and the admin must be told.
async function markPending(supabase: Supabase, slug: string, previewUrl: string): Promise<boolean> {
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const { data, error } = await supabase
      .from("games")
      .update({
        is_published: false,
        needs_review: true,
        ...(previewUrl ? { preview_url: previewUrl } : {}),
      })
      .eq("slug", slug)
      .select("id");
    if (!error && data?.length) return true;
    console.error(`could not mark "${slug}" as pending (try ${attempt}):`, error?.message);
  }
  return false;
}

// Checks the provider and loads the categories. Same provider rules as "Add game by link".
export async function prepareImport(
  provider: string,
  fallbackCategory: string,
): Promise<{ ok: true; ctx: ImportContext } | { ok: false; error: string }> {
  if (!/^[a-z0-9-]+$/.test(provider)) return { ok: false, error: "Choose a provider." };

  const supabase = createSecretClient();

  const { data: providerRow, error: providerError } = await supabase
    .from("providers")
    .select("provider, status")
    .eq("provider", provider)
    .maybeSingle();
  if (providerError) {
    console.error("provider lookup failed:", providerError.message);
    return { ok: false, error: "Could not check the provider." };
  }
  if (!providerRow || providerRow.status !== "active" || providerRow.provider === "self-hosted") {
    return { ok: false, error: "Choose an active provider (not self-hosted)." };
  }

  const { data: categoryRows, error: categoryError } = await supabase
    .from("categories")
    .select("id, name");
  if (categoryError) {
    console.error("categories failed:", categoryError.message);
    return { ok: false, error: "Could not load the categories." };
  }
  const categories = buildCategoryLookup(
    (categoryRows ?? []).map((c) => ({ id: c.id as string, name: c.name as string })),
  );
  const defaultCategory =
    z.uuid().safeParse(fallbackCategory).success && categories.ids.has(fallbackCategory)
      ? fallbackCategory
      : null;

  return { ok: true, ctx: { supabase, provider, categories, defaultCategory } };
}

export type ProcessResult =
  | { error: string }
  | {
      rows: ImportRowResult[];
      added: number;
      skipped: number;
      failed: number;
      approved: number;
    };

// Stages, approves and hides (Pending) every game of the list. One import batch per call.
export async function processGames(
  ctx: ImportContext,
  adminId: string,
  list: unknown[],
): Promise<ProcessResult> {
  const { supabase, provider, categories, defaultCategory } = ctx;

  // One batch for the whole list (the review queue works on batches).
  const { data: batch, error: batchError } = await supabase
    .from("import_batches")
    .insert({
      provider,
      status: "completed",
      finished_at: new Date().toISOString(),
      total_count: list.length,
    })
    .select("id")
    .single();
  if (batchError || !batch) {
    console.error("import batch failed:", batchError?.message);
    return { error: "Could not start the import." };
  }

  const rows: ImportRowResult[] = [];
  const slugsInList = new Set<string>();
  let approved = 0; // games that reached the live state at least once

  for (const [position, entry] of list.entries()) {
    const index = position + 1;
    const parsed = parseGameItem(entry, categories, defaultCategory);
    const report = (status: ImportRowResult["status"], message?: string) =>
      rows.push({ index, title: parsed.title, status, message });

    if (!parsed.ok) {
      report("failed", parsed.error);
      continue;
    }
    const g = parsed.game;

    // ---- duplicates ----
    if (slugsInList.has(g.slug)) {
      report("skipped", `Slug "${g.slug}" appears twice in this import.`);
      continue;
    }
    slugsInList.add(g.slug);

    // The slug is already validated, so it is safe inside the filter.
    const { data: existing, error: existingError } = await supabase
      .from("games")
      .select("id")
      .or(`slug.eq.${g.slug},and(provider.eq.${provider},provider_game_id.eq.${g.slug})`)
      .limit(1);
    if (existingError) {
      console.error("duplicate check failed:", existingError.message);
      report("failed", "Could not check for duplicates.");
      continue;
    }
    if (existing && existing.length > 0) {
      report("skipped", `A game with slug "${g.slug}" already exists.`);
      continue;
    }

    // ---- stage -> approve -> mark pending ----
    const draft = { source: "json-upload", ...g };
    const contentHash = createHash("sha256").update(JSON.stringify(draft)).digest("hex");

    const { data: staged, error: stagedError } = await supabase
      .from("staged_games")
      .insert({
        batch_id: batch.id,
        provider,
        provider_game_id: g.slug,
        raw: draft,
        slug: g.slug,
        title: g.title,
        description: g.description,
        thumbnail_url: g.thumbnailUrl,
        embed_url: g.embedUrl,
        category_id: g.categoryId,
        tags: g.tags,
        devices: g.devices,
        content_hash: contentHash,
        status: "pending",
      })
      .select("id")
      .single();
    if (stagedError || !staged) {
      console.error("staged game failed:", stagedError?.message);
      const duplicate = stagedError?.code === "23505";
      report(
        duplicate ? "skipped" : "failed",
        duplicate ? "Already added before." : "Could not stage the game.",
      );
      continue;
    }

    const { error: approveError } = await supabase.rpc("approve_staged_game", {
      p_staged_id: staged.id,
      p_category_id: g.categoryId,
      p_admin_id: adminId,
      p_slug: g.slug,
    });
    if (approveError) {
      console.error("approve failed:", approveError.message);
      await supabase.from("staged_games").delete().eq("id", staged.id);
      report("failed", approveError.message);
      continue;
    }
    approved += 1;

    if (!(await markPending(supabase, g.slug, g.previewUrl))) {
      report(
        "failed",
        "Added, but it could not be set to Pending and may be LIVE. Check it in Games now.",
      );
      continue;
    }

    if (g.categoryIds.length > 1) {
      const { data: row } = await supabase
        .from("games")
        .select("id")
        .eq("slug", g.slug)
        .maybeSingle();
      const { error: extraError } = row
        ? await supabase.rpc("set_game_categories", {
            p_game_id: row.id,
            p_category_ids: g.categoryIds,
            p_admin_id: adminId,
          })
        : { error: { message: "game not found" } };
      if (extraError) {
        console.error(`extra categories of "${g.slug}" not saved:`, extraError.message);
        report(
          "added",
          "Added, but only the main category was saved. Edit the game to add the rest.",
        );
        continue;
      }
    }
    report("added");
  }

  const added = rows.filter((r) => r.status === "added").length;
  const skipped = rows.filter((r) => r.status === "skipped").length;
  const failed = rows.filter((r) => r.status === "failed").length;

  if (approved === 0) {
    // Nothing was added: do not leave an empty batch behind (staged rows go with it).
    await supabase.from("import_batches").delete().eq("id", batch.id);
  } else {
    await supabase
      .from("import_batches")
      .update({ new_count: added, unchanged_count: skipped, invalid_count: failed })
      .eq("id", batch.id);
  }

  return { rows, added, skipped, failed, approved };
}
