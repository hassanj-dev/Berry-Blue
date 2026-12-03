import type { Metadata } from "next";
import Link from "next/link";
import { AddGameByLinkForm } from "@/components/AddGameByLinkForm";
import { requireAdmin } from "@/lib/auth";
import { createSecretClient } from "@/lib/supabase/secret";

export const metadata: Metadata = { title: "Add game by link" };

export default async function NewGamePage() {
  await requireAdmin();

  const supabase = createSecretClient();
  const [categories, providers] = await Promise.all([
    supabase.from("categories").select("id, name").order("name"),
    supabase
      .from("providers")
      .select("provider, display_name")
      .eq("status", "active")
      .neq("provider", "self-hosted")
      .order("provider"),
  ]);

  if (categories.error) throw new Error(`categories failed: ${categories.error.message}`);
  if (providers.error) throw new Error(`providers failed: ${providers.error.message}`);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">Add game by link</h1>
        <p className="text-sm text-muted">
          The game goes to Moderation first. Approve it there, then publish it from Games.
        </p>
      </div>

      {providers.data.length === 0 ? (
        <p className="rounded-2xl border border-border bg-surface p-4 text-sm">
          There is no active provider yet.{" "}
          <Link href="/providers" className="text-brand hover:underline">
            Add one on the Providers page
          </Link>{" "}
          (for example &quot;playgama&quot;), then come back.
        </p>
      ) : (
        <AddGameByLinkForm providers={providers.data} categories={categories.data} />
      )}
    </div>
  );
}
