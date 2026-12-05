// Shared by the import Server Action (server) and the import form (browser preview), so the preview
// shows exactly what the server will accept. No "server-only" and no "use server" here on purpose.
import { normalizeTag } from "@/lib/normalize";

export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_GAMES = 200;

const DEVICES = ["desktop", "mobile", "tablet"];
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type ParsedGame = {
  slug: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  previewUrl: string;
  embedUrl: string;
  categoryId: string;
  // All categories of the game, main one first (1 to 3). categoryId is always categoryIds[0].
  categoryIds: string[];
  tags: string[];
  devices: string[];
};

export type ParseResult =
  { ok: true; title: string; game: ParsedGame } | { ok: false; title: string; error: string };

export type CategoryLookup = { ids: Set<string>; byName: Map<string, string> };

export function buildCategoryLookup(rows: { id: string; name: string }[]): CategoryLookup {
  return {
    ids: new Set(rows.map((row) => row.id)),
    byName: new Map(rows.map((row) => [normalizeTag(row.name), row.id])),
  };
}

// Keys that can hold the list of games in a wrapper object.
const LIST_KEYS = ["games", "hits", "items", "results", "data"];

// Finds the games in many shapes:
//   [ ... ]
//   { "games": [ ... ] }  (also hits / items / results / data)
//   { "segments": [ { "hits": [ ... ] }, ... ] }   <- Playgama catalog export
function findList(data: unknown, depth = 0): unknown[] | null {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== "object" || depth > 3) return null;
  const obj = data as Record<string, unknown>;

  for (const key of LIST_KEYS) {
    const found = findList(obj[key], depth + 1);
    if (found && found.length > 0) return found;
  }

  if (Array.isArray(obj.segments)) {
    const all = obj.segments.flatMap((segment) => findList(segment, depth + 1) ?? []);
    if (all.length > 0) return all;
  }
  return null;
}

// Text of the file -> list of games.
export function extractList(text: string): { list: unknown[] } | { error: string } {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    return { error: "This file is not valid JSON." };
  }

  const list = findList(data);
  if (!list || list.length === 0) {
    return {
      error:
        'No games found. Use an array, { "games": [ ... ] }, or a Playgama export ({ "segments": [ { "hits": [ ... ] } ] }).',
    };
  }
  if (list.length > MAX_GAMES) {
    return { error: `At most ${MAX_GAMES} games per file (this file has ${list.length}).` };
  }
  return { list };
}

function isHttps(value: string) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

