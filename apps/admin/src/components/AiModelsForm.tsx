"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { inputClass } from "@/components/ui/Field";
import { listProviderModels, saveAiSettings, testProvider } from "@/lib/ai-settings-actions";

type Provider = "gemini" | "groq";
const PROVIDERS: Provider[] = ["gemini", "groq"];
const NAMES: Record<Provider, string> = { gemini: "Gemini", groq: "Groq" };

export type UsageRow = { provider: string; keyLabel: string; requests: number; failures: number };
export type StateRow = {
  provider: string;
  keyLabel: string;
  cooldownUntil: string | null;
  lastError: string | null;
};

type Props = {
  initial: {
    mode: "auto" | Provider;
    enabled: Record<Provider, boolean>;
    models: Record<Provider, string>;
    imageDailyCap: number;
  };
  envModels: Record<Provider, string>;
  keyCounts: Record<Provider, number>;
  usage: UsageRow[];
  states: StateRow[];
};

const smallButton =
  "cursor-pointer rounded-full border border-border px-3 py-1 text-xs hover:border-brand disabled:cursor-not-allowed disabled:opacity-50";

export function AiModelsForm({ initial, envModels, keyCounts, usage, states }: Props) {
  const [mode, setMode] = useState(initial.mode);
  const [enabled, setEnabled] = useState(initial.enabled);
  const [models, setModels] = useState(initial.models);
  const [cap, setCap] = useState(String(initial.imageDailyCap));
  const [lists, setLists] = useState<Record<Provider, string[]>>({ gemini: [], groq: [] });
  const [notes, setNotes] = useState<Partial<Record<Provider, { ok: boolean; text: string }>>>({});
  const [busy, setBusy] = useState("");
  const [saveNote, setSaveNote] = useState<{ ok: boolean; text: string } | null>(null);

  async function loadList(provider: Provider) {
    setBusy(`list-${provider}`);
    const result = await listProviderModels(provider);
    setBusy("");
    if (result.ok) {
      setLists((prev) => ({ ...prev, [provider]: result.models }));
      setNotes((prev) => ({
        ...prev,
        [provider]: {
          ok: true,
          text: `${result.models.length} models loaded. Click the model box to pick.`,
        },
      }));
    } else {
      setNotes((prev) => ({ ...prev, [provider]: { ok: false, text: result.error } }));
    }
  }

  async function runTest(provider: Provider) {
    setBusy(`test-${provider}`);
    const result = await testProvider(provider);
    setBusy("");
    setNotes((prev) => ({
      ...prev,
      [provider]: result.ok
        ? { ok: true, text: result.message }
        : { ok: false, text: result.error },
    }));
  }

  async function save() {
    setBusy("save");
    setSaveNote(null);
    const result = await saveAiSettings({
      mode,
      enabled,
      models,
      imageDailyCap: Number(cap),
    });
    setBusy("");
    setSaveNote(result.ok ? { ok: true, text: result.message } : { ok: false, text: result.error });
  }

  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <Card className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">Which provider answers</h2>
        <div className="flex flex-wrap gap-4 text-sm">
          {(
            [
              ["auto", "Auto (Gemini first, then Groq)"],
              ["gemini", "Only Gemini"],
              ["groq", "Only Groq"],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="mode"
                checked={mode === value}
                onChange={() => setMode(value)}
                className="accent-[var(--brand)]"
              />
              {label}
            </label>
          ))}
        </div>
        <p className="text-xs text-muted">
          In Auto mode a provider that is off below is skipped. If a key hits its limit, the next
          key and then the next provider is used.
        </p>
      </Card>

      {PROVIDERS.map((provider) => {
        const note = notes[provider];
        const active = models[provider].trim() || envModels[provider];
        return (
          <Card key={provider} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold">{NAMES[provider]}</h2>
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={enabled[provider]}
                  onChange={(event) =>
                    setEnabled((prev) => ({ ...prev, [provider]: event.target.checked }))
                  }
                  className="size-4 accent-[var(--brand)]"
                />
                On
              </label>
            </div>
            <p className="text-xs text-muted">
              {keyCounts[provider]} key(s) found in .env.local. Model in use:{" "}
              <span className="font-medium text-foreground">{active || "none"}</span>
            </p>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Model id</span>
              <input
                list={`models-${provider}`}
                value={models[provider]}
                onChange={(event) =>
                  setModels((prev) => ({ ...prev, [provider]: event.target.value }))
                }
                placeholder={envModels[provider] || "Type or load the list"}
                className={inputClass}
                autoComplete="off"
              />
              <datalist id={`models-${provider}`}>
                {lists[provider].map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
              <span className="text-xs text-muted">
                Leave empty to use the model from .env.local
                {envModels[provider] ? ` (${envModels[provider]})` : ""}.
              </span>
            </label>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={smallButton}
                disabled={busy !== ""}
                onClick={() => loadList(provider)}
              >
                {busy === `list-${provider}` ? "Loading…" : "Load models from " + NAMES[provider]}
              </button>
              <button
                type="button"
                className={smallButton}
                disabled={busy !== ""}
                onClick={() => runTest(provider)}
              >
                {busy === `test-${provider}` ? "Testing…" : "Test (uses the saved settings)"}
              </button>
            </div>
            {note ? (
              <p role="status" className={note.ok ? "text-xs text-muted" : "text-xs text-danger"}>
                {note.text}
              </p>
            ) : null}
          </Card>
        );
      })}

      <Card className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">Mobile images</h2>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Daily cap for generated mobile images</span>
          <input
            type="number"
            min={0}
            max={500}
            value={cap}
            onChange={(event) => setCap(event.target.value)}
            className={inputClass + " max-w-32"}
          />
          <span className="text-xs text-muted">0 to 500. Used by the bulk generator.</span>
        </label>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={save} disabled={busy !== ""}>
          {busy === "save" ? "Saving…" : "Save settings"}
        </Button>
        {saveNote ? (
          <span
            role="status"
            className={saveNote.ok ? "text-sm text-muted" : "text-sm text-danger"}
          >
            {saveNote.text}
          </span>
        ) : null}
      </div>

      <Card className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">Today</h2>
        {usage.length === 0 ? (
          <p className="text-sm text-muted">No AI requests yet today.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-muted">
              <tr>
                <th className="py-1 font-medium">Key</th>
                <th className="py-1 font-medium">Requests</th>
                <th className="py-1 font-medium">Failures</th>
              </tr>
            </thead>
            <tbody>
              {usage.map((row) => (
                <tr key={`${row.provider}-${row.keyLabel}`} className="border-t border-border">
                  <td className="py-1.5">{row.keyLabel}</td>
                  <td className="py-1.5 tabular-nums">{row.requests}</td>
                  <td className="py-1.5 tabular-nums">{row.failures}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {states.some((row) => row.lastError) ? (
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-medium">Last errors</h3>
            {states
              .filter((row) => row.lastError)
              .map((row) => (
                <p key={`${row.provider}-${row.keyLabel}`} className="text-xs text-muted">
                  <span className="font-medium text-foreground">{row.keyLabel}</span>
                  {row.cooldownUntil && new Date(row.cooldownUntil) > new Date()
                    ? " (resting)"
                    : ""}
                  : {row.lastError?.slice(0, 200)}
                </p>
              ))}
          </div>
        ) : null}
      </Card>
    </div>
  );
}
