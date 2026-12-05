"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { writeAudit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { createSecretClient } from "@/lib/supabase/secret";

const BACK = "/games?tab=pending";

// Deletes ONE pending (not live) game. Live games must be unpublished first.
export async function deletePendingGame(formData: FormData) {
  // First line of every Server Action.
  const admin = await requireAdmin();

  const parsed = z.uuid().safeParse(String(formData.get("gameId") ?? ""));
  if (!parsed.success) redirect(`${BACK}&delete_failed=1`);
  const gameId = parsed.data;

  const supabase = createSecretClient();

  const { data: game, error: findError } = await supabase
    .from("games")
    .select("id, slug, title, provider, is_published")
    .eq("id", gameId)
    .maybeSingle();
  if (findError || !game || game.is_published) redirect(`${BACK}&delete_failed=1`);

  // The is_published = false filter is a second guard: a live game can never be deleted here.
  const { data: removed, error: deleteError } = await supabase
    .from("games")
    .delete()
    .eq("id", game.id)
    .eq("is_published", false)
    .select("id");
  if (deleteError || !removed?.length) {
    console.error(`could not delete game "${game.slug}":`, deleteError?.message);
    redirect(`${BACK}&delete_failed=1`);
  }

  // Remove the old staging rows too, otherwise importing the same slug again says "Already added before".
  const { error: stagedError } = await supabase
    .from("staged_games")
    .delete()
    .eq("provider", game.provider)
    .eq("slug", game.slug);
  if (stagedError) console.error(`staged rows of "${game.slug}" not removed:`, stagedError.message);

  await writeAudit(admin.id, "game.delete", "game", game.id, {
    slug: game.slug,
    title: game.title,
  });

  revalidatePath("/games");
  revalidatePath("/moderation");
  revalidatePath("/overview");
  redirect(`${BACK}&deleted=1`);
}
