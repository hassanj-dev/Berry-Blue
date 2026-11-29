import { getCategoryImages } from "@/lib/category-images";
import { getCategoryStats } from "@/lib/category-stats";
import { getCategories } from "@/lib/games";
import { getAllTagCategories } from "@/lib/tag-categories";

// One list of every category (the sidebar ones and the tag ones) for /categories and the sidebar menu.
export type CategoryTile = {
  slug: string;
  name: string;
  href: string;
  imageUrl: string | null;
  // null when the count could not be read.
  gameCount: number | null;
};

const withGames = (name: string) => (/games?$/i.test(name) ? name : name + " games");
const sortKey = (name: string) => name.replace(/^[^a-z0-9]+/i, "").toLowerCase();

export async function getCategoryTiles(): Promise<CategoryTile[]> {
  const [categories, tagCategories, images, stats] = await Promise.all([
    getCategories(),
    getAllTagCategories(),
    getCategoryImages(),
    getCategoryStats(),
  ]);

  // A slug that is both a sidebar category and a tag category is listed once (as the sidebar category).
  const mainSlugs = new Set(categories.map((category) => category.slug));

  return [
    ...categories.map((category) => ({
      slug: category.slug,
      name: withGames(category.name),
      href: "/categories/" + category.slug,
      imageUrl: images[category.slug] ?? stats?.thumbs[category.id] ?? null,
      gameCount: stats ? (stats.counts[category.id] ?? 0) : null,
    })),
    ...tagCategories
      .filter((category) => !mainSlugs.has(category.slug))
      .map((category) => ({
        slug: category.slug,
        name: category.name,
        href: "/categories/" + category.slug,
        imageUrl: images[category.slug] ?? stats?.thumbs[category.slug] ?? category.imageUrl,
        gameCount: category.gameCount,
      })),
  ].sort((a, b) => sortKey(a.name).localeCompare(sortKey(b.name), "en"));
}
