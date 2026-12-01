import { LayoutGrid } from "lucide-react";
import { Gamepad2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { SectionFrame } from "@/components/home/HomeSection";
import { getCategoryTiles } from "@/lib/category-tiles";

// Home page par itni categories dikhti hain. "View all" /categories par jata hai.
const MAX_CATEGORIES = 8;

export async function CategoriesSection() {
  // Same data jo /categories page use karta hai: admin ki image + games count.
  // Khali categories hidden, sab se ziada games wali pehle (/categories page jaisa order).
  const tiles = (await getCategoryTiles())
    .filter((tile) => tile.gameCount !== 0)
    .sort((a, b) => (b.gameCount ?? 0) - (a.gameCount ?? 0))
    .slice(0, MAX_CATEGORIES);

  if (tiles.length === 0) return null;

  return (
    <SectionFrame
      id="categories"
      title="All categories"
      icon={LayoutGrid}
      iconClass="text-muted"
      href="/categories"
    >
      {/* Phone: side-ways carousel. Tablet: 4 columns. Desktop: 8 in one row. */}
      <ul className="scroll-row -mx-4 flex scroll-px-4 snap-x gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:scroll-px-0 md:grid-cols-4 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-8">
        {tiles.map((tile) => {
          const title = tile.name.replace(/\s+games?$/i, "") || tile.name;
          // Local aur Supabase images Next.js resize karta hai, baqi hosts normal <img> se.
          const optimized =
            tile.imageUrl?.startsWith("/") ||
            tile.imageUrl?.includes(".supabase.co/storage/v1/object/public/");

          return (
            <li key={tile.href} className="w-36 shrink-0 snap-start md:w-auto">
              <Link
                href={tile.href}
                title={tile.name}
                className="group block h-full rounded-xl border border-border bg-surface p-1.5 transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#0000FF] focus-visible:outline-2 focus-visible:outline-[#0000FF] motion-reduce:transform-none"
              >
                <span className="relative block aspect-[4/3] overflow-hidden rounded-lg bg-neutral-900">
                  {tile.imageUrl && optimized ? (
                    <Image
                      src={tile.imageUrl}
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 12vw, (min-width: 768px) 25vw, 144px"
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
                <span className="mt-2 block truncate px-0.5 pb-1 text-sm font-semibold">
                  {title}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </SectionFrame>
  );
}
