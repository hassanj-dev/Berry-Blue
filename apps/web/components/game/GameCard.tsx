import Image, { getImageProps } from "next/image";
import type { ReactNode } from "react";
import Link from "next/link";
import type { Game } from "@berryblue/shared";
import { CardPreview } from "@/components/game/CardPreview";
import { FavoriteButton } from "@/components/game/FavoriteButton";
import { ThumbBlock } from "@/components/game/ThumbBlock";
import { PlayIcon, ThumbIcon } from "@/components/layout/icons";
import { t } from "@/i18n";

export type GameCardData = Pick<
  Game,
  | "slug"
  | "title"
  | "categorySlug"
  | "devices"
  | "tags"
  | "thumbnailUrl"
  | "thumbFocusX"
  | "previewUrl"
> & {
  // Square image for phones (optional: cards built from older data just use thumbnailUrl).
  mobileThumbnailUrl?: string | null | undefined;
  description?: string | undefined;
  playCount?: number | undefined;
  likeCount?: number | undefined;
};

type GameCardProps = {
  game: GameCardData;
  priority?: boolean;
  // How wide the card is on each screen. The browser uses it to download the right image size.
  sizes?: string;
  // 1, 2, 3...: a number badge for ranked lists such as the Top 10.
  rank?: number;
  // "landscape" (16:9) is the normal card. "portrait" (4:5) is used by the Featured block.
  shape?: "landscape" | "portrait";
};

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

// Cards in the normal grid: 2 columns on phones (about 46% of the screen), up to 6 columns on big screens.
const CARD_SIZES =
  "(min-width: 1280px) 16vw, (min-width: 1024px) 19vw, (min-width: 768px) 24vw, 46vw";

// Ranks 1 to 3 get a round rosette medal with a ribbon (1 gold, 2 purple, 3 sunset), animated
// with CSS only (see "rb-medal-anim" in globals.css). Ranks 4 and up get no badge.
type Medal = {
  glow: string | null;
  outerFrom: string;
  outerTo: string;
  innerFrom: string;
  innerTo: string;
  ribbonFrom: string;
  ribbonTo: string;
  ribbonDark: string;
  numStroke: string;
  sparkle: boolean;
  // Colours of the little crystals that fly out of the medal.
  gems: [string, string, string];
};

const MEDALS: Record<number, Medal> = {
  1: {
    glow: null,
    outerFrom: "#FFE27A",
    outerTo: "#F59A1B",
    innerFrom: "#FFB347",
    innerTo: "#F0562A",
    ribbonFrom: "#FFEFA8",
    ribbonTo: "#F6C744",
    ribbonDark: "#E8A92B",
    numStroke: "#9A3412",
    sparkle: false,
    gems: ["#FFF3B0", "#FFD04D", "#FFFFFF"],
  },
  2: {
    glow: "#8B5CF6",
    outerFrom: "#C4B5FD",
    outerTo: "#6D28D9",
    innerFrom: "#8B5CF6",
    innerTo: "#4C1D95",
    ribbonFrom: "#EDE9FE",
    ribbonTo: "#B7A3F5",
    ribbonDark: "#9F86EC",
    numStroke: "#2E1065",
    sparkle: true,
    gems: ["#DDD6FE", "#A5F3FC", "#FFFFFF"],
  },
  3: {
    glow: "#EC4899",
    outerFrom: "#FFC15A",
    outerTo: "#F97316",
    innerFrom: "#E040FB",
    innerTo: "#6D28D9",
    ribbonFrom: "#F9A8D4",
    ribbonTo: "#C026D3",
    ribbonDark: "#9333EA",
    numStroke: "#3B0764",
    sparkle: true,
    gems: ["#FBCFE8", "#FDE68A", "#FFFFFF"],
  },
};

// The scalloped (flower) ring of the rosette: a circle with 12 soft bumps.
const SCALLOP = (() => {
  const points: string[] = [];
  const steps = 96;
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const radius = 18.6 + 1.7 * Math.cos(angle * 12);
    points.push(
      (32 + radius * Math.cos(angle)).toFixed(2) + "," + (30 + radius * Math.sin(angle)).toFixed(2),
    );
  }
  return points.join(" ");
})();

const SPARK = "M0,-3.2 L0.9,-0.9 L3.2,0 L0.9,0.9 L0,3.2 L-0.9,0.9 L-3.2,0 L-0.9,-0.9Z";
const GEM = "M0,-3.4 L2.4,0 L0,3.4 L-2.4,0Z";

