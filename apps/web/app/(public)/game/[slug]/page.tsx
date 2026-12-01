import { ArrowLeft, ChevronRight } from "lucide-react";
import { iconProps } from "@/components/game/icon-style";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdSlot } from "@/components/ads/AdSlot";
import { actionButton } from "@/components/game/action-styles";
import { DeviceIcon } from "@/components/game/DeviceIcon";
import { FavoriteAction } from "@/components/game/FavoriteButton";
import { GameCard } from "@/components/game/GameCard";
import { GamePlayer } from "@/components/game/GamePlayer";
import { GameRating } from "@/components/game/GameRating";
import { PlayCount } from "@/components/game/PlayCount";
import { GameReport } from "@/components/game/GameReport";
import { GameDesktopNotice, GameQr, ShareButton } from "@/components/game/GameShare";
import { GameVotes } from "@/components/game/GameVotes";
import { t } from "@/i18n";
import { JsonLd } from "@/components/site/JsonLd";
import { getGameBySlug, getRelatedGames, type Game } from "@/lib/games";
import { siteConfig } from "@/lib/site";

// Structured data for search engines: tells them this page is a free game that is played in the browser.
// No star rating on purpose: likes and dislikes are not a star rating, and search engines dislike a made-up one.
function gameJsonLd(game: Game): Record<string, unknown> {
  const genre = game.categorySlug
    ? game.categorySlug.charAt(0).toUpperCase() + game.categorySlug.slice(1)
    : undefined;

  let image: string | undefined;
  try {
    image = new URL(game.thumbnailUrl, siteConfig.url).toString();
  } catch {
    image = undefined;
  }

  const published = game.createdAt ? new Date(game.createdAt) : null;

  return {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: game.title,
    url: siteConfig.url + "/game/" + game.slug,
    applicationCategory: "Game",
    gamePlatform: "Web browser",
    operatingSystem: "Any",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    ...(game.description ? { description: game.description } : {}),
    ...(image ? { image } : {}),
    ...(genre ? { genre } : {}),
    ...(game.tags.length > 0 ? { keywords: game.tags.join(", ") } : {}),
    ...(published && !Number.isNaN(published.getTime())
      ? { datePublished: published.toISOString() }
      : {}),
    ...(game.provider ? { publisher: { "@type": "Organization", name: game.provider } } : {}),
  };
}

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;

  try {
    const game = await getGameBySlug(slug);
    if (!game) return { title: t("game.notFound") };

    return {
      title: game.metaTitle || game.title,
      description: game.metaDescription || game.description || undefined,
      alternates: { canonical: "/game/" + game.slug },
    };
  } catch {
    return { title: "BerryBlue" };
  }
}
// The page itself asks for no data, it only adds Suspense. The data is read inside GameContent.
export default function GamePage({ params }: { params: Params }) {
  return (
    <main>
      <Suspense fallback={<GamePageSkeleton />}>
        <GameContent params={params} />
      </Suspense>
    </main>
  );
}

