import {
  Car,
  Compass,
  Flame,
  Gem,
  Brain,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { getCategoryGames, getShelf, getTagGames, type Game, type ShelfName } from "@/lib/games";
import { HOME_TRENDING_LIMIT, HOME_TRENDING_SHOWN } from "@/lib/home";

// Homepage sections. Add, remove or reorder them here (and in app/(public)/page.tsx).
// Icons are lucide icons (no emojis).
// "match" sections take games from these category slugs AND tag slugs. A slug that does not exist
// on your site is just empty, and a section with no games at all is hidden.

export type HomeSectionConfig = {
  id: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  // Colour of the icon only (the page background is never tinted).
  iconClass: string;
  // 6 = 2 rows of 3 (6 in one row on very wide screens), 8 = 2 rows of 4. Phones get a scroll row.
  count: 6 | 8;
  // true: the section starts with a video banner (like "Featured games") and 4 cards.
  banner?: boolean;
  href: string;
  source:
    | { kind: "shelf"; shelf: ShelfName; fetch: number }
    | { kind: "match"; categories: string[]; tags: string[] };
};

export const TRENDING_NOW: HomeSectionConfig = {
  id: "trending",
  title: "Trending now",
  subtitle: "What everyone is playing right now",
  icon: Flame,
  iconClass: "text-orange-400",
  count: 8,
  href: "/games?sort=trending",
  // Same arguments as the slider and the featured block, so all three share one cached list.
  source: { kind: "shelf", shelf: "trending", fetch: HOME_TRENDING_LIMIT },
};

export const NEW_GAMES: HomeSectionConfig = {
  id: "new",
  title: "New games",
  subtitle: "Fresh arrivals, just added",
  icon: Sparkles,
  iconClass: "text-sky-400",
  count: 8,
  href: "/games?sort=new",
  source: { kind: "shelf", shelf: "new", fetch: 8 },
};

export const BRAIN_GAMES: HomeSectionConfig = {
  id: "brain",
  title: "Train your brain",
  subtitle: "Puzzles and word games to keep you sharp",
  icon: Brain,
  iconClass: "text-violet-400",
  count: 6,
  href: "/category/puzzle",
  source: {
    kind: "match",
    categories: ["puzzle", "brain", "word"],
    tags: ["puzzle", "brain", "logic", "word-puzzle", "memory"],
  },
};

export const MULTIPLAYER_GAMES: HomeSectionConfig = {
  id: "multiplayer",
  banner: true,
  title: "Play together",
  subtitle: "Multiplayer games for you and your friends",
  icon: Users,
  iconClass: "text-emerald-400",
  count: 8,
  href: "/category/multiplayer",
  source: {
    kind: "match",
    categories: ["multiplayer"],
    tags: ["multiplayer", "2-player", "io"],
  },
};

export const RACING_GAMES: HomeSectionConfig = {
  id: "racing",
  title: "Racing games",
  subtitle: "Start your engine",
  icon: Car,
  iconClass: "text-cyan-400",
  count: 6,
  href: "/category/racing",
  source: {
    kind: "match",
    categories: ["racing"],
    tags: ["racing", "car", "driving"],
  },
};

export const BEAUTY_GAMES: HomeSectionConfig = {
  id: "beauty",
  title: "Beauty games",
  subtitle: "Dress up, makeup and fashion",
  icon: Gem,
  iconClass: "text-pink-400",
  count: 8,
  href: "/category/beauty",
  source: {
    kind: "match",
    categories: ["beauty", "girls"],
    tags: ["girls", "beauty", "dress-up", "makeup", "fashion"],
  },
};

export const ADVENTURE_GAMES: HomeSectionConfig = {
  id: "adventure",
  title: "Adventure games",
  subtitle: "Explore, survive and discover",
  icon: Compass,
  iconClass: "text-amber-400",
  count: 8,
  href: "/category/adventure",
  source: {
    kind: "match",
    categories: ["adventure"],
    tags: ["adventure", "explore", "survival"],
  },
};

export const FIGHTING_GAMES: HomeSectionConfig = {
  id: "fighting",
  title: "Fighting games",
  subtitle: "Pick a fighter and win the round",
  icon: Swords,
  iconClass: "text-rose-400",
  count: 8,
  href: "/category/fighting",
  source: {
    kind: "match",
    categories: ["fighting"],
    tags: ["fighting", "combat", "stickman"],
  },
};

export const ACTION_GAMES: HomeSectionConfig = {
  id: "action",
  title: "Action games",
  subtitle: "Fast, loud and full of moves",
  icon: Zap,
  iconClass: "text-red-400",
  count: 8,
  href: "/category/action",
  source: {
    kind: "match",
    categories: ["action"],
    tags: ["action"],
  },
};

export const SPORTS_GAMES: HomeSectionConfig = {
  id: "sports",
  title: "Sports games",
  subtitle: "Score, strike and win",
  icon: Trophy,
  iconClass: "text-lime-400",
  count: 8,
  href: "/category/sports",
  source: {
    kind: "match",
    categories: ["sports"],
    tags: ["sports", "football", "cricket"],
  },
};

// The games of one section. Every call below is already cached in lib/games.ts.
export async function getSectionGames(section: HomeSectionConfig): Promise<Game[]> {
  const { source } = section;

  if (source.kind === "shelf") {
    const all = await getShelf(source.shelf, source.fetch);
    // "Trending now" is the top of the list; the featured block takes what comes after it.
    return all.slice(0, section.id === "trending" ? HOME_TRENDING_SHOWN : section.count);
  }

  const lists = await Promise.all([
    ...source.categories.map((slug) => getCategoryGames(slug, section.count)),
    ...source.tags.map((slug) => getTagGames(slug, section.count)),
  ]);

  const seen = new Set<string>();
  const games: Game[] = [];
  for (const list of lists) {
    for (const game of list) {
      if (seen.has(game.id)) continue;
      seen.add(game.id);
      games.push(game);
    }
  }

  return games.sort((a, b) => b.playCount - a.playCount).slice(0, section.count);
}
