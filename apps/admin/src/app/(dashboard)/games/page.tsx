import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { Pagination, paginate } from "@/components/ui/Pagination";
import { DeleteGameButton } from "@/components/DeleteGameButton";
import { GamesBulkToolbar, BULK_FORM_ID } from "@/components/GamesBulkToolbar";
import { deletePendingGame } from "@/lib/games-delete-action";
import { setPublished } from "@/lib/games-actions";
import { createSecretClient } from "@/lib/supabase/secret";

export const metadata: Metadata = { title: "Games" };

// Deleting up to 100 games also removes their storage files, which can take a while.
export const maxDuration = 60;

// A game is flagged after this many failed embed checks in a row (the worker counts them).
const FLAGGED_AFTER = 3;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

type Health = {
  last_ok: boolean;
  last_checked_at: string;
  last_error: string | null;
  consecutive_failures: number;
};

type GameRow = {
  id: string;
  slug: string;
  title: string;
  provider: string;
  is_published: boolean;
  thumbnail_url: string | null;
  categories: { name: string } | null;
  game_health: Health | Health[] | null;
};

function healthOf(game: GameRow): Health | null {
  return Array.isArray(game.game_health) ? (game.game_health[0] ?? null) : game.game_health;
}

function HealthLabel({ health }: { health: Health | null }) {
  if (!health) return <span className="text-sm text-muted">Embed not checked yet</span>;

  const when = new Date(health.last_checked_at).toLocaleDateString("en-GB");
  if (health.last_ok) return <span className="text-sm text-muted">Embed OK ({when})</span>;

  const flagged = health.consecutive_failures >= FLAGGED_AFTER;
  return (
    <span className="text-sm text-danger">
      {flagged ? "Flagged: " : "Failing: "}
      {health.consecutive_failures} failed checks in a row
      {health.last_error ? ` (${health.last_error})` : ""}
    </span>
  );
}

function Thumb({ url }: { url: string | null }) {
  if (url && /^https?:\/\//.test(url)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt=""
        loading="lazy"
        className="h-[45px] w-20 shrink-0 rounded-md bg-border object-cover"
      />
    );
  }
  return <div aria-hidden="true" className="h-[45px] w-20 shrink-0 rounded-md bg-border" />;
}

function first(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

const buttonClass = "rounded-lg border border-border px-3 py-1.5 text-sm hover:border-brand";
const tabClass =
  "inline-flex min-h-10 items-center gap-2 rounded-xl border border-border px-4 text-sm font-medium ";

function GameItem({ game }: { game: GameRow }) {
  const live = game.is_published;

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4">
      <div className="flex items-center gap-4">
        {/* Belongs to the bulk delete form in the toolbar (form attribute), so no nested forms. */}
        <input
          type="checkbox"
          name="ids"
          value={game.id}
          form={BULK_FORM_ID}
          data-bulk-row
          data-live={live ? "1" : "0"}
          aria-label={`Select ${game.title}`}
          className="size-4 shrink-0 accent-[var(--brand)]"
        />
        <Thumb url={game.thumbnail_url} />
        <div className="flex flex-col">
          <span className="font-semibold">{game.title}</span>
          <span className="text-sm text-muted">
            {game.slug} &middot; {game.categories?.name ?? "no category"} &middot; {game.provider}
          </span>
          <HealthLabel health={healthOf(game)} />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <span className={"text-sm font-medium " + (live ? "text-green-500" : "text-danger")}>
          {live ? "Live" : "Pending"}
        </span>
        <Link href={`/games/${game.id}`} className={buttonClass}>
          Edit
        </Link>
        <form action={setPublished}>
          <input type="hidden" name="gameId" value={game.id} />
          <input type="hidden" name="published" value={live ? "false" : "true"} />
          <button type="submit" className={buttonClass}>
            {live ? "Unpublish" : "Publish"}
          </button>
        </form>
        {!live && (
          <form action={deletePendingGame}>
            <input type="hidden" name="gameId" value={game.id} />
            <DeleteGameButton title={game.title} />
          </form>
        )}
      </div>
    </li>
  );
}

