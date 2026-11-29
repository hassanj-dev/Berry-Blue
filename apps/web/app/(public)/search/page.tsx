import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { GameCard, GameCardSkeleton } from "@/components/game/GameCard";
import { t } from "@/i18n";
import { searchGames } from "@/lib/games";
import { parseSearchQuery } from "@/lib/search-query";
import { findTagCategories } from "@/lib/tag-categories";

// Search result pages should not show up in Google.
export const metadata: Metadata = {
  title: t("search.title"),
  robots: { index: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main>
      <h1 className="text-2xl font-bold md:text-4xl">{t("search.title")}</h1>
      <div className="mt-4">
        <Suspense fallback={<ResultsSkeleton />}>
          <SearchResults searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function SearchResults({ searchParams }: { searchParams: SearchParams }) {
  const query = parseSearchQuery(await searchParams);

  if (!query) return <p className="text-muted">{t("search.tooShort")}</p>;

  const [games, categories] = await Promise.all([searchGames(query), findTagCategories(query)]);

  if (!games) return <p className="text-muted">{t("search.error")}</p>;
  if (games.length === 0) return <p className="text-muted">{t("search.empty", { query })}</p>;

  return (
    <>
      {categories.length > 0 && (
        <section aria-label="Matching categories" className="mb-4">
          <ul className="flex flex-wrap gap-2">
            {categories.map((category) => (
              <li key={category.slug}>
                <Link
                  href={"/categories/" + category.slug}
                  className="inline-block rounded-full bg-brand/15 px-3 py-1.5 text-sm font-medium text-brand hover:bg-brand/25"
                >
                  {category.name} &rarr;
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="text-sm text-muted" aria-live="polite">
        {t("search.results", { count: games.length, query })}
      </p>
      <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {games.map((game, index) => (
          <li key={game.id}>
            <GameCard game={game} priority={index < 4} />
          </li>
        ))}
      </ul>
    </>
  );
}

function ResultsSkeleton() {
  return (
    <div aria-hidden="true" className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {Array.from({ length: 8 }, (_, i) => (
        <GameCardSkeleton key={i} />
      ))}
    </div>
  );
}
