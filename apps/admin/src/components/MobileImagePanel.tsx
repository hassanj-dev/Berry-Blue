"use client";

import { useState, useTransition } from "react";
import { previewMobileImage } from "@/lib/ai-image/mobile-actions";

const smallButton =
  "cursor-pointer rounded-full border border-border px-3 py-1 text-xs hover:border-brand disabled:cursor-not-allowed disabled:opacity-50";

// Makes a square image from the saved thumbnail and hands it to the editor as a chosen file.
// Nothing is saved until the admin presses "Save changes".
export function MobileImagePanel({
  gameId,
  onGenerated,
}: {
  gameId: string;
  onGenerated: (file: File) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  function run() {
    setError("");
    setDone(false);
    startTransition(async () => {
      const result = await previewMobileImage(gameId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const bytes = Uint8Array.from(atob(result.base64), (char) => char.charCodeAt(0));
      onGenerated(new File([bytes], "mobile.webp", { type: "image/webp" }));
      setDone(true);
    });
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={run} disabled={pending} className={smallButton}>
          {pending ? "Making…" : "Make from the thumbnail"}
        </button>
        <span className="text-xs text-muted">
          Puts the thumbnail in the middle of a square with a blurred background.
        </span>
      </div>
      {done ? (
        <span role="status" className="text-xs text-muted">
          Ready in the preview below. Press Save changes to keep it.
        </span>
      ) : null}
      {error ? (
        <span role="alert" className="text-xs text-danger">
          {error}
        </span>
      ) : null}
    </div>
  );
}
