"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { enhanceGameText, type EnhanceSuggestion } from "@/lib/ai-enhance-actions";

type Field = keyof EnhanceSuggestion;
type Values = Record<Field, string>;

const LABELS: Record<Field, string> = {
  title: "Title",
  description: "Description",
  metaTitle: "SEO title tag",
  metaDescription: "Meta description",
};
const FIELDS: Field[] = ["title", "description", "metaTitle", "metaDescription"];

const smallButton =
  "cursor-pointer rounded-full border border-border px-3 py-1 text-xs hover:border-brand";

export function AiEnhancePanel({
  current,
  tags,
  categoryNames,
  onApply,
}: {
  current: Values;
  tags: string;
  categoryNames: string[];
  onApply: (field: Field, value: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    suggestion: EnhanceSuggestion;
    provider: string;
    keyLabel: string;
  } | null>(null);
  const [handled, setHandled] = useState<Partial<Record<Field, "applied" | "skipped">>>({});

  function run() {
    setError("");
    startTransition(async () => {
      const response = await enhanceGameText({ ...current, tags, categories: categoryNames });
      if (!response.ok) {
        setError(response.error);
        return;
      }
      setHandled({});
      setResult({
        suggestion: response.suggestion,
        provider: response.provider,
        keyLabel: response.keyLabel,
      });
    });
  }

  function apply(field: Field) {
    if (!result) return;
    onApply(field, result.suggestion[field]);
    setHandled((prev) => ({ ...prev, [field]: "applied" }));
  }

  function applyAll() {
    if (!result) return;
    for (const field of FIELDS) {
      if (handled[field] || result.suggestion[field] === current[field]) continue;
      apply(field);
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border p-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={run} disabled={pending || current.title.trim() === ""}>
          {pending ? "Thinking…" : "Enhance with AI"}
        </Button>
        <span className="text-xs text-muted">
          Suggests a better title, description and SEO text. Nothing is saved until you press Save
          changes.
        </span>
      </div>

      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}

      {result ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted">
              Made by {result.provider} ({result.keyLabel})
            </span>
            <div className="flex gap-2">
              <button type="button" onClick={applyAll} className={smallButton}>
                Apply all
              </button>
              <button type="button" onClick={() => setResult(null)} className={smallButton}>
                Close
              </button>
            </div>
          </div>

          {FIELDS.map((field) => {
            const next = result.suggestion[field];
            const same = next === current[field];
            const state = handled[field];
            return (
              <div key={field} className="flex flex-col gap-1.5 rounded-lg bg-background p-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-medium">{LABELS[field]}</span>
                  <span className="text-xs tabular-nums text-muted">{next.length} characters</span>
                </div>
                {current[field] ? (
                  <p className="whitespace-pre-wrap text-xs text-muted line-through">
                    {current[field]}
                  </p>
                ) : null}
                <p className="whitespace-pre-wrap text-sm">{next}</p>
                <div className="flex items-center gap-2">
                  {same ? (
                    <span className="text-xs text-muted">Same as now.</span>
                  ) : state ? (
                    <span className="text-xs text-muted">
                      {state === "applied" ? "Applied to the form." : "Skipped."}
                    </span>
                  ) : (
                    <>
                      <button type="button" onClick={() => apply(field)} className={smallButton}>
                        Apply
                      </button>
                      <button
                        type="button"
                        onClick={() => setHandled((prev) => ({ ...prev, [field]: "skipped" }))}
                        className={smallButton}
                      >
                        Skip
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
