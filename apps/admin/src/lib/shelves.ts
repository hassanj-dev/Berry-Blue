import "server-only";
import { createSecretClient } from "@/lib/supabase/secret";

// One entry per homepage row. "key" must match the section id on the site (lib/home-sections.ts).
export const SHELVES = [
  { key: "trending", title: "Trending now", size: 8 },
  { key: "featured", title: "Featured games", size: 5 },
  { key: "new", title: "New games", size: 12 },
  { key: "multiplayer", title: "Multiplayer games", size: 12 },
  { key: "action", title: "Action games", size: 12 },
  { key: "brain", title: "Puzzle & Brain games", size: 12 },
  { key: "racing", title: "Racing games", size: 12 },
  { key: "beauty", title: "Beauty games", size: 12 },
  { key: "adventure", title: "Adventure games", size: 12 },
  { key: "sports", title: "Sports games", size: 12 },
] as const;

export type ShelfKey = (typeof SHELVES)[number]["key"];

export function isShelfKey(value: string): value is ShelfKey {
  return SHELVES.some((shelf) => shelf.key === value);
}

export type ShelfGame = {
  id: string;
  title: string;
  slug: string;
  thumbnail_url: string | null;
  is_published: boolean;
};

export async function listShelfPicks(shelf: string): Promise<ShelfGame[]> {
  const { data, error } = await createSecretClient()
    .from("shelf_picks")
    .select("position, games(id, title, slug, thumbnail_url, is_published)")
    .eq("shelf", shelf)
    .order("position");

  if (error) throw new Error(`listShelfPicks failed: ${error.message}`);
  return (data ?? []).flatMap((row) => {
    const game = (row as unknown as { games: ShelfGame | null }).games;
    return game ? [game] : [];
  });
}

export async function searchPublishedGames(query: string): Promise<ShelfGame[]> {
  const q = query.trim();
  if (!q) return [];

  const { data, error } = await createSecretClient()
    .from("games")
    .select("id, title, slug, thumbnail_url, is_published")
    .eq("is_published", true)
    .ilike("title", `%${q.replace(/[\\%_]/g, "\\$&")}%`)
    .order("play_count", { ascending: false })
    .limit(12);

  if (error) throw new Error(`searchPublishedGames failed: ${error.message}`);
  return (data ?? []) as ShelfGame[];
}
