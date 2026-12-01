"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import {
  UserError,
  isRealFile,
  processAndUpload,
  removeUploadedImage,
  type ImageSpec,
} from "@/lib/image-upload";
import { refreshSite } from "@/lib/refresh-site";
import { createSecretClient } from "@/lib/supabase/secret";

export type CategoryImageState = { error: string | null };

const SLUG = /^[a-z0-9-]+$/;

const spec = (slug: string): ImageSpec => ({
  bucket: "thumbnails",
  folder: `categories/${slug}`,
  namePrefix: "manual-",
  width: 640,
  height: 480,
  quality: 82,
  fit: "cover",
});

// One form per category: "Save" uploads a new image, "Remove" deletes it.
export async function changeCategoryImage(
  _prev: CategoryImageState,
  formData: FormData,
): Promise<CategoryImageState> {
  const admin = await requireAdmin();

  const slug = String(formData.get("slug") ?? "");
  if (!SLUG.test(slug)) return { error: "Invalid category." };
  const removing = formData.get("intent") === "remove";

  const supabase = createSecretClient();
  const { data: old, error: readError } = await supabase
    .from("category_images")
    .select("image_url")
    .eq("slug", slug)
    .maybeSingle();
  if (readError) {
    console.error("category image read failed:", readError.message);
    return { error: "Could not read the category. Is the migration applied?" };
  }

  let newUrl: string | null = null;
  if (!removing) {
    const file = formData.get("image");
    if (!isRealFile(file)) return { error: "Choose an image first." };
    try {
      newUrl = await processAndUpload(file, spec(slug));
    } catch (error) {
      if (error instanceof UserError) return { error: error.message };
      console.error("category image failed:", error);
      return { error: "Could not process the image." };
    }
  }

  const { error } = newUrl
    ? await supabase
        .from("category_images")
        .upsert({ slug, image_url: newUrl, updated_at: new Date().toISOString() })
    : await supabase.from("category_images").delete().eq("slug", slug);

  if (error) {
    console.error("category image save failed:", error.message);
    if (newUrl && newUrl !== old?.image_url) await removeUploadedImage(spec(slug), newUrl);
    return { error: "Could not save. Try again." };
  }

  const oldUrl = (old?.image_url as string | undefined) ?? null;
  if (oldUrl && oldUrl !== newUrl) await removeUploadedImage(spec(slug), oldUrl);

  // entity_id is a uuid column and tag categories are keyed by slug, so the slug goes in details.
  const { error: auditError } = await supabase.from("audit_logs").insert({
    admin_id: admin.id,
    action: removing ? "category.image_remove" : "category.image_set",
    entity_type: "category",
    details: { slug },
  });
  if (auditError) console.warn("audit failed:", auditError.message);

  revalidatePath("/category-images");
  await refreshSite(["games"]);
  return { error: null };
}
