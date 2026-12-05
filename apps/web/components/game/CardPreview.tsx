"use client";

import { useEffect, useRef, useState } from "react";

// Hover preview for a game card. The video only exists while a mouse is over the card:
// it is created on hover (after a short delay), and removed on leave, so nothing is left
// playing, buffering or stuck, and the next hover always starts it again.
// Touch screens never start it. The card is this component's parent element.
export function CardPreview({
  src,
  focusX,
  className = "",
}: {
  src: string;
  focusX?: number | null;
  className?: string;
}) {
  const marker = useRef<HTMLSpanElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [hovering, setHovering] = useState(false);
  const [playing, setPlaying] = useState(false);

  // Listen on the card for mouse enter and leave.
  useEffect(() => {
    const card = marker.current?.parentElement;
    if (!card) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    const enter = () => {
      const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
      if (conn?.saveData) return;
      clearTimeout(timer);
      timer = setTimeout(() => setHovering(true), 150);
    };
    const leave = () => {
      clearTimeout(timer);
      setHovering(false);
      setPlaying(false);
    };

    card.addEventListener("mouseenter", enter);
    card.addEventListener("mouseleave", leave);
    return () => {
      clearTimeout(timer);
      card.removeEventListener("mouseenter", enter);
      card.removeEventListener("mouseleave", leave);
    };
  }, []);

  // Start the video when it appears, and stop its download when it goes away.
  useEffect(() => {
    const el = video.current;
    if (!hovering || !el) return;
    el.play().catch(() => {
      // A blocked or interrupted play is fine: the thumbnail stays visible.
    });
    return () => {
      el.pause();
      el.removeAttribute("src");
      el.load();
    };
  }, [hovering]);

  return (
    <>
      <span ref={marker} hidden aria-hidden="true" />
      {hovering ? (
        <video
          ref={video}
          src={src}
          muted
          loop
          playsInline
          preload="auto"
          onPlaying={() => setPlaying(true)}
          aria-hidden="true"
          tabIndex={-1}
          className={
            "pointer-events-none absolute inset-0 size-full object-cover transition-opacity duration-200 " +
            (playing ? "opacity-100 " : "opacity-0 ") +
            className
          }
          style={{ objectPosition: `${focusX ?? 50}% 50%` }}
        />
      ) : null}
    </>
  );
}
