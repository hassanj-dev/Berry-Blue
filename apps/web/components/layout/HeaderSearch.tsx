"use client";

import { Search, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

// Phone (< 768px): a search icon button. Tapping it opens the search box on its own row; Esc or the X closes it.
// Tablet and desktop: the search box is always shown and the icon button is hidden.
// It renders two siblings (button + box) so the header's flex "order" classes place them.
export function HeaderSearch({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    boxRef.current?.querySelector("input")?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="order-2 ml-auto flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-foreground/10 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none md:hidden"
      >
        {open ? (
          <X size={18} strokeWidth={1.75} aria-hidden="true" />
        ) : (
          <Search size={18} strokeWidth={1.75} aria-hidden="true" />
        )}
      </button>
      <div
        ref={boxRef}
        className={
          "order-3 w-full lg:absolute lg:left-1/2 lg:top-1/2 lg:order-2 lg:w-[min(640px,calc(100%-400px))] lg:-translate-x-1/2 lg:-translate-y-1/2 " +
          (open ? "" : "max-md:hidden")
        }
      >
        {children}
      </div>
    </>
  );
}
