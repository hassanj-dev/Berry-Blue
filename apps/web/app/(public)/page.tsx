import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ContinuePlaying } from "@/components/game/ContinuePlaying";
import { GameShelf, GameShelfSkeleton } from "@/components/game/GameShelf";
import { HomeSlider, HomeSliderSkeleton } from "@/components/game/HomeSlider";
import { CategoriesSection } from "@/components/home/CategoriesSection";
import { HomeFeatured, HomeFeaturedSkeleton } from "@/components/home/HomeFeatured";
import { HomeFooterActions } from "@/components/home/HomeFooterActions";
import { HomeSection, HomeSectionSkeleton } from "@/components/home/HomeSection";
import { CategoryTabs } from "@/components/layout/CategoryTabs";
import { JsonLd } from "@/components/site/JsonLd";
import { t } from "@/i18n";
import {
  ACTION_GAMES,
  BEAUTY_GAMES,
  BRAIN_GAMES,
  MULTIPLAYER_GAMES,
  NEW_GAMES,
  RACING_GAMES,
  SPORTS_GAMES,
  TRENDING_NOW,
  type HomeSectionConfig,
} from "@/lib/home-sections";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: siteConfig.name + " - Free Online Games | Play Instantly, No Download" },
  description:
    "Play free online games on BerryBlue: action, racing, puzzle, sports and more. No download, no sign-up, works on phone, tablet and PC.",
  alternates: { canonical: "/" },
};

const homeJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": siteConfig.url + "/#website",
      name: siteConfig.name,
      url: siteConfig.url,
    },
    {
      "@type": "Organization",
      "@id": siteConfig.url + "/#org",
      name: siteConfig.name,
      url: siteConfig.url,
      logo: siteConfig.url + "/brand/pwa-512.png",
      // Add your social profiles here when you have them:
      // sameAs: ["https://x.com/yourname", "https://www.facebook.com/yourpage"],
    },
  ],
};

// Each section loads on its own, so a slow one never blocks the page.
function Section({ section }: { section: HomeSectionConfig }) {
  return (
    <Suspense fallback={<HomeSectionSkeleton />}>
      <HomeSection section={section} />
    </Suspense>
  );
}

export default function HomePage() {
  return (
    <main className="flex flex-col gap-6 md:gap-8 lg:gap-10">
      <JsonLd data={homeJsonLd} />
      {/* Not shown: only for screen readers and search engines. */}
      <h1 className="sr-only">{t("home.title")}</h1>

      {/* 1. Main banner */}
      <Suspense fallback={<HomeSliderSkeleton />}>
        <HomeSlider />
      </Suspense>

      <Suspense fallback={null}>
        <CategoryTabs highlightAll />
      </Suspense>

      <ContinuePlaying />

      {/* 2. Trending now (8) */}
      <Section section={TRENDING_NOW} />

      {/* 3. Featured: video banner + 4 games */}
      <Suspense fallback={<HomeFeaturedSkeleton />}>
        <HomeFeatured />
      </Suspense>

      {/* 4. New games (8) */}
      <Section section={NEW_GAMES} />

      {/* 5. Train your brain (6) */}
      <Section section={BRAIN_GAMES} />

      {/* 6. Play together (8) */}
      <Section section={MULTIPLAYER_GAMES} />

      {/* 7. Racing games (6) */}
      <Section section={RACING_GAMES} />

      {/* 8. All categories (8) */}
      <Suspense fallback={<HomeSectionSkeleton />}>
        <CategoriesSection />
      </Suspense>

      {/* 10. Top 10 most played */}
      <Suspense fallback={<GameShelfSkeleton />}>
        <GameShelf shelf="popular" limit={10} ranked title="Top 10 most played" />
      </Suspense>

      {/* 11. Beauty games (8) */}
      <Section section={BEAUTY_GAMES} />

      {/* Extra sections (not in the numbered list): delete these two lines to remove them. */}
      <Section section={ACTION_GAMES} />
      <Section section={SPORTS_GAMES} />

      <section aria-labelledby="about-home" className="max-w-3xl">
        <details className="group">
          <summary className="cursor-pointer text-sm font-semibold text-muted">
            About BerryBlue
          </summary>
          <h2 id="about-home" className="text-base font-semibold">
            Play free online games on BerryBlue
          </h2>
          <p className="mt-3 text-sm text-muted">
            BerryBlue is a free game portal where you can play in your browser with no download and
            no sign-up. Pick from{" "}
            <Link href="/categories/action" className="underline">
              action
            </Link>
            ,{" "}
            <Link href="/categories/racing" className="underline">
              racing
            </Link>
            ,{" "}
            <Link href="/categories/puzzle" className="underline">
              puzzle
            </Link>{" "}
            and{" "}
            <Link href="/categories/sports" className="underline">
              sports games
            </Link>
            , or open{" "}
            <Link href="/games" className="underline">
              all games
            </Link>
            . Every game works on phone, tablet and desktop, and new games are added often.
          </p>
        </details>
      </section>

      {/* Random game + Back to top */}
      <HomeFooterActions />
    </main>
  );
}
