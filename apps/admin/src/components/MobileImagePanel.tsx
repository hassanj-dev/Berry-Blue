"use client";

import { useId, useState, useTransition } from "react";
import {
  previewMobileImage,
  previewMobileImageFromUrl,
  type PreviewResult,
} from "@/lib/ai-image/mobile-actions";

const actionButton =
  "cursor-pointer rounded-full border border-border px-4 py-2 text-sm hover:border-brand disabled:cursor-not-allowed disabled:opacity-50";
const linkInput =
  "w-full rounded-2xl border border-border bg-transparent px-4 py-2.5 text-sm outline-none focus:border-brand";

function describe(result: Extract<PreviewResult, { ok: true }>) {
  if (result.ai) return `Image made by AI (${result.label}).`;
  if (result.label === "link") return "The image from the link was cropped to a square (no AI).";
  return "The image is already almost square, so it was only resized (no AI needed).";
}

// Makes a square image from the saved thumbnail, or from a pasted image link, and hands it to the
// editor as a chosen file. Nothing is saved until the admin presses "Save changes".
// The parent shows the tabs. mode "hidden" shows nothing but keeps the typed link and the messages.
export function MobileImagePanel({
  gameId,
  mode,
  onGenerated,
}: {
  gameId: string;
  mode: "thumbnail" | "link" | "hidden";
  onGenerated: (file: File) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [link, setLink] = useState("");
  const linkId = useId();

  function finish(result: PreviewResult) {
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const bytes = Uint8Array.from(atob(result.base64), (char) => char.charCodeAt(0));
    onGenerated(new File([bytes], "mobile.webp", { type: "image/webp" }));
    setInfo(`${describe(result)} It is in the preview above. Press Save changes to keep it.`);
  }

  function runThumbnail() {
    setError("");
    setInfo("");
    startTransition(async () => {
      finish(await previewMobileImage(gameId));
    });
  }

  function runLink(useAi: boolean) {
    setError("");
    setInfo("");
    startTransition(async () => {
      finish(await previewMobileImageFromUrl(link, useAi));
    });
  }

  if (mode === "hidden") return null;

  return (
    <div className="flex flex-col gap-3">
      {mode === "thumbnail" ? (
        <div className="flex flex-col items-start gap-2">
          <button type="button" onClick={runThumbnail} disabled={pending} className={actionButton}>
            {pending ? "Making... (AI can take 10 to 30 seconds)" : "Make from the thumbnail"}
          </button>
          <p className="text-xs text-muted">
            The AI repaints the thumbnail as a square: bigger subject, brighter colours, no text.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <label htmlFor={linkId} className="text-sm font-medium">
            Image link
          </label>
          <input
            id={linkId}
            type="url"
            inputMode="url"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            onKeyDown={(event) => {
              // Enter must not submit the whole game form.
              if (event.key === "Enter") {
                event.preventDefault();
                if (!pending && link.trim()) runLink(false);
              }
            }}
            placeholder="https://example.com/image.webp"
            className={linkInput}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => runLink(false)}
              disabled={pending || !link.trim()}
              className={actionButton}
            >
              {pending ? "Working..." : "Use link"}
            </button>
            <button
              type="button"
              onClick={() => runLink(true)}
              disabled={pending || !link.trim()}
              className={actionButton}
            >
              Make with AI from link
            </button>
          </div>
          <p className="text-xs text-muted">
            Use link crops the picture to a square (no AI). Make with AI repaints it as a square
            without text.
          </p>
        </div>
      )}

      {info ? (
        <p role="status" className="text-xs text-muted">
          {info}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
