import { GameCard } from "@/components/game/GameCard";
import { HeroVideoBanner } from "@/components/home/HeroVideoBanner";
import type { Game } from "@/lib/games";

const SIZES = "(min-width: 1280px) 15vw, (min-width: 768px) 24vw, 130px";

const MD_COLS: Record<number, string> = {
  1: "md:grid-cols-1",
  2: "md:grid-cols-2",
  3: "md:grid-cols-3",
  4: "md:grid-cols-4",
};

// One video banner and up to 4 cards, used by "Featured games" and "Play together".
// Phone: banner, then the cards in a scroll row. Tablet: banner, then the cards in a row.
// Wide desktop (xl): banner on the left (3/7), the cards on the right (4/7), same height.
export function FeaturedBlock({ games }: { games: Game[] }) {
  const featured = games.find((game) => game.previewUrl) ?? games[0];
  if (!featured) return null;

  const others = games.filter((game) => game.id !== featured.id).slice(0, 4);
  const mdCols = MD_COLS[others.length] ?? "md:grid-cols-4";

  return (
    <div className="flex flex-col gap-3 md:gap-4 xl:grid xl:grid-cols-[3fr_4fr] xl:items-stretch xl:gap-4">
      <HeroVideoBanner
        slug={featured.slug}
        title={featured.title}
        categorySlug={featured.categorySlug}
        thumbnailUrl={featured.thumbnailUrl}
        thumbFocusX={featured.thumbFocusX}
        previewUrl={featured.previewUrl}
      />
      {others.length > 0 ? (
        <ul
          className={`scroll-row -mx-4 flex scroll-px-4 snap-x gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:scroll-px-0 ${mdCols} md:gap-4 md:overflow-visible md:px-0 md:pb-0`}
        >
          {others.map((game) => (
            <li
              key={game.id}
              className="w-[30vw] min-w-[104px] max-w-[128px] shrink-0 snap-start md:w-auto md:min-w-0 md:max-w-none"
            >
              <GameCard game={game} sizes={SIZES} shape="portrait" />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
