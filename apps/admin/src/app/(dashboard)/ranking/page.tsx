import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { listRanking, RANK_BY, type RankBy } from "@/lib/ranking";

export const metadata: Metadata = { title: "Ranking" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const LABEL: Record<RankBy, string> = {
  plays: "Most played",
  trending: "Trending score",
  likes: "Most liked",
};

const number = new Intl.NumberFormat("en");

export default async function RankingPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();

  const params = await searchParams;
  const by: RankBy = RANK_BY.find((v) => v === params.by) ?? "plays";
  const games = await listRanking(by, 20);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">Ranking</h1>
      <p className="text-sm text-muted">
        Top 20 published games. Switch the tab to rank by plays, trending score or likes.
      </p>

      <nav aria-label="Rank by">
        <ul className="flex flex-wrap gap-2">
          {RANK_BY.map((key) => (
            <li key={key}>
              <Link
                href={"/ranking?by=" + key}
                className="chip"
                aria-current={key === by ? "page" : undefined}
              >
                {LABEL[key]}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {games.length === 0 ? (
        <p className="text-muted">No published games yet.</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {games.map((game, index) => (
            <li
              key={game.id}
              className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface p-3"
            >
              <span className="w-8 text-center text-lg font-bold">{index + 1}</span>
              {game.thumbnail_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={game.thumbnail_url}
                  alt={game.title}
                  className="h-12 w-20 rounded-lg object-cover"
                />
              ) : (
                <div className="h-12 w-20 rounded-lg bg-background" />
              )}
              <span className="min-w-40 flex-1">
                <span className="block font-medium">{game.title}</span>
                <span className="text-xs text-muted">{game.provider ?? "unknown provider"}</span>
              </span>
              <span className="flex gap-4 text-sm">
                <span title="Plays">
                  <span className="text-muted">Plays </span>
                  <strong>{number.format(game.play_count ?? 0)}</strong>
                </span>
                <span title="Likes">
                  <span className="text-muted">Likes </span>
                  <strong>{number.format(game.like_count ?? 0)}</strong>
                </span>
                <span title="Dislikes">
                  <span className="text-muted">Dislikes </span>
                  <strong>{number.format(game.dislike_count ?? 0)}</strong>
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
