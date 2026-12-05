"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { writeAudit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { refreshSite } from "@/lib/refresh-site";
import { createSecretClient } from "@/lib/supabase/secret";

const MAX_BULK = 100;
const idSchema = z.uuid();

type Supabase = ReturnType<typeof createSecretClient>;

// Deletes every file inside one folder of a bucket (best effort: a failure is only logged).
async function removeFolderFiles(supabase: Supabase, bucket: string, folder: string) {
  const { data, error } = await supabase.storage.from(bucket).list(folder, { limit: 100 });
  if (error) {
    console.warn(`could not list ${bucket}/${folder}:`, error.message);
    return;
  }
  // Folders have no id, files do.
  const paths = (data ?? []).filter((f) => f.id).map((f) => `${folder}/${f.name}`);
  if (paths.length === 0) return;

  const { error: removeError } = await supabase.storage.from(bucket).remove(paths);
  if (removeError)
    console.warn(`could not remove files of ${bucket}/${folder}:`, removeError.message);
}

// Deletes the selected games (Pending or Published), at most 100 per call.
export async function deleteSelectedGames(formData: FormData) {
  // First line of every Server Action.
  const admin = await requireAdmin();

  const tab = formData.get("tab") === "pending" ? "pending" : "published";
  const categoryRaw = String(formData.get("category") ?? "");
  const back =
    "/games?tab=" +
    tab +
    (idSchema.safeParse(categoryRaw).success ? "&category=" + categoryRaw : "");

  const ids = [...new Set(formData.getAll("ids").map(String))];
  if (ids.length === 0) redirect(`${back}&bulk_failed=none`);
  if (ids.length > MAX_BULK) redirect(`${back}&bulk_failed=too_many`);
  if (!ids.every((id) => idSchema.safeParse(id).success)) redirect(`${back}&bulk_failed=invalid`);

  const supabase = createSecretClient();

  const { data: found, error: findError } = await supabase
    .from("games")
    .select("id, slug, title, provider, is_published")
    .in("id", ids);
  if (findError || !found || found.length === 0) {
    console.error("bulk delete: games not found:", findError?.message);
    redirect(`${back}&bulk_failed=1`);
  }

  // game_health, game_thumbnails and game_reports go with the game (on delete cascade).
  const { data: removed, error: deleteError } = await supabase
    .from("games")
    .delete()
    .in(
      "id",
      found.map((g) => g.id as string),
    )
    .select("id");
  if (deleteError) {
    console.error("bulk delete failed:", deleteError.message);
    redirect(`${back}&bulk_failed=1`);
  }

  const removedIds = new Set((removed ?? []).map((r) => r.id as string));
  const gone = found.filter((g) => removedIds.has(g.id as string));

  // Old staging rows too, otherwise importing the same slug again says "Already added before".
  for (const game of gone) {
    const { error } = await supabase
      .from("staged_games")
      .delete()
      .eq("provider", game.provider as string)
      .eq("slug", game.slug as string);
    if (error) console.error(`staged rows of "${game.slug}" not removed:`, error.message);
  }

  // Storage files of the deleted games (thumbnails and preview videos), 10 games at a time.
  for (let i = 0; i < gone.length; i += 10) {
    await Promise.all(
      gone
        .slice(i, i + 10)
        .flatMap((game) => [
          removeFolderFiles(supabase, "thumbnails", `games/${game.id as string}`),
          removeFolderFiles(supabase, "previews", `games/${game.id as string}`),
          removeFolderFiles(supabase, "thumbnails", `mobile/${game.id as string}`),
        ]),
    );
  }

  await writeAudit(admin.id, "game.bulk_delete", "game", null, {
    count: gone.length,
    games: gone.map((g) => ({ slug: g.slug, title: g.title, was_live: g.is_published })),
  });

  revalidatePath("/games");
  revalidatePath("/moderation");
  revalidatePath("/overview");
  if (gone.some((g) => g.is_published)) await refreshSite(["games"]);

  redirect(`${back}&bulk_deleted=${gone.length}&bulk_skipped=${ids.length - gone.length}`);
}
