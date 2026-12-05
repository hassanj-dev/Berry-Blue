import type { Metadata } from "next";
import { BulkMobileImages } from "@/components/BulkMobileImages";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireAdmin } from "@/lib/auth";
import { createSecretClient } from "@/lib/supabase/secret";

export const metadata: Metadata = { title: "Mobile images" };
export const dynamic = "force-dynamic";

export default async function MobileImagesPage() {
  await requireAdmin();
  const supabase = createSecretClient();

  const { count, error } = await supabase
    .from("games")
    .select("id", { count: "exact", head: true })
    .is("mobile_thumbnail_url", null)
    .not("thumbnail_url", "is", null);
  if (error) throw new Error(`games count failed: ${error.message}`);

  const { data: settings } = await supabase
    .from("ai_settings")
    .select("image_daily_cap")
    .eq("id", 1)
    .maybeSingle();
  const cap = (settings?.image_daily_cap as number | null) ?? 20;

  const today = new Date().toISOString().slice(0, 10);
  const { data: usage } = await supabase
    .from("ai_usage")
    .select("requests")
    .eq("day", today)
    .eq("kind", "image");
  const used = (usage ?? []).reduce((sum, row) => sum + ((row.requests as number) ?? 0), 0);

  return (
    <div>
      <PageHeader
        title="Mobile images"
        description="Make the square phone image for games that do not have one yet."
      />
      <Card className="flex max-w-2xl flex-col gap-4">
        <p className="text-sm">
          Games without a mobile image: <span className="font-semibold">{count ?? 0}</span>
          <br />
          Used today: {used} of {cap}
        </p>
        <p className="text-xs text-muted">
          Each image is the wide thumbnail in the middle of a square with a blurred background.
          Games that already have a mobile image are not touched.
        </p>
        <BulkMobileImages missing={count ?? 0} capLeft={Math.max(0, cap - used)} />
      </Card>
    </div>
  );
}
