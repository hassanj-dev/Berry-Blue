import {
  Car,
  Clock,
  Compass,
  Flame,
  Puzzle,
  Sparkles,
  TrendingUp,
  Users,
  Volleyball,
  type LucideIcon,
} from "lucide-react";
import {
  getCategoryGames,
  getShelf,
  getShelfPicks,
  getTagGames,
  type Game,
  type ShelfName,
} from "@/lib/games";
import { HOME_TRENDING_LIMIT } from "@/lib/home";
import { getHomeTrending } from "@/lib/home-trending";

// Homepage sections. Add, remove or reorder them here (and in app/(public)/page.tsx).
// Icons are lucide icons (no emojis).
// "match" sections take games from these category slugs AND tag slugs. A slug that does not exist
// on your site is just empty, and a section with no games at all is hidden.

// Every section is one scroll row with this many games, then a "View all" tile at the end.
export const SECTION_GAME_COUNT = 12;

export type HomeSectionConfig = {
  id: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  // Colour of the icon only (the page background is never tinted). All sections use the same calm grey.
  iconClass: string;
  // How many games the row shows (12 = the plan). Phones and desktops both scroll sideways.
  count: number;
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
  icon: TrendingUp,
  iconClass: "text-muted",
  count: SECTION_GAME_COUNT,
  href: "/collections/trending",
  // Same arguments as the slider and the featured block, so all three share one cached list.
  // HOME_TRENDING_LIMIT (lib/home.ts) must be big enough: slider + featured + 12 for this row.
  source: { kind: "shelf", shelf: "trending", fetch: HOME_TRENDING_LIMIT },
};

export const NEW_GAMES: HomeSectionConfig = {
  id: "new",
  title: "New games",
  subtitle: "Fresh arrivals, just added",
  icon: Clock,
  iconClass: "text-muted",
  count: SECTION_GAME_COUNT,
  href: "/collections/new",
  source: { kind: "shelf", shelf: "new", fetch: SECTION_GAME_COUNT },
};

export const BRAIN_GAMES: HomeSectionConfig = {
  id: "brain",
  title: "Puzzle & Brain games",
  subtitle: "Puzzles and word games to keep you sharp",
  icon: Puzzle,
  iconClass: "text-muted",
  count: SECTION_GAME_COUNT,
  href: "/categories/puzzle",
  source: {
    kind: "match",
    categories: ["puzzle"],
    tags: ["puzzle", "brain", "logic", "word-puzzle", "memory"],
  },
};

export const MULTIPLAYER_GAMES: HomeSectionConfig = {
  id: "multiplayer",
  title: "Multiplayer games",
  subtitle: "Team up or take on your friends",
  icon: Users,
  iconClass: "text-muted",
  count: SECTION_GAME_COUNT,
  href: "/categories/multiplayer",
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
  iconClass: "text-muted",
  count: SECTION_GAME_COUNT,
  href: "/categories/racing",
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
  icon: Sparkles,
  iconClass: "text-muted",
  count: SECTION_GAME_COUNT,
  href: "/categories/beauty",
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
  iconClass: "text-muted",
  count: SECTION_GAME_COUNT,
  href: "/categories/adventure",
  source: {
    kind: "match",
    categories: ["adventure"],
    tags: ["adventure", "explore", "survival"],
  },
};

export const ACTION_GAMES: HomeSectionConfig = {
  id: "action",
  title: "Action games",
  subtitle: "Fast, loud and full of moves",
  icon: Flame,
  iconClass: "text-muted",
  count: SECTION_GAME_COUNT,
  href: "/categories/action",
  source: {
    kind: "match",
    categories: ["action"],
    tags: ["action", "fighting", "combat", "stickman"],
  },
};

export const SPORTS_GAMES: HomeSectionConfig = {
  id: "sports",
  title: "Sports games",
  subtitle: "Score, strike and win",
  icon: Volleyball,
  iconClass: "text-muted",
  count: SECTION_GAME_COUNT,
  href: "/categories/sports",
  source: {
    kind: "match",
    categories: ["sports"],
    tags: ["sports", "football", "cricket"],
  },
};

// The games of one section. Every call below is already cached in lib/games.ts.
async function getAutoSectionGames(section: HomeSectionConfig): Promise<Game[]> {
  const { source } = section;

  if (source.kind === "shelf") {
    // "Trending now" comes after the slider games and before the featured block, so nothing repeats.
    if (section.id === "trending") return (await getHomeTrending()).trending;
    const all = await getShelf(source.shelf, source.fetch);
    return all.slice(0, section.count);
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

// Admin picks (Admin > Categories > Homepage shelves) come first, then the automatic games.
export async function getSectionGames(section: HomeSectionConfig): Promise<Game[]> {
  // "Trending now" already puts its picks first (lib/home-trending.ts).
  if (section.id === "trending") return getAutoSectionGames(section);

  const [picks, auto] = await Promise.all([
    getShelfPicks(section.id),
    getAutoSectionGames(section),
  ]);
  if (picks.length === 0) return auto;

  const picked = new Set(picks.map((game) => game.id));
  return [...picks, ...auto.filter((game) => !picked.has(game.id))].slice(0, section.count);
}
