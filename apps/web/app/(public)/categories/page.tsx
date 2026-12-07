import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CategoryGrid } from "@/components/game/CategoryGrid";
import { CollectionTiles } from "@/components/home/CollectionTiles";
import { Pagination } from "@/components/game/Pagination";
import { JsonLd } from "@/components/site/JsonLd";
import { getCategoryTiles } from "@/lib/category-tiles";
import { siteConfig } from "@/lib/site";

const PAGE_SIZE = 24;
const MOBILE_PAGE_SIZE = 12;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function pageOf(params: Record<string, string | string[] | undefined>) {
  const raw = Array.isArray(params.page) ? params.page[0] : params.page;
  const number = Number(raw);
  return Number.isInteger(number) && number >= 1 ? number : 1;
}

const hrefFor = (page: number) => (page <= 1 ? "/categories" : "/categories?page=" + page);

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const page = pageOf(await searchParams);
  const suffix = page > 1 ? ` - Page ${page}` : "";

  return {
    title: { absolute: `All Game Categories${suffix} - Free Online Games | ${siteConfig.name}` },
    description: `Browse every game category on ${siteConfig.name}: action, racing, puzzle, 3D, 2 player, animal, cooking and more. All free to play online, no download.`,
    alternates: { canonical: hrefFor(page) },
  };
}

export default function CategoriesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="p-4 md:p-6">
      <h1 className="text-xl font-bold md:text-3xl">All categories</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        Pick a category and play free online games right in your browser. Looking for something
        specific? Search for it below.
      </p>
      <div className="mt-4">
        <Suspense fallback={<GridSkeleton />}>
          <CategoriesContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function CategoriesContent({ searchParams }: { searchParams: SearchParams }) {
  const page = pageOf(await searchParams);
  // Empty categories are hidden. Most games first; equal counts stay A to Z.
  // A null count means it could not be read, so that category stays visible.
  const tiles = (await getCategoryTiles())
    .filter((tile) => tile.gameCount !== 0)
    .sort((a, b) => (b.gameCount ?? 0) - (a.gameCount ?? 0));

  if (tiles.length === 0) return <p className="text-muted">No categories yet.</p>;

  const pageCount = Math.max(1, Math.ceil(tiles.length / PAGE_SIZE));
  const mobilePageCount = Math.max(1, Math.ceil(tiles.length / MOBILE_PAGE_SIZE));
  if (page > mobilePageCount) redirect(hrefFor(mobilePageCount));
  const desktopPage = Math.min(page, pageCount);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "All game categories",
    url: siteConfig.url + hrefFor(page),
    mainEntity: {
      "@type": "ItemList",
      itemListElement: tiles.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((tile, index) => ({
        "@type": "ListItem",
        position: (page - 1) * PAGE_SIZE + index + 1,
        name: tile.name,
        url: siteConfig.url + tile.href,
      })),
    },
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      {page === 1 ? (
        <>
          <Suspense fallback={null}>
            <CollectionTiles />
          </Suspense>
          <h2 className="mb-3 text-lg font-semibold">Categories</h2>
        </>
      ) : null}
      <CategoryGrid
        tiles={tiles}
        page={page}
        footer={
          <Pagination
            sort="popular"
            filters={{}}
            page={desktopPage}
            pageCount={pageCount}
            hrefFor={hrefFor}
          />
        }
        mobileFooter={
          <Pagination
            sort="popular"
            filters={{}}
            page={page}
            pageCount={mobilePageCount}
            hrefFor={hrefFor}
          />
        }
      />
    </>
  );
}

function GridSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8"
    >
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i} className="aspect-[4/3] animate-pulse rounded-xl bg-border" />
      ))}
    </div>
  );
}
