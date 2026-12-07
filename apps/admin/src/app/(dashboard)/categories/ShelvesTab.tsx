import Link from "next/link";
import { isShelfKey, listShelfPicks, SHELVES, searchPublishedGames } from "@/lib/shelves";
import { addShelfPick, moveShelfPick, removeShelfPick } from "@/lib/shelves-actions";

const inputClass = "rounded-lg border border-border bg-background px-3 py-2 text-sm";
const buttonClass = "rounded-lg border border-border px-3 py-1.5 text-sm hover:border-brand";

export function CategoriesTabs({ current }: { current: "mappings" | "shelves" }) {
  return (
    <nav aria-label="Categories sections">
      <ul className="flex gap-2">
        <li>
          <Link
            href="/categories"
            className="chip"
            aria-current={current === "mappings" ? "page" : undefined}
          >
            Category mappings
          </Link>
        </li>
        <li>
          <Link
            href="/categories?tab=shelves"
            className="chip"
            aria-current={current === "shelves" ? "page" : undefined}
          >
            Homepage shelves
          </Link>
        </li>
      </ul>
    </nav>
  );
}

function Thumb({ url, title }: { url: string | null; title: string }) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={title} className="h-12 w-20 rounded-lg object-cover" />
  ) : (
    <div className="h-12 w-20 rounded-lg bg-background" />
  );
}

function PickForm({
  action,
  shelf,
  gameId,
  label,
  extra,
  danger,
}: {
  action: (formData: FormData) => Promise<void>;
  shelf: string;
  gameId: string;
  label: string;
  extra?: { name: string; value: string };
  danger?: boolean;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="shelf" value={shelf} />
      <input type="hidden" name="gameId" value={gameId} />
      {extra ? <input type="hidden" name={extra.name} value={extra.value} /> : null}
      <button type="submit" className={buttonClass + (danger ? " text-danger" : "")}>
        {label}
      </button>
    </form>
  );
}

export async function ShelvesTab({ q, shelf: shelfParam }: { q: string; shelf?: string }) {
  const key = shelfParam && isShelfKey(shelfParam) ? shelfParam : "trending";
  const shelf = SHELVES.find((s) => s.key === key)!;

  const [picks, found] = await Promise.all([listShelfPicks(key), searchPublishedGames(q)]);
  const pickedIds = new Set(picks.map((game) => game.id));
  const results = found.filter((game) => !pickedIds.has(game.id));

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">Homepage shelves</h1>
      <CategoriesTabs current="shelves" />

      <nav aria-label="Choose shelf">
        <ul className="flex flex-wrap gap-2">
          {SHELVES.map((s) => (
            <li key={s.key}>
              <Link
                href={"/categories?tab=shelves&shelf=" + s.key}
                className="chip"
                aria-current={s.key === key ? "page" : undefined}
              >
                {s.title}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold">
          {shelf.title} ({picks.length} picked)
        </h2>
        <p className="text-sm text-muted">
          Picked games show first, in this order. If fewer than {shelf.size} are picked, the rest of
          the row is filled automatically. Nothing picked = fully automatic.
        </p>

        {picks.length === 0 ? (
          <p className="text-muted">No games picked. This row is automatic.</p>
        ) : (
          <ol className="flex flex-col gap-2">
            {picks.map((game, index) => (
              <li
                key={game.id}
                className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface p-3"
              >
                <span className="w-6 text-center text-sm text-muted">{index + 1}</span>
                <Thumb url={game.thumbnail_url} title={game.title} />
                <span className="min-w-32 flex-1 font-medium">
                  {game.title}
                  {game.is_published ? null : (
                    <span className="ml-2 text-xs text-danger">unpublished (hidden on site)</span>
                  )}
                </span>
                {index > 0 ? (
                  <PickForm
                    action={moveShelfPick}
                    shelf={key}
                    gameId={game.id}
                    label="Up"
                    extra={{ name: "direction", value: "up" }}
                  />
                ) : null}
                {index < picks.length - 1 ? (
                  <PickForm
                    action={moveShelfPick}
                    shelf={key}
                    gameId={game.id}
                    label="Down"
                    extra={{ name: "direction", value: "down" }}
                  />
                ) : null}
                <PickForm
                  action={removeShelfPick}
                  shelf={key}
                  gameId={game.id}
                  label="Remove"
                  danger
                />
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold">Add a game to {shelf.title}</h2>
        <form className="flex gap-2">
          <input type="hidden" name="tab" value="shelves" />
          <input type="hidden" name="shelf" value={key} />
          <input
            name="q"
            defaultValue={q}
            placeholder="Search by title..."
            className={inputClass}
          />
          <button type="submit" className={buttonClass}>
            Search
          </button>
        </form>

        {q && results.length === 0 ? <p className="text-muted">No games found.</p> : null}
        <ul className="flex flex-col gap-2">
          {results.map((game) => (
            <li
              key={game.id}
              className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3"
            >
              <Thumb url={game.thumbnail_url} title={game.title} />
              <span className="flex-1 font-medium">{game.title}</span>
              <PickForm action={addShelfPick} shelf={key} gameId={game.id} label="Add" />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
