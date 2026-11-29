import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { siteConfig } from "@/lib/site";

// Poki-style categories that come from game TAGS (table tag_categories, see update-18-tag-categories.sql).
// A game belongs to a tag category when its tags contain the category slug.

export type TagCategory = {
  slug: string;
  name: string;
  imageUrl: string | null;
  gameCount: number;
};

const SLUG_PATTERN = /^[a-z0-9-]+$/;

function parseRow(row: unknown): TagCategory | null {
  const r = row as Record<string, unknown>;
  if (typeof r.slug !== "string" || !SLUG_PATTERN.test(r.slug)) return null;
  if (typeof r.name !== "string" || r.name.trim() === "") return null;

  return {
    slug: r.slug,
    name: r.name.trim(),
    imageUrl:
      typeof r.image_url === "string" && /^https?:\/\//.test(r.image_url) ? r.image_url : null,
    gameCount: Number(r.game_count) || 0,
  };
}

// Rule: "use cache" functions THROW on error; the wrapper below catches it and returns an empty list.
async function loadTagCategories(): Promise<TagCategory[]> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 300, expire: 3600 });
  cacheTag("games");

  const { data, error } = await createPublicClient()
    .from("tag_category_counts")
    .select("slug, name, image_url, sort_order, game_count")
    .order("sort_order")
    .order("name");

  if (error) throw new Error(`getTagCategories failed: ${error.message}`);

  const list: TagCategory[] = [];
  for (const row of data ?? []) {
    const parsed = parseRow(row);
    if (parsed) list.push(parsed);
  }
  return list;
}

// Every category in the table, with its game count (the count can be 0).
export async function getAllTagCategories(): Promise<TagCategory[]> {
  try {
    return await loadTagCategories();
  } catch (error) {
    console.error(error);
    return [];
  }
}

// Only categories with at least one published game (used for search, links and the sitemap).
export async function getTagCategories(): Promise<TagCategory[]> {
  const all = await getAllTagCategories();
  return all.filter((category) => category.gameCount > 0);
}

export async function getTagCategory(slug: string): Promise<TagCategory | null> {
  if (!SLUG_PATTERN.test(slug)) return null;
  const all = await getAllTagCategories();
  return all.find((category) => category.slug === slug) ?? null;
}

// "Animal games" -> "animal", "Games for Boys" -> "boys", "Dress Up games" -> "dressup".
function compact(value: string) {
  return value
    .toLowerCase()
    .replace(/^games for /, "")
    .replace(/\s+games?$/, "")
    .replace(/[^a-z0-9]/g, "");
}

// What a visitor typed ("animal games", "dress up") as possible tag slugs: ["animal-games", "animal"].
export function searchTagCandidates(query: string): string[] {
  const q = query.trim().toLowerCase().replace(/\s+/g, " ");
  const stripped = q
    .replace(/^games? for /, "")
    .replace(/ games?$/, "")
    .trim();

  const slugs = new Set<string>();
  for (const value of [q, stripped]) {
    const slug = value.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    if (slug && slug.length <= 60 && SLUG_PATTERN.test(slug)) slugs.add(slug);
  }
  return [...slugs];
}

// Tag categories that match what a visitor typed: exact name first, then names that start with it.
export async function findTagCategories(query: string, limit = 3): Promise<TagCategory[]> {
  const needle = compact(query);
  if (needle.length < 2) return [];

  const all = await getTagCategories();
  const exact = all.filter(
    (category) => compact(category.name) === needle || category.slug.replace(/-/g, "") === needle,
  );
  const starts = all.filter(
    (category) => !exact.includes(category) && compact(category.name).startsWith(needle),
  );
  return [...exact, ...starts].slice(0, limit);
}

// "dress-up" -> "Dress up games" when the tag has no row in tag_categories.
export function tagDisplayName(slug: string, category?: Pick<TagCategory, "name"> | null) {
  if (category) return category.name;
  const words = slug.replace(/-/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1) + " games";
}

export function tagDescription(name: string, total: number | null) {
  if (total === null) {
    return `Play free ${name} online on ${siteConfig.name}. No download and no sign-up, works on mobile and desktop.`;
  }
  const noun = total === 1 ? "game" : "games";
  return `Play free ${name} online. Choose from ${total} ${noun} on ${siteConfig.name}. No download and no sign-up, works on mobile and desktop.`;
}
