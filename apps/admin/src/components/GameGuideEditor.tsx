"use client";

import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { textareaClass } from "@/components/ui/Field";
import { generateGameGuide, loadGameGuide } from "@/lib/game-guide-actions";

// "How to play" and FAQ fields of the game edit form. They are normal form fields (name="howToPlay",
// name="faqText"), so the form's Save button saves them with everything else.
// The hidden "guideLoaded" field is only sent after the saved text was loaded: if loading fails,
// Save leaves the guide alone instead of wiping it.
export function GameGuideEditor({
  gameId,
  title,
  description,
  tags,
  categoryNames,
}: {
  gameId: string;
  title: string;
  description: string;
  tags: string;
  categoryNames: string[];
}) {
  const [howToPlay, setHowToPlay] = useState("");
  const [faqText, setFaqText] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    loadGameGuide(gameId)
      .then((result) => {
        if (cancelled) return;
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setHowToPlay(result.howToPlay);
        setFaqText(result.faqText);
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setError("Could not load the guide.");
      });
    return () => {
      cancelled = true;
    };
  }, [gameId]);

  function generate() {
    setError("");
    setNote("");
    startTransition(async () => {
      const result = await generateGameGuide({
        title,
        description,
        tags,
        categories: categoryNames,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setHowToPlay(result.howToPlay);
      setFaqText(result.faqText);
      setNote(
        `Made by ${result.provider} (${result.keyLabel}). Read it, fix anything wrong, then press Save changes.`,
      );
    });
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border p-3">
      {loaded ? <input type="hidden" name="guideLoaded" value="1" /> : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          onClick={generate}
          disabled={pending || !loaded || title.trim() === ""}
        >
          {pending ? "Thinking..." : "Generate How to play + FAQ"}
        </Button>
        <span className="text-xs text-muted">
          Shown on the game page. Nothing is saved until you press Save changes.
        </span>
      </div>

      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      {note ? <p className="text-xs text-muted">{note}</p> : null}

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">How to play</span>
        <span className="text-xs text-muted">
          Lines like &quot;Controls: ...&quot; and &quot;Goal: ...&quot;, then tips that start with
          &quot;- &quot;. A blank line separates blocks.
        </span>
        <textarea
          name="howToPlay"
          rows={8}
          maxLength={2000}
          value={howToPlay}
          disabled={!loaded}
          onChange={(event) => setHowToPlay(event.target.value)}
          className={textareaClass}
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">FAQ (3 to 5 questions)</span>
        <span className="text-xs text-muted">
          Write &quot;Q: question&quot; then &quot;A: answer&quot; on the next line. A blank line
          between questions.
        </span>
        <textarea
          name="faqText"
          rows={10}
          value={faqText}
          disabled={!loaded}
          onChange={(event) => setFaqText(event.target.value)}
          className={textareaClass}
        />
      </label>
    </div>
  );
}
