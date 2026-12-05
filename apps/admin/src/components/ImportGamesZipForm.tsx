"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { strFromU8, unzip } from "fflate";
import type { CategoryOption, ProviderOption } from "@/components/AddGameByLinkForm";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, inputClass } from "@/components/ui/Field";
import { importGamesBatch, type ImportRowResult } from "@/lib/games-json-actions";
import {
  MAX_FILE_BYTES,
  buildCategoryLookup,
  extractList,
  parseGameItem,
  type ParsedGame,
} from "@/lib/games-json-parse";

// Limits (the zip is opened in the browser, so these protect the admin's own computer).
const MAX_ZIP_BYTES = 50 * 1024 * 1024;
const MAX_UNPACKED_BYTES = 200 * 1024 * 1024;
const MAX_JSON_FILES = 1000;
const MAX_TOTAL_GAMES = 2000;
// Games sent per call to the server (the server accepts 50 at most).
const BATCH_SIZE = 40;

type Source = { file: string; entry: unknown };
type FileProblem = { file: string; error: string };
type Checked = {
  n: number;
  file: string;
  title: string;
  detail: string;
  error: string | null;
  game: ParsedGame | null;
  entry: unknown;
};
type ResultRow = ImportRowResult & { file: string };

function sizeLabel(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function Stat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-3 text-center">
      <div className={"text-2xl font-bold " + tone}>{value}</div>
      <div className="text-xs text-muted">{label}</div>
    </div>
  );
}

// Opens the zip and returns the text of every .json file inside (and what was left out).
function readZip(
  bytes: Uint8Array,
): Promise<{ files: { name: string; text: string }[]; ignored: number }> {
  return new Promise((resolve, reject) => {
    let ignored = 0;
    let count = 0;
    let unpacked = 0;
    let tooMany = false;

    unzip(
      bytes,
      {
        filter(info) {
          const name = info.name;
          const base = name.split("/").pop() ?? name;
          if (name.endsWith("/")) return false; // a folder
          if (name.startsWith("__MACOSX/") || base.startsWith(".")) return false; // Mac leftovers
          if (!base.toLowerCase().endsWith(".json") || info.originalSize > MAX_FILE_BYTES) {
            ignored += 1;
            return false;
          }
          count += 1;
          unpacked += info.originalSize;
          if (count > MAX_JSON_FILES || unpacked > MAX_UNPACKED_BYTES) {
            tooMany = true;
            return false;
          }
          return true;
        },
      },
      (error, data) => {
        if (error) {
          reject(new Error("This is not a valid zip file."));
          return;
        }
        if (tooMany) {
          reject(
            new Error(
              `The zip is too big to open here (${MAX_JSON_FILES} json files or ${MAX_UNPACKED_BYTES / 1024 / 1024} MB unpacked at most).`,
            ),
          );
          return;
        }
        const files = Object.entries(data).map(([name, content]) => ({
          name,
          text: strFromU8(content),
        }));
        resolve({ files, ignored });
      },
    );
  });
}

