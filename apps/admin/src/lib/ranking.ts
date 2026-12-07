import "server-only";
import { createSecretClient } from "@/lib/supabase/secret";

export const RANK_BY = ["plays", "trending", "likes"] as const;
export type RankBy = (typeof RANK_BY)[number];

const COLUMN: Record<RankBy, string> = {
  plays: "play_count",
  trending: "trending_score",
  likes: "like_count",
};

export type RankedGame = {
  id: string;
  title: string;
  slug: string;
  thumbnail_url: string | null;
  provider: string | null;
  play_count: number;
  like_count: number;
  dislike_count: number;
  trending_score: number | null;
};

export async function listRanking(by: RankBy, limit = 20): Promise<RankedGame[]> {
  const { data, error } = await createSecretClient()
    .from("games")
    .select(
      "id, title, slug, thumbnail_url, provider, play_count, like_count, dislike_count, trending_score",
    )
    .eq("is_published", true)
    .order(COLUMN[by], { ascending: false })
    .order("id")
    .limit(limit);

  if (error) throw new Error(`listRanking failed: ${error.message}`);
  return (data ?? []) as RankedGame[];
}
