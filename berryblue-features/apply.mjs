// BerryBlue feature patch: SEO guide, Web Push, Multiplayer rooms.
// Run from the repo root:   node berryblue-features/apply.mjs
// Safe to run twice: a change that is already in place is skipped.
// Nothing is overwritten silently: every edited file gets a .orig copy (first run only).

import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = process.cwd();
const filesDir = join(here, "files");

let problems = 0;
const log = (message) => console.log(message);
const fail = (message) => {
  problems += 1;
  console.error("  PROBLEM: " + message);
};

if (!existsSync(join(root, "apps", "web")) || !existsSync(join(root, "apps", "admin"))) {
  console.error("Run this from the repo root (the folder that contains apps/web and apps/admin).");
  process.exit(1);
}

// ---------- 1. new files ----------
function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

log("New files:");
for (const source of walk(filesDir)) {
  const rel = relative(filesDir, source);
  const target = join(root, rel);
  if (existsSync(target)) {
    const same = readFileSync(target, "utf8") === readFileSync(source, "utf8");
    log(
      `  ${same ? "same   " : "EXISTS "} ${rel}${same ? "" : "  (left as it is, delete it to take the new one)"}`,
    );
    continue;
  }
  mkdirSync(dirname(target), { recursive: true });
  cpSync(source, target);
  log("  added   " + rel);
}

// ---------- 2. edits to existing files ----------
// "find" is matched ignoring differences in spaces, tabs and line breaks, so Windows line endings are fine.
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function flexible(find) {
  return new RegExp(find.trim().split(/\s+/).map(escapeRegex).join("\\s+"), "g");
}

function edit(file, label, find, replace, done) {
  const path = join(root, file);
  if (!existsSync(path)) return fail(`${file} not found (${label})`);

  const original = readFileSync(path, "utf8");
  const crlf = original.includes("\r\n");
  const text = original.replace(/\r\n/g, "\n");

  if (text.includes(done)) return log(`  already ${file}: ${label}`);

  const matches = text.match(flexible(find));
  if (!matches || matches.length !== 1) {
    return fail(
      `${file}: could not find a single place for "${label}" (found ${matches ? matches.length : 0}). Apply it by hand, see README.`,
    );
  }

  if (!existsSync(path + ".orig")) writeFileSync(path + ".orig", original);
  let next = text.replace(flexible(find), () => replace);
  if (crlf) next = next.replace(/\n/g, "\r\n");
  writeFileSync(path, next);
  log(`  edited  ${file}: ${label}`);
}

function editAll(file, label, find, replace, done, expected) {
  const path = join(root, file);
  if (!existsSync(path)) return fail(`${file} not found (${label})`);
  const original = readFileSync(path, "utf8");
  const crlf = original.includes("\r\n");
  const text = original.replace(/\r\n/g, "\n");
  if (text.includes(done)) return log(`  already ${file}: ${label}`);
  const matches = text.match(flexible(find));
  if (!matches || matches.length !== expected) {
    return fail(
      `${file}: expected ${expected} places for "${label}", found ${matches ? matches.length : 0}.`,
    );
  }
  if (!existsSync(path + ".orig")) writeFileSync(path + ".orig", original);
  let next = text.replace(flexible(find), () => replace);
  if (crlf) next = next.replace(/\n/g, "\r\n");
  writeFileSync(path, next);
  log(`  edited  ${file}: ${label}`);
}

function append(file, label, block, done) {
  const path = join(root, file);
  if (!existsSync(path)) return fail(`${file} not found (${label})`);
  const original = readFileSync(path, "utf8");
  const crlf = original.includes("\r\n");
  const text = original.replace(/\r\n/g, "\n");
  if (text.includes(done)) return log(`  already ${file}: ${label}`);
  if (!existsSync(path + ".orig")) writeFileSync(path + ".orig", original);
  let next = text.replace(/\s*$/, "\n") + "\n" + block;
  if (crlf) next = next.replace(/\n/g, "\r\n");
  writeFileSync(path, next);
  log(`  edited  ${file}: ${label}`);
}

log("\nEdits:");