// The gradient ids must be unique on the whole page: the same rank can appear in two lists,
// so the game slug is part of the id (slugs are only a-z, 0-9 and dashes).
function RankMedal({ rank, medal, slug }: { rank: number; medal: Medal; slug: string }) {
  const id = "rb-medal-" + rank + "-" + slug;
  return (
    <svg
      viewBox="0 0 64 76"
      className="rb-medal h-[30px] w-[25px] overflow-visible drop-shadow-[0_2px_3px_rgba(0,0,0,0.75)] md:h-[38px] md:w-[32px]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id + "-outer"} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={medal.outerFrom} />
          <stop offset="1" stopColor={medal.outerTo} />
        </linearGradient>
        <linearGradient id={id + "-inner"} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={medal.innerFrom} />
          <stop offset="1" stopColor={medal.innerTo} />
        </linearGradient>
        <linearGradient id={id + "-ribbon"} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={medal.ribbonFrom} />
          <stop offset="1" stopColor={medal.ribbonTo} />
        </linearGradient>
        <linearGradient id={id + "-shine"} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.85" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={id + "-clip"}>
          <circle cx="32" cy="30" r="23" />
        </clipPath>
        {medal.glow ? (
          <radialGradient id={id + "-glow"}>
            <stop offset="0.55" stopColor={medal.glow} stopOpacity="0.9" />
            <stop offset="1" stopColor={medal.glow} stopOpacity="0" />
          </radialGradient>
        ) : null}
      </defs>

      {medal.glow ? (
        <circle className="rb-glow" cx="32" cy="30" r="31" fill={"url(#" + id + "-glow)"} />
      ) : null}

      {/* crystals flying out of the medal */}
      <g transform="translate(46 20)">
        <path className="rb-gem rb-gem-a" d={GEM} fill={medal.gems[0]} />
      </g>
      <g transform="translate(50 34)">
        <path className="rb-gem rb-gem-b" d={GEM} fill={medal.gems[1]} />
      </g>
      <g transform="translate(42 46)">
        <path className="rb-gem rb-gem-c" d={GEM} fill={medal.gems[2]} />
      </g>
      <g transform="translate(52 26)">
        <path className="rb-gem rb-gem-d" d={GEM} fill={medal.gems[0]} />
      </g>

      {/* ribbon tails behind the medal */}
      <polygon points="18,45 32,48 27,72 22,66.5 15,70" fill={"url(#" + id + "-ribbon)"} />
      <polygon points="46,45 32,48 37,72 42,66.5 49,70" fill={medal.ribbonDark} />

      {/* outer disc, scalloped ring, inner disc */}
      <circle
        cx="32"
        cy="30"
        r="23"
        fill={"url(#" + id + "-outer)"}
        stroke="#fff"
        strokeWidth="2"
      />
      <polygon points={SCALLOP} fill="rgba(255,255,255,0.9)" />
      <circle
        cx="32"
        cy="30"
        r="14"
        fill={"url(#" + id + "-inner)"}
        stroke="rgba(255,255,255,0.7)"
        strokeWidth="0.8"
      />
      <ellipse cx="32" cy="21" rx="9" ry="4" fill="rgba(255,255,255,0.22)" />

      {/* light that sweeps across the medal now and then */}
      <g clipPath={"url(#" + id + "-clip)"}>
        <g transform="rotate(20 32 30)">
          <rect
            className="rb-shine"
            x="-12"
            y="-10"
            width="9"
            height="80"
            fill={"url(#" + id + "-shine)"}
          />
        </g>
      </g>

      <text
        x="32"
        y="38.5"
        textAnchor="middle"
        fontSize="23"
        fontWeight="900"
        fill="#fff"
        stroke={medal.numStroke}
        strokeWidth="3"
        strokeLinejoin="round"
        paintOrder="stroke"
        style={{ fontFamily: "inherit" }}
      >
        {rank}
      </text>

      {medal.sparkle ? (
        <>
          <g transform="translate(8 14)">
            <path className="rb-twinkle" d={SPARK} fill="#fff" />
          </g>
          <g transform="translate(57 10) scale(0.7)">
            <path className="rb-twinkle rb-twinkle-b" d={SPARK} fill="#fff" />
          </g>
          <g transform="translate(55 50) scale(0.8)">
            <path className="rb-twinkle rb-twinkle-c" d={SPARK} fill="#fff" />
          </g>
          <g transform="translate(9 52) scale(0.6)">
            <path className="rb-twinkle rb-twinkle-d" d={SPARK} fill="#fff" />
          </g>
        </>
      ) : null}
    </svg>
  );
}

