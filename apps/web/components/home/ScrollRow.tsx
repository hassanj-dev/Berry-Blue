"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

const ARROW =
  "absolute top-1/2 z-10 hidden size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-background/90 text-foreground shadow-lg ring-1 ring-foreground/15 backdrop-blur transition hover:scale-110 md:flex opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100";

// A horizontal row of cards (children are <li> items). Phones swipe. With a mouse, an arrow button
// shows at the edge when there is more to scroll, like on CrazyGames.
export function ScrollRow({ children, className }: { children: ReactNode; className?: string }) {
  const listRef = useRef<HTMLUListElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const update = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [update]);

  function scrollByPage(direction: 1 | -1) {
    const el = listRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.85, behavior: "smooth" });
  }

  return (
    <div className="group/row relative">
      {canLeft && (
        <button
          type="button"
          onClick={() => scrollByPage(-1)}
          aria-label="Scroll left"
          className={ARROW + " left-2"}
        >
          <ChevronLeft size={22} strokeWidth={2.5} aria-hidden="true" />
        </button>
      )}

      <ul
        ref={listRef}
        onScroll={update}
        className={cn("scroll-row flex snap-x overflow-x-auto", className)}
      >
        {children}
      </ul>

      {canRight && (
        <button
          type="button"
          onClick={() => scrollByPage(1)}
          aria-label="Scroll right"
          className={ARROW + " right-2"}
        >
          <ChevronRight size={22} strokeWidth={2.5} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
