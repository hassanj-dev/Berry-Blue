"use client";

import { Maximize, Minimize, Play } from "lucide-react";
import { iconProps } from "@/components/game/icon-style";
import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { actionButton } from "@/components/game/action-styles";
import { ThumbBlock } from "@/components/game/ThumbBlock";
import { t } from "@/i18n";
import { recordPlay } from "@/lib/play-actions";
import { addRecent } from "@/lib/recent";
import { cn } from "@/lib/cn";

type GamePlayerProps = {
  title: string;
  thumbnailUrl: string;
  embedUrl: string;
  // First row under the player: play count, like and dislike.
  stats?: ReactNode;
  // Second row, left side: favorite and share.
  actions?: ReactNode;
  // Second row, right side, before the fullscreen button: report and phone QR.
  meta?: ReactNode;
  // Shown above the player (for example the "made for phones" notice).
  notice?: ReactNode;
  gameId: string;
  slug: string;
};

// sandbox = the least permission the game needs inside the iframe.
// allow-same-origin is only given to games on another domain: for our own games,
// allow-scripts together with allow-same-origin would defeat the sandbox.
function sandboxFor(embedUrl: string) {
  const base = "allow-scripts allow-pointer-lock";
  return embedUrl.startsWith("/") ? base : `${base} allow-same-origin`;
}

// The browser owns the fullscreen state, so we subscribe to it instead of copying it into
// our own state. This keeps the button correct even when the user presses Esc.
function subscribeFullscreen(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}

function subscribeNothing() {
  return () => {};
}

// Orientation lock is not in every TypeScript DOM typing, so we call it through a cast.
type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: "landscape") => Promise<void>;
};

async function lockLandscape() {
  try {
    await (screen.orientation as LockableOrientation).lock?.("landscape");
  } catch {
    // Not supported (iPhone Safari) or blocked. The game still plays in portrait.
  }
}

function unlockOrientation() {
  try {
    screen.orientation?.unlock?.();
  } catch {
    // ignore
  }
}

