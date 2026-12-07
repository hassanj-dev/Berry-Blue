import type { MetadataRoute } from "next";
import { getPosts } from "@/lib/blog";
import { getGuides } from "@/lib/content";
import { getCategories, getSitemapGames } from "@/lib/games";
import { siteConfig } from "@/lib/site";
import { getTagCategories } from "@/lib/tag-categories";

// A tag category with fewer games than this is a thin page, so it stays out of the sitemap.
const MIN_TAG_GAMES = 4;

// Test games (demo-color-dash, demo-word-hunt, ...) must never be listed.
const isDemoGame = (slug: string) => slug.startsWith("demo-");

const staticPaths = [
  "",
  "/games",
  "/categories",
  "/collections/trending",
  "/collections/featured",
  "/collections/new",
  "/collections/top-10",
  "/guides",
  "/room",
  "/blog",
  "/faqs",
  "/about",
  "/contact",
  "/privacy-policy",
  "/cookie-policy",
  "/terms-of-service",
];

// Every list is read on its own: if one fails, the rest of the sitemap is still returned.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteConfig.url;
  const [posts, guides, games, tagCategories, categories] = await Promise.all([
    getPosts().catch(() => []),
    getGuides().catch(() => []),
    getSitemapGames(),
    getTagCategories().catch(() => []),
    getCategories(),
  ]);

  // Main categories, and tag categories with enough games. A slug in both is listed once.
  const categorySlugs = new Set([
    ...categories.map((category) => category.slug),
    ...tagCategories
      .filter((category) => category.gameCount >= MIN_TAG_GAMES)
      .map((category) => category.slug),
  ]);

  return [
    ...staticPaths.map((path) => ({ url: base + path })),
    ...[...categorySlugs].map((slug) => ({ url: base + "/categories/" + slug })),
    ...posts.map((post) => ({
      url: base + "/blog/" + post.slug,
      lastModified: new Date(post.published_at),
    })),
    ...guides.map((guide) => ({ url: base + "/guides/" + guide.slug })),
    ...games
      .filter((game) => !isDemoGame(game.slug))
      .map((game) => ({
        url: base + "/game/" + game.slug,
        ...(game.createdAt ? { lastModified: new Date(game.createdAt) } : {}),
      })),
  ];
}
