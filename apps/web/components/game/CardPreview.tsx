"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { canPlayPreview, isHoverDevice } from "@/lib/preview-policy";

// A short muted video that plays on top of the card thumbnail while a mouse is on the card.
// - Nothing is downloaded until the mouse has stayed on the card for a moment (120 ms).
// - After the first time the video stays in the page, so the next hover starts at once.
// - Phones, Low Internet Mode, data saver, slow networks and reduced motion never load it.
// It listens on the closest .game-card, so GameCard itself stays a server component.
export function CardPreview({ src, focusX }: { src: string; focusX?: number | null | undefined }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hovering = useRef(false);
  const [armed, setArmed] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const card = wrapRef.current?.closest<HTMLElement>(".game-card");
    if (!card) return;
    let timer = 0;

    const start = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      if (!isHoverDevice() || !canPlayPreview()) return;
      hovering.current = true;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!hovering.current) return;
        setArmed(true);
        videoRef.current?.play().catch(() => {});
      }, 120);
    };

    const stop = () => {
      hovering.current = false;
      window.clearTimeout(timer);
      const video = videoRef.current;
      if (video) {
        video.pause();
        video.currentTime = 0;
      }
      setPlaying(false);
    };

    card.addEventListener("pointerenter", start);
    card.addEventListener("pointerleave", stop);
    return () => {
      window.clearTimeout(timer);
      card.removeEventListener("pointerenter", start);
      card.removeEventListener("pointerleave", stop);
    };
  }, []);

  // The video element exists only after the first hover. Start it once it is there.
  useEffect(() => {
    if (armed && hovering.current) videoRef.current?.play().catch(() => {});
  }, [armed]);

  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      className="card-video pointer-events-none absolute inset-0"
    >
      {armed ? (
        <video
          ref={videoRef}
          src={src}
          muted
          loop
          playsInline
          preload="auto"
          disablePictureInPicture
          onPlaying={() => setPlaying(true)}
          onError={() => setPlaying(false)}
          className={cn(
            "size-full object-cover transition-opacity duration-200",
            playing ? "opacity-100" : "opacity-0",
          )}
          style={{ objectPosition: `${focusX ?? 50}% 50%` }}
        />
      ) : null}
    </div>
  );
}
