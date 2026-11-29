"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState, type FocusEvent, type ReactNode } from "react";
import { setSidebarOpen, useSidebarOpen } from "@/lib/sidebar-store";

type Props = {
  label: string;
  // Phone drawer top row (the logo). Not shown on desktop, where the logo is in the header.
  header: ReactNode;
  children: ReactNode;
};

const HOVER_OPEN_MS = 120;

// Desktop (lg+): a narrow icon rail that is always there. It grows into a panel that floats OVER the page
// (the page does not move) while the mouse is on it, while a key-user is inside it, or after the menu button
// is pressed. It closes on mouse leave, outside click, Esc or a link click.
// Phone and tablet: the rail is a drawer that slides in from the left when the menu button is pressed.
// The links are server-rendered children; labels hide themselves with the group-data-[expanded] classes.
export function SidebarShell({ label, header, children }: Props) {
  const pinned = useSidebarOpen();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const timer = useRef(0);

  const expanded = pinned || hovered || focused;

  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    if (!expanded) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setSidebarOpen(false);
      setHovered(false);
      setFocused(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [expanded]);

  function closeAll() {
    window.clearTimeout(timer.current);
    setSidebarOpen(false);
    setHovered(false);
    setFocused(false);
  }

  function handleFocus(event: FocusEvent<HTMLElement>) {
    // Only keyboard focus opens it. A mouse click on a link must not keep it open.
    if (event.target.matches(":focus-visible")) setFocused(true);
  }

  function handleBlur(event: FocusEvent<HTMLElement>) {
    if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
  }

  return (
    <>
      {pinned ? (
        <div
          aria-hidden="true"
          onClick={closeAll}
          className="fixed inset-0 z-[45] bg-black/50 lg:top-16 lg:z-30"
        />
      ) : null}

      <aside
        id="site-sidebar"
        aria-label={label}
        data-expanded={String(expanded)}
        onPointerEnter={(event) => {
          if (event.pointerType !== "mouse") return;
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => setHovered(true), HOVER_OPEN_MS);
        }}
        onPointerLeave={() => {
          window.clearTimeout(timer.current);
          setHovered(false);
        }}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("a")) closeAll();
        }}
        className={[
          "group/sb fixed inset-y-0 left-0 z-50 flex w-80 max-w-[88vw] flex-col border-r border-border bg-background",
          "transition-[width,transform,visibility,box-shadow] duration-200 motion-reduce:transition-none",
          "data-[expanded=true]:shadow-2xl",
          // Phone: off-canvas drawer. "invisible" also keeps the hidden links out of the tab order.
          "max-lg:invisible max-lg:-translate-x-full max-lg:data-[expanded=true]:visible max-lg:data-[expanded=true]:translate-x-0",
          // Desktop: starts under the 64px header; 72px rail, 240px when open.
          "lg:top-16 lg:z-[31] lg:w-[4.5rem] lg:data-[expanded=true]:w-60",
        ].join(" ")}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-border pl-4 pr-2 lg:hidden">
          {header}
          <button
            type="button"
            aria-label={label}
            onClick={closeAll}
            className="flex size-10 cursor-pointer items-center justify-center rounded-lg hover:bg-foreground/10"
          >
            <X size={22} aria-hidden="true" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overflow-x-hidden px-3 py-3 [scrollbar-color:color-mix(in_srgb,var(--foreground)_28%,transparent)_transparent] [scrollbar-width:thin] lg:py-4 lg:group-data-[expanded=false]/sb:[scrollbar-width:none]">
          {children}
        </div>
      </aside>
    </>
  );
}