export function ImportGamesZipForm({
  providers,
  categories,
}: {
  providers: ProviderOption[];
  categories: CategoryOption[];
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [picked, setPicked] = useState<{ name: string; size: number } | null>(null);
  const [reading, setReading] = useState(false);
  const [zipError, setZipError] = useState<string | null>(null);
  const [sources, setSources] = useState<Source[] | null>(null);
  const [fileProblems, setFileProblems] = useState<FileProblem[]>([]);
  const [ignored, setIgnored] = useState(0);
  const [provider, setProvider] = useState(providers[0]?.provider ?? "");
  const [defaultCategory, setDefaultCategory] = useState("");

  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [runError, setRunError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    added: number;
    skipped: number;
    failed: number;
    rows: ResultRow[];
  } | null>(null);

  const lookup = useMemo(() => buildCategoryLookup(categories), [categories]);
  const categoryName = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  // Same rules as the server (shared file), so what you see here is what will happen.
  const checked = useMemo<Checked[]>(() => {
    if (!sources) return [];
    const seen = new Set<string>();
    return sources.map((source, i) => {
      const parsed = parseGameItem(source.entry, lookup, defaultCategory || null);
      if (!parsed.ok) {
        return {
          n: i + 1,
          file: source.file,
          title: parsed.title,
          detail: "",
          error: parsed.error,
          entry: source.entry,
          game: null,
        };
      }
      const { slug, categoryId } = parsed.game;
      const duplicate = seen.has(slug);
      seen.add(slug);
      return {
        n: i + 1,
        file: source.file,
        title: parsed.title,
        detail: `${slug} \u00b7 ${categoryName.get(categoryId) ?? "category"}`,
        error: duplicate
          ? `Slug "${slug}" appears twice in the zip. This one will be skipped.`
          : null,
        game: duplicate ? null : parsed.game,
        entry: source.entry,
      };
    });
  }, [sources, lookup, categoryName, defaultCategory]);

  const ready = checked.filter((row) => !row.error).length;
  const problems = checked.length - ready;

  function clearFile() {
    if (inputRef.current) inputRef.current.value = "";
    setPicked(null);
    setSources(null);
    setFileProblems([]);
    setIgnored(0);
    setZipError(null);
    setResult(null);
    setRunError(null);
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setPicked({ name: file.name, size: file.size });
    setSources(null);
    setFileProblems([]);
    setIgnored(0);
    setZipError(null);
    setResult(null);
    setRunError(null);

    if (!file.name.toLowerCase().endsWith(".zip")) {
      setZipError("Use a .zip file.");
      return;
    }
    if (file.size > MAX_ZIP_BYTES) {
      setZipError(`The zip must be smaller than ${MAX_ZIP_BYTES / 1024 / 1024} MB.`);
      return;
    }

    setReading(true);
    try {
      const { files, ignored: ignoredCount } = await readZip(
        new Uint8Array(await file.arrayBuffer()),
      );
      const all: Source[] = [];
      const bad: FileProblem[] = [];
      for (const f of files.sort((a, b) => a.name.localeCompare(b.name))) {
        const extracted = extractList(f.text);
        if ("error" in extracted) bad.push({ file: f.name, error: extracted.error });
        else for (const entry of extracted.list) all.push({ file: f.name, entry });
      }
      if (all.length === 0) {
        setZipError(
          files.length === 0
            ? "No .json files found in this zip."
            : "No games found in the json files of this zip.",
        );
      } else if (all.length > MAX_TOTAL_GAMES) {
        setZipError(`At most ${MAX_TOTAL_GAMES} games per zip (this zip has ${all.length}).`);
      } else {
        setSources(all);
      }
      setFileProblems(bad);
      setIgnored(ignoredCount);
    } catch (error) {
      setZipError(error instanceof Error ? error.message : "Could not open this zip.");
    } finally {
      setReading(false);
    }
  }

  async function startImport() {
    const todo = checked.filter((row) => row.game !== null);
    if (!picked || todo.length === 0 || running) return;

    setRunning(true);
    setRunError(null);
    setResult(null);
    setProgress({ done: 0, total: todo.length });

    const rows: ResultRow[] = [];
    let added = 0;
    let skipped = 0;
    let failed = 0;
    let stopped: string | null = null;

    for (let start = 0; start < todo.length; start += BATCH_SIZE) {
      const chunk = todo.slice(start, start + BATCH_SIZE);
      try {
        const res = await importGamesBatch(
          provider,
          defaultCategory,
          chunk.map((row) => row.entry),
          picked.name,
        );
        if (res.error) {
          stopped = res.error;
          break;
        }
        added += res.added;
        skipped += res.skipped;
        failed += res.failed;
        for (const row of res.rows) {
          rows.push({ ...row, file: chunk[row.index - 1]?.file ?? "" });
        }
      } catch {
        stopped = "The connection was lost. Games imported so far are saved in Pending.";
        break;
      }
      setProgress({ done: Math.min(start + chunk.length, todo.length), total: todo.length });
    }

    setRunning(false);
    setRunError(stopped);
    setResult({ added, skipped, failed, rows });

    // Everything went well: go straight to Games > Pending (same as the single file import).
    if (!stopped && added > 0 && failed === 0) {
      router.push(`/games?tab=pending&imported=${added}&skipped=${skipped}`);
    }
  }

  const canStart = !running && !reading && providers.length > 0 && !!sources && ready > 0;

  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <Card className="flex flex-col gap-4">
        <h2 className="text-base font-semibold">1. Choose the zip file</h2>

        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files[0];
            if (file && inputRef.current) {
              inputRef.current.files = e.dataTransfer.files;
              void handleFile(file);
            }
          }}
          className={
            "flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors focus-within:border-brand " +
            (dragging ? "border-brand bg-brand/10" : "border-border bg-surface hover:border-brand")
          }
        >
          {picked ? (
            <>
              <span className="font-semibold">{picked.name}</span>
              <span className="text-sm text-muted">
                {sizeLabel(picked.size)} &middot; click or drop to replace
              </span>
            </>
          ) : (
            <>
              <span className="font-semibold">Drop your .zip file here</span>
              <span className="text-sm text-muted">
                or click to browse (a zip of .json files, {MAX_ZIP_BYTES / 1024 / 1024} MB and{" "}
                {MAX_TOTAL_GAMES} games max)
              </span>
            </>
          )}
          <input
            ref={inputRef}
            type="file"
            accept=".zip,application/zip,application/x-zip-compressed"
            className="sr-only"
            disabled={running}
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
        </label>

        {picked && !running && (
          <button
            type="button"
            onClick={clearFile}
            className="w-fit text-sm text-muted hover:text-foreground"
          >
            Remove file
          </button>
        )}

        {reading && <p className="text-sm text-muted">Opening the zip...</p>}

        {zipError && (
          <p role="alert" className="text-sm text-danger">
            {zipError}
          </p>
        )}
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="text-base font-semibold">2. Settings</h2>

        {providers.length === 0 && (
          <p role="alert" className="text-sm text-danger">
            There is no active provider yet. Add one on the Providers page first.
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Provider" hint="All games in the zip get this provider.">
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              disabled={running}
              className={inputClass}
            >
              {providers.map((p) => (
                <option key={p.provider} value={p.provider}>
                  {p.display_name} ({p.provider})
                </option>
              ))}
            </select>
          </Field>

          <Field
            label="Default category (optional)"
            hint="Used when a game has no category, or the name is not found."
          >
            <select
              value={defaultCategory}
              onChange={(e) => setDefaultCategory(e.target.value)}
              disabled={running}
              className={inputClass}
            >
              <option value="">No default</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <p className="rounded-xl bg-surface px-4 py-3 text-sm text-muted">
          Every game in the zip is saved as <strong>Pending</strong>. Nothing is live until you
          press Publish. Games that already exist are skipped.
        </p>
      </Card>

      {sources && (
        <Card className="flex flex-col gap-4">
          <h2 className="text-base font-semibold">3. Check the games</h2>

          <p className="text-sm">
            <span className="font-semibold text-green-500">{ready} ready</span>
            {problems > 0 && (
              <>
                {" "}
                &middot; <span className="font-semibold text-danger">{problems} with problems</span>
                <span className="text-muted"> (the rest will still be imported)</span>
              </>
            )}
            {ignored > 0 && (
              <span className="text-muted">
                {" "}
                &middot; {ignored} other {ignored === 1 ? "file" : "files"} in the zip ignored
              </span>
            )}
          </p>

          {fileProblems.length > 0 && (
            <ul className="flex flex-col gap-1 text-sm text-danger">
              {fileProblems.map((p) => (
                <li key={p.file}>
                  <strong>{p.file}</strong>: {p.error}
                </li>
              ))}
            </ul>
          )}

          <ul className="flex max-h-72 flex-col divide-y divide-border overflow-auto rounded-xl border border-border bg-surface text-sm">
            {checked.map((row) => (
              <li key={row.n} className="flex items-start gap-3 px-3 py-2">
                <span
                  aria-hidden="true"
                  className={"mt-0.5 " + (row.error ? "text-danger" : "text-green-500")}
                >
                  {row.error ? "\u2715" : "\u2713"}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">
                    <span className="sr-only">{row.error ? "Problem: " : "Ready: "}</span>
                    {row.title}
                  </div>
                  <div className={"text-xs " + (row.error ? "text-danger" : "truncate text-muted")}>
                    {row.error ?? row.detail}
                  </div>
                  <div className="truncate text-xs text-muted">{row.file}</div>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {runError && (
        <p
          role="alert"
          className="rounded-xl border border-danger/40 px-4 py-3 text-sm text-danger"
        >
          {runError}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={() => void startImport()} disabled={!canStart}>
          {running
            ? `Importing ${progress.done} / ${progress.total}... please wait`
            : sources && ready > 0
              ? `Import ${ready} ${ready === 1 ? "game" : "games"} to Pending`
              : "Import games"}
        </Button>
        <Link href="/games" className="text-sm text-muted hover:text-foreground">
          Cancel
        </Link>
      </div>

      {running && (
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={progress.total}
          aria-valuenow={progress.done}
          className="h-2 w-full overflow-hidden rounded-full bg-surface"
        >
          <div
            className="h-full bg-brand transition-all"
            style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }}
          />
        </div>
      )}

      {result && !running && (
        <Card className="flex flex-col gap-4">
          <h2 className="text-base font-semibold">Import result</h2>
          <div className="grid grid-cols-3 gap-3">
            <Stat label="Added" value={result.added} tone="text-green-500" />
            <Stat label="Skipped" value={result.skipped} tone="text-muted" />
            <Stat
              label="Failed"
              value={result.failed}
              tone={result.failed ? "text-danger" : "text-muted"}
            />
          </div>

          {result.added > 0 && (
            <Link
              href={`/games?tab=pending&imported=${result.added}&skipped=${result.skipped}`}
              className="inline-flex w-fit rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
            >
              View {result.added} pending {result.added === 1 ? "game" : "games"}
            </Link>
          )}

          {result.rows.some((r) => r.status !== "added") && (
            <div>
              <h3 className="mb-2 text-sm font-semibold">What needs attention</h3>
              <ul className="flex max-h-80 flex-col gap-2 overflow-auto text-sm">
                {result.rows
                  .filter((r) => r.status !== "added")
                  .map((r, i) => (
                    <li
                      key={`${r.file}-${r.index}-${i}`}
                      className="rounded-xl border border-border bg-surface px-3 py-2"
                    >
                      <span className={r.status === "failed" ? "text-danger" : "text-muted"}>
                        {r.status === "failed" ? "Failed" : "Skipped"}
                      </span>{" "}
                      <strong>{r.title}</strong>
                      <div className="text-muted">{r.message}</div>
                      <div className="truncate text-xs text-muted">{r.file}</div>
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
