import { Gamepad2, Home } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { GoBack, NotFoundShell } from "@/components/site/NotFoundClient";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

const digit = "select-none font-bold leading-none text-white text-[7.5rem] sm:text-[10rem]";

const button =
  "inline-flex h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg px-5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:w-auto";

const css = `
@keyframes nf404-spin{to{transform:rotate(360deg)}}
.nf404-spin{animation:nf404-spin 12s linear infinite}
.nf404-disc:hover .nf404-spin{animation-duration:3s}
@media (prefers-reduced-motion:reduce){.nf404-spin{animation:none}}
`;

function Disc() {
  return (
    <div
      aria-hidden="true"
      className="nf404-disc relative size-[5.5rem] shrink-0 drop-shadow-[0_6px_8px_rgba(0,0,0,0.45)] sm:size-[7.5rem]"
    >
      <div className="nf404-spin absolute inset-0">
        <svg viewBox="0 0 100 100" focusable="false" className="size-full">
          <circle cx="50" cy="50" r="48" fill="#0000FF" />
          <circle
            cx="50"
            cy="50"
            r="40"
            fill="none"
            stroke="#fff"
            strokeOpacity="0.3"
            strokeWidth="2"
            strokeDasharray="3 17.94"
          />
          <circle
            cx="50"
            cy="50"
            r="30"
            fill="none"
            stroke="#fff"
            strokeOpacity="0.14"
            strokeWidth="1"
          />
          <circle cx="50" cy="14" r="2.5" fill="#fff" fillOpacity="0.6" />
          <circle cx="50" cy="50" r="17" fill="#0B0B0D" />
        </svg>
      </div>
      {/* Fixed highlight: it does not rotate, so the disc looks lit by a real light. */}
      <svg
        viewBox="0 0 100 100"
        focusable="false"
        className="pointer-events-none absolute inset-0 size-full"
      >
        <path
          d="M35 8.7 A44 44 0 0 0 8.7 35"
          fill="none"
          stroke="#fff"
          strokeOpacity="0.45"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

export default function NotFound() {
  return (
    <NotFoundShell>
      <style>{css}</style>
      <main className="mx-auto flex min-h-full w-full max-w-xl flex-col items-center justify-center gap-8 px-4 py-8 text-center">
        <div aria-hidden="true" className="flex items-center justify-center gap-2 sm:gap-4">
          <span className={digit}>4</span>
          <Disc />
          <span className={digit}>4</span>
        </div>

        <div className="flex flex-col items-center gap-3">
          <h1 className="text-3xl font-semibold text-white">Page not found</h1>
          <p className="text-neutral-400">The link may be broken, or the page was moved.</p>
        </div>

        <div className="flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row">
          <Link href="/" className={button + " bg-[#0000FF] text-white hover:bg-[#1A1AFF]"}>
            <Home size={16} strokeWidth={1.5} aria-hidden="true" />
            Back to home
          </Link>
          <Link
            href="/games"
            className={
              button + " border border-white/25 text-white hover:border-white/50 hover:bg-white/5"
            }
          >
            <Gamepad2 size={16} strokeWidth={1.5} aria-hidden="true" />
            Browse games
          </Link>
        </div>

        <GoBack />
      </main>
    </NotFoundShell>
  );
}
