import { ArrowLeft, Gamepad2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { FilterMenu } from "@/components/game/FilterMenu";
import { GameCard, GameCardSkeleton } from "@/components/game/GameCard";
import { Pagination } from "@/components/game/Pagination";
import { JsonLd } from "@/components/site/JsonLd";
import { t } from "@/i18n";
import { getCategoryContent, getCategoryIntro } from "@/lib/category-intro";
import { getCategoryTiles } from "@/lib/category-tiles";
import { cn } from "@/lib/cn";
import { getCategoryBySlug, getGamesPage, type ListSort } from "@/lib/games";
import { parseGamesQuery } from "@/lib/games-query";
import { siteConfig } from "@/lib/site";
import { getTagCategory, tagDescription, tagDisplayName } from "@/lib/tag-categories";

type Params = Promise<{ slug: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const PER_PAGE = 24;
const GRID = "grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6";
const SORT_OPTIONS: { value: ListSort; label: string }[] = [
  { value: "popular", label: "Popular" },
  { value: "new", label: "Newest" },
  { value: "az", label: "A-Z" },
];

function sortOf(value: string | string[] | undefined): ListSort {
  return SORT_OPTIONS.find((option) => option.value === value)?.value ?? "popular";
}

function hrefOf(slug: string, sort: ListSort, page: number) {
  const params = new URLSearchParams();
  if (sort !== "popular") params.set("sort", sort);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return "/categories/" + slug + (query ? "?" + query : "");
}

// A slug is a main category, a tag category, or a plain tag that has games. Anything else is null.
async function findCategory(slug: string) {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return null;

  const main = await getCategoryBySlug(slug);
  if (main) {
    const name = /games?$/i.test(main.name) ? main.name : main.name + " games";
    return {
      name,
      filters: { category: slug },
      intro: getCategoryIntro(slug),
      content: getCategoryContent(slug),
    };
  }

  const tag = await getTagCategory(slug);
  if (!tag) {
    const result = await getGamesPage("popular", 1, { tag: slug }, PER_PAGE);
    if (result && result.total === 0) return null;
  }
  return { name: tagDisplayName(slug, tag), filters: { tag: slug }, intro: null, content: null };
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = await findCategory(slug);
  if (!category) return { title: "Category not found", robots: { index: false } };

  const { page } = parseGamesQuery(await searchParams);
  const result = await getGamesPage("popular", 1, category.filters, PER_PAGE);
  const title = `${category.name}${page > 1 ? ` - Page ${page}` : ""} - Play Free Online | ${siteConfig.name}`;
  const description = category.intro ?? tagDescription(category.name, result?.total || null);
  // Sorted views point to the default order, so Google does not see three copies.
  const canonical = hrefOf(slug, "popular", page);
  // Main categories are always indexable. A tag page with only a few games is thin.
  const isMain = "category" in category.filters;

  return {
    title: { absolute: title },
    description,
    alternates: { canonical },
    openGraph: { type: "website", siteName: siteConfig.name, title, description, url: canonical },
    ...(result?.total === 0 || (!isMain && (result?.total ?? 0) < 4)
      ? { robots: { index: false } }
      : {}),
  };
}

export default function CategoryDetailPage({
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
  const category = await findCategory(slug);
  if (!category) notFound();

  const query = await searchParams;
  const sort = sortOf(query.sort);
  const { page } = parseGamesQuery({ page: query.page });
  const [result, tiles] = await Promise.all([
    getGamesPage(sort, page, category.filters, PER_PAGE),
    getCategoryTiles(),
  ]);
  if (result && result.total > 0 && page > result.pageCount)
    redirect(hrefOf(slug, sort, result.pageCount));

  const games = result?.games ?? [];
  const total = result?.total ?? 0;
  const description = category.intro ?? tagDescription(category.name, total || null);
  const related = tiles
    .filter((tile) => tile.slug !== slug && (tile.gameCount ?? 0) > 0)
    .sort((a, b) => (b.gameCount ?? 0) - (a.gameCount ?? 0))
    .slice(0, 8);

  const crumbs = [
    { name: "Home", href: "/" },
    { name: "Categories", href: "/categories" },
    { name: category.name, href: "/categories/" + slug },
  ];

  return (
    <div className="flex flex-col gap-5">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: category.name,
          url: siteConfig.url + "/categories/" + slug,
          mainEntity: {
            "@type": "ItemList",
            itemListElement: games.map((game, index) => ({
              "@type": "ListItem",
              position: (page - 1) * PER_PAGE + index + 1,
              url: siteConfig.url + "/game/" + game.slug,
              name: game.title,
            })),
          },
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: crumbs.map((crumb, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: crumb.name,
            item: siteConfig.url + crumb.href,
          })),
        }}
      />

      <div>
        <Link
          href="/categories"
          className="mb-3 inline-flex h-9 items-center gap-1.5 rounded-lg pr-2 text-sm text-muted transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-[#0000FF]"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span className="sm:hidden">Back</span>
          <span className="max-sm:hidden">Categories</span>
        </Link>
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-2 text-sm text-muted">
            {crumbs.map((crumb, index) => (
              <li key={crumb.href} className="flex items-center gap-2">
                {index > 0 ? <span aria-hidden="true">&rsaquo;</span> : null}
                {index < crumbs.length - 1 ? (
                  <Link href={crumb.href} className="hover:text-foreground">
                    {crumb.name}
                  </Link>
                ) : (
                  <span aria-current="page" className="text-foreground">
                    {crumb.name}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>
        <div className="relative mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold md:text-4xl">{category.name}</h1>
            {total > 0 ? (
              <span className="rounded-full bg-[#0000FF] px-2.5 py-1 text-xs font-semibold text-white">
                {total} {total === 1 ? "game" : "games"}
              </span>
            ) : null}
          </div>
          {total > 0 ? (
            <FilterMenu
              label={SORT_OPTIONS.find((option) => option.value === sort)?.label ?? "Popular"}
              align="right"
            >
              {SORT_OPTIONS.map((option) => (
                <li key={option.value}>
                  <Link
                    href={hrefOf(slug, option.value, 1)}
                    aria-current={option.value === sort ? "true" : undefined}
                    className={cn(
                      "flex min-h-10 items-center rounded-lg px-3 text-sm",
                      option.value === sort
                        ? "bg-primary text-primary-foreground"
                        : "hover:bg-foreground/10",
                    )}
                  >
                    {option.label}
                  </Link>
                </li>
              ))}
            </FilterMenu>
          ) : null}
        </div>
        {result && total === 0 ? null : (
          <p className="mt-2 max-w-2xl text-sm text-muted">{description}</p>
        )}
      </div>

      {!result ? (
        <p className="text-muted">{t("games.error")}</p>
      ) : games.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-12 text-center">
          <Gamepad2 size={40} strokeWidth={1.5} aria-hidden="true" className="text-muted" />
          <p className="text-lg font-semibold">No games here yet</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/games"
              className="inline-flex h-10 items-center rounded-lg bg-[#0000FF] px-4 text-sm font-medium text-white transition hover:brightness-125 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Browse all games
            </Link>
            <Link
              href="/categories"
              className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-sm font-medium transition-colors hover:border-[#0000FF] focus-visible:outline-2 focus-visible:outline-[#0000FF]"
            >
              Back to categories
            </Link>
          </div>
        </div>
      ) : (
        <>
          <ul className={GRID}>
            {games.map((game, index) => (
              <li key={game.id}>
                <GameCard game={game} priority={index < 4} />
              </li>
            ))}
          </ul>
          <Pagination
            sort="popular"
            filters={{}}
            page={page}
            pageCount={result.pageCount}
            hrefFor={(target) => hrefOf(slug, sort, target)}
          />
        </>
      )}

      {category.content && page === 1 ? (
        <section aria-labelledby="about-category" className="mt-4 max-w-3xl">
          <h2 id="about-category" className="text-base font-semibold">
            About {category.name}
          </h2>
          {category.content.body.map((paragraph) => (
            <p key={paragraph} className="mt-3 text-sm text-muted">
              {paragraph}
            </p>
          ))}
          <h3 className="mt-5 text-sm font-semibold">FAQs</h3>
          <dl className="mt-2 flex flex-col gap-3 text-sm">
            {category.content.faqs.map((faq) => (
              <div key={faq.q}>
                <dt className="font-medium">{faq.q}</dt>
                <dd className="text-muted">{faq.a}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {related.length > 0 ? (
        <section aria-labelledby="related-categories" className="mt-4">
          <h2 id="related-categories" className="text-base font-semibold">
            Related categories
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {related.map((tile) => (
              <li key={tile.slug}>
                <Link
                  href={tile.href}
                  className="inline-flex h-8 items-center rounded-full border border-border px-3 text-xs transition-colors hover:border-[#0000FF]"
                >
                  {tile.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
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
