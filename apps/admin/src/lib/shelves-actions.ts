"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { refreshSite } from "@/lib/refresh-site";
import { isShelfKey } from "@/lib/shelves";
import { createSecretClient } from "@/lib/supabase/secret";

const UUID = /^[0-9a-f-]{36}$/i;

function read(formData: FormData) {
  const shelf = String(formData.get("shelf") ?? "");
  const gameId = String(formData.get("gameId") ?? "");
  if (!isShelfKey(shelf) || !UUID.test(gameId)) throw new Error("Invalid request");
  return { shelf, gameId };
}

async function done(admin: unknown, action: string, shelf: string, gameId: string) {
  const adminId =
    admin && typeof admin === "object" && "id" in admin
      ? String((admin as { id: unknown }).id)
      : null;
  if (adminId) await writeAudit(adminId, action, "shelf", gameId, { shelf });
  await refreshSite(["games"]);
  revalidatePath("/categories");
}

export async function addShelfPick(formData: FormData) {
  const admin = await requireAdmin();
  const { shelf, gameId } = read(formData);
  const db = createSecretClient();

  const { data: last } = await db
    .from("shelf_picks")
    .select("position")
    .eq("shelf", shelf)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { error } = await db
    .from("shelf_picks")
    .upsert(
      { shelf, game_id: gameId, position: (last?.position ?? -1) + 1 },
      { onConflict: "shelf,game_id", ignoreDuplicates: true },
    );
  if (error) throw new Error(error.message);
  await done(admin, "shelf.add", shelf, gameId);
}

export async function removeShelfPick(formData: FormData) {
  const admin = await requireAdmin();
  const { shelf, gameId } = read(formData);
  const { error } = await createSecretClient()
    .from("shelf_picks")
    .delete()
    .eq("shelf", shelf)
    .eq("game_id", gameId);
  if (error) throw new Error(error.message);
  await done(admin, "shelf.remove", shelf, gameId);
}

export async function moveShelfPick(formData: FormData) {
  const admin = await requireAdmin();
  const { shelf, gameId } = read(formData);
  const direction = formData.get("direction") === "up" ? -1 : 1;
  const db = createSecretClient();

  const { data, error } = await db
    .from("shelf_picks")
    .select("game_id")
    .eq("shelf", shelf)
    .order("position");
  if (error) throw new Error(error.message);

  const ids = (data ?? []).map((row) => row.game_id as string);
  const from = ids.indexOf(gameId);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= ids.length) return;

  [ids[from], ids[to]] = [ids[to]!, ids[from]!];
  const { error: saveError } = await db.from("shelf_picks").upsert(
    ids.map((id, position) => ({ shelf, game_id: id, position })),
    { onConflict: "shelf,game_id" },
  );
  if (saveError) throw new Error(saveError.message);
  await done(admin, "shelf.move", shelf, gameId);
}
