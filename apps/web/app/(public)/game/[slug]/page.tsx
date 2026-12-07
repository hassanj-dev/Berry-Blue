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
import { GameGuide } from "@/components/game/GameGuide";
import { faqJsonLd } from "@/lib/game-guide";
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
  };
}

function breadcrumbJsonLd(game: Game): Record<string, unknown> {
  const categoryName = game.categorySlug
    ? game.categorySlug.charAt(0).toUpperCase() + game.categorySlug.slice(1)
    : "";
  const items = [
    { name: "Home", url: siteConfig.url + "/" },
    ...(game.categorySlug
      ? [
          {
            name: categoryName + " games",
            url: siteConfig.url + "/categories/" + game.categorySlug,
          },
        ]
      : []),
    { name: game.title, url: siteConfig.url + "/game/" + game.slug },
  ];

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;

  try {
    const game = await getGameBySlug(slug);
    if (!game) return { title: t("game.notFound"), robots: { index: false } };

    const path = "/game/" + game.slug;
    // A custom metaTitle from the admin wins. Otherwise a search-friendly default.
    const title = game.metaTitle || game.title + " - Play Free Online";
    const description = (
      game.metaDescription ||
      game.description ||
      "Play " +
        game.title +
        " online for free on " +
        siteConfig.name +
        ". No download, works on any device."
    ).slice(0, 160);

    return {
      title,
      description,
      alternates: { canonical: path },
      openGraph: {
        type: "website",
        siteName: siteConfig.name,
        title,
        description,
        url: path,
        ...(game.thumbnailUrl ? { images: [{ url: game.thumbnailUrl }] } : {}),
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        ...(game.thumbnailUrl ? { images: [game.thumbnailUrl] } : {}),
      },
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

  // Mobile info strip: date added and a short "Mobile, Desktop" line under the title.
  const added = game.createdAt ? new Date(game.createdAt) : null;
  const addedLabel =
    added && !Number.isNaN(added.getTime())
      ? added.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })
      : "-";
  const deviceLine = game.devices.map((device) => t(`devices.${device}`)).join(", ");
  const longDescription = (game.description?.length ?? 0) > 140;

  return (
    <>
      {/* Top row on every screen size: back arrow on the left, breadcrumb next to it (breadcrumb hidden on phones). */}
      <div className="mb-5 flex items-center gap-3 sm:mb-4">
        <Link
          href="/games"
          aria-label={t("game.backToGames")}
          title={t("game.backToGames")}
          className={actionButton + " shrink-0 !size-9"}
        >
          <ArrowLeft {...iconProps} size={18} aria-hidden="true" />
        </Link>
        <nav aria-label="Breadcrumb" className="min-w-0 text-sm text-muted max-sm:hidden">
          <ol className="flex flex-wrap items-center gap-2">
            <li>
              <Link href="/" className="hover:text-foreground">
                Home
              </Link>
            </li>
            <li aria-hidden="true">&rsaquo;</li>
            <li>
              <Link
                href={"/categories/" + game.categorySlug}
                className="capitalize hover:text-foreground"
              >
                {game.categorySlug}
              </Link>
            </li>
            <li aria-hidden="true">&rsaquo;</li>
            <li aria-current="page" className="text-foreground">
              {game.title}
            </li>
          </ol>
        </nav>
      </div>

      <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_364px] xl:items-start xl:gap-4">
        <div className="flex min-w-0 flex-col gap-5 sm:gap-8 md:gap-10">
          <JsonLd data={gameJsonLd(game)} />
          <JsonLd data={breadcrumbJsonLd(game)} />
          {game.faq.length > 0 && <JsonLd data={faqJsonLd(game.faq)} />}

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

          {/* Game details: title, stats, about, tags, devices. */}
          <section aria-labelledby="game-title" className="md:-mt-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1
                  id="game-title"
                  className="text-2xl font-bold leading-tight tracking-tight md:text-3xl"
                >
                  {game.title}
                </h1>
                <p className="mt-1 text-sm text-muted">{deviceLine}</p>
              </div>
            </div>

            {/* Info strip: rating, views and date added. */}
            <dl className="mt-4 grid grid-cols-3 divide-x divide-border rounded-2xl border border-border bg-foreground/5 py-3 text-center md:max-w-md">
              <div className="flex flex-col items-center gap-1 px-2">
                <dd className="order-1 flex min-h-5 items-center text-sm font-semibold">
                  <Suspense fallback={null}>
                    <GameRating gameId={game.id} />
                  </Suspense>
                </dd>
                <dt className="order-2 text-[11px] text-muted">Rating</dt>
              </div>
              <div className="flex flex-col items-center gap-1 px-2">
                <dd className="order-1 flex min-h-5 items-center text-sm font-semibold">
                  <Suspense fallback={null}>
                    <PlayCount gameId={game.id} icon="eye" />
                  </Suspense>
                </dd>
                <dt className="order-2 text-[11px] text-muted">Views</dt>
              </div>
              <div className="flex flex-col items-center gap-1 px-2">
                <dd className="order-1 flex min-h-5 items-center text-sm font-semibold">
                  {addedLabel}
                </dd>
                <dt className="order-2 text-[11px] text-muted">Added</dt>
              </div>
            </dl>

            <hr className="my-5 border-border md:my-6" />

            <h2 className="text-base font-semibold">{t("game.about")}</h2>
            {game.description && (
              <div className="mt-2 max-w-3xl">
                {/* "Show more" works without JavaScript: a hidden checkbox switches the line limit. */}
                <input id="about-more" type="checkbox" className="peer sr-only" />
                <p
                  className={
                    "text-[15px] leading-relaxed text-muted" +
                    (longDescription
                      ? " max-md:line-clamp-3 max-md:peer-checked:line-clamp-none"
                      : "")
                  }
                >
                  {game.description}
                </p>
                {longDescription && (
                  <>
                    <label
                      htmlFor="about-more"
                      className="mt-1 inline-block cursor-pointer text-sm font-medium text-brand peer-checked:hidden md:hidden"
                    >
                      Show more
                    </label>
                    <label
                      htmlFor="about-more"
                      className="mt-1 hidden cursor-pointer text-sm font-medium text-brand max-md:peer-checked:inline-block"
                    >
                      Show less
                    </label>
                  </>
                )}
              </div>
            )}

            <div className="mt-5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Tags</h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                <li>
                  <Link
                    href={"/categories/" + game.categorySlug}
                    className="inline-flex items-center rounded-full bg-brand/15 px-3.5 py-1.5 text-xs font-medium capitalize text-brand transition-colors hover:bg-brand/25"
                  >
                    {game.categorySlug}
                  </Link>
                </li>
                {game.tags.map((tag) => (
                  <li key={tag}>
                    <Link
                      href={"/categories/" + encodeURIComponent(tag)}
                      className="inline-flex items-center rounded-full border border-border px-3.5 py-1.5 text-xs text-foreground transition-colors hover:bg-foreground/10"
                    >
                      {tag}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
                {t("game.devices")}
              </h3>
              <ul aria-label={t("game.devices")} className="mt-2 flex flex-wrap gap-2">
                {game.devices.map((device) => (
                  <li
                    key={device}
                    className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm text-muted"
                  >
                    <DeviceIcon device={device} />
                    <span>{t(`devices.${device}`)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <GameGuide howToPlay={game.howToPlay} faq={game.faq} />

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
              {/* A swipeable row of up to 10 games (the xl screens show the side list instead). */}
              <ul className="mt-3 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto pb-2 [scrollbar-width:none] sm:mt-4 md:scroll-px-8 md:gap-4 -mx-4 px-4 md:-mx-8 md:px-8 [&::-webkit-scrollbar]:hidden max-md:[&_article_button]:size-7 max-md:[&_article_button_svg]:size-3.5 max-md:[&_h3]:text-xs max-md:[&_h3]:leading-tight">
                {related.slice(0, 10).map((item) => (
                  <li
                    key={item.id}
                    className="w-[42%] shrink-0 snap-start sm:w-[30%] md:w-[22%] lg:w-[18%]"
                  >
                    <GameCard game={item} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {related.length > 0 && (
          <aside aria-labelledby="play-next-heading" className="relative hidden xl:mt-0 xl:block">
            <h2 id="play-next-heading" className="mb-3 text-base font-[600]">
              You may also like
            </h2>
            <ul
              className="grid gap-3 [&_article]:rounded-2xl [&_article]:shadow-md [&_article]:ring-1 [&_article]:ring-white/10 [&_article]:transition-all [&_article]:duration-200 [&_article:hover]:-translate-y-0.5 [&_article:hover]:shadow-xl [&_article:hover]:ring-white/30 [&_h3]:text-[13px] [&_h3]:font-semibold [&_h3]:leading-tight [&_article_span]:text-[10px] [&_.card-info>div:last-child]:flex-nowrap [&_.card-info>div:last-child]:gap-1 [&_.card-preview_p]:text-[10px] [&_.card-preview_p]:gap-1 [&_.card-preview_svg]:size-[10px] [&_article_span.truncate]:shrink-0 [&_article_span.truncate]:px-1.5 [&_.card-info]:translate-y-1.5 [&_.card-info]:gap-1 [&_article_span.truncate]:bg-black/60 [&_article_span.truncate]:text-[10px] [&_article_span.truncate]:font-semibold [&_.card-shade]:h-3/4 [&_.card-shade]:from-black/80"
              style={{ gridTemplateColumns: "repeat(2, 176px)" }}
            >
              {related.slice(0, 16).map((item) => (
                <li key={item.id}>
                  <GameCard game={item} sizes="176px" />
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>
    </>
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
