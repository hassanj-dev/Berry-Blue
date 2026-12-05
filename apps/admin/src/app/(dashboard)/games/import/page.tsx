import type { Metadata } from "next";
import Link from "next/link";
import { ImportGamesJsonForm } from "@/components/ImportGamesJsonForm";
import { requireAdmin } from "@/lib/auth";
import { createSecretClient } from "@/lib/supabase/secret";

export const metadata: Metadata = { title: "Import games from JSON" };

// Up to 200 games are saved one by one, which can take longer than the default time limit.
export const maxDuration = 60;

export default async function ImportGamesPage() {
  await requireAdmin();

  const supabase = createSecretClient();
  const [providersResult, categoriesResult] = await Promise.all([
    supabase
      .from("providers")
      .select("provider, display_name")
      .eq("status", "active")
      .neq("provider", "self-hosted")
      .order("provider"),
    supabase.from("categories").select("id, name").order("name"),
  ]);
  if (providersResult.error) {
    throw new Error(`providers failed: ${providersResult.error.message}`);
  }
  if (categoriesResult.error) {
    throw new Error(`categories failed: ${categoriesResult.error.message}`);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Import games from JSON</h1>
        <Link href="/games" className="text-sm text-muted hover:text-foreground">
          Back to Games
        </Link>
      </div>

      <ImportGamesJsonForm
        providers={providersResult.data ?? []}
        categories={categoriesResult.data ?? []}
      />

      <details className="max-w-3xl text-sm text-muted">
        <summary className="cursor-pointer font-medium text-foreground">JSON format</summary>
        <p className="mt-2">
          Only <strong>title</strong> and <strong>embedUrl</strong> are required (plus a category,
          from the file or the default one). Slug is made from the title when missing.
        </p>
        <pre className="mt-2 overflow-auto rounded-xl border border-border bg-surface p-4 text-xs">{`{
  "games": [
    {
      "title": "Space Dash",
      "slug": "space-dash",
      "description": "Fast space runner.",
      "embedUrl": "https://games.example.com/space-dash/",
      "thumbnailUrl": "https://cdn.example.com/space-dash.png",
      "previewUrl": "https://cdn.example.com/space-dash.mp4",
      "category": "Arcade",
      "tags": ["runner", "space"],
      "devices": ["desktop", "mobile"]
    }
  ]
}`}</pre>
      </details>
    </div>
  );
}
