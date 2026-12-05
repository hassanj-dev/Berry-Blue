import { ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { GameCard, GameCardSkeleton } from "@/components/game/GameCard";
import { FeaturedBlock } from "@/components/home/FeaturedBlock";
import { ScrollRow } from "@/components/home/ScrollRow";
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

// Plain section: the icon and the title (a link with an arrow). No header button: "View all" is the last tile of the row.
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
      </div>
      {children}
    </section>
  );
}

// One scroll row per section (any number of games, 12 is the plan). Fixed card widths, like CrazyGames:
// square cards on a phone (about 2.5 visible), then medium 16:9 cards of 176px, 192px, 208px and 224px. The last tile is "View all".
const ITEM =
  "w-[38vw] min-w-[140px] max-w-[190px] shrink-0 snap-start md:w-44 md:min-w-0 md:max-w-none lg:w-48 xl:w-52 2xl:w-56";

// Room above and below (and at the sides) so a hovered card can grow without being cut off.
const ROW =
  "-mx-4 -my-3 scroll-px-4 gap-3 px-4 py-3 md:-mx-3 md:scroll-px-3 md:gap-3 md:px-3 " +
  "[&_.game-card]:[transition-property:transform,scale,box-shadow] " +
  "[&_.game-card:hover]:scale-[1.04] [&_.game-card:hover]:ring-2 [&_.game-card:hover]:ring-brand";

// Card width on each screen, so the browser downloads the right image size.
const SIZES =
  "(min-width: 1536px) 224px, (min-width: 1280px) 208px, (min-width: 1024px) 192px, (min-width: 768px) 176px, 38vw";

// Last tile of every row. A quiet neutral surface: the accent only appears on hover.
function ViewAllTile({ href, title }: { href: string; title: string }) {
  return (
    <Link
      href={href}
      className="group flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl bg-foreground/[0.04] p-4 text-center text-foreground ring-1 ring-inset ring-foreground/10 transition duration-200 hover:scale-[1.03] hover:bg-foreground/[0.08] hover:ring-foreground/20 md:aspect-video"
    >
      <span className="flex size-10 items-center justify-center rounded-full bg-foreground/10 text-foreground transition-colors duration-200 group-hover:bg-blue-600 group-hover:text-white">
        <ChevronRight size={20} strokeWidth={2} aria-hidden="true" />
      </span>
      <span className="flex min-w-0 max-w-full flex-col gap-0.5">
        <span className="text-sm font-[600] leading-tight">{t("home.viewAll")}</span>
        <span className="truncate text-xs text-muted">{title}</span>
      </span>
    </Link>
  );
}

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
        <ScrollRow className={ROW}>
          {games.map((game) => (
            <li key={game.id} className={ITEM}>
              <GameCard game={game} sizes={SIZES} />
            </li>
          ))}
          <li className={ITEM}>
            <ViewAllTile href={section.href} title={section.title} />
          </li>
        </ScrollRow>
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
      <div className="flex gap-3 overflow-hidden">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={ITEM}>
            <GameCardSkeleton />
          </div>
        ))}
      </div>
    </div>
  );
}
