import { ArrowLeft, Gamepad2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { GameCard, GameCardSkeleton } from "@/components/game/GameCard";
import { Pagination } from "@/components/game/Pagination";
import { JsonLd } from "@/components/site/JsonLd";
import { getCollection, getCollectionGames } from "@/lib/collections";
import { parseGamesQuery } from "@/lib/games-query";
import { siteConfig } from "@/lib/site";

type Params = Promise<{ slug: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const PER_PAGE = 24;
const GRID = "grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6";

const hrefOf = (slug: string, page: number) =>
  "/collections/" + slug + (page > 1 ? "?page=" + page : "");

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}): Promise<Metadata> {
  const { slug } = await params;
  const collection = getCollection(slug);
  if (!collection) return { title: "Not found", robots: { index: false } };

  const { page } = parseGamesQuery({ page: (await searchParams).page });
  const title = `${collection.title}${page > 1 ? ` - Page ${page}` : ""} - Play Free Online | ${siteConfig.name}`;
  const canonical = hrefOf(slug, page);

  return {
    title: { absolute: title },
    description: collection.description,
    alternates: { canonical },
    openGraph: {
      type: "website",
      siteName: siteConfig.name,
      title,
      description: collection.description,
      url: canonical,
    },
  };
}

export default function CollectionPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  return (
    <main className="p-4 md:p-6">
      <Suspense fallback={<ListSkeleton />}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Content({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const { slug } = await params;
  const collection = getCollection(slug);
  if (!collection) notFound();

  const { page } = parseGamesQuery({ page: (await searchParams).page });
  const all = await getCollectionGames(collection);
  const pageCount = Math.max(1, Math.ceil(all.length / PER_PAGE));
  if (all.length > 0 && page > pageCount) redirect(hrefOf(slug, pageCount));

  const start = (page - 1) * PER_PAGE;
  const games = all.slice(start, start + PER_PAGE);

  return (
    <div className="flex flex-col gap-5">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: collection.title,
          url: siteConfig.url + "/collections/" + slug,
          mainEntity: {
            "@type": "ItemList",
            itemListElement: games.map((game, index) => ({
              "@type": "ListItem",
              position: start + index + 1,
              url: siteConfig.url + "/game/" + game.slug,
              name: game.title,
            })),
          },
        }}
      />

      <div>
        <Link
          href="/categories"
          className="mb-3 inline-flex h-9 items-center gap-1.5 rounded-lg pr-2 text-sm text-muted transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-[#0000FF]"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Categories
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold md:text-4xl">{collection.title}</h1>
          {all.length > 0 ? (
            <span className="rounded-full bg-[#0000FF] px-2.5 py-1 text-xs font-semibold text-white">
              {all.length} {all.length === 1 ? "game" : "games"}
            </span>
          ) : null}
        </div>
        <p className="mt-2 max-w-2xl text-sm text-muted">{collection.description}</p>
      </div>

      {games.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-12 text-center">
          <Gamepad2 size={40} strokeWidth={1.5} aria-hidden="true" className="text-muted" />
          <p className="text-lg font-semibold">No games here yet</p>
          <Link
            href="/games"
            className="inline-flex h-10 items-center rounded-lg bg-[#0000FF] px-4 text-sm font-medium text-white transition hover:brightness-125"
          >
            Browse all games
          </Link>
        </div>
      ) : (
        <>
          <ul className={GRID}>
            {games.map((game, index) => (
              <li key={game.id}>
                <GameCard
                  game={game}
                  priority={index < 4}
                  {...(collection.ranked ? { rank: start + index + 1 } : {})}
                />
              </li>
            ))}
          </ul>
          {pageCount > 1 ? (
            <Pagination
              sort="popular"
              filters={{}}
              page={page}
              pageCount={pageCount}
              hrefFor={(target) => hrefOf(slug, target)}
            />
          ) : null}
        </>
      )}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div aria-hidden="true" className={GRID}>
      {Array.from({ length: 12 }, (_, i) => (
        <GameCardSkeleton key={i} />
      ))}
    </div>
  );
}
