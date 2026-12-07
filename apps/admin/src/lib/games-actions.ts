"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import {
  UserError,
  isRealFile,
  processAndUpload,
  removeUploadedImage,
  removeUploadedVideo,
  mobileThumbnailImage,
  thumbnailImage,
  uploadPreviewVideo,
} from "@/lib/image-upload";
import { textToFaq } from "@/lib/faq-text";
import { notifyNewGame } from "@/lib/push-send";
import { refreshSite } from "@/lib/refresh-site";
import { createSecretClient } from "@/lib/supabase/secret";

const schema = z.object({
  gameId: z.uuid(),
  published: z.enum(["true", "false"]),
});

export async function setPublished(formData: FormData) {
  // First line of every Server Action.
  const admin = await requireAdmin();

  const parsed = schema.safeParse({
    gameId: formData.get("gameId"),
    published: formData.get("published"),
  });
  if (!parsed.success) throw new Error("Invalid request.");

  const { error } = await createSecretClient().rpc("set_game_published", {
    p_game_id: parsed.data.gameId,
    p_published: parsed.data.published === "true",
    p_admin_id: admin.id,
  });

  if (!error && parsed.data.published === "true") {
    // Live games are never "Pending".
    await createSecretClient()
      .from("games")
      .update({ needs_review: false })
      .eq("id", parsed.data.gameId);
  }

  // Refresh in every case so a stale list corrects itself.
  revalidatePath("/games");
  revalidatePath("/overview");
  await refreshSite(["games"]);

  if (error) {
    console.error("set_game_published failed:", error.message);
    throw new Error("Could not update the game.");
  }

  // Tell the subscribers once. Never throws.
  if (parsed.data.published === "true") await notifyNewGame(parsed.data.gameId);
}

// ---------- Edit a game (title, description, SEO fields, thumbnail, preview video) ----------

export type EditGameState = { error: string | null };

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

const editSchema = z.object({
  gameId: z.uuid(),
  title: z.string().trim().min(1, "Title is required.").max(100, "Title is too long (100 max)."),
  description: z.string().trim().max(2000, "Description is too long (2000 max)."),
  metaTitle: z.string().trim().max(70, "SEO title is too long (70 max)."),
  metaDescription: z.string().trim().max(160, "SEO description is too long (160 max)."),
  categoryIds: z
    .array(z.uuid())
    .min(1, "Choose a category.")
    .max(3, "A game can have at most 3 categories."),
  thumbFocusX: z.coerce.number().int().min(0).max(100),
  tags: z.string(),
  thumbnailUrl: z
    .string()
    .trim()
    .refine((value) => {
      if (value === "") return true;
      try {
        return new URL(value).protocol === "https:";
      } catch {
        return false;
      }
    }, "The thumbnail link must start with https://"),
  previewUrl: z
    .string()
    .trim()
    .max(2048, "The video link is too long.")
    .refine((value) => {
      if (value === "") return true;
      try {
        return new URL(value).protocol === "https:";
      } catch {
        return false;
      }
    }, "The video link must start with https://"),
});

// "Word Puzzle, kids" -> ["word-puzzle", "kids"]. Same shape the site uses for tags.
function parseTags(raw: string): { tags: string[] } | { error: string } {
  const tags = [
    ...new Set(
      raw
        .split(",")
        .map((tag) => tag.trim().toLowerCase().replace(/\s+/g, "-"))
        .filter(Boolean),
    ),
  ];
  if (tags.length > 15) return { error: "Use at most 15 tags." };
  if (tags.some((tag) => !/^[a-z0-9-]{1,30}$/.test(tag))) {
    return { error: "Tags can only use letters, numbers and dashes (30 characters max each)." };
  }
  return { tags };
}