// The whole card is one link (the ::after on the title). Title and category sit on the art.
// A mouse on desktop also sees the plays and the likes (.card-preview in globals.css),
// and the preview video when the game has one (CardPreview).
// The description, tags and devices are on the game page.
// The card is square on phones (like Poki and CrazyGames) and landscape (16:9) from md up, unless shape="portrait".
// The thumbnail fills the card (object-cover); thumbFocusX picks which part stays visible when a 16:9 image is cropped to a square.
export function GameCard({
  game,
  priority = false,
  sizes = CARD_SIZES,
  rank,
  shape = "landscape",
}: GameCardProps) {
  const hasStats = game.playCount !== undefined && game.likeCount !== undefined;
  const medal = rank ? MEDALS[rank] : undefined;

  // Phones show this card as a square, so a game with its own square image uses it there
  // (landscape cards only: the portrait card is 4:5 on every screen).
  let picture: ReactNode = null;
  if (game.mobileThumbnailUrl && shape === "landscape") {
    const common = { alt: "", fill: true as const, sizes, quality: 85, priority };
    const desktop = getImageProps({
      ...common,
      src: game.thumbnailUrl,
      className: "card-thumb object-cover",
      style: { objectPosition: `${game.thumbFocusX ?? 50}% 50%` },
    }).props;
    const mobile = getImageProps({ ...common, src: game.mobileThumbnailUrl }).props;
    picture = (
      <picture>
        <source media="(max-width: 767px)" srcSet={mobile.srcSet} sizes={sizes} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img {...desktop} alt="" />
      </picture>
    );
  }
  return (
    <article
      className={
        "game-card relative flex flex-col justify-end overflow-hidden rounded-2xl bg-surface " +
        (shape === "portrait" ? "aspect-[4/5]" : "aspect-square md:aspect-video")
      }
    >
      {picture ?? (
        <Image
          src={game.thumbnailUrl}
          alt=""
          fill
          sizes={sizes}
          quality={85}
          priority={priority}
          className="card-thumb object-cover"
          style={{ objectPosition: `${game.thumbFocusX ?? 50}% 50%` }}
        />
      )}
      <ThumbBlock title={game.title} className="absolute inset-0 text-5xl" />
      {game.previewUrl ? <CardPreview src={game.previewUrl} focusX={game.thumbFocusX} /> : null}
      <div
        aria-hidden="true"
        className="card-shade pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-black/60 via-black/20 to-transparent md:h-1/2 md:from-black/70 md:via-black/25"
      />
      {rank ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-0.5 top-0.5 z-10 md:left-1 md:top-1"
        >
          {medal ? <RankMedal rank={rank} medal={medal} slug={game.slug} /> : null}
        </span>
      ) : null}
      <FavoriteButton slug={game.slug} title={game.title} />
      <div className="z-[1] flex flex-col gap-1.5 p-3 pt-12 md:p-2.5 md:pt-10">
        <div className="card-info flex flex-col gap-1.5">
          <h3 className="line-clamp-2 text-sm font-[600] leading-snug text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.3)] md:line-clamp-1">
            <Link
              href={"/game/" + game.slug}
              aria-label={t("card.playAria", { title: game.title })}
              className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-blue-500"
            >
              {game.title}
            </Link>
          </h3>

          <div className="flex items-center gap-1.5 max-md:hidden">
            <span className="min-w-0 truncate rounded-full bg-black/35 px-2.5 py-1 text-[11px] backdrop-blur-sm md:px-2 md:py-0.5 md:text-[11px] font-medium capitalize leading-none text-white max-md:text-[10px] max-md:px-1.5 max-md:py-0.5">
              {game.categorySlug}
            </span>
            {hasStats ? (
              <div aria-hidden="true" className="card-preview pointer-events-none shrink-0">
                <p className="flex items-center gap-2 text-[11px] font-medium tabular-nums text-white md:text-[11px]">
                  <span className="flex items-center gap-1">
                    <PlayIcon size={12} />
                    {compact.format(game.playCount ?? 0)}
                  </span>
                  <span className="flex items-center gap-1 max-md:hidden">
                    <ThumbIcon size={12} />
                    {compact.format(game.likeCount ?? 0)}
                  </span>
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}

export function GameCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="aspect-square animate-pulse rounded-2xl bg-border md:aspect-video"
    />
  );
}
