import { ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { GameCard, GameCardSkeleton } from "@/components/game/GameCard";
import { FeaturedBlock } from "@/components/home/FeaturedBlock";
import { t } from "@/i18n";
import { cn } from "@/lib/cn";
import { getSectionGames, type HomeSectionConfig } from "@/lib/home-sections";

type FrameProps = {
  id: string;
  title: string;
  icon: LucideIcon;
  iconClass: string;
  href: string;
  children: ReactNode;
};

// Plain section: the icon, the title (a link) and a small "View all" button. No tinted box, no subtitle.
export function SectionFrame({
  id,
  title,
  icon: SectionIcon,
  iconClass,
  href,
  children,
}: FrameProps) {
  const headingId = "home-" + id;

  return (
    <section aria-labelledby={headingId}>
      <div className="mb-3 flex items-center gap-2 md:mb-4 md:gap-2.5">
        <SectionIcon
          aria-hidden="true"
          size={22}
          strokeWidth={2}
          className={cn("shrink-0", iconClass)}
        />
        <h2
          id={headingId}
          className="m-0 min-w-0 flex-1 truncate text-base font-[600] leading-tight md:text-xl"
        >
          <Link
            href={href}
            className="inline-flex max-w-full items-center gap-0.5 hover:text-brand"
          >
            <span className="truncate">{title}</span>
            <ChevronRight size={16} aria-hidden="true" className="shrink-0" />
          </Link>
        </h2>
        <Link
          href={href}
          className="inline-flex h-8 shrink-0 items-center rounded-full border border-border-strong/50 px-3 text-xs font-medium transition-colors hover:border-brand hover:text-brand md:text-[13px]"
        >
          {t("home.viewAll")}
        </Link>
      </div>
      {children}
    </section>
  );
}

// Phones: one scroll row. Tablet (768px): 2 rows (3 x 2 for six games, 4 x 2 for eight).
// Desktop (1024px): ONE row of 6 for every section, so all cards are the same size.
const LIST = {
  6: "md:grid md:grid-cols-3 md:overflow-visible lg:grid-cols-6",
  8: "md:grid md:grid-cols-4 md:overflow-visible lg:grid-cols-6 lg:[&>li:nth-child(n+7)]:hidden",
} as const;

// Card width on each screen, so the browser downloads the right image size.
const SIZES = "(min-width: 1280px) 24vw, (min-width: 1024px) 26vw, (min-width: 768px) 38vw, 240px";

export async function HomeSection({ section }: { section: HomeSectionConfig }) {
  const games = await getSectionGames(section);
  if (games.length === 0) return null;

  return (
    <SectionFrame
      id={section.id}
      title={section.title}
      icon={section.icon}
      iconClass={section.iconClass}
      href={section.href}
    >
      {section.banner ? (
        <FeaturedBlock games={games} />
      ) : (
        <ul
          className={cn(
            "scroll-row -mx-4 flex scroll-px-4 snap-x gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:scroll-px-0 md:gap-4 md:px-0 md:pb-0",
            LIST[section.count],
          )}
        >
          {games.map((game) => (
            <li
              key={game.id}
              className="w-[36vw] min-w-[120px] max-w-[150px] md:w-36 md:min-w-0 md:max-w-none shrink-0 snap-start md:w-auto"
            >
              <GameCard game={game} sizes={SIZES} />
            </li>
          ))}
        </ul>
      )}
    </SectionFrame>
  );
}

export function HomeSectionSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="mb-4 flex items-center gap-3">
        <div className="size-6 animate-pulse rounded-md bg-border" />
        <div className="h-5 w-40 animate-pulse rounded-lg bg-border" />
      </div>
      <div className="flex gap-3 overflow-hidden md:grid md:grid-cols-4 md:gap-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div
            key={i}
            className="w-[36vw] min-w-[120px] max-w-[150px] md:w-36 md:min-w-0 md:max-w-none shrink-0 md:w-auto snap-start"
          >
            <GameCardSkeleton />
          </div>
        ))}
      </div>
    </div>
  );
}