export default async function GamesPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();

  const params = await searchParams;
  const rawQuery = params.q;
  const query = ((Array.isArray(rawQuery) ? rawQuery[0] : rawQuery) ?? "").trim();
  const tab = params.tab === "pending" ? "pending" : "published";
  const categoryParam = first(params.category);
  const category = UUID_RE.test(categoryParam) ? categoryParam : "";

  const supabase = createSecretClient();

  const { data: categoryRows, error: categoriesError } = await supabase
    .from("categories")
    .select("id, name")
    .order("name");
  if (categoriesError) throw new Error(`categories failed: ${categoriesError.message}`);
  const categoryList = (categoryRows ?? []) as { id: string; name: string }[];

  let builder = supabase
    .from("games")
    .select(
      "id, slug, title, provider, is_published, thumbnail_url, categories!category_id(name), game_health(last_ok, last_checked_at, last_error, consecutive_failures)" +
        (category ? ", game_categories!inner(category_id)" : ""),
    );
  if (category) builder = builder.eq("game_categories.category_id", category);

  const { data, error } = await builder
    .order("is_published", { ascending: true })
    .order("updated_at", { ascending: false })
    .order("id")
    .limit(500);

  if (error) throw new Error(`games list failed: ${error.message}`);
  const all = (data ?? []) as unknown as GameRow[];

  const needle = query.toLowerCase();
  const matches = needle
    ? all.filter((g) =>
        [g.title, g.slug, g.provider, g.categories?.name ?? ""].some((value) =>
          value.toLowerCase().includes(needle),
        ),
      )
    : all;

  const published = matches
    .filter((g) => g.is_published)
    .sort((a, b) => a.title.localeCompare(b.title));
  const pending = matches.filter((g) => !g.is_published);
  const shown = tab === "pending" ? pending : published;

  const { page, totalPages, visible } = paginate(shown, first(params.page));

  const categorySuffix = category ? "&category=" + category : "";
  const suffix = (query ? "&q=" + encodeURIComponent(query) : "") + categorySuffix;
  const imported = Number(first(params.imported)) || 0;
  const importedSkipped = Number(first(params.skipped)) || 0;
  const bulkDeleted = first(params.bulk_deleted) !== "" ? Number(first(params.bulk_deleted)) : null;
  const bulkSkipped = Number(first(params.bulk_skipped)) || 0;
  const bulkFailed = first(params.bulk_failed);

  const bulkFailedText: Record<string, string> = {
    none: "Select at least one game first.",
    too_many: "Select at most 100 games at a time.",
    invalid: "The selection was not valid. Reload the page and try again.",
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Games ({all.length})</h1>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/games/import"
            className="rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold hover:border-brand"
          >
            Import JSON
          </Link>
          <Link
            href="/games/new"
            className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
          >
            Add game by link
          </Link>
        </div>
      </div>

      {first(params.deleted) === "1" && (
        <div
          role="status"
          className="rounded-2xl border border-green-500/40 bg-green-500/10 px-4 py-3 text-sm text-green-500"
        >
          Game deleted.
        </div>
      )}
      {first(params.delete_failed) === "1" && (
        <div
          role="alert"
          className="rounded-2xl border border-danger/40 px-4 py-3 text-sm text-danger"
        >
          Could not delete the game. Only Pending games can be deleted with the single Delete button
          (Unpublish a live game first, or use the checkboxes). Check the server log if it keeps
          failing.
        </div>
      )}
      {bulkDeleted !== null && Number.isFinite(bulkDeleted) && (
        <div
          role="status"
          className="rounded-2xl border border-green-500/40 bg-green-500/10 px-4 py-3 text-sm text-green-500"
        >
          {bulkDeleted} {bulkDeleted === 1 ? "game" : "games"} deleted.
          {bulkSkipped > 0 && (
            <span className="text-muted"> ({bulkSkipped} were not found any more.)</span>
          )}
        </div>
      )}
      {bulkFailed !== "" && (
        <div
          role="alert"
          className="rounded-2xl border border-danger/40 px-4 py-3 text-sm text-danger"
        >
          {bulkFailedText[bulkFailed] ??
            "Could not delete the selected games. Check the server log."}
        </div>
      )}

      {imported > 0 && tab === "pending" && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-green-500/40 bg-green-500/10 px-4 py-3 text-sm text-green-500"
        >
          <span>
            <strong>{imported}</strong> {imported === 1 ? "game" : "games"} imported. Check them
            below, then press Publish.
            {importedSkipped > 0 && (
              <span className="text-muted"> ({importedSkipped} skipped: already in the list.)</span>
            )}
          </span>
          <Link href="/games/import" className="font-medium underline">
            Import more
          </Link>
        </div>
      )}

      <nav aria-label="Games">
        <ul className="flex flex-wrap gap-2">
          <li>
            <Link
              href={"/games?tab=published" + suffix}
              aria-current={tab === "published" ? "true" : undefined}
              className={
                tabClass + (tab === "published" ? "bg-brand text-brand-foreground" : "bg-surface")
              }
            >
              Published <span>({published.length})</span>
            </Link>
          </li>
          <li>
            <Link
              href={"/games?tab=pending" + suffix}
              aria-current={tab === "pending" ? "true" : undefined}
              className={
                tabClass + (tab === "pending" ? "bg-brand text-brand-foreground" : "bg-surface")
              }
            >
              Pending{" "}
              <span className={tab !== "pending" && pending.length > 0 ? "text-danger" : ""}>
                ({pending.length})
              </span>
            </Link>
          </li>
        </ul>
      </nav>

      <form method="get" role="search" className="flex flex-wrap gap-2">
        <input type="hidden" name="tab" value={tab} />
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder="Search by title, slug or category"
          aria-label="Search games"
          className="min-h-10 w-full max-w-md rounded-xl border border-border bg-surface px-4 text-sm"
        />
        <select
          name="category"
          defaultValue={category}
          aria-label="Filter by category"
          className="min-h-10 rounded-xl border border-border bg-surface px-3 text-sm"
        >
          <option value="">All categories</option>
          {categoryList.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="min-h-10 rounded-xl border border-border bg-surface px-4 text-sm font-medium hover:border-brand"
        >
          Search
        </button>
        {(query || category) && (
          <Link
            href={"/games?tab=" + tab}
            className="inline-flex min-h-10 items-center px-2 text-sm text-brand hover:underline"
          >
            Clear
          </Link>
        )}
      </form>

      {tab === "pending" && (
        <p className="text-sm text-muted">
          Not live on the site. Newest first. Edit a game (thumbnail, title, tags), then press
          Publish.
        </p>
      )}

      {shown.length === 0 ? (
        <p className="text-muted">
          {query || category
            ? "No games match your search."
            : tab === "pending"
              ? "Nothing is waiting."
              : "No published games."}
        </p>
      ) : (
        <>
          <GamesBulkToolbar
            key={`${tab}-${category}-${page}-${query}-${bulkDeleted ?? "x"}`}
            tab={tab}
            category={category}
          />
          <ul className="flex flex-col gap-2">
            {visible.map((game) => (
              <GameItem key={game.id} game={game} />
            ))}
          </ul>
        </>
      )}

      {totalPages > 1 && (
        <Pagination
          page={page}
          totalPages={totalPages}
          hrefFor={(n) => "/games?tab=" + tab + suffix + "&page=" + n}
        />
      )}
    </div>
  );
}
