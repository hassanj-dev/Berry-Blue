import { LayoutGrid, Shapes } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { categoryIcons } from "@/components/layout/category-icons";
import { SectionFrame } from "@/components/home/HomeSection";
import { getCategories } from "@/lib/games";

// The home page shows this many; "View all" opens the games page, where every category is listed.
const MAX_CATEGORIES = 8;

// Small demo pictures (public/categories/<slug>.svg). To use a real picture, put a square image in
// public/categories (for example racing.webp, about 160 x 160) and change the path here.
// A category without a picture gets its icon.
const CATEGORY_IMAGES: Record<string, string> = {
  action: "/categories/action.svg",
  adventure: "/categories/adventure.svg",
  arcade: "/categories/arcade.svg",
  beauty: "/categories/beauty.svg",
  casual: "/categories/casual.svg",
  multiplayer: "/categories/multiplayer.svg",
  puzzle: "/categories/puzzle.svg",
  racing: "/categories/racing.svg",
  sports: "/categories/sports.svg",
  strategy: "/categories/strategy.svg",
};

export async function CategoriesSection() {
  const categories = (await getCategories()).slice(0, MAX_CATEGORIES);
  if (categories.length === 0) return null;

  return (
    <SectionFrame
      id="categories"
      title="All categories"
      icon={LayoutGrid}
      iconClass="text-muted"
      href="/games"
    >
      <ul className="scroll-row -mx-4 flex scroll-px-4 snap-x gap-2.5 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:scroll-px-0 md:grid-cols-4 md:gap-3 md:overflow-visible md:px-0 md:pb-0">
        {categories.map((category) => {
          const image = CATEGORY_IMAGES[category.slug];
          const CategoryIcon = categoryIcons[category.slug] ?? Shapes;

          return (
            <li key={category.id} className="w-40 shrink-0 snap-start md:w-auto">
              <Link
                href={"/categories/" + category.slug}
                className="flex h-14 items-center gap-3 rounded-xl border border-border bg-surface p-2 pr-3 transition-colors hover:border-brand md:h-16"
              >
                <span
                  aria-hidden="true"
                  className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-brand/15 text-brand md:size-12"
                >
                  {image ? (
                    <Image
                      src={image}
                      alt=""
                      fill
                      sizes="48px"
                      unoptimized
                      className="object-cover"
                    />
                  ) : (
                    <CategoryIcon size={22} strokeWidth={1.75} />
                  )}
                </span>
                <span className="line-clamp-2 min-w-0 text-sm font-[500] leading-snug">
                  {category.name}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </SectionFrame>
  );
}
