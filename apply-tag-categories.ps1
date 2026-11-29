# apply-tag-categories.ps1
# Run from the Portal folder:  powershell -ExecutionPolicy Bypass -File .\apply-tag-categories.ps1
# Then: pnpm format ; pnpm typecheck ; pnpm lint
$ErrorActionPreference = 'Stop'
$root = (Get-Location).Path
if (-not (Test-Path -LiteralPath (Join-Path $root 'apps\web')) -or -not (Test-Path -LiteralPath (Join-Path $root 'apps\admin'))) {
  throw 'Run this from the Portal folder (the one that contains apps\web and apps\admin).'
}
$utf8 = New-Object System.Text.UTF8Encoding($false)

function Write-NewFile([string]$rel, [string]$content) {
  $full = Join-Path $root $rel
  [System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($full)) | Out-Null
  $existed = Test-Path -LiteralPath $full
  [System.IO.File]::WriteAllText($full, $content.Replace("`r`n", "`n"), $utf8)
  if ($existed) { Write-Host "replaced  $rel" } else { Write-Host "created   $rel" }
}

function Patch-File([string]$rel, $pairs) {
  $full = Join-Path $root $rel
  if (-not (Test-Path -LiteralPath $full)) { throw "Missing file: $rel" }
  $text = [System.IO.File]::ReadAllText($full).Replace("`r`n", "`n")
  $i = 0
  foreach ($p in $pairs) {
    $i++
    $old = $p[0]; $new = $p[1]
    if ($text.Contains($new)) { Write-Host "  edit $i already applied in $rel"; continue }
    $count = ([regex]::Matches($text, [regex]::Escape($old))).Count
    if ($count -ne 1) { throw "Edit $i in $rel : anchor found $count times (expected 1). Nothing was written for this file." }
    $text = $text.Replace($old, $new)
  }
  [System.IO.File]::WriteAllText($full, $text, $utf8)
  Write-Host "patched   $rel"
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

// Only categories with at least one published game (empty ones stay hidden).
export async function getTagCategories(): Promise<TagCategory[]> {
  try {
    const all = await loadTagCategories();
    return all.filter((category) => category.gameCount > 0);
  } catch (error) {
    console.error(error);
    return [];
  }
}

export async function getTagCategory(slug: string): Promise<TagCategory | null> {
  if (!SLUG_PATTERN.test(slug)) return null;
  const all = await getTagCategories();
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

Write-NewFile 'apps\web\components\game\CategorySearch.tsx' @'
"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type KeyboardEvent } from "react";

export type CategorySearchItem = { label: string; href: string };

const MAX_RESULTS = 8;

// "Animal games" -> "animal". The word "games" is ignored on both sides.
const squash = (value: string) =>
  value
    .toLowerCase()
    .replace(/\bgames?\b/g, "")
    .replace(/[^a-z0-9]/g, "");

// A small search box that finds a category by name (animal, 3d, dress up...) and opens it.
export function CategorySearch({ items }: { items: CategorySearchItem[] }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const needle = squash(value);

  const matches = useMemo(() => {
    if (needle.length === 0) return [];
    const starts = items.filter((item) => squash(item.label).startsWith(needle));
    const inside = items.filter(
      (item) => !starts.includes(item) && squash(item.label).includes(needle),
    );
    return [...starts, ...inside].slice(0, MAX_RESULTS);
  }, [items, needle]);

  const visible = open && needle.length > 0;

  function go(href: string) {
    setOpen(false);
    setActive(-1);
    setValue("");
    router.push(href);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      setActive(-1);
      return;
    }
    if (event.key === "Enter") {
      const chosen = matches[active] ?? matches[0];
      if (chosen) {
        event.preventDefault();
        go(chosen.href);
      }
      return;
    }
    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && matches.length > 0) {
      event.preventDefault();
      const count = matches.length;
      setActive((current) =>
        event.key === "ArrowDown" ? (current + 1) % count : current <= 0 ? count - 1 : current - 1,
      );
    }
  }

  return (
    <div className="relative w-full sm:w-64">
      <Search
        size={16}
        strokeWidth={1.75}
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
      />
      <input
        type="search"
        autoComplete="off"
        enterKeyHint="search"
        aria-label="Search categories"
        placeholder="Search categories"
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="h-10 w-full rounded-lg border border-border bg-surface pl-9 pr-3 text-sm transition-colors placeholder:text-muted hover:bg-foreground/5 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
      />

      {visible ? (
        // mousedown would take focus away from the input and close the list before the click lands.
        <ul
          onMouseDown={(event) => event.preventDefault()}
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-xl border border-border bg-surface py-1 shadow-lg"
        >
          {matches.length === 0 ? (
            <li className="px-3 py-2 text-sm text-muted">No category found</li>
          ) : (
            matches.map((item, index) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => {
                    setOpen(false);
                    setValue("");
                  }}
                  className={
                    "block truncate px-3 py-2 text-sm " +
                    (index === active ? "bg-background text-foreground" : "text-muted hover:bg-background")
                  }
                >
                  {item.label}
                </Link>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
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
        <ul className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {shown.map((tile) => (
            <li key={tile.href}>
              <Link
                href={tile.href}
                className="flex min-h-16 items-center gap-3 rounded-2xl border border-border bg-surface p-3 transition-colors hover:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                {tile.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={tile.imageUrl}
                    alt=""
                    width={48}
                    height={48}
                    loading="lazy"
                    className="size-12 shrink-0 rounded-xl object-contain"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand/15 text-brand"
                  >
                    <Shapes size={22} strokeWidth={1.75} />
                  </span>
                )}
                <span className="min-w-0 text-sm font-semibold uppercase leading-tight tracking-wide">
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
import { getTagCategories } from "@/lib/tag-categories";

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
  const [categories, tagCategories] = await Promise.all([getCategories(), getTagCategories()]);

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
      className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
    >
      {Array.from({ length: 15 }, (_, i) => (
        <div key={i} className="h-16 animate-pulse rounded-2xl bg-border" />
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
  getTagCategories,
  getTagCategory,
  tagDescription,
  tagDisplayName,
} from "@/lib/tag-categories";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const category = await getTagCategory(slug);
  const name = tagDisplayName(slug, category);

  return {
    title: { absolute: `${name} - Play Free Online | ${siteConfig.name}` },
    description: tagDescription(name, category?.gameCount ?? null),
    alternates: { canonical: "/tag/" + slug },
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
  const [games, tagCategories] = await Promise.all([getTagGames(slug), getTagCategories()]);

  // Koi game is tag ka nahi (ya tag ghalat likha hai): 404.
  if (games.length === 0) notFound();

  const category = tagCategories.find((item) => item.slug === slug) ?? null;
  const name = tagDisplayName(slug, category);
  const total = category?.gameCount ?? games.length;
  const url = siteConfig.url + "/tag/" + slug;

  // Links to other categories help visitors and search engines move around the site.
  const related = tagCategories
    .filter((item) => item.slug !== slug)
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
      <JsonLd data={jsonLd} />
      <div>
        <Link href="/categories" className="text-sm text-muted hover:underline">
          &larr; All categories
        </Link>
        <h1 className="mt-2 text-2xl font-bold md:text-4xl">{name}</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted">
          Looking for the best {name} to play online for free? {siteConfig.name} has {total}{" "}
          {total === 1 ? "game" : "games"} you can start right now in your browser. No download and
          no sign-up needed. Pick a game below and play.
        </p>
      </div>

      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {games.map((game, index) => (
          <li key={game.id}>
            <GameCard game={game} priority={index < 4} />
          </li>
        ))}
      </ul>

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

Write-NewFile 'apps\web\app\(public)\search\page.tsx' @'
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
                  href={"/tag/" + category.slug}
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
import { getTagCategories } from "@/lib/tag-categories";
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
    getTagCategories(),
  ]);

  // Only values that really exist reach the database (and the cache).
  const filters: GamesFilters = {
    category: categories.some((c) => c.slug === query.category) ? query.category : undefined,
    device: query.device,
    tag: tags.some((option) => option.tag === query.tag) ? query.tag : undefined,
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

Write-NewFile 'apps\web\components\game\GamesFilterBar.tsx' @'
import { Check, X } from "lucide-react";
import Link from "next/link";
import type { Category } from "@berryblue/shared";
import { CategorySearch, type CategorySearchItem } from "@/components/game/CategorySearch";
import { FilterMenu } from "@/components/game/FilterMenu";
import { t } from "@/i18n";
import { cn } from "@/lib/cn";
import { DEVICES, SORTS, gamesHref, type GamesFilters, type SortName } from "@/lib/games-query";
import type { TagCategory } from "@/lib/tag-categories";
import type { TagOption } from "@/lib/tags";

type GamesFilterBarProps = {
  sort: SortName;
  filters: GamesFilters;
  categories: Category[];
  tags: TagOption[];
  // Poki-style categories made from tags. They are not in the sidebar, only here and on /categories.
  tagCategories?: TagCategory[];
};

function Option({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "true" : undefined}
        className={cn(
          "flex min-h-10 items-center justify-between gap-3 rounded-lg px-3 text-sm capitalize",
          active ? "bg-primary text-primary-foreground" : "hover:bg-foreground/10",
        )}
      >
        {label}
        {active && <Check size={16} aria-hidden="true" />}
      </Link>
    </li>
  );
}

// The sort dropdown. On phones it sits next to "Showing 1-12 of N" instead of in the filter row.
export function SortMenu({
  sort,
  filters,
  variant = "pill",
}: {
  sort: SortName;
  filters: GamesFilters;
  variant?: "pill" | "plain";
}) {
  return (
    <FilterMenu label={t(`games.sort.${sort}`)} align="right" variant={variant}>
      {SORTS.map((option) => (
        <Option
          key={option}
          href={gamesHref({ ...filters, sort: option })}
          active={option === sort}
          label={t(`games.sort.${option}`)}
        />
      ))}
    </FilterMenu>
  );
}

// A new filter never keeps the old page number, so it starts again at page 1.
export function GamesFilterBar({
  sort,
  filters,
  categories,
  tags,
  tagCategories = [],
}: GamesFilterBarProps) {
  const category = categories.find((c) => c.slug === filters.category);
  const tagCategory = tagCategories.find((c) => c.slug === filters.tag);
  const tagName = tagCategory?.name ?? filters.tag?.replace(/-/g, " ");

  // A tag category with the same slug as a sidebar category is listed once (as the sidebar category).
  const mainSlugs = new Set(categories.map((c) => c.slug));
  const extraCategories = tagCategories.filter((c) => !mainSlugs.has(c.slug));

  const searchItems: CategorySearchItem[] = [
    ...categories.map((c) => ({
      label: c.name,
      href: gamesHref({ ...filters, sort, category: c.slug }),
    })),
    ...extraCategories.map((c) => ({
      label: c.name,
      href: gamesHref({ ...filters, sort, tag: c.slug }),
    })),
  ];

  const applied: { name: string; href: string }[] = [];
  if (category) {
    applied.push({
      name: category.name,
      href: gamesHref({ ...filters, sort, category: undefined }),
    });
  }
  if (filters.device) {
    applied.push({
      name: t(`devices.${filters.device}`),
      href: gamesHref({ ...filters, sort, device: undefined }),
    });
  }
  if (tagName) {
    applied.push({ name: tagName, href: gamesHref({ ...filters, sort, tag: undefined }) });
  }

  return (
    <section aria-label={t("games.filters.label")} className="flex flex-col gap-3">
      <div className="relative flex flex-wrap items-center gap-2">
        {(categories.length > 0 || extraCategories.length > 0) && (
          <FilterMenu label={t("games.filters.category")}>
            <Option
              href={gamesHref({ ...filters, sort, category: undefined })}
              active={!filters.category}
              label={t("games.filters.all")}
            />
            {categories.map((c) => (
              <Option
                key={c.id}
                href={gamesHref({ ...filters, sort, category: c.slug })}
                active={filters.category === c.slug}
                label={c.name}
              />
            ))}
            {extraCategories.length > 0 && (
              <li
                role="presentation"
                className="px-3 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-muted"
              >
                More categories
              </li>
            )}
            {extraCategories.map((c) => (
              <Option
                key={c.slug}
                href={gamesHref({ ...filters, sort, tag: filters.tag === c.slug ? undefined : c.slug })}
                active={filters.tag === c.slug}
                label={c.name}
              />
            ))}
            <li>
              <Link
                href="/categories"
                className="flex min-h-10 items-center rounded-lg px-3 text-sm text-brand hover:underline"
              >
                Browse all categories &rarr;
              </Link>
            </li>
          </FilterMenu>
        )}

        <FilterMenu label={t("games.filters.device")}>
          <Option
            href={gamesHref({ ...filters, sort, device: undefined })}
            active={!filters.device}
            label={t("games.filters.anyDevice")}
          />
          {DEVICES.map((device) => (
            <Option
              key={device}
              href={gamesHref({ ...filters, sort, device })}
              active={filters.device === device}
              label={t(`devices.${device}`)}
            />
          ))}
        </FilterMenu>

        {tags.length > 0 && (
          <FilterMenu label={t("games.filters.tag")}>
            {tags.map(({ tag }) => (
              <Option
                key={tag}
                href={gamesHref({ ...filters, sort, tag: filters.tag === tag ? undefined : tag })}
                active={filters.tag === tag}
                label={tag.replace(/-/g, " ")}
              />
            ))}
          </FilterMenu>
        )}

        {searchItems.length > 0 && <CategorySearch items={searchItems} />}

        <div className="max-sm:hidden sm:ml-auto">
          <SortMenu sort={sort} filters={filters} />
        </div>
      </div>

      {applied.length > 0 && (
        <ul className="flex flex-wrap items-center gap-2">
          {applied.map((item) => (
            <li key={item.name}>
              <Link
                href={item.href}
                aria-label={t("games.filters.remove", { name: item.name })}
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-primary px-3 text-xs font-medium capitalize text-primary-foreground hover:bg-primary-hover"
              >
                {item.name}
                <X size={14} aria-hidden="true" />
              </Link>
            </li>
          ))}
          <li>
            <Link href={gamesHref({ sort })} className="px-2 text-sm text-brand hover:underline">
              {t("games.filters.clear")}
            </Link>
          </li>
        </ul>
      )}
    </section>
  );
}
'@

Write-NewFile 'apps\admin\src\components\TagPicker.tsx' @'
"use client";

import { useState } from "react";

export type TagOption = { slug: string; name: string };

// Same shape the server makes: "Dress Up" -> "dress-up".
const clean = (raw: string) => raw.trim().toLowerCase().replace(/\s+/g, "-");

// A tags input with suggestions from the tag categories, so the spelling always matches a category slug.
export function TagPicker({
  name,
  defaultValue,
  options,
  className,
}: {
  name: string;
  defaultValue: string;
  options: TagOption[];
  className?: string | undefined;
}) {
  const [value, setValue] = useState(defaultValue);
  const [focused, setFocused] = useState(false);

  const parts = value.split(",");
  const typing = clean(parts[parts.length - 1] ?? "");
  const chosen = [...new Set(parts.map(clean).filter(Boolean))];
  const chosenSet = new Set(chosen);
  const known = new Set(options.map((option) => option.slug));
  const unknown = chosen.filter((tag) => !known.has(tag));

  const suggestions =
    typing === ""
      ? []
      : options
          .filter(
            (option) =>
              !chosenSet.has(option.slug) &&
              (option.slug.includes(typing) || clean(option.name).includes(typing)),
          )
          .slice(0, 10);

  // Replace the word that is being typed with the chosen tag.
  function pick(slug: string) {
    const done = parts
      .slice(0, -1)
      .map((part) => part.trim())
      .filter(Boolean);
    setValue([...done, slug].join(", ") + ", ");
  }

  function toggle(slug: string) {
    setValue(
      chosenSet.has(slug) ? chosen.filter((tag) => tag !== slug).join(", ") : [...chosen, slug].join(", "),
    );
  }

  const chip =
    "cursor-pointer rounded-full border px-2.5 py-1 text-xs transition-colors hover:border-brand";

  return (
    <div className="flex flex-col gap-2">
      <input
        name={name}
        value={value}
        autoComplete="off"
        onChange={(event) => setValue(event.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className={className}
      />

      {focused && suggestions.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {suggestions.map((option) => (
            <button
              key={option.slug}
              type="button"
              // mousedown would blur the input and hide the suggestions before the click lands.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => pick(option.slug)}
              className={chip + " border-border bg-surface"}
            >
              {option.slug}
            </button>
          ))}
        </div>
      ) : null}

      {unknown.length > 0 && options.length > 0 ? (
        <p className="text-xs text-warning">
          Not in the category list: {unknown.join(", ")}. They still work as tags, but get no card on
          the Categories page.
        </p>
      ) : null}

      {options.length > 0 ? (
        <details className="text-xs">
          <summary className="cursor-pointer text-muted">All tag categories ({options.length})</summary>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {options.map((option) => {
              const on = chosenSet.has(option.slug);
              return (
                <button
                  key={option.slug}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(option.slug)}
                  className={
                    chip +
                    (on ? " border-brand bg-brand text-brand-foreground" : " border-border bg-surface")
                  }
                >
                  {option.slug}
                </button>
              );
            })}
          </div>
        </details>
      ) : null}
    </div>
  );
}
'@

Write-NewFile 'apps\admin\src\app\(dashboard)\games\[id]\page.tsx' @'
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { GameEditForm } from "@/components/GameEditForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireAdmin } from "@/lib/auth";
import { createSecretClient } from "@/lib/supabase/secret";

export const metadata: Metadata = { title: "Edit game" };

type Props = { params: Promise<{ id: string }> };

export default async function EditGamePage({ params }: Props) {
  await requireAdmin();

  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = createSecretClient();

  const { data: categoryRows, error: categoriesError } = await supabase
    .from("categories")
    .select("id, name")
    .order("name");
  if (categoriesError) throw new Error(`categories failed: ${categoriesError.message}`);

  // Tag suggestions. If the tag_categories table is missing, the form still works without them.
  const { data: tagRows, error: tagsError } = await supabase
    .from("tag_categories")
    .select("slug, name")
    .order("name");
  if (tagsError) console.error("tag categories failed:", tagsError.message);

  const { data, error } = await supabase
    .from("games")
    .select(
      "id, slug, title, description, meta_title, meta_description, thumbnail_url, preview_url, thumb_focus_x, category_id, tags",
    )
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(`game load failed: ${error.message}`);
  if (!data) notFound();

  return (
    <div>
      <PageHeader title="Edit game" description={`/game/${data.slug as string}`} />
      <GameEditForm
        game={{
          id: data.id as string,
          slug: data.slug as string,
          title: data.title as string,
          description: (data.description as string | null) ?? "",
          metaTitle: (data.meta_title as string | null) ?? "",
          metaDescription: (data.meta_description as string | null) ?? "",
          thumbnailUrl: data.thumbnail_url as string,
          previewUrl: (data.preview_url as string | null) ?? "",
          thumbFocusX: (data.thumb_focus_x as number | null) ?? 50,
          categoryId: (data.category_id as string | null) ?? "",
          tags: ((data.tags as string[] | null) ?? []).join(", "),
        }}
        categories={(categoryRows ?? []) as { id: string; name: string }[]}
        tagOptions={(tagRows ?? []) as { slug: string; name: string }[]}
      />
    </div>
  );
}
'@

Patch-File 'apps\web\lib\games.ts' @(
  ,@(@'
import { createPublicClient } from "@/lib/supabase/public";
'@, @'
import { createPublicClient } from "@/lib/supabase/public";
import { findTagCategories, searchTagCandidates } from "@/lib/tag-categories";
'@)
  ,@(@'
const tag = q.replace(/\s+/g, "-");
'@, @'
// "animal games" finds the tag "animal": the typed words and the matching tag categories are tried.
    const tagMatches = await findTagCategories(q);
    const tags = [...new Set([...searchTagCandidates(q), ...tagMatches.map((c) => c.slug)])];
'@)
  ,@(@'
if (SLUG_PATTERN.test(tag)) {
'@, @'
if (tags.length > 0) {
'@)
  ,@(@'
        .contains("tags", [tag])
'@, @'
        .overlaps("tags", tags)
'@)
)

Patch-File 'apps\admin\src\components\GameEditForm.tsx' @(
  ,@(@'
import { Card } from "@/components/ui/Card";
'@, @'
import { Card } from "@/components/ui/Card";
import { TagPicker, type TagOption } from "@/components/TagPicker";
'@)
  ,@(@'
export function GameEditForm({
  game,
  categories,
}: {
  game: GameDefaults;
  categories: CategoryOption[];
}) {
'@, @'
export function GameEditForm({
  game,
  categories,
  tagOptions = [],
}: {
  game: GameDefaults;
  categories: CategoryOption[];
  tagOptions?: TagOption[] | undefined;
}) {
'@)
  ,@(@'
hint="Separate with commas, e.g. word puzzle, kids. Letters, numbers and dashes only."
'@, @'
hint="Separate with commas. Pick from the suggestions so the tag matches a category (for example cat, dress-up, 2-player)."
'@)
  ,@(@'
<input name="tags" defaultValue={game.tags} className={inputClass} />
'@, @'
<TagPicker
                  name="tags"
                  defaultValue={game.tags}
                  options={tagOptions}
                  className={inputClass}
                />
'@)
)

Write-Host ''
Write-Host 'Done. Now run: pnpm format ; pnpm typecheck ; pnpm lint'