// ----- web: game data -----
const GAMES_TS = "apps/web/lib/games.ts";
editAll(
  GAMES_TS,
  "select the guide columns",
  "provider, created_at, play_count",
  "provider, created_at, how_to_play, faq, play_count",
  "created_at, how_to_play, faq",
  2,
);
edit(
  GAMES_TS,
  "import parseFaq",
  'import { createPublicClient } from "@/lib/supabase/public";',
  'import { parseFaq, type FaqItem } from "@/lib/game-guide";\nimport { createPublicClient } from "@/lib/supabase/public";',
  'from "@/lib/game-guide"',
);
edit(
  GAMES_TS,
  "Game type",
  "mobileThumbnailUrl: string | null;",
  "mobileThumbnailUrl: string | null;\n  // SEO guide written in the admin (see GameGuide.tsx).\n  howToPlay: string;\n  faq: FaqItem[];",
  "howToPlay: string;",
);
edit(
  GAMES_TS,
  "parseRow",
  "dislikeCount: Number(r.dislike_count) || 0,",
  'dislikeCount: Number(r.dislike_count) || 0,\n      howToPlay: typeof r.how_to_play === "string" ? r.how_to_play : "",\n      faq: parseFaq(r.faq),',
  "faq: parseFaq(r.faq)",
);

// ----- web: game page -----
const GAME_PAGE = "apps/web/app/(public)/game/[slug]/page.tsx";
edit(
  GAME_PAGE,
  "imports",
  'import { siteConfig } from "@/lib/site";',
  'import { GameGuide } from "@/components/game/GameGuide";\nimport { faqJsonLd } from "@/lib/game-guide";\nimport { siteConfig } from "@/lib/site";',
  "import { GameGuide }",
);
edit(
  GAME_PAGE,
  "FAQ structured data",
  "<JsonLd data={breadcrumbJsonLd(game)} />",
  "<JsonLd data={breadcrumbJsonLd(game)} />\n          {game.faq.length > 0 && <JsonLd data={faqJsonLd(game.faq)} />}",
  "faqJsonLd(game.faq)",
);
edit(
  GAME_PAGE,
  "How to play + FAQ section",
  "{/* One ad, well below the player",
  "<GameGuide howToPlay={game.howToPlay} faq={game.faq} />\n\n          {/* One ad, well below the player",
  "<GameGuide howToPlay",
);

// ----- web: sitemap, robots, config -----
edit(
  "apps/web/app/sitemap.ts",
  "add /room",
  '"/guides",\n  "/blog",',
  '"/guides",\n  "/room",\n  "/blog",',
  '"/room",',
);
edit(
  "apps/web/app/robots.ts",
  "block /room/CODE pages",
  '"/embed/",',
  '"/embed/",\n        "/room/",',
  '"/room/",',
);
edit(
  "apps/web/next.config.ts",
  "CSP: allow Realtime websockets",
  `"connect-src 'self' https://*.supabase.co https://*.sentry.io",`,
  `"connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.sentry.io",`,
  "wss://*.supabase.co",
);

// ----- web: push prompt in the layout -----
const LAYOUT = "apps/web/app/layout.tsx";
edit(
  LAYOUT,
  "import PushPrompt",
  'import { ServiceWorkerRegister } from "@/components/layout/ServiceWorkerRegister";',
  'import { PushPrompt } from "@/components/layout/PushPrompt";\nimport { ServiceWorkerRegister } from "@/components/layout/ServiceWorkerRegister";',
  "import { PushPrompt }",
);
edit(
  LAYOUT,
  "render PushPrompt",
  "<CookieConsent />",
  "<CookieConsent />\n        <PushPrompt />",
  "<PushPrompt />",
);

// ----- web: service worker push handlers -----
append(
  "apps/web/public/sw.js",
  "push + click handlers",
  `// ---------- Web Push ----------
// The server sends { title, body, url, image?, tag? } as JSON.
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }

  const title = typeof data.title === "string" && data.title ? data.title : "BerryBlue";
  const options = {
    body: typeof data.body === "string" ? data.body : "",
    icon: "/brand/pwa-192.png",
    badge: "/brand/pwa-192.png",
    tag: typeof data.tag === "string" ? data.tag : undefined,
    data: { url: typeof data.url === "string" ? data.url : "/" },
  };
  if (typeof data.image === "string" && data.image.startsWith("https://")) options.image = data.image;

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  // Only addresses on this site are opened, whatever the message says.
  let target = new URL("/", self.location.origin);
  try {
    const wanted = new URL(event.notification.data && event.notification.data.url, self.location.origin);
    if (wanted.origin === self.location.origin) target = wanted;
  } catch {
    // keep the home page
  }

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      for (const client of windows) {
        if (new URL(client.url).origin === self.location.origin && "focus" in client) {
          return client.focus().then((focused) => ("navigate" in focused ? focused.navigate(target.href) : focused));
        }
      }
      return self.clients.openWindow(target.href);
    }),
  );
});
`,
  'addEventListener("push"',
);

