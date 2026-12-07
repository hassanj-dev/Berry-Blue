import { getShelf, getShelfPicks, type Game, type ShelfName } from "@/lib/games";

// The "View all" pages of the homepage rows: /collections/<slug>.
// Admin picks (Admin > Categories > Homepage shelves) come first, then the automatic games.
export type CollectionConfig = {
  slug: string;
  title: string;
  description: string;
  // Which admin shelf feeds it. null = fully automatic.
  pickKey: "trending" | "featured" | "new" | null;
  sort: ShelfName;
  limit: number;
  ranked?: boolean;
};

export const COLLECTIONS: CollectionConfig[] = [
  {
    slug: "trending",
    title: "Trending now",
    description:
      "The free online games everyone is playing right now. Play instantly, no download.",
    pickKey: "trending",
    sort: "trending",
    limit: 60,
  },
  {
    slug: "featured",
    title: "Featured games",
    description: "Hand-picked free online games we think you will love. No download, no sign-up.",
    pickKey: "featured",
    sort: "trending",
    limit: 60,
  },
  {
    slug: "new",
    title: "New games",
    description: "Fresh arrivals: the newest free online games, just added.",
    pickKey: "new",
    sort: "new",
    limit: 60,
  },
  {
    slug: "top-10",
    title: "Top 10 most played",
    description: "The 10 most played free online games on the site, ranked.",
    pickKey: null,
    sort: "popular",
    limit: 10,
    ranked: true,
  },
];

export function getCollection(slug: string): CollectionConfig | null {
  return COLLECTIONS.find((collection) => collection.slug === slug) ?? null;
}

export async function getCollectionGames(collection: CollectionConfig): Promise<Game[]> {
  const [picks, auto] = await Promise.all([
    collection.pickKey ? getShelfPicks(collection.pickKey) : Promise.resolve([] as Game[]),
    getShelf(collection.sort, collection.limit),
  ]);

  const picked = new Set(picks.map((game) => game.id));
  return [...picks, ...auto.filter((game) => !picked.has(game.id))].slice(0, collection.limit);
}
