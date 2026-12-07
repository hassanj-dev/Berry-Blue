import { getHomeBanners } from "@/lib/banners";
import { getShelf, getShelfPicks, type Game } from "@/lib/games";
import { HOME_FEATURED, HOME_SLIDES, HOME_TRENDING_LIMIT, HOME_TRENDING_SHOWN } from "@/lib/home";

// One trending list is split between three places, so a visitor never sees the same game twice:
//   slider (top banner)  ->  "Trending now"  ->  "Featured games"
// - No admin banners: the slider shows the first HOME_SLIDES trending games, so those are skipped below.
// - Admin banners that link to a game (/game/<slug>): those games are skipped below.
// Same arguments as the slider, so all of them share one cached list.
function gameSlugOf(href: string) {
  return /^\/game\/([a-z0-9-]+)\/?$/.exec(href)?.[1];
}

export type HomeTrending = {
  trending: Game[];
  featured: Game[];
};

export async function getHomeTrending(): Promise<HomeTrending> {
  const [banners, all, picks, featuredAll] = await Promise.all([
    getHomeBanners(),
    getShelf("trending", HOME_TRENDING_LIMIT),
    getShelfPicks("trending"),
    getShelfPicks("featured"),
  ]);

  const inSlider = new Set<string>();
  if (banners.length > 0) {
    for (const banner of banners) {
      const slug = gameSlugOf(banner.linkUrl);
      if (slug) inSlider.add(slug);
    }
  } else {
    for (const game of all.slice(0, HOME_SLIDES)) inSlider.add(game.slug);
  }

  // A game picked for "Trending now" is not repeated in "Featured".
  const picked = new Set(picks.map((game) => game.id));
  const featuredPicks = featuredAll.filter((game) => !picked.has(game.id));
  const featuredPicked = new Set(featuredPicks.map((game) => game.id));

  const notPicked = all.filter((game) => !picked.has(game.id) && !featuredPicked.has(game.id));
  const rest = notPicked.filter((game) => !inSlider.has(game.slug));
  const pool = rest.length > 0 ? rest : notPicked;

  // Admin picks come first, in the admin's order. Auto games fill the rest of each row.
  const shown = Math.max(HOME_TRENDING_SHOWN, Math.min(picks.length, 12));
  const autoCount = Math.max(0, shown - picks.length);
  const trending = [...picks, ...pool.slice(0, autoCount)].slice(0, shown);
  const featured = [...featuredPicks, ...pool.slice(autoCount)].slice(0, HOME_FEATURED);

  return { trending, featured };
}

// Games to fall back on for the featured block, never the ones already in the slider or in "Trending now".
export async function getFeaturedFallback(exclude: Game[]): Promise<Game[]> {
  const popular = await getShelf("popular", 10);
  const used = new Set(exclude.map((game) => game.slug));
  const fresh = popular.filter((game) => !used.has(game.slug));
  return (fresh.length > 0 ? fresh : popular).slice(0, HOME_FEATURED);
}
