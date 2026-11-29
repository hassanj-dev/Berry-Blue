"use client";

import { ArrowUp, Shuffle } from "lucide-react";
import Link from "next/link";

// The two buttons at the end of the home page, just above the footer.
// /random picks a published game and redirects to it (prefetch off: it answers differently each time).
export function HomeFooterActions() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2.5 py-1 md:gap-4 md:py-6">
      <Link
        href="/random"
        prefetch={false}
        rel="nofollow"
        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border-strong/60 px-4 text-[13px] md:h-11 md:gap-2 md:px-6 md:text-sm font-[600] transition-colors hover:border-brand hover:text-brand"
      >
        <Shuffle size={16} aria-hidden="true" />
        Random game
      </Link>
      <button
        type="button"
        onClick={() => {
          const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
        }}
        className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-primary px-4 text-[13px] md:h-11 md:gap-2 md:px-6 md:text-sm font-[600] text-primary-foreground transition-colors hover:bg-primary-hover"
      >
        <ArrowUp size={16} aria-hidden="true" />
        Back to top
      </button>
    </div>
  );
}
