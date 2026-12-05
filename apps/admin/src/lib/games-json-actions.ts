"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { writeAudit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { prepareImport, processGames } from "@/lib/games-json-core";
import { MAX_FILE_BYTES, extractList } from "@/lib/games-json-parse";
import { refreshSite } from "@/lib/refresh-site";

export type ImportRowResult = {
  index: number;
  title: string;
  status: "added" | "skipped" | "failed";
  message?: string;
};

export type ImportJsonState = {
  error: string | null;
  done: boolean;
  added: number;
  skipped: number;
  failed: number;
  rows: ImportRowResult[];
};

const emptyState = (error: string | null): ImportJsonState => ({
  error,
  done: false,
  added: 0,
  skipped: 0,
  failed: 0,
  rows: [],
});

// ---------------------------------------------------------------------------
// One .json file (the form with the file box).
// ---------------------------------------------------------------------------
export async function importGamesJson(
  _previous: ImportJsonState,
  formData: FormData,
): Promise<ImportJsonState> {
  // First line of every Server Action.
  const admin = await requireAdmin();

  const provider = String(formData.get("provider") ?? "").trim();
  const fallbackCategory = String(formData.get("categoryId") ?? "").trim();
  const file = formData.get("file");

  if (!(file instanceof File) || file.size === 0) return emptyState("Choose a .json file.");
  if (file.size > MAX_FILE_BYTES) return emptyState("The file must be smaller than 2 MB.");

  const extracted = extractList(await file.text());
  if ("error" in extracted) return emptyState(extracted.error);

  const prepared = await prepareImport(provider, fallbackCategory);
  if (!prepared.ok) return emptyState(prepared.error);

  const result = await processGames(prepared.ctx, admin.id, extracted.list);
  if ("error" in result) return emptyState(result.error);
  const { rows, added, skipped, failed, approved } = result;

  await writeAudit(admin.id, "game.json_import", "game", null, {
    provider,
    file: file.name,
    added,
    skipped,
    failed,
  });

  revalidatePath("/games");
  revalidatePath("/moderation");
  revalidatePath("/overview");
  // Also refresh when a game could not be hidden again, so the public site never keeps a stale copy.
  if (approved > 0) await refreshSite(["games"]);

  // Games were added and nothing failed: go straight to Games > Pending.
  // Skipped duplicates are harmless, so they only show as a number there.
  // If something failed, stay here so the admin can read the reasons.
  if (added > 0 && failed === 0) {
    redirect(`/games?tab=pending&imported=${added}&skipped=${skipped}`);
  }

  return { error: null, done: true, added, skipped, failed, rows };
}

// ---------------------------------------------------------------------------
// ZIP of .json files. The browser opens the zip and sends the games in small
// batches, one call per batch, so no request gets big and no call runs for long.
// This action never redirects: the form shows the progress and the total.
// ---------------------------------------------------------------------------
export type ZipBatchResult = {
  error: string | null;
  added: number;
  skipped: number;
  failed: number;
  rows: ImportRowResult[];
};

const MAX_BATCH_GAMES = 50;

const batchError = (error: string): ZipBatchResult => ({
  error,
  added: 0,
  skipped: 0,
  failed: 0,
  rows: [],
});

export async function importGamesBatch(
  provider: string,
  fallbackCategory: string,
  items: unknown[],
  sourceName: string,
): Promise<ZipBatchResult> {
  // First line of every Server Action.
  const admin = await requireAdmin();

  if (!Array.isArray(items) || items.length === 0) return batchError("Nothing to import.");
  if (items.length > MAX_BATCH_GAMES) {
    return batchError(`At most ${MAX_BATCH_GAMES} games per batch.`);
  }

  const prepared = await prepareImport(
    String(provider ?? "").trim(),
    String(fallbackCategory ?? "").trim(),
  );
  if (!prepared.ok) return batchError(prepared.error);

  // The games are checked again here with the same rules: nothing from the browser is trusted.
  const result = await processGames(prepared.ctx, admin.id, items);
  if ("error" in result) return batchError(result.error);
  const { rows, added, skipped, failed, approved } = result;

  await writeAudit(admin.id, "game.json_import", "game", null, {
    provider: prepared.ctx.provider,
    file: String(sourceName ?? "").slice(0, 200),
    added,
    skipped,
    failed,
  });

  revalidatePath("/games");
  revalidatePath("/moderation");
  revalidatePath("/overview");
  if (approved > 0) await refreshSite(["games"]);

  return { error: null, added, skipped, failed, rows };
}