async function GameContent({ params }: { params: Params }) {
  const { slug } = await params;
  const game = await getGameBySlug(slug);

  if (!game) notFound();

  const related = await getRelatedGames(game, 16);

  // A game that is not made for desktop gets a notice and a QR button on desktop screens.
  const madeForDesktop = game.devices.includes("desktop");

  return (
    <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_312px] xl:items-start xl:gap-4">
      <div className="flex min-w-0 flex-col gap-5 sm:gap-8 md:gap-10">
        <JsonLd data={gameJsonLd(game)} />
        <div className="flex items-center gap-3 md:-mb-5">
          <Link
            href="/games"
            aria-label={t("game.backToGames")}
            title={t("game.backToGames")}
            className={actionButton + " shrink-0 !size-9"}
          >
            <ArrowLeft {...iconProps} size={18} aria-hidden="true" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-xl font-[600] max-sm:text-lg max-sm:leading-tight md:text-2xl">
              {game.title}
            </h1>
            {/* Info row: like percentage and views. The category is a pill in the About section. */}
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
              <Suspense fallback={null}>
                <GameRating gameId={game.id} className="font-medium" />
              </Suspense>
              <Suspense fallback={null}>
                <PlayCount gameId={game.id} icon="eye" />
              </Suspense>
            </div>
          </div>
        </div>

        <GamePlayer
          gameId={game.id}
          slug={game.slug}
          title={game.title}
          thumbnailUrl={game.thumbnailUrl}
          embedUrl={game.embedUrl}
          notice={madeForDesktop ? undefined : <GameDesktopNotice />}
          stats={
            <>
              <Suspense fallback={null}>
                <GameVotes gameId={game.id} />
              </Suspense>
            </>
          }
          actions={
            <>
              <FavoriteAction slug={game.slug} />
            </>
          }
          meta={
            <>
              <ShareButton title={game.title} />
              <GameReport gameId={game.id} />
              <GameQr />
            </>
          }
        />

        <section aria-labelledby="about-heading" className="flex flex-col gap-3 sm:gap-4">
          <h2 id="about-heading" className="text-base font-[600]">
            {t("game.about")}
          </h2>
          {game.description && (
            <p className="text-muted max-sm:text-[15px] max-sm:leading-relaxed">
              {game.description}
            </p>
          )}

          <ul className="flex flex-wrap gap-2">
            <li>
              <Link
                href={"/categories/" + game.categorySlug}
                className="inline-block rounded-full bg-brand/15 px-3 py-1 text-xs capitalize text-brand hover:bg-brand/25"
              >
                {game.categorySlug}
              </Link>
            </li>
            {game.tags.map((tag) => (
              <li key={tag}>
                <Link
                  href={"/categories/" + encodeURIComponent(tag)}
                  className="inline-block rounded-full bg-foreground/10 px-3 py-1 text-xs text-foreground transition-colors hover:bg-foreground/20"
                >
                  {tag}
                </Link>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-muted">
            <span className="text-sm">{t("game.devices")}</span>
            <ul aria-label={t("game.devices")} className="flex flex-wrap gap-3">
              {game.devices.map((device) => (
                <li key={device} className="flex items-center gap-1.5 text-sm">
                  <DeviceIcon device={device} />
                  <span>{t(`devices.${device}`)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* One ad, well below the player and its buttons (Google asks for 150px or more from the game). */}
        <AdSlot zone="game-below" />

        {related.length > 0 && (
          <section aria-labelledby="related-heading" className="xl:hidden">
            <div className="flex items-center justify-between gap-3">
              <h2 id="related-heading" className="text-base font-[600]">
                {t("game.related")}
              </h2>
              <Link
                href={"/categories/" + game.categorySlug}
                className="group inline-flex shrink-0 items-center gap-0.5 text-sm font-medium text-brand transition-colors hover:text-brand/80"
              >
                {t("home.viewAll")}
                <ChevronRight
                  size={16}
                  strokeWidth={2}
                  aria-hidden="true"
                  className="transition-transform group-hover:translate-x-0.5"
                />
              </Link>
            </div>
            <ul className="mt-3 grid grid-cols-3 gap-2 sm:mt-4 sm:gap-3 md:grid-cols-4 md:gap-4 lg:grid-cols-5 max-md:[&_h3]:text-xs max-md:[&_h3]:leading-tight">
              {related.slice(0, 5).map((item) => (
                <li key={item.id}>
                  <GameCard game={item} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {related.length > 0 && (
        <aside
          aria-labelledby="play-next-heading"
          className="relative hidden xl:mt-[76px] xl:block"
        >
          <h2 id="play-next-heading" className="absolute -top-9 left-0 text-base font-[600]">
            You may also like
          </h2>
          <ul
            className="grid gap-3 [&_article]:aspect-[7/8] [&_article]:rounded-2xl [&_article]:shadow-md [&_article]:ring-1 [&_article]:ring-white/10 [&_article]:transition-all [&_article]:duration-200 [&_article:hover]:-translate-y-0.5 [&_article:hover]:shadow-xl [&_article:hover]:ring-white/30 [&_h3]:text-[12px] [&_h3]:font-semibold [&_h3]:leading-tight [&_article_span]:text-[9px] [&_.card-info>div:last-child]:flex-nowrap [&_.card-info>div:last-child]:gap-1 [&_.card-preview_p]:text-[9px] [&_.card-preview_p]:gap-1 [&_.card-preview_svg]:size-[9px] [&_article_span.truncate]:shrink-0 [&_article_span.truncate]:px-1.5 [&_.card-info]:translate-y-1.5 [&_.card-info]:gap-1 [&_article_span.truncate]:bg-black/60 [&_article_span.truncate]:text-[9px] [&_article_span.truncate]:font-semibold [&_.card-shade]:h-3/4 [&_.card-shade]:from-black/80"
            style={{ gridTemplateColumns: "repeat(2, 150px)" }}
          >
            {related.slice(0, 16).map((item) => (
              <li key={item.id}>
                <GameCard game={item} sizes="165px" />
              </li>
            ))}
          </ul>
        </aside>
      )}
    </div>
  );
}

function GamePageSkeleton() {
  return (
    <div aria-hidden="true" className="flex animate-pulse flex-col gap-5 sm:gap-8 md:gap-10">
      <div className="flex items-start gap-3">
        <div className="size-10 shrink-0 rounded-full bg-border sm:size-11" />
        <div className="flex flex-col gap-2">
          <div className="h-8 w-48 rounded-lg bg-border" />
          <div className="h-4 w-24 rounded-lg bg-border" />
        </div>
      </div>
      <div className="aspect-video w-full rounded-2xl bg-border" />
    </div>
  );
}
