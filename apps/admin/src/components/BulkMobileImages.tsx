"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { generateMissingMobileImages, type BulkResult } from "@/lib/ai-image/mobile-actions";

export function BulkMobileImages({ missing, capLeft }: { missing: number; capLeft: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<BulkResult | null>(null);

  function run() {
    setResult(null);
    startTransition(async () => {
      const response = await generateMissingMobileImages();
      setResult(response);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={run} disabled={pending || missing === 0 || capLeft <= 0}>
          {pending ? "Working… (can take a minute)" : "Generate next batch"}
        </Button>
        {missing === 0 ? (
          <span className="text-sm text-muted">Every game with a link has a mobile image.</span>
        ) : null}
        {missing > 0 && capLeft <= 0 ? (
          <span className="text-sm text-muted">The daily cap is used up.</span>
        ) : null}
      </div>

      {result && !result.ok ? (
        <p role="alert" className="text-sm text-danger">
          {result.error}
        </p>
      ) : null}

      {result && result.ok ? (
        <div role="status" className="flex flex-col gap-1 text-sm">
          <p>
            Done: {result.done} (AI: {result.ai}, only resized: {result.resized}). Failed:{" "}
            {result.failed}. Cap left today: {result.capLeft}.
          </p>
          {result.errors.map((line) => (
            <p key={line} className="text-xs text-danger">
              {line}
            </p>
          ))}
        </div>
      ) : null}
    </div>
  );
}