export async function updateGame(_prev: EditGameState, formData: FormData): Promise<EditGameState> {
  const admin = await requireAdmin();

  const parsed = editSchema.safeParse({
    gameId: text(formData, "gameId"),
    title: text(formData, "title"),
    description: text(formData, "description"),
    metaTitle: text(formData, "metaTitle"),
    metaDescription: text(formData, "metaDescription"),
    categoryIds: [...new Set(formData.getAll("categoryIds").map(String).filter(Boolean))],
    thumbFocusX: text(formData, "thumbFocusX") || "50",
    tags: text(formData, "tags"),
    thumbnailUrl: text(formData, "thumbnailUrl"),
    previewUrl: text(formData, "previewUrl"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const input = parsed.data;
  const tagResult = parseTags(input.tags);
  if ("error" in tagResult) return { error: tagResult.error };
  const supabase = createSecretClient();

  const { data: current, error: loadError } = await supabase
    .from("games")
    .select("thumbnail_url, preview_url, mobile_thumbnail_url")
    .eq("id", input.gameId)
    .maybeSingle();
  if (loadError || !current) return { error: "That game was not found." };

  const spec = thumbnailImage(input.gameId);
  const file = formData.get("thumbnail");

  // A new file wins over a pasted link. No file and no link (or the same link) keeps the thumbnail.
  let newThumbnail: string | null = null;
  let uploaded = false;
  try {
    if (isRealFile(file)) {
      newThumbnail = await processAndUpload(file, spec);
      uploaded = true;
    } else if (input.thumbnailUrl && input.thumbnailUrl !== current.thumbnail_url) {
      newThumbnail = input.thumbnailUrl;
    }
  } catch (error) {
    if (error instanceof UserError) return { error: error.message };
    console.error("thumbnail failed:", error);
    return { error: "Could not process the image." };
  }

  // Preview video: a new file wins over a pasted link. "Remove" clears it. Otherwise it stays as it is.
  const currentPreview = (current.preview_url as string | null) ?? null;
  const video = formData.get("previewVideo");
  let newPreview: string | null | undefined; // undefined = unchanged
  let uploadedVideo = false;
  try {
    if (isRealFile(video)) {
      newPreview = await uploadPreviewVideo(video, input.gameId);
      uploadedVideo = true;
    } else if (text(formData, "removePreview") === "1") {
      newPreview = null;
    } else if (input.previewUrl && input.previewUrl !== currentPreview) {
      newPreview = input.previewUrl;
    }
  } catch (error) {
    if (uploaded && newThumbnail) await removeUploadedImage(spec, newThumbnail);
    if (error instanceof UserError) return { error: error.message };
    console.error("preview video failed:", error);
    return { error: "Could not process the video." };
  }

  const { error } = await supabase.rpc("update_game_details", {
    p_game_id: input.gameId,
    p_title: input.title,
    p_description: input.description,
    p_meta_title: input.metaTitle,
    p_meta_description: input.metaDescription,
    p_thumbnail_url: newThumbnail,
    p_category_id: input.categoryIds[0],
    p_tags: tagResult.tags,
    p_admin_id: admin.id,
  });

  if (error) {
    console.error("update_game_details failed:", error.message);
    if (uploaded && newThumbnail) await removeUploadedImage(spec, newThumbnail);
    if (uploadedVideo && newPreview) await removeUploadedVideo(newPreview);
    return { error: "Could not save the game." };
  }

  // The full list (main category first). update_game_details above already set the main one.
  const { error: categoriesError } = await supabase.rpc("set_game_categories", {
    p_game_id: input.gameId,
    p_category_ids: input.categoryIds,
    p_admin_id: admin.id,
  });
  if (categoriesError) {
    console.error("set_game_categories failed:", categoriesError.message);
    return { error: "The game was saved, but the categories could not be saved. Try again." };
  }

  // Not part of the audited edit either: the preview video is only an extra on the cards and the banner.
  if (newPreview !== undefined && newPreview !== currentPreview) {
    const { error: previewError } = await supabase
      .from("games")
      .update({ preview_url: newPreview })
      .eq("id", input.gameId);
    if (previewError) {
      console.error("preview_url update failed:", previewError.message);
      if (uploadedVideo && newPreview) await removeUploadedVideo(newPreview);
      return {
        error: "The game was saved, but the video could not be saved. Try the video again.",
      };
    }
    await removeUploadedVideo(currentPreview);
  }

  // Not part of the audited edit: it only changes how the card crops the image.
  const { error: focusError } = await supabase
    .from("games")
    .update({ thumb_focus_x: input.thumbFocusX })
    .eq("id", input.gameId);
  if (focusError) console.error("thumb_focus_x update failed:", focusError.message);

  // How to play + FAQ for the game page. Only saved when the form loaded the saved text first,
  // so a failed load can never wipe an existing guide.
  if (text(formData, "guideLoaded") === "1") {
    const howToPlay = text(formData, "howToPlay").trim();
    const faq = textToFaq(text(formData, "faqText"));
    if (howToPlay.length > 2000) {
      return { error: "The game was saved, but How to play is too long (2000 max)." };
    }
    if ("error" in faq) return { error: "The game was saved, but the FAQ was not. " + faq.error };

    const { error: guideError } = await supabase
      .from("games")
      .update({ how_to_play: howToPlay, faq: faq.items })
      .eq("id", input.gameId);
    if (guideError) {
      console.error("guide update failed:", guideError.message);
      return { error: "The game was saved, but How to play and FAQ could not be saved." };
    }
  }

  // Saving an edit takes a game out of Pending (it is then under Uploaded).
  const { error: reviewError } = await supabase
    .from("games")
    .update({ needs_review: false })
    .eq("id", input.gameId);
  if (reviewError) console.error("needs_review update failed:", reviewError.message);

  // Square mobile image: a chosen file wins over "remove". Saved after the game itself, like the video.
  const mobileFile = formData.get("mobileThumbnail");
  const removeMobile = text(formData, "removeMobileThumbnail") === "1";
  if (isRealFile(mobileFile) || removeMobile) {
    const mobileSpec = mobileThumbnailImage(input.gameId);
    const currentMobile = (current.mobile_thumbnail_url as string | null) ?? null;
    let nextMobile: string | null = null;

    if (isRealFile(mobileFile)) {
      try {
        nextMobile = await processAndUpload(mobileFile, mobileSpec);
      } catch (error) {
        const reason = error instanceof UserError ? error.message : "Could not process the image.";
        if (!(error instanceof UserError)) console.error("mobile image failed:", error);
        return { error: `The game was saved, but the mobile image was not: ${reason}` };
      }
    }

    const { error: mobileError } = await supabase
      .from("games")
      .update({ mobile_thumbnail_url: nextMobile })
      .eq("id", input.gameId);
    if (mobileError) {
      console.error("mobile_thumbnail_url update failed:", mobileError.message);
      if (nextMobile && nextMobile !== currentMobile) {
        await removeUploadedImage(mobileSpec, nextMobile);
      }
      return { error: "The game was saved, but the mobile image could not be saved." };
    }
    if (currentMobile && currentMobile !== nextMobile) {
      await removeUploadedImage(mobileSpec, currentMobile);
    }
  }

  if (newThumbnail && newThumbnail !== current.thumbnail_url) {
    await removeUploadedImage(spec, current.thumbnail_url as string);
  }

  // Publish button: everything is saved above, now make the game live.
  // "intent" comes from the clicked button. "intentState" is a fallback from a hidden input.
  const publish = (text(formData, "intent") || text(formData, "intentState")) === "publish";
  let publishFailed = false;
  if (publish) {
    const { error: publishError } = await supabase.rpc("set_game_published", {
      p_game_id: input.gameId,
      p_published: true,
      p_admin_id: admin.id,
    });
    if (publishError) {
      console.error("set_game_published failed:", publishError.message);
      publishFailed = true;
    }
  }

  revalidatePath("/games");
  revalidatePath(`/games/${input.gameId}`);
  if (publish) revalidatePath("/overview");
  await refreshSite(["games"]);

  // Tell the subscribers once. Never throws.
  if (publish && !publishFailed) await notifyNewGame(input.gameId);

  if (publishFailed) {
    return { error: "The game was saved, but it could not be published. Press Publish again." };
  }

  // Save stays on this page. Publish goes back to the Pending list.
  redirect(publish ? "/games?tab=pending" : `/games/${input.gameId}`);
}
