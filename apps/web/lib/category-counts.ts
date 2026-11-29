import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";

// Published games per main category (tag categories already come with a count).
async function loadCounts(ids: string[]): Promise<Record<string, number>> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 300, expire: 3600 });
  cacheTag("games");

  const supabase = createPublicClient();
  const entries = await Promise.all(
    ids.map(async (id) => {
      const { count, error } = await supabase
        .from("games")
        .select("id", { count: "exact", head: true })
        .eq("category_id", id)
        .eq("is_published", true);
      if (error) throw new Error(`getCategoryCounts failed: ${error.message}`);
      return [id, count ?? 0] as const;
    }),
  );
  return Object.fromEntries(entries);
}

export async function getCategoryCounts(ids: string[]): Promise<Record<string, number>> {
  try {
    return await loadCounts(ids);
  } catch (error) {
    console.error(error);
    return {};
  }
}
