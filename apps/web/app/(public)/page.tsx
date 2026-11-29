import { Suspense } from "react";
import { ContinuePlaying } from "@/components/game/ContinuePlaying";
import { GameShelf, GameShelfSkeleton } from "@/components/game/GameShelf";
import { HomeSlider, HomeSliderSkeleton } from "@/components/game/HomeSlider";
import { CategoriesSection } from "@/components/home/CategoriesSection";
import { HomeFeatured, HomeFeaturedSkeleton } from "@/components/home/HomeFeatured";
import { HomeFooterActions } from "@/components/home/HomeFooterActions";
import { HomeSection, HomeSectionSkeleton } from "@/components/home/HomeSection";
import { CategoryTabs } from "@/components/layout/CategoryTabs";
import { t } from "@/i18n";
import {
  ACTION_GAMES,
  BEAUTY_GAMES,
  BRAIN_GAMES,
  FIGHTING_GAMES,
  MULTIPLAYER_GAMES,
  NEW_GAMES,
  RACING_GAMES,
  SPORTS_GAMES,
  TRENDING_NOW,
  type HomeSectionConfig,
} from "@/lib/home-sections";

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

      {/* 9. Action games (8) */}
      <Section section={ACTION_GAMES} />

      {/* 10. Top 10 most played */}
      <Suspense fallback={<GameShelfSkeleton />}>
        <GameShelf shelf="popular" limit={10} ranked title="Top 10 most played" />
      </Suspense>

      {/* 11. Beauty games (8) */}
      <Section section={BEAUTY_GAMES} />

      {/* 12. Sports games (8) */}
      <Section section={SPORTS_GAMES} />

      {/* 13. Fighting games (8) */}
      <Section section={FIGHTING_GAMES} />

      {/* 13. Random game + Back to top */}
      <HomeFooterActions />
    </main>
  );
}
