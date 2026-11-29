# apply-categories-update.ps1  (run after apply-tag-categories.ps1)
# From the Portal folder:  powershell -ExecutionPolicy Bypass -File .\apply-categories-update.ps1
# Then: pnpm format ; pnpm typecheck ; pnpm lint
$ErrorActionPreference = 'Stop'
$root = (Get-Location).Path
if (-not (Test-Path -LiteralPath (Join-Path $root 'apps\web'))) {
  throw 'Run this from the Portal folder (the one that contains apps\web).'
}
$utf8 = New-Object System.Text.UTF8Encoding($false)

function Write-NewFile([string]$rel, [string]$content) {
  $full = Join-Path $root $rel
  [System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($full)) | Out-Null
  $existed = Test-Path -LiteralPath $full
  [System.IO.File]::WriteAllText($full, $content.Replace("`r`n", "`n"), $utf8)
  if ($existed) { Write-Host "replaced  $rel" } else { Write-Host "created   $rel" }
}

Write-NewFile 'apps\web\lib\tag-categories.ts' @'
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
  const stripped = q.replace(/^games? for /, "").replace(/ games?$/, "").trim();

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
'@

Write-NewFile 'apps\web\components\game\CategoryGrid.tsx' @'
"use client";

import { Search, Shapes } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

export type CategoryTile = {
  slug: string;
  name: string;
  href: string;
  imageUrl: string | null;
};

const squash = (value: string) =>
  value
    .toLowerCase()
    .replace(/\bgames?\b/g, "")
    .replace(/[^a-z0-9]/g, "");

