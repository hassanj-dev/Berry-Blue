import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Fragment, Suspense } from "react";
import { AdSlot } from "@/components/ads/AdSlot";
import { GameCard, GameCardSkeleton } from "@/components/game/GameCard";
import { GamesFilterBar, SortMenu } from "@/components/game/GamesFilterBar";
import { Pagination } from "@/components/game/Pagination";
import { t } from "@/i18n";
import { getCategories, getGamesPage } from "@/lib/games";
import { PAGE_SIZE, parseGamesQuery, type GamesFilters, type SortName } from "@/lib/games-query";
import { getAllTagCategories } from "@/lib/tag-categories";
import { getTags } from "@/lib/tags";

export const metadata: Metadata = {
  title: "All Free Online Games - Play Instantly",
  description:
    "Browse every free online game on BerryBlue. Sort by trending, new or most played and filter by category or device. No download, no sign-up.",
  // Sorted, filtered and paged views all point to this one address.
  alternates: { canonical: "/games" },
};

// One ad row after every 12 games.
const FEED_EVERY = 12;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function GamesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main>
      <h1 className="text-xl font-bold md:text-3xl">{t("games.title")}</h1>
      <div className="mt-4">
        <Suspense fallback={<GamesGridSkeleton />}>
          <GamesContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function GamesContent({ searchParams }: { searchParams: SearchParams }) {
  const query = parseGamesQuery(await searchParams);
  const [categories, tags, tagCategories] = await Promise.all([
    getCategories(),
    getTags(),
    getAllTagCategories(),
  ]);

  // Only values that really exist reach the database (and the cache).
  const filters: GamesFilters = {
    category: categories.some((c) => c.slug === query.category) ? query.category : undefined,
    device: query.device,
    tag:
      tags.some((option) => option.tag === query.tag) ||
      tagCategories.some((option) => option.slug === query.tag)
        ? query.tag
        : undefined,
  };
  const hasFilters = Boolean(filters.category || filters.device || filters.tag);

  const { sort, page } = query;
  const result = await getGamesPage(sort, page, filters);

  return (
    <div className="flex flex-col gap-4">
      <GamesFilterBar
        sort={sort}
        filters={filters}
        categories={categories}
        tags={tags}
        tagCategories={tagCategories}
      />
      <ResultsBody
        sort={sort}
        page={page}
        filters={filters}
        hasFilters={hasFilters}
        result={result}
      />
    </div>
  );
}

function ResultsBody({
  sort,
  page,
  filters,
  hasFilters,
  result,
}: {
  sort: SortName;
  page: number;
  filters: GamesFilters;
  hasFilters: boolean;
  result: Awaited<ReturnType<typeof getGamesPage>>;
}) {
  if (!result) return <p className="text-muted">{t("games.error")}</p>;
  if (page > result.pageCount) notFound();

  const from = (page - 1) * PAGE_SIZE + 1;
  const to = from + result.games.length - 1;

  return (
    <>
      {result.total === 0 ? (
        <p className="text-muted">{hasFilters ? t("games.noMatch") : t("games.empty")}</p>
      ) : (
        <>
          <div className="relative flex items-center justify-between gap-3">
            <p className="text-sm text-muted">
              {t("games.showing", { from, to, total: result.total })}
            </p>
            <div className="sm:hidden">
              <SortMenu sort={sort} filters={filters} variant="plain" />
            </div>
          </div>
          <ul className="grid grid-cols-2 min-[460px]:grid-cols-3 gap-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {result.games.map((game, index) => (
              <Fragment key={game.id}>
                <li>
                  <GameCard game={game} priority={index < 4} />
                </li>
                {/* Never the last row: the pagination buttons come right after the grid. */}
                {(index + 1) % FEED_EVERY === 0 && index + 1 < result.games.length ? (
                  <AdSlot zone="feed" inList />
                ) : null}
              </Fragment>
            ))}
          </ul>
          <Pagination sort={sort} filters={filters} page={page} pageCount={result.pageCount} />
        </>
      )}
    </>
  );
}

function GamesGridSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="grid grid-cols-2 min-[460px]:grid-cols-3 gap-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
    >
      {Array.from({ length: PAGE_SIZE }, (_, i) => (
        <GameCardSkeleton key={i} />
      ))}
    </div>
  );
}
