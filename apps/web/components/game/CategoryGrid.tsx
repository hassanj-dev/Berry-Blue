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
