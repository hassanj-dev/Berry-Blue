"use client";

import { useState, useTransition } from "react";
import { previewThumbnailImage } from "@/lib/ai-image/thumbnail-actions";

// The AI only needs a small reference picture, and server actions have a small body limit,
// so a chosen file is scaled down in the browser before it is sent.
async function shrink(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 640 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return await new Promise<Blob>((resolve) =>
      canvas.toBlob((blob) => resolve(blob ?? file), "image/jpeg", 0.88),
    );
  } catch {
    return file;
  }
}

// Makes the main wide thumbnail (16:9, for PC) with the AI from the saved thumbnail, from the file the
// admin just chose, or from a pasted https link. A chosen file wins over a link (same rule as on the server).
// Same idea as the mobile image: nothing is saved until "Save changes".
export function ThumbnailAiPanel({
  gameId,
  link = "",
  getChosenFile,
  onGenerated,
}: {
  gameId: string;
  // A valid https:// link from the form, or "" when there is none.
  link?: string;
  getChosenFile: () => File | null;
  onGenerated: (file: File) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  function run() {
    setError("");
    setInfo("");
    startTransition(async () => {
      const form = new FormData();
      form.set("gameId", gameId);
      const chosen = getChosenFile();
      if (chosen) {
        form.set("file", new File([await shrink(chosen)], "source.jpg", { type: "image/jpeg" }));
      } else if (link) {
        form.set("link", link);
      }
      const result = await previewThumbnailImage(form);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const bytes = Uint8Array.from(atob(result.base64), (char) => char.charCodeAt(0));
      onGenerated(new File([bytes], "thumbnail.webp", { type: "image/webp" }));
      setInfo(
        `Image made by AI (${result.label}). It is in the preview above. Press Save changes to keep it.`,
      );
    });
  }

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-border bg-background/40 p-3">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={run}
          disabled={pending}
          className="cursor-pointer rounded-full bg-brand px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "Making... (10 to 30 seconds)" : "Make with AI"}
        </button>
        <p className="min-w-0 flex-1 text-xs text-muted">
          Repaints the picture as a wide 16:9 image with natural colours. The title text stays.
        </p>
      </div>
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
