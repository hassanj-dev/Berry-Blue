"use client";

import { Gamepad2, Search } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import type { CategoryTile } from "@/lib/category-tiles";
import { cn } from "@/lib/cn";

const DESKTOP_SIZE = 24;
const MOBILE_SIZE = 12;

const squash = (value: string) =>
  value
    .toLowerCase()
    .replace(/\bgames?\b/g, "")
    .replace(/[^a-z0-9]/g, "");

const gridClass =
  "grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8";

// The /categories grid. Phones show 12 per page, larger screens 24. Both are chosen with CSS,
// so the page does not jump after loading. While searching, all matches are shown.
export function CategoryGrid({
  tiles,
  page,
  footer,
  mobileFooter,
}: {
  tiles: CategoryTile[];
  page: number;
  footer?: ReactNode;
  mobileFooter?: ReactNode;
}) {
  const [value, setValue] = useState("");
  const needle = squash(value);
  const searching = needle.length > 0;
  const matches = searching ? tiles.filter((tile) => squash(tile.name).includes(needle)) : tiles;

  // A phone has more pages than a desktop, so the desktop page number is capped.
  const desktopPage = Math.min(page, Math.max(1, Math.ceil(tiles.length / DESKTOP_SIZE)));
  const onPage = (index: number, current: number, size: number) =>
    index >= (current - 1) * size && index < current * size;

  const cards = matches.flatMap((tile, index) => {
    const mobile = searching || onPage(index, page, MOBILE_SIZE);
    const desktop = searching || onPage(index, desktopPage, DESKTOP_SIZE);
    if (!mobile && !desktop) return [];

    const title = tile.name.replace(/\s+games?$/i, "") || tile.name;
    // Local and Supabase images are resized by Next.js. Other hosts are not in next.config.
    const optimized =
      tile.imageUrl?.startsWith("/") ||
      tile.imageUrl?.includes(".supabase.co/storage/v1/object/public/");

    return [
      <li key={tile.href} className={cn(!mobile && "max-sm:hidden", !desktop && "sm:hidden")}>
        <Link
          href={tile.href}
          title={tile.name}
          className="group block h-full rounded-xl border border-white/10 p-1.5 transition duration-200 hover:-translate-y-0.5 hover:border-[#0000FF] focus-visible:outline-2 focus-visible:outline-[#0000FF] motion-reduce:transform-none"
        >
          <span className="relative block aspect-[4/3] overflow-hidden rounded-lg bg-neutral-900">
            {tile.imageUrl && optimized ? (
              <Image
                src={tile.imageUrl}
                alt=""
                fill
                sizes="(min-width: 1536px) 12vw, (min-width: 1024px) 16vw, (min-width: 640px) 25vw, 50vw"
                className="object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
              />
            ) : tile.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={tile.imageUrl}
                alt=""
                loading="lazy"
                decoding="async"
                className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
              />
            ) : (
              <span className="grid size-full place-items-center text-neutral-600">
                <Gamepad2 size={28} strokeWidth={1.5} aria-hidden="true" />
              </span>
            )}
          </span>
          <span className="mt-2 block truncate px-0.5 text-sm font-semibold text-white">
            {title}
          </span>
          {tile.gameCount !== null ? (
            <span className="block px-0.5 pb-0.5 text-xs text-neutral-400">
              {tile.gameCount} {tile.gameCount === 1 ? "game" : "games"}
            </span>
          ) : null}
        </Link>
      </li>,
    ];
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="relative w-full max-w-md">
        <Search
          size={18}
          strokeWidth={1.75}
          aria-hidden="true"
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400"
        />
        <input
          type="search"
          autoComplete="off"
          aria-label="Search categories"
          placeholder="Search categories, e.g. animal, 3D, cooking"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          className="h-11 w-full rounded-xl border border-white/10 bg-neutral-950 pl-11 pr-4 text-sm text-white placeholder:text-neutral-500 focus:border-[#0000FF] focus:outline-none focus:ring-1 focus:ring-[#0000FF]"
        />
      </div>

      <p className="text-sm text-neutral-400" aria-live="polite">
        {searching
          ? `${matches.length} ${matches.length === 1 ? "category" : "categories"} found`
          : `${tiles.length} categories`}
      </p>

      {cards.length === 0 ? (
        <p className="text-neutral-400">No category matches your search.</p>
      ) : (
        <ul className={gridClass}>{cards}</ul>
      )}

      {searching ? null : (
        <>
          <div className="sm:hidden">{mobileFooter}</div>
          <div className="max-sm:hidden">{footer}</div>
        </>
      )}
    </div>
  );
}
