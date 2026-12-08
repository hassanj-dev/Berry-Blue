"use client";

import { Play } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { cn } from "@/lib/cn";
import { canPlayPreview, isHoverDevice } from "@/lib/preview-policy";

type Props = {
  slug: string;
  title: string;
  categorySlug: string;
  thumbnailUrl: string;
  thumbFocusX?: number | null | undefined;
  previewUrl?: string | null | undefined;
  className?: string;
};

// One card for one game. The preview video plays by itself on phones and tablets while the
// card is on screen. On desktop it does not play (the thumbnail only). The thumbnail shows until the video
// is really playing. No video link, Low Internet Mode, data saver, slow network or reduced motion:
// the thumbnail only, and nothing is downloaded (preload="metadata").
export function HeroVideoBanner({
  slug,
  title,
  categorySlug,
  thumbnailUrl,
  thumbFocusX,
  previewUrl,
  className,
}: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const box = boxRef.current;
    if (!box || !previewUrl) return;

    let visible = false;

    const sync = () => {
      const video = videoRef.current;
      if (!video) return;

      // Phones and tablets only. A desktop mouse never starts the banner video.
      const want = !isHoverDevice() && canPlayPreview() && visible && !document.hidden;

      if (want) {
        video.play().catch(() => {});
      } else {
        video.pause();
      }
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry?.isIntersecting ?? false;
        sync();
      },
      { threshold: 0.5, rootMargin: "200px" },
    );
    observer.observe(box);

    document.addEventListener("visibilitychange", sync);

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [previewUrl]);

  return (
    <div
      ref={boxRef}
      className={cn(
        "relative isolate aspect-[16/9] overflow-hidden rounded-2xl bg-surface md:aspect-auto md:h-36 xl:h-auto xl:min-h-[11rem] xl:self-stretch",
        className,
      )}
    >
      <Image
        src={thumbnailUrl}
        alt=""
        fill
        sizes="(min-width: 1280px) 40vw, 100vw"
        className="card-thumb object-cover"
        style={{ objectPosition: `${thumbFocusX ?? 50}% 50%` }}
      />

      {previewUrl ? (
        <video
          ref={videoRef}
          src={previewUrl}
          muted
          loop
          playsInline
          preload="metadata"
          disablePictureInPicture
          aria-hidden="true"
          onPlaying={() => setPlaying(true)}
          onError={() => setPlaying(false)}
          className={cn(
            "card-video absolute inset-0 size-full object-cover transition-opacity duration-300",
            playing ? "opacity-100" : "opacity-0",
          )}
          style={{ objectPosition: `${thumbFocusX ?? 50}% 50%` }}
        />
      ) : null}

      <div
        aria-hidden="true"
        className="absolute inset-0 bg-linear-to-t from-black/90 via-black/35 to-transparent"
      />

      <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 p-3 md:p-4">
        <div className="min-w-0 flex-1">
          <h3 className="m-0 truncate text-base font-[600] leading-tight text-white md:text-lg">
            <Link
              href={"/game/" + slug}
              aria-label={t("card.playAria", { title })}
              className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-brand"
            >
              {title}
            </Link>
          </h3>
          <p className="m-0 truncate text-[13px] capitalize text-white/70">{categorySlug}</p>
        </div>
        <span
          aria-hidden="true"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 text-[13px] font-medium text-primary-foreground"
        >
          <Play size={14} strokeWidth={1.5} fill="currentColor" />
          {t("game.playNow")}
        </span>
      </div>
    </div>
  );
}
