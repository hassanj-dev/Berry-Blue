import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";

export type CategoryStats = {
  // Published games per main category id.
  counts: Record<string, number>;
  // Thumbnail of the most played game, keyed by main category id and by tag.
  thumbs: Record<string, string>;
};

// One pass over the published games, most played first.
async function loadStats(): Promise<CategoryStats> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 300, expire: 3600 });
  cacheTag("games");

  const supabase = createPublicClient();
  const counts = new Map<string, number>();
  const thumbs = new Map<string, string>();
  const PAGE = 1000;

  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("games")
      .select("category_id, tags, thumbnail_url, game_categories(category_id)")
      .eq("is_published", true)
      .order("play_count", { ascending: false })
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`getCategoryStats failed: ${error.message}`);

    const rows = data ?? [];
    for (const row of rows) {
      const joined: string[] = Array.isArray(row.game_categories)
        ? row.game_categories.map((c: { category_id: unknown }) => String(c.category_id))
        : [];
      const ids = joined.length > 0 ? [...new Set(joined)] : [String(row.category_id)];
      for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
      const thumb = typeof row.thumbnail_url === "string" ? row.thumbnail_url : "";
      if (!thumb) continue;
      const tags = Array.isArray(row.tags) ? row.tags.map(String) : [];
      for (const key of [...ids, ...tags]) {
        if (!thumbs.has(key)) thumbs.set(key, thumb);
      }
    }
    if (rows.length < PAGE) break;
  }

  return { counts: Object.fromEntries(counts), thumbs: Object.fromEntries(thumbs) };
}

// null = the games could not be read.
export async function getCategoryStats(): Promise<CategoryStats | null> {
  try {
    return await loadStats();
  } catch (error) {
    console.error(error);
    return null;
  }
}
