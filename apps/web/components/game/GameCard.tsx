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

// Ranks 1 to 3 get a hexagon medal with a ribbon (gold, silver, bronze).
// Ranks 4 and up get no badge.
type Medal = {
  outerFrom: string;
  outerTo: string;
  innerFrom: string;
  innerTo: string;
  num: string;
};

const MEDALS: Record<number, Medal> = {
  1: {
    outerFrom: "#FFE08A",
    outerTo: "#E39A14",
    innerFrom: "#FFD04D",
    innerTo: "#F2A71B",
    num: "#8A4B00",
  },
  2: {
    outerFrom: "#FAFBFC",
    outerTo: "#A3ACB6",
    innerFrom: "#E3E7EB",
    innerTo: "#B9C0C8",
    num: "#4A525B",
  },
  3: {
    outerFrom: "#F6C4B6",
    outerTo: "#C27565",
    innerFrom: "#E9A594",
    innerTo: "#CC8575",
    num: "#8A3A30",
  },
};

// The gradient ids must be unique on the whole page: the same rank can appear in two lists,
// so the game slug is part of the id (slugs are only a-z, 0-9 and dashes).
function RankMedal({ rank, medal, slug }: { rank: number; medal: Medal; slug: string }) {
  const id = "rb-medal-" + rank + "-" + slug;
  return (
    <svg
      viewBox="0 0 40 48"
      className="h-9 w-[30px] drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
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
          <stop offset="0" stopColor="#3DDBA0" />
          <stop offset="1" stopColor="#12A57E" />
        </linearGradient>
      </defs>
      {/* ribbon behind the medal */}
      <polygon points="12,28 28,28 28,46 20,40.5 12,46" fill={"url(#" + id + "-ribbon)"} />
      {/* outer hexagon */}
      <polygon points="10,2 30,2 38,19 30,36 10,36 2,19" fill={"url(#" + id + "-outer)"} />
      {/* inner hexagon */}
      <polygon
        points="12.5,6.5 27.5,6.5 33.5,19 27.5,31.5 12.5,31.5 6.5,19"
        fill={"url(#" + id + "-inner)"}
        stroke="rgba(255,255,255,0.35)"
        strokeWidth="0.75"
      />
      <text
        x="20"
        y="26"
        textAnchor="middle"
        fontSize="19"
        fontWeight="900"
        fill={medal.num}
        style={{ fontFamily: "inherit" }}
      >
        {rank}
      </text>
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
        medal ? (
          <span aria-hidden="true" className="pointer-events-none absolute left-2 top-2 z-10">
            <RankMedal rank={rank} medal={medal} slug={game.slug} />
          </span>
        ) : null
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
