import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";

// slug -> image set in the admin.
// "use cache" functions throw on error; the wrapper below returns an empty list.
async function loadCategoryImages(): Promise<Record<string, string>> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 300, expire: 3600 });
  cacheTag("games");

  const { data, error } = await createPublicClient()
    .from("category_images")
    .select("slug, image_url");
  if (error) throw new Error(`getCategoryImages failed: ${error.message}`);

  return Object.fromEntries((data ?? []).map((r) => [String(r.slug), String(r.image_url)]));
}

export async function getCategoryImages(): Promise<Record<string, string>> {
  try {
    return await loadCategoryImages();
  } catch (error) {
    console.error(error);
    return {};
  }
}
