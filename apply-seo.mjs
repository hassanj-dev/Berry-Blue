// BerryBlue SEO: applies every change in one go.
// Run from the Portal folder:  node apply-seo.mjs
// Safe to run twice: a change that is already applied is skipped.
// Commit first (git add -A; git commit -m "before seo") so you can undo with git.

import fs from "node:fs";
import path from "node:path";

const root = fs.existsSync("apps/web/app") ? "apps/web" : fs.existsSync("app") ? "." : null;
if (!root) {
  console.error("Run this from the Portal folder (or from apps/web).");
  process.exit(1);
}

const ok = [];
const skipped = [];
const failed = [];

function read(rel) {
  const p = path.join(root, rel);
  if (!fs.existsSync(p)) return null;
  const raw = fs.readFileSync(p, "utf8");
  return { p, crlf: raw.includes("\r\n"), text: raw.replace(/\r\n/g, "\n") };
}

function save(file, text) {
  fs.writeFileSync(file.p, file.crlf ? text.replace(/\n/g, "\r\n") : text, "utf8");
}

function writeWhole(rel, text) {
  const p = path.join(root, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const crlf = fs.existsSync(p) && fs.readFileSync(p, "utf8").includes("\r\n");
  fs.writeFileSync(p, crlf ? text.replace(/\n/g, "\r\n") : text, "utf8");
  ok.push(rel + " (whole file written)");
}

// edits: [{ name, find, replace, done }]. "done" = text that proves the edit is already there.
function patch(rel, edits) {
  const file = read(rel);
  if (!file) {
    failed.push(rel + " (file not found)");
    return;
  }
  let text = file.text;
  let changed = false;
  edits.forEach((edit, i) => {
    const label = rel + " #" + (i + 1) + " " + edit.name;
    if (edit.done && text.includes(edit.done)) {
      skipped.push(label);
      return;
    }
    if (!text.includes(edit.find)) {
      failed.push(label);
      return;
    }
    text = text.replace(edit.find, () => edit.replace);
    changed = true;
    ok.push(label);
  });
  if (changed) save(file, text);
}

// ---------------------------------------------------------------------------
// 1. lib/site.ts
// ---------------------------------------------------------------------------
writeWhole(
  "lib/site.ts",
  `export const siteConfig = {
  name: "BerryBlue",
  url: "https://www.berryblue.online",
  // Only true in production. Staging and preview stay false so Google does not index them.
  indexable: process.env.ALLOW_INDEXING === "true",
  description: "Free online games you can play instantly on any device.",
  contactEmail: "support@berryblue.online",
  privacyEmail: "privacy@berryblue.online",
  legalEmail: "legal@berryblue.online",
  // Browser bar and installed-app colours (PWA). Dark is the default theme.
  themeColor: "#0b0c10",
  backgroundColor: "#0b0c10",
  accentColor: "#0000ff",
};
`,
);

// ---------------------------------------------------------------------------
// 2. app/robots.ts
// ---------------------------------------------------------------------------
writeWhole(
  "app/robots.ts",
  `import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  // Staging and preview: the whole site is closed.
  if (!siteConfig.indexable) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/design-system",
        "/random",
        "/search",
        "/favorites",
        "/pwa-icon",
        "/embed/",
        "/offline.html",
        "/*?*sort=",
        "/*?*device=",
        "/*?*tag=",
        "/*?*category=",
      ],
    },
    sitemap: siteConfig.url + "/sitemap.xml",
  };
}
`,
);

// ---------------------------------------------------------------------------
// 3. app/sitemap.ts
// ---------------------------------------------------------------------------
writeWhole(
  "app/sitemap.ts",
  `import type { MetadataRoute } from "next";
import { getPosts } from "@/lib/blog";
import { getGuides } from "@/lib/content";
import { getCategories, getSitemapGames } from "@/lib/games";
import { siteConfig } from "@/lib/site";
import { getTagCategories } from "@/lib/tag-categories";

// A tag category with fewer games than this is a thin page, so it stays out of the sitemap.
const MIN_TAG_GAMES = 4;

const staticPaths = [
  "",
  "/games",
  "/categories",
  "/guides",
  "/blog",
  "/faqs",
  "/about",
  "/contact",
  "/privacy-policy",
  "/cookie-policy",
  "/terms-of-service",
];

// Every list is read on its own: if one fails, the rest of the sitemap is still returned.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteConfig.url;
  const [posts, guides, games, tagCategories, categories] = await Promise.all([
    getPosts().catch(() => []),
    getGuides().catch(() => []),
    getSitemapGames(),
    getTagCategories().catch(() => []),
    getCategories(),
  ]);

  // Main categories, and tag categories with enough games. A slug in both is listed once.
  const categorySlugs = new Set([
    ...categories.map((category) => category.slug),
    ...tagCategories
      .filter((category) => category.gameCount >= MIN_TAG_GAMES)
      .map((category) => category.slug),
  ]);

  return [
    ...staticPaths.map((path) => ({ url: base + path })),
    ...[...categorySlugs].map((slug) => ({ url: base + "/categories/" + slug })),
    ...posts.map((post) => ({
      url: base + "/blog/" + post.slug,
      lastModified: new Date(post.published_at),
    })),
    ...guides.map((guide) => ({ url: base + "/guides/" + guide.slug })),
    ...games.map((game) => ({
      url: base + "/game/" + game.slug,
      ...(game.createdAt ? { lastModified: new Date(game.createdAt) } : {}),
    })),
  ];
}
`,
);

// ---------------------------------------------------------------------------
// 4. next.config.ts (redirects)
// ---------------------------------------------------------------------------
patch("next.config.ts", [
  {
    name: "apex to www redirect",
    find: `    return [
      { source: "/privacy", destination: "/privacy-policy", permanent: true },`,
    replace: `    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "berryblue.online" }],
        destination: "https://www.berryblue.online/:path*",
        permanent: true,
      },
      { source: "/privacy", destination: "/privacy-policy", permanent: true },`,
    done: `has: [{ type: "host", value: "berryblue.online" }]`,
  },
  {
    name: "category redirect permanent",
    find: `{ source: "/category/:slug", destination: "/categories/:slug", permanent: false },`,
    replace: `{ source: "/category/:slug", destination: "/categories/:slug", permanent: true },`,
    done: `{ source: "/category/:slug", destination: "/categories/:slug", permanent: true },`,
  },
  {
    name: "tag redirect permanent",
    find: `{ source: "/tag/:slug", destination: "/categories/:slug", permanent: false },`,
    replace: `{ source: "/tag/:slug", destination: "/categories/:slug", permanent: true },`,
    done: `{ source: "/tag/:slug", destination: "/categories/:slug", permanent: true },`,
  },
]);

// ---------------------------------------------------------------------------
// 5. app/layout.tsx
// ---------------------------------------------------------------------------
patch("app/layout.tsx", [
  {
    name: "default title",
    find: `title: { default: siteConfig.name,`,
    replace: `title: { default: siteConfig.name + " - Free Online Games",`,
    done: `siteConfig.name + " - Free Online Games"`,
  },
  {
    name: "openGraph, twitter, staging noindex",
    find: `  appleWebApp: { capable: true, title: siteConfig.name, statusBarStyle: "default" },
};`,
    replace: `  appleWebApp: { capable: true, title: siteConfig.name, statusBarStyle: "default" },
  openGraph: {
    type: "website",
    siteName: siteConfig.name,
    locale: "en_US",
    title: siteConfig.name,
    description: siteConfig.description,
  },
  twitter: { card: "summary_large_image" },
  ...(siteConfig.indexable ? {} : { robots: { index: false, follow: false } }),
};`,
    done: `locale: "en_US"`,
  },
]);

// ---------------------------------------------------------------------------
// 6. lib/games.ts: getSitemapGames()
// ---------------------------------------------------------------------------
patch("lib/games.ts", [
  {
    name: "getSitemapGames",
    find: `// ---------- Games by slug (favorites, recently played) ----------`,
    replace: `// ---------- Sitemap ----------

async function loadSitemapGames(): Promise<{ slug: string; createdAt: string | null }[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 3600, expire: 86400 });
  cacheTag("games");

  const supabase = createPublicClient();
  const PAGE = 1000;
  const out: { slug: string; createdAt: string | null }[] = [];

  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("games")
      .select("slug, created_at")
      .eq("is_published", true)
      .order("id")
      .range(from, from + PAGE - 1);

    if (error) throw new Error("getSitemapGames failed: " + error.message);

    const rows = (data ?? []) as { slug?: unknown; created_at?: unknown }[];
    for (const row of rows) {
      const slug = String(row.slug ?? "");
      if (SLUG_PATTERN.test(slug)) {
        out.push({ slug, createdAt: row.created_at ? String(row.created_at) : null });
      }
    }
    if (rows.length < PAGE) break;
  }

  return out;
}

export async function getSitemapGames(): Promise<{ slug: string; createdAt: string | null }[]> {
  try {
    return await loadSitemapGames();
  } catch (error) {
    console.error(error);
    return [];
  }
}

// ---------- Games by slug (favorites, recently played) ----------`,
    done: `export async function getSitemapGames`,
  },
]);

// ---------------------------------------------------------------------------
// 7. Game page
// ---------------------------------------------------------------------------
patch("app/(public)/game/[slug]/page.tsx", [
  {
    name: "noindex when game missing",
    find: `if (!game) return { title: t("game.notFound") };`,
    replace: `if (!game) return { title: t("game.notFound"), robots: { index: false } };`,
    done: `title: t("game.notFound"), robots`,
  },
  {
    name: "metadata with OG and twitter",
    find: `    return {
      title: game.metaTitle || game.title,
      description: game.metaDescription || game.description || undefined,
      alternates: { canonical: "/game/" + game.slug },
    };`,
    replace: `    const path = "/game/" + game.slug;
    // A custom metaTitle from the admin wins. Otherwise a search-friendly default.
    const title = game.metaTitle || game.title + " - Play Free Online";
    const description = (
      game.metaDescription ||
      game.description ||
      "Play " +
        game.title +
        " online for free on " +
        siteConfig.name +
        ". No download, works on any device."
    ).slice(0, 160);

    return {
      title,
      description,
      alternates: { canonical: path },
      openGraph: {
        type: "website",
        siteName: siteConfig.name,
        title,
        description,
        url: path,
        ...(game.thumbnailUrl ? { images: [{ url: game.thumbnailUrl }] } : {}),
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        ...(game.thumbnailUrl ? { images: [game.thumbnailUrl] } : {}),
      },
    };`,
    done: `Play Free Online";`,
  },
  {
    name: "breadcrumb schema function",
    find: `type Params = Promise<{ slug: string }>;`,
    replace: `function breadcrumbJsonLd(game: Game): Record<string, unknown> {
  const categoryName = game.categorySlug
    ? game.categorySlug.charAt(0).toUpperCase() + game.categorySlug.slice(1)
    : "";
  const items = [
    { name: "Home", url: siteConfig.url + "/" },
    ...(game.categorySlug
      ? [
          {
            name: categoryName + " games",
            url: siteConfig.url + "/categories/" + game.categorySlug,
          },
        ]
      : []),
    { name: game.title, url: siteConfig.url + "/game/" + game.slug },
  ];

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

type Params = Promise<{ slug: string }>;`,
    done: `function breadcrumbJsonLd(`,
  },
  {
    name: "breadcrumb schema and visible breadcrumb",
    find: `<JsonLd data={gameJsonLd(game)} />`,
    replace: `<JsonLd data={gameJsonLd(game)} />
        <JsonLd data={breadcrumbJsonLd(game)} />
        <nav aria-label="Breadcrumb" className="text-sm text-muted max-sm:hidden">
          <ol className="flex flex-wrap items-center gap-2">
            <li>
              <Link href="/" className="hover:text-foreground">
                Home
              </Link>
            </li>
            <li aria-hidden="true">&rsaquo;</li>
            <li>
              <Link
                href={"/categories/" + game.categorySlug}
                className="capitalize hover:text-foreground"
              >
                {game.categorySlug}
              </Link>
            </li>
            <li aria-hidden="true">&rsaquo;</li>
            <li aria-current="page" className="text-foreground">
              {game.title}
            </li>
          </ol>
        </nav>`,
    done: `<JsonLd data={breadcrumbJsonLd(game)} />`,
  },
]);

// ---------------------------------------------------------------------------
// 8. Category page
// ---------------------------------------------------------------------------
patch("app/(public)/categories/[slug]/page.tsx", [
  {
    name: "import getCategoryContent",
    find: `import { getCategoryIntro } from "@/lib/category-intro";`,
    replace: `import { getCategoryContent, getCategoryIntro } from "@/lib/category-intro";`,
    done: `getCategoryContent, getCategoryIntro`,
  },
  {
    name: "main category content",
    find: `intro: getCategoryIntro(slug) };`,
    replace: `intro: getCategoryIntro(slug), content: getCategoryContent(slug) };`,
    done: `content: getCategoryContent(slug)`,
  },
  {
    name: "tag category content null",
    find: `filters: { tag: slug }, intro: null };`,
    replace: `filters: { tag: slug }, intro: null, content: null };`,
    done: `intro: null, content: null`,
  },
  {
    name: "isMain flag",
    find: `const canonical = hrefOf(slug, "popular", page);`,
    replace: `const canonical = hrefOf(slug, "popular", page);
  // Main categories are always indexable. A tag page with only a few games is thin.
  const isMain = "category" in category.filters;`,
    done: `const isMain =`,
  },
  {
    name: "openGraph type and siteName",
    find: `openGraph: { title, description, url: canonical },`,
    replace: `openGraph: { type: "website", siteName: siteConfig.name, title, description, url: canonical },`,
    done: `siteName: siteConfig.name, title, description, url: canonical`,
  },
  {
    name: "noindex rule for thin tag pages",
    find: `...(result?.total === 0 ? { robots: { index: false } } : {}),`,
    replace: `...(result?.total === 0 || (!isMain && (result?.total ?? 0) < 4)
      ? { robots: { index: false } }
      : {}),`,
    done: `(!isMain && (result?.total ?? 0) < 4)`,
  },
  {
    name: "CollectionPage schema",
    find: `    <div className="flex flex-col gap-5">
      <JsonLd
`,
    replace: `    <div className="flex flex-col gap-5">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: category.name,
          url: siteConfig.url + "/categories/" + slug,
          mainEntity: {
            "@type": "ItemList",
            itemListElement: games.map((game, index) => ({
              "@type": "ListItem",
              position: (page - 1) * PER_PAGE + index + 1,
              url: siteConfig.url + "/game/" + game.slug,
              name: game.title,
            })),
          },
        }}
      />
      <JsonLd
`,
    done: `"@type": "CollectionPage"`,
  },
  {
    name: "About and FAQ section",
    find: `      {related.length > 0 ? (
        <section aria-labelledby="related-categories" className="mt-4">`,
    replace: `      {category.content && page === 1 ? (
        <section aria-labelledby="about-category" className="mt-4 max-w-3xl">
          <h2 id="about-category" className="text-base font-semibold">
            About {category.name}
          </h2>
          {category.content.body.map((paragraph) => (
            <p key={paragraph} className="mt-3 text-sm text-muted">
              {paragraph}
            </p>
          ))}
          <h3 className="mt-5 text-sm font-semibold">FAQs</h3>
          <dl className="mt-2 flex flex-col gap-3 text-sm">
            {category.content.faqs.map((faq) => (
              <div key={faq.q}>
                <dt className="font-medium">{faq.q}</dt>
                <dd className="text-muted">{faq.a}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {related.length > 0 ? (
        <section aria-labelledby="related-categories" className="mt-4">`,
    done: `id="about-category"`,
  },
]);

// ---------------------------------------------------------------------------
// 9. lib/category-intro.ts (whole file, with real content for 13 categories)
// ---------------------------------------------------------------------------
writeWhole(
  "lib/category-intro.ts",
  `// Text for each main category page.
// intro: short, used as the meta description and under the heading.
// body: 2 short paragraphs shown at the bottom of page 1.
// faqs: shown as visible text (no FAQ schema: Google no longer shows it for most sites).
// Read every paragraph and put it in your own words before you deploy.
export type CategoryContent = {
  intro: string;
  body: string[];
  faqs: { q: string; a: string }[];
};

const content: Record<string, CategoryContent> = {
  action: {
    intro:
      "Fast reactions, quick fights and close calls. Play free action games in your browser on your phone, tablet or computer, with nothing to download and no sign-up.",
    body: [
      "Action games on BerryBlue are built around speed and timing. You might dodge obstacles in a runner, fight off waves of enemies or race a countdown. Most rounds last only a few minutes, so they suit a quick break as well as a longer session.",
      "On a computer, action games usually use the arrow keys or WASD to move and the spacebar or mouse for actions. On a phone or tablet you get on-screen buttons or swipe controls. Start on the easy setting, learn the pattern of each level and watch the edges of the screen, where most threats appear.",
    ],
    faqs: [
      {
        q: "Do I need to download an action game?",
        a: "No. Every action game on BerryBlue opens in your browser. There is nothing to install and you do not need an account.",
      },
      {
        q: "Which controls do action games use?",
        a: "Most use the arrow keys or WASD on desktop and touch controls on phones. The game page shows which devices a game supports.",
      },
    ],
  },
  adventure: {
    intro:
      "Explore new worlds, find hidden items and follow a story. Play free adventure games in your browser on any device, with no download needed.",
    body: [
      "Adventure games ask you to look around, collect items and work out where to go next. Some are story-driven and some are about reaching the end of a level full of traps and secrets. They are usually slower than action games, so you can take your time.",
      "Most adventure games use the mouse or touch screen to click and move, and a few use the arrow keys. If you get stuck, go back to the last place you saw something you could not use yet. Many puzzles are solved by an item you picked up earlier.",
    ],
    faqs: [
      {
        q: "Are adventure games free on BerryBlue?",
        a: "Yes. Every game is free to play in your browser, with no sign-up.",
      },
      {
        q: "Can I save my progress?",
        a: "That depends on the game. Some games save in your browser, so use the same browser and device when you come back.",
      },
    ],
  },
  arcade: {
    intro:
      "Classic arcade-style games that are easy to pick up and hard to put down. Chase a high score in free arcade games that open straight in your browser.",
    body: [
      "Arcade games keep the rules simple and the pace quick. You play a short round, try to beat your best score and start again. That is why many of them are hard to stop playing.",
      "Controls are usually one or two buttons: tap, click or press the arrow keys. Focus on staying alive rather than on points at first, because a long run always scores higher than a risky one. Your score depends on practice, so play the same game a few times before you move on.",
    ],
    faqs: [
      {
        q: "What is an arcade game?",
        a: "A game with simple rules, short rounds and a score to beat, in the style of old arcade machines.",
      },
      {
        q: "Do arcade games work on a phone?",
        a: "Most do. Check the device icons on each game page to see where it works best.",
      },
    ],
  },
  beauty: {
    intro:
      "Dress up, style hair, try makeup and design looks. Play free beauty games in your browser on your phone, tablet or computer.",
    body: [
      "Beauty games let you pick outfits, hairstyles and makeup and see the result straight away. There are no wrong answers and no timers in most of them, so you can try as many looks as you like.",
      "Most beauty games are played by tapping or clicking items and dragging them into place. They work well on a touch screen. Try mixing colours you would not normally pick, because the best looks are often the unexpected ones.",
    ],
    faqs: [
      {
        q: "Are beauty games free?",
        a: "Yes. They are free to play in your browser and you do not need to sign up.",
      },
      {
        q: "Can I play on a tablet?",
        a: "Yes. Beauty games are made for tapping and dragging, so a tablet or phone works well.",
      },
    ],
  },
  casual: {
    intro:
      "Relaxed games for a short break, with simple rules and no pressure. Play free casual games on any device, with nothing to install.",
    body: [
      "Casual games are made for short breaks. The rules are easy to learn in a few seconds, and you can stop at any moment without losing much. Many are about matching, collecting or tapping at the right time.",
      "Most casual games need only a mouse click or a finger tap. If you want a calm session, pick a game without a timer. If you want a challenge, look for one with levels that get harder as you go.",
    ],
    faqs: [
      {
        q: "What makes a game casual?",
        a: "Simple rules, short rounds and no need to learn complicated controls.",
      },
      {
        q: "Do I need an account to play?",
        a: "No. Open a game and start playing.",
      },
    ],
  },
  fighting: {
    intro:
      "Punch, kick and block your way to victory. Play free fighting games in your browser, alone or against a friend, with no download.",
    body: [
      "Fighting games are one-on-one battles where timing matters more than speed. You learn how to attack, when to block and how to use special moves. Many let you play against the computer or against a friend on the same keyboard.",
      "On desktop, fighting games usually use WASD or the arrow keys for movement and a few letter keys for attacks. Learn one combo well before you try a second one, and block more than you think you need to at the start.",
    ],
    faqs: [
      {
        q: "Can I play fighting games with a friend?",
        a: "Many fighting games have a two-player mode on one keyboard. Look for the 2 player label on the game page.",
      },
      {
        q: "Are these games violent?",
        a: "They are cartoon-style fights. If a game is not right for your age, use the report button on its page.",
      },
    ],
  },
  io: {
    intro:
      "Join a match in seconds and play against people from around the world. Free .io games that run in your browser, with no download.",
    body: [
      ".io games are simple multiplayer games. You join a live match in a few seconds, play against other people and try to become the biggest, fastest or last one standing. Matches are short, so you can play one round or ten.",
      "Controls are usually the mouse or the arrow keys. Start small, stay away from the biggest players and look for easy gains near the edge of the map. Because other people are playing, a game can be slower when many players join at once.",
    ],
    faqs: [
      {
        q: "What does .io mean?",
        a: "It is a name used for simple multiplayer browser games where you play against others online.",
      },
      {
        q: "Do I need an account?",
        a: "No. Most .io games let you pick a nickname and play straight away.",
      },
    ],
  },
  multiplayer: {
    intro:
      "Play with a friend or against players online. Free multiplayer games that open in your browser on any device.",
    body: [
      "Multiplayer games are more fun with another person. Some let you share one keyboard with a friend, and others match you with players online. There are racing, sports, board and battle games to choose from.",
      "For two players on one keyboard, each player usually gets one side: WASD for the first player and the arrow keys for the second. Agree on the rules before you start, and switch places after a few rounds so it stays fair.",
    ],
    faqs: [
      {
        q: "Can two people play on one computer?",
        a: "Yes, many games have a 2 player mode on the same keyboard. Check the game page for the controls.",
      },
      {
        q: "Do multiplayer games cost anything?",
        a: "No. Every game on BerryBlue is free to play.",
      },
    ],
  },
  puzzle: {
    intro:
      "Think it through and solve it. Free puzzle games that test your logic and patience, playable in your browser on any device.",
    body: [
      "Puzzle games train your attention and logic. Some ask you to match shapes, some to slide tiles into place and some to find a path through a maze. Early levels are easy, and later ones need more planning.",
      "Most puzzle games use the mouse or a tap. If you are stuck, look at the whole board before you move and try to find the move that opens up the most options. A short break often helps more than another minute of staring.",
    ],
    faqs: [
      {
        q: "Are puzzle games good for the brain?",
        a: "They give your logic and memory a workout, and they are fun. They are not a substitute for medical advice.",
      },
      {
        q: "Can I play puzzle games without a timer?",
        a: "Yes. Many puzzle games have no timer, so you can take as long as you like.",
      },
    ],
  },
  racing: {
    intro:
      "Pick a car, hit the gas and beat the clock. Play free racing games in your browser on any device, with nothing to download.",
    body: [
      "Racing games on BerryBlue range from quick drift challenges to lap-based races against the clock. Some are about speed, some about careful driving, and some about doing stunts. You can find a style that suits you in a minute or two.",
      "On desktop, racing games usually use the arrow keys or WASD, and on phones they use tilt or on-screen buttons. Brake before a sharp corner instead of during it, and learn the track on the first lap so the later laps are faster.",
    ],
    faqs: [
      {
        q: "Are racing games on BerryBlue free?",
        a: "Yes. Every game is free to play in your browser, with no download and no sign-up.",
      },
      {
        q: "Can I play racing games on my phone?",
        a: "Most work on phones and tablets. Check the device icons on each game page.",
      },
    ],
  },
  sports: {
    intro:
      "Play free sports games in your browser, from quick matches to score challenges, on your phone, tablet or computer.",
    body: [
      "Sports games turn football, basketball, cricket, golf and more into short rounds you can finish in a few minutes. Some are about scoring as much as you can, and others are full matches against the computer.",
      "Controls are usually a click or a swipe to aim and a button to shoot or hit. Aim for timing rather than power: a well-timed shot is better than a hard one. Play a game a few times to learn how the ball reacts.",
    ],
    faqs: [
      {
        q: "Which sports can I play?",
        a: "The list changes as new games are added. Browse the page above to see what is available now.",
      },
      {
        q: "Do I need to know the rules of the sport?",
        a: "No. Each game explains how to play before you start.",
      },
    ],
  },
  strategy: {
    intro:
      "Plan ahead, use your resources well and outsmart your opponent. Free strategy games that run in your browser, with no download needed.",
    body: [
      "Strategy games reward planning. You might build a base, defend a tower or move units across a map, and each choice affects what happens next. Rounds are slower than in action games, so you have time to think.",
      "Most strategy games use the mouse or touch screen. Start by spending your first resources on things that give you more resources later, and do not spread your defence too thin. If a level is too hard, replay it and try a different order.",
    ],
    faqs: [
      {
        q: "Are strategy games hard?",
        a: "The first levels are usually easy and get harder step by step, so you can learn as you play.",
      },
      {
        q: "How long does a strategy game take?",
        a: "Most levels take 5 to 15 minutes.",
      },
    ],
  },
  word: {
    intro:
      "Spell it, guess it, find it. Free word games to stretch your vocabulary, playable in your browser on any device.",
    body: [
      "Word games mix spelling, guessing and pattern spotting. You might find hidden words in a grid, fill in a crossword or unscramble letters. They are a calm way to practise vocabulary.",
      "Most word games use a keyboard on desktop and a touch keyboard on phones. Start with common letters like vowels and S, T and R, and look for short words before you try long ones. Short, regular play is the best way to improve.",
    ],
    faqs: [
      {
        q: "Are word games only in English?",
        a: "Most games on BerryBlue use English words. Check the game page for details.",
      },
      {
        q: "Can children play word games?",
        a: "Yes. Many word games are simple enough for children, and there are harder ones for adults.",
      },
    ],
  },
};

export function getCategoryContent(slug: string): CategoryContent | null {
  return content[slug] ?? null;
}

export function getCategoryIntro(slug: string): string | null {
  return content[slug]?.intro ?? null;
}
`,
);

// ---------------------------------------------------------------------------
// 10. Home page
// ---------------------------------------------------------------------------
patch("app/(public)/page.tsx", [
  {
    name: "imports (Metadata, Link)",
    find: `import { Suspense } from "react";`,
    replace: `import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";`,
    done: `import Link from "next/link";`,
  },
  {
    name: "import JsonLd",
    find: `import { t } from "@/i18n";`,
    replace: `import { JsonLd } from "@/components/site/JsonLd";
import { t } from "@/i18n";`,
    done: `import { JsonLd } from "@/components/site/JsonLd";`,
  },
  {
    name: "import siteConfig",
    find: `} from "@/lib/home-sections";`,
    replace: `} from "@/lib/home-sections";
import { siteConfig } from "@/lib/site";`,
    done: `import { siteConfig } from "@/lib/site";`,
  },
  {
    name: "metadata and schema",
    find: `// Each section loads on its own, so a slow one never blocks the page.`,
    replace: `export const metadata: Metadata = {
  title: { absolute: siteConfig.name + " - Free Online Games | Play Instantly, No Download" },
  description:
    "Play free online games on BerryBlue: action, racing, puzzle, sports and more. No download, no sign-up, works on phone, tablet and PC.",
  alternates: { canonical: "/" },
};

const homeJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": siteConfig.url + "/#website",
      name: siteConfig.name,
      url: siteConfig.url,
    },
    {
      "@type": "Organization",
      "@id": siteConfig.url + "/#org",
      name: siteConfig.name,
      url: siteConfig.url,
      logo: siteConfig.url + "/brand/pwa-512.png",
      // Add your social profiles here when you have them:
      // sameAs: ["https://x.com/yourname", "https://www.facebook.com/yourpage"],
    },
  ],
};

// Each section loads on its own, so a slow one never blocks the page.`,
    done: `const homeJsonLd`,
  },
  {
    name: "render schema",
    find: `<main className="flex flex-col gap-6 md:gap-8 lg:gap-10">`,
    replace: `<main className="flex flex-col gap-6 md:gap-8 lg:gap-10">
      <JsonLd data={homeJsonLd} />`,
    done: `<JsonLd data={homeJsonLd} />`,
  },
  {
    name: "text section",
    find: `{/* Random game + Back to top */}`,
    replace: `<section aria-labelledby="about-home" className="max-w-3xl">
        <h2 id="about-home" className="text-base font-semibold">
          Play free online games on BerryBlue
        </h2>
        <p className="mt-3 text-sm text-muted">
          BerryBlue is a free game portal where you can play in your browser with no download and
          no sign-up. Pick from{" "}
          <Link href="/categories/action" className="underline">
            action
          </Link>
          ,{" "}
          <Link href="/categories/racing" className="underline">
            racing
          </Link>
          ,{" "}
          <Link href="/categories/puzzle" className="underline">
            puzzle
          </Link>{" "}
          and{" "}
          <Link href="/categories/sports" className="underline">
            sports games
          </Link>
          , or open{" "}
          <Link href="/games" className="underline">
            all games
          </Link>
          . Every game works on phone, tablet and desktop, and new games are added often.
        </p>
      </section>

      {/* Random game + Back to top */}`,
    done: `id="about-home"`,
  },
]);

// ---------------------------------------------------------------------------
// 11. GamePlayer thumbnail alt
// ---------------------------------------------------------------------------
patch("components/game/GamePlayer.tsx", [
  {
    name: "thumbnail alt text",
    find: `src={thumbnailUrl}
              alt=""`,
    replace: `src={thumbnailUrl}
              alt={title}`,
    done: `alt={title}`,
  },
]);

// ---------------------------------------------------------------------------
// 12. /games page
// ---------------------------------------------------------------------------
patch("app/(public)/games/page.tsx", [
  {
    name: "metadata with description and canonical",
    find: `export const metadata: Metadata = {
  title: t("games.title"),
};`,
    replace: `export const metadata: Metadata = {
  title: "All Free Online Games - Play Instantly",
  description:
    "Browse every free online game on BerryBlue. Sort by trending, new or most played and filter by category or device. No download, no sign-up.",
  // Sorted, filtered and paged views all point to this one address.
  alternates: { canonical: "/games" },
};`,
    done: `alternates: { canonical: "/games" }`,
  },
]);

// ---------------------------------------------------------------------------
// 13. Blog post page
// ---------------------------------------------------------------------------
patch("app/(site)/blog/[slug]/page.tsx", [
  {
    name: "cover image alt",
    find: `src={post.cover_url}
                alt=""`,
    replace: `src={post.cover_url}
                alt={post.title}`,
    done: `alt={post.title}`,
  },
  {
    name: "twitter title",
    find: `<meta property="og:title" content={post.title} />`,
    replace: `<meta property="og:title" content={post.title} />
          <meta name="twitter:title" content={post.title} />`,
    done: `<meta name="twitter:title"`,
  },
]);

// ---------------------------------------------------------------------------
// 14. en.json: home title (this becomes the visible h1 on the home page)
// ---------------------------------------------------------------------------
patch("i18n/messages/en.json", [
  {
    name: "home title",
    find: `"title": "Play free games instantly",`,
    replace: `"title": "Free online games: play instantly in your browser",`,
    done: `"title": "Free online games: play instantly in your browser",`,
  },
]);

// ---------------------------------------------------------------------------
// 15. Remove the old tag route (next.config.ts already redirects /tag/* to /categories/*)
// ---------------------------------------------------------------------------
const tagDir = path.join(root, "app", "(public)", "tag");
if (fs.existsSync(tagDir)) {
  fs.rmSync(tagDir, { recursive: true, force: true });
  ok.push("app/(public)/tag (old route deleted)");
}

// ---------------------------------------------------------------------------
// 16. Broken characters check (shows as "Â·" or "Â©" if a file was saved in the wrong encoding)
// ---------------------------------------------------------------------------
const encodingWarnings = [];
for (const rel of ["app/(site)/blog/[slug]/page.tsx", "i18n/messages/en.json"]) {
  const file = read(rel);
  if (file && /\u00C2[\u00B7\u00A9]/.test(file.text)) encodingWarnings.push(rel);
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------
console.log("\nDONE (" + ok.length + ")");
ok.forEach((line) => console.log("  + " + line));
if (skipped.length) {
  console.log("\nALREADY APPLIED (" + skipped.length + ")");
  skipped.forEach((line) => console.log("  = " + line));
}
if (failed.length) {
  console.log("\nCOULD NOT APPLY (" + failed.length + "): the file differs from what I expected");
  failed.forEach((line) => console.log("  ! " + line));
}
if (encodingWarnings.length) {
  console.log("\nENCODING: these files contain broken characters (Â). Fix them in your editor:");
  encodingWarnings.forEach((line) => console.log("  ? " + line));
}
console.log("\nNext: pnpm build");