// ----- web: navigation entry "Multiplayer" -----
edit(
  "apps/web/lib/nav.ts",
  "Multiplayer item",
  '{ href: "/search", labelKey: "nav.search", icon: "search" },',
  '{ href: "/search", labelKey: "nav.search", icon: "search" },\n  { href: "/room", labelKey: "nav.multiplayer", icon: "users" },',
  '"nav.multiplayer"',
);
edit(
  "apps/web/i18n/messages/en.json",
  "nav.multiplayer",
  '"favorites": "Favorites",\n    "categories": "Categories"',
  '"favorites": "Favorites",\n    "multiplayer": "Multiplayer",\n    "categories": "Categories"',
  '"multiplayer": "Multiplayer"',
);
const ICONS = "apps/web/components/layout/icons.tsx";
edit(
  ICONS,
  "import Users",
  "ThumbsUp,\n  type LucideIcon,",
  "ThumbsUp,\n  Users,\n  type LucideIcon,",
  "  Users,",
);
edit(ICONS, "icon name", '| "file";', '| "file"\n  | "users";', '| "users"');
edit(ICONS, "icon map", "file: FileText,", "file: FileText,\n  users: Users,", "users: Users,");

// ----- admin: nav -----
edit(
  "apps/admin/src/components/AdminNav.tsx",
  "import Bell",
  "import {\n  Flag,",
  "import {\n  Bell,\n  Flag,",
  "  Bell,",
);
edit(
  "apps/admin/src/components/AdminNav.tsx",
  "Notifications link",
  '{ href: "/ads", label: "Ads Manager", icon: Megaphone },',
  '{ href: "/ads", label: "Ads Manager", icon: Megaphone },\n  { href: "/notifications", label: "Notifications", icon: Bell },',
  'href: "/notifications"',
);

// ----- admin: save the guide, announce new games -----
const ACTIONS = "apps/admin/src/lib/games-actions.ts";
edit(
  ACTIONS,
  "imports",
  'import { refreshSite } from "@/lib/refresh-site";',
  'import { textToFaq } from "@/lib/faq-text";\nimport { notifyNewGame } from "@/lib/push-send";\nimport { refreshSite } from "@/lib/refresh-site";',
  "import { notifyNewGame }",
);
edit(
  ACTIONS,
  "save How to play + FAQ",
  `if (focusError) console.error("thumb_focus_x update failed:", focusError.message);`,
  `if (focusError) console.error("thumb_focus_x update failed:", focusError.message);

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
  }`,
  "guide update failed",
);
edit(
  ACTIONS,
  "announce on Publish button (list)",
  `if (error) {
    console.error("set_game_published failed:", error.message);
    throw new Error("Could not update the game.");
  }`,
  `if (error) {
    console.error("set_game_published failed:", error.message);
    throw new Error("Could not update the game.");
  }

  // Tell the subscribers once. Never throws.
  if (parsed.data.published === "true") await notifyNewGame(parsed.data.gameId);`,
  "await notifyNewGame(parsed.data.gameId)",
);
edit(
  ACTIONS,
  "announce on Publish button (edit form)",
  `await refreshSite(["games"]);

  if (publishFailed) {`,
  `await refreshSite(["games"]);

  // Tell the subscribers once. Never throws.
  if (publish && !publishFailed) await notifyNewGame(input.gameId);

  if (publishFailed) {`,
  "await notifyNewGame(input.gameId)",
);

// ----- admin: guide fields in the edit form -----
const FORM = "apps/admin/src/components/GameEditForm.tsx";
edit(
  FORM,
  "import",
  'import { AiEnhancePanel } from "@/components/AiEnhancePanel";',
  'import { AiEnhancePanel } from "@/components/AiEnhancePanel";\nimport { GameGuideEditor } from "@/components/GameGuideEditor";',
  "import { GameGuideEditor }",
);
edit(
  FORM,
  "guide fields under Description",
  `onChange={(event) => setDescription(event.target.value)}
                className={textareaClass}
              />
            </label>`,
  `onChange={(event) => setDescription(event.target.value)}
                className={textareaClass}
              />
            </label>
            <GameGuideEditor
              gameId={game.id}
              title={title}
              description={description}
              tags={game.tags}
              categoryNames={pickedCats
                .map((id) => categories.find((c) => c.id === id)?.name ?? "")
                .filter(Boolean)}
            />`,
  "<GameGuideEditor",
);

console.log(
  problems === 0
    ? "\nAll done."
    : `\nFinished with ${problems} problem(s). Read the PROBLEM lines above.`,
);
process.exit(problems === 0 ? 0 : 2);
