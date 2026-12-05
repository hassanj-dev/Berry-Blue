"use client";

import Link from "next/link";
import { startTransition, useActionState, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { CategoryOption, ProviderOption } from "@/components/AddGameByLinkForm";
import { ImportGamesZipForm } from "@/components/ImportGamesZipForm";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, inputClass } from "@/components/ui/Field";
import { importGamesJson, type ImportJsonState } from "@/lib/games-json-actions";
import {
  MAX_FILE_BYTES,
  MAX_GAMES,
  buildCategoryLookup,
  extractList,
  parseGameItem,
} from "@/lib/games-json-parse";

const initialState: ImportJsonState = {
  error: null,
  done: false,
  added: 0,
  skipped: 0,
  failed: 0,
  rows: [],
};

type Checked = { index: number; title: string; detail: string; error: string | null };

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

function JsonFileForm({
  providers,
  categories,
}: {
  providers: ProviderOption[];
  categories: CategoryOption[];
}) {
  const [state, formAction, pending] = useActionState(importGamesJson, initialState);
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [picked, setPicked] = useState<{ name: string; size: number } | null>(null);
  const [list, setList] = useState<unknown[] | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [defaultCategory, setDefaultCategory] = useState("");
  // The result card belongs to one submit. Choosing another file hides it.
  const [hiddenResult, setHiddenResult] = useState<ImportJsonState | null>(null);

  const lookup = useMemo(() => buildCategoryLookup(categories), [categories]);
  const categoryName = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  // Same rules as the server (shared file), so what you see here is what will happen.
  const checked = useMemo<Checked[]>(() => {
    if (!list) return [];
    const seen = new Set<string>();
    return list.map((entry, i) => {
      const result = parseGameItem(entry, lookup, defaultCategory || null);
      if (!result.ok) {
        return { index: i + 1, title: result.title, detail: "", error: result.error };
      }
      const { slug, categoryId } = result.game;
      const duplicate = seen.has(slug);
      seen.add(slug);
      return {
        index: i + 1,
        title: result.title,
        detail: `${slug} \u00b7 ${categoryName.get(categoryId) ?? "category"}`,
        error: duplicate
          ? `Slug "${slug}" appears twice in the file. This one will be skipped.`
          : null,
      };
    });
  }, [list, lookup, categoryName, defaultCategory]);

  const ready = checked.filter((row) => !row.error).length;
  const problems = checked.length - ready;

  function clearFile() {
    if (inputRef.current) inputRef.current.value = "";
    setPicked(null);
    setList(null);
    setFileError(null);
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setHiddenResult(state);
    setPicked({ name: file.name, size: file.size });
    setList(null);
    setFileError(null);

    if (!file.name.toLowerCase().endsWith(".json")) {
      setFileError("Use a .json file.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setFileError("The file must be smaller than 2 MB.");
      return;
    }
    const result = extractList(await file.text());
    if ("error" in result) setFileError(result.error);
    else setList(result.list);
  }

  // The form is sent from here (not with action={...}) because React clears the form after an action:
  // that would empty the file input while the page still shows the file.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  }

  const showResult = state.done && state !== hiddenResult;
  const canSubmit = !pending && providers.length > 0 && !!list && !fileError && ready > 0;

  return (
    <form onSubmit={handleSubmit} className="flex max-w-3xl flex-col gap-5">
      <Card className="flex flex-col gap-4">
        <h2 className="text-base font-semibold">1. Choose the JSON file</h2>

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
          <span aria-hidden="true" className="text-3xl">
            {picked ? "\ud83d\udcc4" : "\u2b06\ufe0f"}
          </span>
          {picked ? (
            <>
              <span className="font-semibold">{picked.name}</span>
              <span className="text-sm text-muted">
                {sizeLabel(picked.size)} &middot; click or drop to replace
              </span>
            </>
          ) : (
            <>
              <span className="font-semibold">Drop your .json file here</span>
              <span className="text-sm text-muted">
                or click to browse (2 MB, {MAX_GAMES} games max)
              </span>
            </>
          )}
          <input
            ref={inputRef}
            name="file"
            type="file"
            required
            accept=".json,application/json"
            className="sr-only"
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
        </label>

        {picked && (
          <button
            type="button"
            onClick={clearFile}
            className="w-fit text-sm text-muted hover:text-foreground"
          >
            Remove file
          </button>
        )}

        {fileError && (
          <p role="alert" className="text-sm text-danger">
            {fileError}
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
          <Field label="Provider" hint="All games in the file get this provider.">
            <select
              name="provider"
              required
              defaultValue={providers[0]?.provider}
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
              name="categoryId"
              value={defaultCategory}
              onChange={(e) => setDefaultCategory(e.target.value)}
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
          Imported games are saved as <strong>Pending</strong> and you land on the Pending list
          right after. They are not live until you press Publish.
        </p>
      </Card>

      {list && (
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
          </p>

          <ul className="flex max-h-72 flex-col divide-y divide-border overflow-auto rounded-xl border border-border bg-surface text-sm">
            {checked.map((row) => (
              <li key={row.index} className="flex items-start gap-3 px-3 py-2">
                <span
                  aria-hidden="true"
                  className={"mt-0.5 " + (row.error ? "text-danger" : "text-green-500")}
                >
                  {row.error ? "\u2715" : "\u2713"}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">
                    <span className="sr-only">{row.error ? "Problem: " : "Ready: "}</span>#
                    {row.index} {row.title}
                  </div>
                  <div className={"text-xs " + (row.error ? "text-danger" : "truncate text-muted")}>
                    {row.error ?? row.detail}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {state.error && (
        <p
          role="alert"
          className="rounded-xl border border-danger/40 px-4 py-3 text-sm text-danger"
        >
          {state.error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={!canSubmit}>
          {pending
            ? `Importing ${ready} games... please wait`
            : list && ready > 0
              ? `Import ${ready} ${ready === 1 ? "game" : "games"} to Pending`
              : "Import games"}
        </Button>
        <Link href="/games" className="text-sm text-muted hover:text-foreground">
          Cancel
        </Link>
      </div>

      {showResult && (
        <Card className="flex flex-col gap-4">
          <h2 className="text-base font-semibold">Import result</h2>
          <div className="grid grid-cols-3 gap-3">
            <Stat label="Added" value={state.added} tone="text-green-500" />
            <Stat label="Skipped" value={state.skipped} tone="text-muted" />
            <Stat
              label="Failed"
              value={state.failed}
              tone={state.failed ? "text-danger" : "text-muted"}
            />
          </div>

          {state.added > 0 && (
            <Link
              href={`/games?tab=pending&imported=${state.added}&skipped=${state.skipped}`}
              className="inline-flex w-fit rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
            >
              View {state.added} pending {state.added === 1 ? "game" : "games"}
            </Link>
          )}

          {state.rows.some((r) => r.status !== "added") && (
            <div>
              <h3 className="mb-2 text-sm font-semibold">What needs attention</h3>
              <ul className="flex max-h-80 flex-col gap-2 overflow-auto text-sm">
                {state.rows
                  .filter((r) => r.status !== "added")
                  .map((r) => (
                    <li
                      key={r.index}
                      className="rounded-xl border border-border bg-surface px-3 py-2"
                    >
                      <span className={r.status === "failed" ? "text-danger" : "text-muted"}>
                        {r.status === "failed" ? "Failed" : "Skipped"}
                      </span>{" "}
                      <strong>
                        #{r.index} {r.title}
                      </strong>
                      <div className="text-muted">{r.message}</div>
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </Card>
      )}
    </form>
  );
}

export function ImportGamesJsonForm(props: {
  providers: ProviderOption[];
  categories: CategoryOption[];
}) {
  const [mode, setMode] = useState<"json" | "zip">("json");
  const tabs = [
    { id: "json", label: "One JSON file" },
    { id: "zip", label: "ZIP of JSON files" },
  ] as const;
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <div
        role="tablist"
        aria-label="Import type"
        className="flex w-fit gap-1 rounded-xl border border-border bg-surface p-1 text-sm"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={mode === tab.id}
            onClick={() => setMode(tab.id)}
            className={
              "rounded-lg px-3 py-1.5 font-medium transition-colors " +
              (mode === tab.id ? "bg-brand text-white" : "text-muted hover:text-foreground")
            }
          >
            {tab.label}
          </button>
        ))}
      </div>
      {mode === "json" ? <JsonFileForm {...props} /> : <ImportGamesZipForm {...props} />}
    </div>
  );
}