// First non-empty string among several accepted key names.
function pick(item: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = item[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function stringList(raw: unknown): string[] {
  return Array.isArray(raw)
    ? raw.filter((v): v is string => typeof v === "string")
    : typeof raw === "string"
      ? raw.split(",")
      : [];
}

// "embed" may hold an <iframe src='...'> snippet (Playgama) instead of a plain link.
function srcFromEmbed(value: string): string {
  if (/^https?:\/\//i.test(value)) return value;
  const match = value.match(/\bsrc\s*=\s*(?:'([^']+)'|"([^"]+)")/i);
  return (match?.[1] ?? match?.[2] ?? "").replace(/&amp;/g, "&").trim();
}

function pickTags(item: Record<string, unknown>): string[] {
  // "genres" (Playgama) are used as tags too, after the real tags.
  const list = [...stringList(item.tags), ...stringList(item.genres)];
  return [...new Set(list.map(normalizeTag).filter((tag) => /^[a-z0-9-]{1,30}$/.test(tag)))].slice(
    0,
    15,
  );
}

function pickDevices(item: Record<string, unknown>): string[] {
  const raw = item.devices;
  const list = Array.isArray(raw) ? raw.filter((d): d is string => typeof d === "string") : [];
  // Playgama: mobileReady = ["For Android", "For Desktop", "For iOS"]
  const fromReady = (Array.isArray(item.mobileReady) ? item.mobileReady : [])
    .filter((d): d is string => typeof d === "string")
    .map((d) => {
      const v = d.toLowerCase();
      return v.includes("desktop")
        ? "desktop"
        : v.includes("android") || v.includes("ios")
          ? "mobile"
          : v.includes("tablet")
            ? "tablet"
            : "";
    });
  const clean = [...new Set([...list, ...fromReady].map((d) => d.toLowerCase().trim()))].filter(
    (d) => DEVICES.includes(d),
  );
  return clean.length > 0 ? clean : ["desktop", "mobile"];
}

export function parseGameItem(
  entry: unknown,
  categories: CategoryLookup,
  defaultCategory: string | null,
): ParseResult {
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
    return { ok: false, title: "(no title)", error: "Not an object." };
  }
  const item = entry as Record<string, unknown>;

  const title = pick(item, ["title", "name"]);
  const fail = (error: string): ParseResult => ({ ok: false, title: title || "(no title)", error });

  if (!title) return fail("Title is missing.");
  if (title.length > 100) return fail("Title is too long (100 max).");

  // A slug from the file is cleaned up ("Space Dash" -> "space-dash"), not rejected.
  const slug = slugify(pick(item, ["slug", "id"]) || title);
  if (!slug || !SLUG_RE.test(slug)) {
    return fail('Could not make a slug from this title. Add a "slug" (letters, numbers, dashes).');
  }

  const embedUrl =
    pick(item, ["embedUrl", "embed_url", "gameURL", "gameUrl", "game_url", "url", "link"]) ||
    srcFromEmbed(pick(item, ["embed"]));
  if (!embedUrl || embedUrl.length > 2048 || !isHttps(embedUrl)) {
    return fail("Embed link is missing or does not start with https://");
  }

  const thumbnailUrl =
    pick(item, [
      "thumbnailUrl",
      "thumbnail_url",
      "thumbnail",
      "image",
      "imageUrl",
      "imageSrc",
      "imageSrcSquare",
    ]) ||
    stringList(item.images)
      .find((v) => v.trim())
      ?.trim() ||
    "";
  if (thumbnailUrl && (thumbnailUrl.length > 2048 || !isHttps(thumbnailUrl))) {
    return fail("Thumbnail link must start with https://");
  }

  const previewUrl = pick(item, [
    "previewUrl",
    "preview_url",
    "previewVideoUrl",
    "preview_video_url",
    "video",
    "videoUrl",
    "preview",
  ]);
  if (previewUrl && (previewUrl.length > 2048 || !isHttps(previewUrl))) {
    return fail("Video link must start with https://");
  }

  const rawCategoryId = pick(item, ["categoryId", "category_id"]);
  const categoryName = pick(item, ["category", "categoryName"]);
  // Playgama has "genres" instead of one category: use the first genre that matches a category name.
  const genreCategory = stringList(item.genres)
    .map((genre) => categories.byName.get(normalizeTag(genre)))
    .find((id) => !!id);
  // "categories": ["Action", "Shooter"] (names or ids). The first one found is the main category.
  const listed = [
    ...new Set(
      stringList(item.categories)
        .map((value) => {
          const v = value.trim();
          return categories.ids.has(v) ? v : (categories.byName.get(normalizeTag(v)) ?? null);
        })
        .filter((id): id is string => !!id),
    ),
  ].slice(0, 3);
  const categoryId =
    listed[0] ??
    (categories.ids.has(rawCategoryId) ? rawCategoryId : null) ??
    (categoryName ? categories.byName.get(normalizeTag(categoryName)) : null) ??
    genreCategory ??
    defaultCategory;
  if (!categoryId) {
    return fail(
      categoryName
        ? `Category "${categoryName}" does not exist. Pick a default category or fix the name.`
        : "No category in the file and no default category chosen.",
    );
  }

  return {
    ok: true,
    title,
    game: {
      slug,
      title,
      description: pick(item, ["description", "summary"]).slice(0, 2000),
      thumbnailUrl,
      previewUrl,
      embedUrl,
      categoryId,
      categoryIds: [categoryId, ...listed.filter((id) => id !== categoryId)].slice(0, 3),
      tags: pickTags(item),
      devices: pickDevices(item),
    },
  };
}
