import type { Metadata } from "next";
import { CategoryImageForm } from "@/components/CategoryImageForm";
import { requireAdmin } from "@/lib/auth";
import { createSecretClient } from "@/lib/supabase/secret";

export const metadata: Metadata = { title: "Category images" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// The homepage collections (/categories > Collections). The site reads the image under
// the slug "collection-<name>". Keep these slugs in sync with apps/web/lib/collections.ts.
const COLLECTIONS = [
  { slug: "collection-trending", name: "Trending now" },
  { slug: "collection-featured", name: "Featured games" },
  { slug: "collection-new", name: "New games" },
  { slug: "collection-top-10", name: "Top 10 most played" },
];

export default async function CategoryImagesPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim().toLowerCase() : "";

  const supabase = createSecretClient();
  const [main, tags, images] = await Promise.all([
    supabase.from("categories").select("slug, name"),
    supabase.from("tag_category_counts").select("slug, name, image_url"),
    supabase.from("category_images").select("slug, image_url"),
  ]);
  const error = main.error ?? tags.error ?? images.error;
  if (error) throw new Error(`category images failed: ${error.message}`);

  const uploaded = new Map<string, string>(
    (images.data ?? []).map((r) => [String(r.slug), String(r.image_url)]),
  );

  // Same rule as the site: a slug in both lists is shown once, as the main category.
  const all = new Map<string, { name: string; fallback: string | null }>();
  for (const r of tags.data ?? []) {
    all.set(String(r.slug), {
      name: String(r.name),
      fallback: typeof r.image_url === "string" ? r.image_url : null,
    });
  }
  for (const r of main.data ?? []) {
    all.set(String(r.slug), { name: String(r.name), fallback: null });
  }

  const shown = [...all]
    .filter(([, c]) => c.name.toLowerCase().includes(query))
    .sort((a, b) => a[1].name.localeCompare(b[1].name, "en"));

  const shownCollections = COLLECTIONS.filter((c) => c.name.toLowerCase().includes(query));

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold">Category images</h1>
      <p className="text-sm text-muted">
        Wide 4:3 images work best (they are cropped to 640 × 480). Max 5 MB.
      </p>

      <form className="flex gap-2">
        <input
          name="q"
          defaultValue={query}
          placeholder="Find a category or collection"
          className="w-full max-w-xs rounded-lg border border-border bg-background px-3 py-2 text-sm"
        />
        <button type="submit" className="rounded-lg border border-border px-3 text-sm">
          Search
        </button>
      </form>

      {shownCollections.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">Collections</h2>
          <p className="text-sm text-muted">
            Shown on the All categories page. Without an image, the cover of the first game is used.
          </p>
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {shownCollections.map((collection) => (
              <li key={collection.slug}>
                <CategoryImageForm
                  slug={collection.slug}
                  name={collection.name}
                  imageUrl={uploaded.get(collection.slug) ?? null}
                  removable={uploaded.has(collection.slug)}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold">Categories</h2>
        {shown.length === 0 ? (
          <p className="text-muted">No category found.</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {shown.map(([slug, category]) => (
              <li key={slug}>
                <CategoryImageForm
                  slug={slug}
                  name={category.name}
                  imageUrl={uploaded.get(slug) ?? category.fallback}
                  removable={uploaded.has(slug)}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
