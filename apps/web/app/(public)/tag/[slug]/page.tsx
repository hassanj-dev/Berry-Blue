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
    description: tagDescription(
      name,
      category && category.gameCount > 0 ? category.gameCount : null,
    ),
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
        <ul className="grid grid-cols-2 min-[460px]:grid-cols-3 gap-3 md:grid-cols-4">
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
    <div
      aria-hidden="true"
      className="grid grid-cols-2 min-[460px]:grid-cols-3 gap-3 md:grid-cols-4"
    >
      {Array.from({ length: 8 }, (_, i) => (
        <GameCardSkeleton key={i} />
      ))}
    </div>
  );
}
