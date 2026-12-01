import type { MetadataRoute } from "next";
import { getPosts } from "@/lib/blog";
import { getGuides } from "@/lib/content";
import { getCategories, getGamesPage } from "@/lib/games";
import { siteConfig } from "@/lib/site";
import { getTagCategories } from "@/lib/tag-categories";

const staticPaths = [
  "",
  "/games",
  "/categories",
  "/guides",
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
    getGamesPage("new", 1, {}, 1000).catch(() => null),
    getTagCategories().catch(() => []),
    getCategories(),
  ]);

  const categorySlugs = new Set([...categories, ...tagCategories].map((category) => category.slug));

  return [
    ...staticPaths.map((path) => ({ url: `${base}${path}` })),
    // Main categories, and tag categories that have games. A slug in both is listed once.
    ...[...categorySlugs].map((slug) => ({ url: `${base}/categories/${slug}` })),
    ...posts.map((post) => ({
      url: `${base}/blog/${post.slug}`,
      lastModified: new Date(post.published_at),
    })),
    ...guides.map((guide) => ({ url: `${base}/guides/${guide.slug}` })),
    ...(games?.games ?? []).map((game) => ({ url: `${base}/game/${game.slug}` })),
  ];
}
