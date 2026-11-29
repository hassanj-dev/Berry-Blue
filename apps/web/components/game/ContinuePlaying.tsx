"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { type GameCardData } from "@/components/game/GameCard";
import { ThumbBlock } from "@/components/game/ThumbBlock";
import { t } from "@/i18n";
import { fetchGamesBySlugs } from "@/lib/games-client";
import { clearRecent, useRecent } from "@/lib/recent";

type Status = "loading" | "ready" | "failed";

// Chhote square icon tiles, Apple Arcade jaisa look.
const ITEM = "w-24 shrink-0 snap-start md:w-28";

const ARROW =
  "absolute top-12 z-10 hidden h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-background/90 text-foreground shadow-lg ring-1 ring-foreground/15 backdrop-blur transition hover:scale-110 md:top-14 md:flex";

// Shows nothing at all until the browser has a recently played list.
// On the server the list is empty, so the first render matches and there is no hydration warning.
export function ContinuePlaying() {
  const headingId = useId();
  const slugs = useRecent();
  const [games, setGames] = useState<GameCardData[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const listRef = useRef<HTMLUListElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  // slugs is the same array until the saved list changes, so this runs only then.
  useEffect(() => {
    if (slugs.length === 0) return;

    const controller = new AbortController();
    fetchGamesBySlugs(slugs, controller.signal)
      .then((data) => {
        setGames(data);
        setStatus("ready");
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.error("Continue playing failed:", error);
        setStatus("failed");
      });

    return () => controller.abort();
  }, [slugs]);

  // Arrows sirf tab dikhte hain jab us taraf scroll karne ko jagah ho.
  const updateArrows = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateArrows();
    window.addEventListener("resize", updateArrows);
    return () => window.removeEventListener("resize", updateArrows);
  }, [updateArrows, status, games, slugs]);

  function scrollByPage(direction: 1 | -1) {
    const el = listRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: "smooth" });
  }

  if (slugs.length === 0 || status === "failed") return null;

  // Unpublished games drop out, and a cleared list disappears before any request finishes.
  const shown = games.filter((game) => slugs.includes(game.slug));
  if (status === "ready" && shown.length === 0) return null;

  return (
    <section aria-labelledby={headingId}>
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <h2 id={headingId} className="text-lg font-bold md:text-xl">
          {t("continuePlaying.title")}
        </h2>
        <button
          type="button"
          onClick={clearRecent}
          className="cursor-pointer text-sm font-medium text-muted hover:text-foreground"
        >
          {t("continuePlaying.clear")}
        </button>
      </div>

      {status === "loading" ? (
        <div aria-hidden="true" className="flex gap-3 overflow-hidden">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className={ITEM}>
              <div className="aspect-square animate-pulse rounded-[22%] bg-foreground/10" />
              <div className="mx-auto mt-2 h-3 w-16 animate-pulse rounded bg-foreground/10" />
            </div>
          ))}
        </div>
      ) : (
        <div className="group/row relative">
          {canLeft && (
            <button
              type="button"
              onClick={() => scrollByPage(-1)}
              aria-label="Scroll left"
              className={`${ARROW} left-0 opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100`}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m15 6-6 6 6 6" />
              </svg>
            </button>
          )}

          {/* py-2 + -my-2 hover scale ke liye jagah deta hai (cut nahi hota) aur layout nahi hilta. */}
          <ul
            ref={listRef}
            onScroll={updateArrows}
            className="-my-2 flex snap-x gap-2 overflow-x-auto py-2 [scrollbar-width:none] md:-mx-2 md:gap-3 md:px-2 [&::-webkit-scrollbar]:hidden"
          >
            {shown.map((game) => (
              <li key={game.slug} className={ITEM}>
                <Link href={"/game/" + game.slug} className="group block">
                  <div className="relative aspect-square overflow-hidden rounded-[22%] bg-foreground/10 ring-1 ring-foreground/10 transition duration-200 group-hover:scale-105">
                    <ThumbBlock title={game.title} className="absolute inset-0 text-3xl" />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={game.thumbnailUrl}
                      alt=""
                      loading="lazy"
                      className="absolute inset-0 h-full w-full object-cover"
                      style={{ objectPosition: `${game.thumbFocusX ?? 50}% 50%` }}
                    />
                  </div>
                  <p className="mt-2 truncate text-center text-xs font-medium md:text-sm">
                    {game.title}
                  </p>
                </Link>
              </li>
            ))}
          </ul>

          {canRight && (
            <button
              type="button"
              onClick={() => scrollByPage(1)}
              aria-label="Scroll right"
              className={`${ARROW} right-0 opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100`}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m9 6 6 6-6 6" />
              </svg>
            </button>
          )}
        </div>
      )}
    </section>
  );
}
