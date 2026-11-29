import type { Metadata } from "next";
import { Suspense } from "react";
import { CategoryGrid, type CategoryTile } from "@/components/game/CategoryGrid";
import { JsonLd } from "@/components/site/JsonLd";
import { getCategories } from "@/lib/games";
import { siteConfig } from "@/lib/site";
import { getAllTagCategories } from "@/lib/tag-categories";

export const metadata: Metadata = {
  title: { absolute: `All Game Categories - Free Online Games | ${siteConfig.name}` },
  description: `Browse every game category on ${siteConfig.name}: action, racing, puzzle, 3D, 2 player, animal, cooking and more. All free to play online, no download.`,
  alternates: { canonical: "/categories" },
};

const withGames = (name: string) => (/games?$/i.test(name) ? name : name + " games");
const sortKey = (name: string) => name.replace(/^[^a-z0-9]+/i, "").toLowerCase();

export default function CategoriesPage() {
  return (
    <main>
      <h1 className="text-xl font-bold md:text-3xl">All categories</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        Pick a category and play free online games right in your browser. Looking for something
        specific? Search for it below.
      </p>
      <div className="mt-4">
        <Suspense fallback={<GridSkeleton />}>
          <CategoriesContent />
        </Suspense>
      </div>
    </main>
  );
}

async function CategoriesContent() {
  const [categories, tagCategories] = await Promise.all([getCategories(), getAllTagCategories()]);

  // A slug that is both a sidebar category and a tag category is shown once (as the sidebar category).
  const mainSlugs = new Set(categories.map((category) => category.slug));

  const tiles: CategoryTile[] = [
    ...categories.map((category) => ({
      slug: category.slug,
      name: withGames(category.name),
      href: "/category/" + category.slug,
      imageUrl: null,
    })),
    ...tagCategories
      .filter((category) => !mainSlugs.has(category.slug))
      .map((category) => ({
        slug: category.slug,
        name: category.name,
        href: "/tag/" + category.slug,
        imageUrl: category.imageUrl,
      })),
  ].sort((a, b) => sortKey(a.name).localeCompare(sortKey(b.name), "en"));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "All game categories",
    url: siteConfig.url + "/categories",
    mainEntity: {
      "@type": "ItemList",
      itemListElement: tiles.slice(0, 100).map((tile, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: tile.name,
        url: siteConfig.url + tile.href,
      })),
    },
  };

  if (tiles.length === 0) return <p className="text-muted">No categories yet.</p>;

  return (
    <>
      <JsonLd data={jsonLd} />
      <CategoryGrid tiles={tiles} />
    </>
  );
}

function GridSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7"
    >
      {Array.from({ length: 24 }, (_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-xl bg-border" />
      ))}
    </div>
  );
}