// The /categories grid with a search box. Every tile is a normal link in the page HTML,
// so Google sees all of them even though the filter itself runs in the browser.
export function CategoryGrid({ tiles }: { tiles: CategoryTile[] }) {
  const [value, setValue] = useState("");
  const needle = squash(value);
  const shown = needle ? tiles.filter((tile) => squash(tile.name).includes(needle)) : tiles;

  return (
    <div className="flex flex-col gap-4">
      <div className="relative w-full max-w-md">
        <Search
          size={18}
          strokeWidth={1.75}
          aria-hidden="true"
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted"
        />
        <input
          type="search"
          autoComplete="off"
          aria-label="Search categories"
          placeholder="Search categories, e.g. animal, 3D, cooking"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          className="h-11 w-full rounded-lg border border-border bg-surface pl-11 pr-4 text-sm placeholder:text-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
        />
      </div>

      <p className="text-sm text-muted" aria-live="polite">
        {shown.length} {shown.length === 1 ? "category" : "categories"}
      </p>

      {shown.length === 0 ? (
        <p className="text-muted">No category matches your search.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
          {shown.map((tile) => (
            <li key={tile.href}>
              <Link
                href={tile.href}
                className="flex min-h-12 items-center gap-2.5 rounded-xl border border-border bg-surface p-2 transition-colors hover:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                {tile.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={tile.imageUrl}
                    alt=""
                    width={36}
                    height={36}
                    loading="lazy"
                    className="size-9 shrink-0 rounded-lg object-contain"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand/15 text-brand"
                  >
                    <Shapes size={18} strokeWidth={1.75} />
                  </span>
                )}
                <span className="min-w-0 text-xs font-semibold uppercase leading-tight tracking-wide">
                  {tile.name}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
'@

Write-NewFile 'apps\web\app\(public)\categories\page.tsx' @'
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
'@

Write-NewFile 'apps\web\app\(public)\games\page.tsx' @'
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GameCard, GameCardSkeleton } from "@/components/game/GameCard";
import { GamesFilterBar, SortMenu } from "@/components/game/GamesFilterBar";
import { Pagination } from "@/components/game/Pagination";
import { t } from "@/i18n";
import { getCategories, getGamesPage } from "@/lib/games";
import { PAGE_SIZE, parseGamesQuery, type GamesFilters, type SortName } from "@/lib/games-query";
import { getAllTagCategories } from "@/lib/tag-categories";
import { getTags } from "@/lib/tags";

export const metadata: Metadata = {
  title: t("games.title"),
};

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
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {result.games.map((game, index) => (
              <li key={game.id}>
                <GameCard game={game} priority={index < 4} />
              </li>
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
    <div aria-hidden="true" className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {Array.from({ length: PAGE_SIZE }, (_, i) => (
        <GameCardSkeleton key={i} />
      ))}
    </div>
  );
}
'@

Write-NewFile 'apps\web\app\(public)\tag\[slug]\page.tsx' @'
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GameCard, GameCardSkeleton } from "@/components/game/GameCard";
import { JsonLd } from "@/components/site/JsonLd";
import { getTagGames } from "@/lib/games";
import { siteConfig } from "@/lib/site";
import {
  getAllTagCategories,
  getTagCategory,
  tagDescription,
  tagDisplayName,
} from "@/lib/tag-categories";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const category = await getTagCategory(slug);
  const name = tagDisplayName(slug, category);
  const empty = category !== null && category.gameCount === 0;

  return {
    title: { absolute: `${name} - Play Free Online | ${siteConfig.name}` },
    description: tagDescription(name, category && category.gameCount > 0 ? category.gameCount : null),
    alternates: { canonical: "/tag/" + slug },
    // A category with no games yet is not worth showing in Google.
    ...(empty ? { robots: { index: false } } : {}),
  };
}

export default function TagPage({ params }: { params: Params }) {
  return (
    <main>
      <Suspense fallback={<ListSkeleton />}>
        <TagContent params={params} />
      </Suspense>
    </main>
  );
}

async function TagContent({ params }: { params: Params }) {
  const { slug } = await params;
  const [games, tagCategories] = await Promise.all([getTagGames(slug), getAllTagCategories()]);
  const category = tagCategories.find((item) => item.slug === slug) ?? null;

  // Not a category of ours and no game has this tag (or the tag is written wrongly): 404.
  if (games.length === 0 && !category) notFound();

  const name = tagDisplayName(slug, category);
  const total = category?.gameCount || games.length;
  const url = siteConfig.url + "/tag/" + slug;

  // Links to other categories help visitors and search engines move around the site.
  const related = tagCategories
    .filter((item) => item.slug !== slug && item.gameCount > 0)
    .sort((a, b) => b.gameCount - a.gameCount)
    .slice(0, 12);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url + "/" },
          {
            "@type": "ListItem",
            position: 2,
            name: "Categories",
            item: siteConfig.url + "/categories",
          },
          { "@type": "ListItem", position: 3, name, item: url },
        ],
      },
      {
        "@type": "CollectionPage",
        name,
        url,
        description: tagDescription(name, total),
        mainEntity: {
          "@type": "ItemList",
          itemListElement: games.slice(0, 24).map((game, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: game.title,
            url: siteConfig.url + "/game/" + game.slug,
          })),
        },
      },
    ],
  };

  return (
    <div className="flex flex-col gap-4">
      {games.length > 0 ? <JsonLd data={jsonLd} /> : null}
      <div>
        <Link href="/categories" className="text-sm text-muted hover:underline">
          &larr; All categories
        </Link>
        <h1 className="mt-2 text-2xl font-bold md:text-4xl">{name}</h1>
        {games.length > 0 ? (
          <p className="mt-2 max-w-3xl text-sm text-muted">
            Looking for the best {name} to play online for free? {siteConfig.name} has {total}{" "}
            {total === 1 ? "game" : "games"} you can start right now in your browser. No download
            and no sign-up needed. Pick a game below and play.
          </p>
        ) : (
          <p className="mt-2 max-w-3xl text-sm text-muted">
            There are no games in this category yet. New games are added often, so check back soon
            or try another category.
          </p>
        )}
      </div>

      {games.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {games.map((game, index) => (
            <li key={game.id}>
              <GameCard game={game} priority={index < 4} />
            </li>
          ))}
        </ul>
      ) : null}

      {related.length > 0 && (
        <section aria-labelledby="more-categories" className="mt-6">
          <h2 id="more-categories" className="text-base font-[600]">
            More categories
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {related.map((item) => (
              <li key={item.slug}>
                <Link
                  href={"/tag/" + item.slug}
                  className="inline-block rounded-full bg-foreground/10 px-3 py-1 text-xs text-foreground transition-colors hover:bg-foreground/20"
                >
                  {item.name}
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/categories"
                className="inline-block rounded-full bg-brand/15 px-3 py-1 text-xs text-brand hover:bg-brand/25"
              >
                All categories
              </Link>
            </li>
          </ul>
        </section>
      )}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div aria-hidden="true" className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {Array.from({ length: 8 }, (_, i) => (
        <GameCardSkeleton key={i} />
      ))}
    </div>
  );
}
'@

Write-NewFile 'apps\web\components\layout\Sidebar.tsx' @'
import { LayoutGrid, Shapes } from "lucide-react";
import { Suspense } from "react";
import { categoryIcons } from "@/components/layout/category-icons";
import { Icon } from "@/components/layout/icons";
import { Logo } from "@/components/layout/Logo";
import { NavLink } from "@/components/layout/NavLink";
import { SidebarShell, SidebarSpacer } from "@/components/layout/SidebarShell";
import { t } from "@/i18n";
import { getCategories } from "@/lib/games";
import { sidebarNav } from "@/lib/nav";

// The icon stays in the same place whether the sidebar is a narrow rail or open (72px rail: 12px + 14px + 20px icon).
// NavLink sets aria-current="page" on the active item. Blue is used for the active item only, icons stay grey.
// Every icon in the sidebar is 20px with a 1.75 stroke.
const itemClass =
  "flex h-11 shrink-0 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted transition-colors hover:bg-foreground/10 hover:text-foreground aria-[current=page]:bg-primary aria-[current=page]:font-semibold aria-[current=page]:text-primary-foreground lg:h-10 lg:gap-4 lg:px-3.5";

// In the rail the text is kept for screen readers only.
const labelClass = "truncate lg:group-data-[expanded=false]/sb:sr-only";

const groupTitleClass =
  "mb-2 px-3.5 text-[11px] font-semibold uppercase tracking-wider text-muted lg:group-data-[expanded=false]/sb:hidden";

function IconBox({ children }: { children: React.ReactNode }) {
  return <span className="grid size-5 shrink-0 place-items-center">{children}</span>;
}

async function SidebarCategories() {
  const categories = await getCategories();
  if (categories.length === 0) return null;

  return (
    <nav aria-labelledby="sidebar-categories" className="border-t border-border pt-3">
      <h2 id="sidebar-categories" className={groupTitleClass}>
        {t("nav.categories")}
      </h2>
      <Suspense fallback={null}>
        <ul className="grid grid-cols-2 gap-1 lg:grid-cols-1">
          {categories.map((category) => {
            const CategoryIcon = categoryIcons[category.slug] ?? Shapes;
            return (
              <li key={category.id}>
                <NavLink
                  href={"/category/" + category.slug}
                  className={itemClass}
                  title={category.name}
                >
                  <IconBox>
                    <CategoryIcon size={20} strokeWidth={1.75} aria-hidden="true" />
                  </IconBox>
                  <span className={labelClass}>{category.name}</span>
                </NavLink>
              </li>
            );
          })}
        </ul>
      </Suspense>
    </nav>
  );
}

export function Sidebar() {
  return (
    <>
      {/* Keeps the page clear of the 72px rail. The open panel floats over the page instead of pushing it. */}
      <SidebarSpacer />

      <SidebarShell label={t("nav.menu")} closeLabel={t("nav.closeMenu")} header={<Logo className="h-8" />}>
        <nav aria-label={t("nav.main")}>
          <Suspense fallback={null}>
            <ul className="flex flex-col gap-1">
              {sidebarNav.flatMap((item) => {
                const row = (
                  <li key={item.href}>
                    <NavLink href={item.href} className={itemClass} title={t(item.labelKey)}>
                      <IconBox>
                        <Icon name={item.icon} strokeWidth={1.75} />
                      </IconBox>
                      <span className={labelClass}>{t(item.labelKey)}</span>
                    </NavLink>
                  </li>
                );

                // "All Categories" sits right under "All Games".
                if (item.href !== "/games") return [row];
                return [
                  row,
                  <li key="/categories">
                    <NavLink href="/categories" className={itemClass} title="All Categories">
                      <IconBox>
                        <LayoutGrid size={20} strokeWidth={1.75} aria-hidden="true" />
                      </IconBox>
                      <span className={labelClass}>All Categories</span>
                    </NavLink>
                  </li>,
                ];
              })}
            </ul>
          </Suspense>
        </nav>

        <Suspense fallback={null}>
          <SidebarCategories />
        </Suspense>

      </SidebarShell>
    </>
  );
}
'@

Write-NewFile 'apps\web\app\sitemap.ts' @'
import type { MetadataRoute } from "next";
import { getPosts } from "@/lib/blog";
import { getGuides } from "@/lib/content";
import { getGamesPage } from "@/lib/games";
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
  "/terms-of-service",
];

// Every list is read on its own: if one fails, the rest of the sitemap is still returned.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteConfig.url;
  const [posts, guides, games, tagCategories] = await Promise.all([
    getPosts().catch(() => []),
    getGuides().catch(() => []),
    getGamesPage("new", 1, {}, 1000).catch(() => null),
    getTagCategories().catch(() => []),
  ]);

  return [
    ...staticPaths.map((path) => ({ url: `${base}${path}` })),
    // Only categories that have games (an empty category page is not indexed).
    ...tagCategories.map((category) => ({ url: `${base}/tag/${category.slug}` })),
    ...posts.map((post) => ({
      url: `${base}/blog/${post.slug}`,
      lastModified: new Date(post.published_at),
    })),
    ...guides.map((guide) => ({ url: `${base}/guides/${guide.slug}` })),
    ...(games?.games ?? []).map((game) => ({ url: `${base}/game/${game.slug}` })),
  ];
}
'@

Write-Host ''
Write-Host 'Done. Now run: pnpm format ; pnpm typecheck ; pnpm lint'
