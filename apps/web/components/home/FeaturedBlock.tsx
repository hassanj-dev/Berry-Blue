import { GameCard } from "@/components/game/GameCard";
import { HeroVideoBanner } from "@/components/home/HeroVideoBanner";
import type { Game } from "@/lib/games";

const SIZES = "(min-width: 1280px) 24vw, (min-width: 768px) 38vw, 220px";

// One video banner and up to 4 cards, used by "Featured games" and "Play together".
// Phone: banner, then the cards in a scroll row. Tablet: banner, then 4 cards in a row.
// Wide desktop (xl): banner on the left (2 columns), the cards on the right, all the same height.
// The banner game is the first one that has a preview video, else the first one.
export function FeaturedBlock({ games }: { games: Game[] }) {
  const featured = games.find((game) => game.previewUrl) ?? games[0];
  if (!featured) return null;

  const others = games.filter((game) => game.id !== featured.id).slice(0, 4);

  return (
    <div className="flex flex-col gap-3 md:gap-4 xl:grid xl:grid-cols-6 xl:items-stretch xl:gap-4">
      <HeroVideoBanner
        className="xl:col-span-2"
        slug={featured.slug}
        title={featured.title}
        categorySlug={featured.categorySlug}
        thumbnailUrl={featured.thumbnailUrl}
        thumbFocusX={featured.thumbFocusX}
        previewUrl={featured.previewUrl}
      />
      {others.length > 0 ? (
        <ul className="scroll-row -mx-4 flex scroll-px-4 snap-x gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:scroll-px-0 md:grid-cols-4 md:gap-4 md:overflow-visible md:px-0 md:pb-0 xl:col-span-4">
          {others.map((game) => (
            <li
              key={game.id}
              className="w-[36vw] min-w-[120px] max-w-[150px] md:w-36 md:min-w-0 md:max-w-none shrink-0 snap-start md:w-auto"
            >
              <GameCard game={game} sizes={SIZES} shape="portrait" />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
