import { Clock, Gamepad2, Star, Trophy, TrendingUp, type LucideIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { getCategoryImages } from "@/lib/category-images";
import { COLLECTIONS, getCollectionGames } from "@/lib/collections";

const ICONS: Record<string, LucideIcon> = {
  trending: TrendingUp,
  featured: Star,
  new: Clock,
  "top-10": Trophy,
};

const TAGLINES: Record<string, string> = {
  trending: "What everyone is playing",
  featured: "Hand-picked for you",
  new: "Fresh and just added",
  "top-10": "Ranked by plays",
};

// The "Collections" cards at the top of /categories.
// Image: the one uploaded in Admin > Category images under the slug "collection-<slug>"
// (for example collection-trending). Without one, the cover of the first game is used.
export async function CollectionTiles() {
  const [items, uploaded] = await Promise.all([
    Promise.all(
      COLLECTIONS.map(async (collection) => {
        const games = await getCollectionGames(collection);
        return { collection, count: games.length, cover: games[0]?.thumbnailUrl || null };
      }),
    ),
    getCategoryImages().catch(() => ({}) as Record<string, string>),
  ]);

  const visible = items.filter((item) => item.count > 0);
  if (visible.length === 0) return null;

  return (
    <section aria-labelledby="collections-heading" className="mb-8">
      <h2 id="collections-heading" className="mb-3 text-lg font-semibold md:text-xl">
        Collections
      </h2>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {visible.map(({ collection, cover }) => {
          const image = uploaded["collection-" + collection.slug] ?? cover;
          const Icon = ICONS[collection.slug] ?? Gamepad2;
          const optimized =
            image?.startsWith("/") || image?.includes(".supabase.co/storage/v1/object/public/");

          return (
            <li key={collection.slug}>
              <Link
                href={"/collections/" + collection.slug}
                title={collection.title}
                className="group relative block aspect-[16/10] overflow-hidden rounded-2xl bg-gradient-to-br from-[#0000FF]/40 to-purple-700/40 ring-1 ring-border transition duration-200 hover:-translate-y-0.5 hover:ring-2 hover:ring-[#0000FF] focus-visible:outline-2 focus-visible:outline-[#0000FF] motion-reduce:transform-none"
              >
                {image && optimized ? (
                  <Image
                    src={image}
                    alt=""
                    fill
                    sizes="(min-width: 768px) 25vw, 50vw"
                    className="object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
                  />
                ) : image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={image}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
                  />
                ) : null}

                <span
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent"
                />
                <span className="absolute left-3 top-3 grid size-9 place-items-center rounded-full bg-black/50 text-white backdrop-blur-sm">
                  <Icon size={18} strokeWidth={2} aria-hidden="true" />
                </span>
                <span className="absolute inset-x-3 bottom-3 flex flex-col">
                  <span className="truncate text-base font-bold text-white md:text-lg">
                    {collection.title}
                  </span>
                  <span className="truncate text-xs text-white/80">
                    {TAGLINES[collection.slug] ?? ""}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
