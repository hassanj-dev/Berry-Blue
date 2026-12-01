"use client";

import { ArrowUp } from "lucide-react";
import { useEffect, useState } from "react";

// A small round button, bottom right. It only shows after the visitor has scrolled well down the page.
export function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > window.innerHeight * 1.2);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function goTop() {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
  }

  return (
    <button
      type="button"
      onClick={goTop}
      aria-label="Back to top"
      title="Back to top"
      tabIndex={visible ? 0 : -1}
      aria-hidden={!visible}
      className={
        "fixed bottom-4 right-4 z-40 grid size-10 place-items-center rounded-full border border-border bg-surface text-foreground shadow-lg transition-all duration-200 hover:border-[#0000FF] hover:text-[#0000FF] focus-visible:outline-2 focus-visible:outline-[#0000FF] motion-reduce:transition-none " +
        (visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0")
      }
    >
      <ArrowUp size={18} strokeWidth={2} aria-hidden="true" />
    </button>
  );
}
