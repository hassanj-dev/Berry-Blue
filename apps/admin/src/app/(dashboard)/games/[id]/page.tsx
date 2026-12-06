import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { GameEditForm, type GameDefaults } from "@/components/GameEditForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireAdmin } from "@/lib/auth";
import { createSecretClient } from "@/lib/supabase/secret";

export const metadata: Metadata = { title: "Edit game" };

type Props = { params: Promise<{ id: string }> };

export default async function EditGamePage({ params }: Props) {
  await requireAdmin();

  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = createSecretClient();

  const { data: categoryRows, error: categoriesError } = await supabase
    .from("categories")
    .select("id, name")
    .order("name");
  if (categoriesError) throw new Error(`categories failed: ${categoriesError.message}`);

  // Tag suggestions. If the tag_categories table is missing, the form still works without them.
  const { data: tagRows, error: tagsError } = await supabase
    .from("tag_categories")
    .select("slug, name")
    .order("name");
  if (tagsError) console.error("tag categories failed:", tagsError.message);

  const { data, error } = await supabase
    .from("games")
    .select(
      "id, slug, title, description, meta_title, meta_description, thumbnail_url, preview_url, thumb_focus_x, category_id, tags, mobile_thumbnail_url, is_published",
    )
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(`game load failed: ${error.message}`);
  if (!data) notFound();

  // Categories of this game, main one first. Games without join rows fall back to category_id.
  const { data: joinRows, error: joinError } = await supabase
    .from("game_categories")
    .select("category_id, position")
    .eq("game_id", id)
    .order("position");
  if (joinError) throw new Error(`game categories failed: ${joinError.message}`);
  const joined = (joinRows ?? []).map((row) => row.category_id as string);
  const categoryIds =
    joined.length > 0 ? joined : data.category_id ? [data.category_id as string] : [];

  const game: GameDefaults = {
    id: data.id as string,
    slug: data.slug as string,
    title: data.title as string,
    description: (data.description as string | null) ?? "",
    metaTitle: (data.meta_title as string | null) ?? "",
    metaDescription: (data.meta_description as string | null) ?? "",
    thumbnailUrl: data.thumbnail_url as string,
    previewUrl: (data.preview_url as string | null) ?? "",
    thumbFocusX: (data.thumb_focus_x as number | null) ?? 50,
    categoryIds,
    tags: ((data.tags as string[] | null) ?? []).join(", "),
    mobileThumbnailUrl: (data.mobile_thumbnail_url as string | null) ?? "",
    isPublished: Boolean(data.is_published),
  };

  return (
    <div>
      <PageHeader title="Edit game" description={`/game/${data.slug as string}`} />
      {/* The key restarts the form from the saved data after every save. */}
      <GameEditForm
        key={JSON.stringify(game)}
        game={game}
        categories={(categoryRows ?? []) as { id: string; name: string }[]}
        tagOptions={(tagRows ?? []) as { slug: string; name: string }[]}
      />
    </div>
  );
}