export function GamePlayer({
  gameId,
  slug,
  title,
  thumbnailUrl,
  embedUrl,
  stats,
  actions,
  meta,
  notice,
}: GamePlayerProps) {
  const [playing, setPlaying] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  const isFullscreen = useSyncExternalStore(
    subscribeFullscreen,
    () => document.fullscreenElement !== null,
    () => false,
  );
  // false on the server, so the button appears after hydration. iPhone Safari stays false.
  const canFullscreen = useSyncExternalStore(
    subscribeNothing,
    () => document.fullscreenEnabled,
    () => false,
  );

  // When the player leaves fullscreen (Esc or the exit button), release the landscape lock.
  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) unlockOrientation();
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Open the connection to the game's server while the visitor is still looking at the thumbnail,
  // so the iframe starts faster after "Play". Own games (same origin) need nothing.
  useEffect(() => {
    let origin: string;
    try {
      origin = new URL(embedUrl, window.location.href).origin;
    } catch {
      return;
    }
    if (origin === window.location.origin) return;

    const preconnect = document.createElement("link");
    preconnect.rel = "preconnect";
    preconnect.href = origin;
    const dns = document.createElement("link");
    dns.rel = "dns-prefetch";
    dns.href = origin;
    document.head.append(preconnect, dns);

    return () => {
      preconnect.remove();
      dns.remove();
    };
  }, [embedUrl]);

  function handlePlay() {
    // On phones, go fullscreen and landscape as soon as Play is tapped.
    // This must run first, inside the tap, or the browser blocks it.
    const isPhone = window.matchMedia("(max-width: 767px)").matches;
    if (isPhone && document.fullscreenEnabled && !document.fullscreenElement) {
      boxRef.current
        ?.requestFullscreen()
        .then(lockLandscape)
        .catch(() => {});
    }

    setPlaying(true);
    addRecent(slug);

    // Count each game once per browser session (a page refresh does not count again).
    const key = "played:" + gameId;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Storage can be blocked (private mode). The play is still counted.
    }
    void recordPlay(gameId);
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await boxRef.current?.requestFullscreen();
        if (window.matchMedia("(max-width: 767px)").matches) await lockLandscape();
      }
    } catch (error) {
      console.error("Fullscreen failed:", error);
    }
  }

  const fullscreenLabel = isFullscreen ? t("game.exitFullscreen") : t("game.fullscreen");

  return (
    <div>
      <div
        ref={boxRef}
        className={cn(
          "relative aspect-video w-full overflow-hidden border border-border bg-surface",
          isFullscreen ? "rounded-none border-0" : "rounded-2xl lg:max-h-[70dvh]",
        )}
      >
        {playing ? (
          <iframe
            src={embedUrl}
            title={t("game.playerTitle", { title })}
            sandbox={sandboxFor(embedUrl)}
            allow="fullscreen; autoplay; gamepad"
            allowFullScreen
            onLoad={() => setLoaded(true)}
            className="absolute inset-0 size-full border-0"
          />
        ) : (
          <>
            <Image
              src={thumbnailUrl}
              alt={title}
              fill
              priority
              sizes="(min-width: 1152px) 1152px, 100vw"
              className="card-thumb object-cover"
            />
            <ThumbBlock title={title} className="absolute inset-0 text-7xl" />
            <div className="absolute inset-0 flex items-center justify-center bg-background/50">
              <button
                type="button"
                onClick={handlePlay}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-primary px-7 py-3 text-base font-medium text-primary-foreground shadow-md transition-[transform,background-color] duration-150 hover:bg-primary-hover active:scale-[0.97] max-sm:px-5 max-sm:py-2.5 max-sm:text-[15px] motion-reduce:transition-none motion-reduce:active:scale-100"
              >
                <Play size={20} strokeWidth={1.5} fill="currentColor" aria-hidden="true" />
                {t("game.playNow")}
              </button>
            </div>
          </>
        )}

        {playing && !loaded && (
          <div
            aria-live="polite"
            className="pointer-events-none absolute inset-0 z-[5] flex flex-col items-center justify-center gap-3 bg-background/70 text-sm font-medium"
          >
            <span
              aria-hidden="true"
              className="size-9 animate-spin rounded-full border-4 border-border border-t-primary motion-reduce:animate-none"
            />
            Loading game...
          </div>
        )}

        {/* Desktop: the enter-fullscreen button sits on the player, bottom right. Phones keep it in the toolbar. */}
        {canFullscreen && !isFullscreen && (
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={fullscreenLabel}
            title={fullscreenLabel}
            className="absolute bottom-3 right-3 z-10 flex size-10 cursor-pointer items-center justify-center rounded-lg bg-black/75 text-white transition-colors hover:bg-black/90 max-sm:hidden"
          >
            <Maximize {...iconProps} aria-hidden="true" />
          </button>
        )}

        {/* Inside the player box, so it is also there in fullscreen, before and during play. */}
        {isFullscreen && (
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={t("game.exitFullscreen")}
            title={t("game.exitFullscreen")}
            className="absolute right-3 top-3 z-10 flex size-11 cursor-pointer items-center justify-center rounded-lg bg-black/75 text-white transition-colors hover:bg-black/90"
          >
            <Minimize {...iconProps} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="relative mt-3 flex flex-wrap items-center justify-between gap-2 sm:mt-4 sm:justify-start">
        <div className="flex flex-wrap items-center gap-2">{stats}</div>
        <div className="flex items-center gap-2 max-sm:ml-auto max-sm:gap-1.5 sm:flex-1 sm:justify-start">
          {actions}
          <div className="contents sm:ml-auto sm:flex sm:items-center sm:gap-2">
            {meta}
            {canFullscreen && (
              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={fullscreenLabel}
                title={fullscreenLabel}
                className={actionButton + " sm:hidden"}
              >
                {isFullscreen ? (
                  <Minimize {...iconProps} aria-hidden="true" />
                ) : (
                  <Maximize {...iconProps} aria-hidden="true" />
                )}
              </button>
            )}
          </div>
        </div>
      </div>
      {notice}
    </div>
  );
}
