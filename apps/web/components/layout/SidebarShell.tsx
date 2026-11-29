"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState, type FocusEvent, type ReactNode } from "react";
import { setSidebarOpen, useSidebarOpen } from "@/lib/sidebar-store";

type Props = {
  label: string;
  // Label of the close button in the phone drawer.
  closeLabel: string;
  // Phone drawer top row (the logo). Not shown on desktop, where the logo is in the header.
  header: ReactNode;
  children: ReactNode;
};

const HOVER_OPEN_MS = 120;

// Desktop: the empty column the fixed sidebar stands in. It grows with the menu button, so the page moves
// aside instead of being covered. (Hovering only floats the panel over the page, so nothing jumps.)
export function SidebarSpacer() {
  const pinned = useSidebarOpen();
  return (
    <div
      aria-hidden="true"
      className={
        "hidden shrink-0 transition-[width] duration-200 motion-reduce:transition-none lg:block " +
        (pinned ? "w-60" : "w-[4.5rem]")
      }
    />
  );
}

// Desktop (lg+): a narrow icon rail that is always there. It grows into a panel that floats OVER the page
// (the page does not move) while the mouse is on it, while a key-user is inside it, or after the menu button
// is pressed. It closes on mouse leave, outside click, Esc or a link click.
// Phone and tablet: the rail is a drawer that slides in from the left when the menu button is pressed.
// The links are server-rendered children; labels hide themselves with the group-data-[expanded] classes.
export function SidebarShell({ label, closeLabel, header, children }: Props) {
  const pinned = useSidebarOpen();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const timer = useRef(0);
  const asideRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const expanded = pinned || hovered || focused;

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Phone drawer: focus moves into it when it opens and goes back to the menu button when it closes.
  // (On desktop the rail is not a dialog, so the focus is left alone.)
  useEffect(() => {
    if (!pinned) return;
    if (window.matchMedia("(min-width: 1024px)").matches) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    return () => {
      if (opener && opener.isConnected) opener.focus();
    };
  }, [pinned]);

  useEffect(() => {
    if (!expanded) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Tab" && pinned && !window.matchMedia("(min-width: 1024px)").matches) {
        // Phone drawer: Tab stays inside it while it is open.
        const items = Array.from(
          asideRef.current?.querySelectorAll<HTMLElement>("a[href], button:not([disabled])") ?? [],
        );
        const first = items[0];
        const last = items[items.length - 1];
        if (!first || !last) return;
        if (!asideRef.current?.contains(document.activeElement)) {
          event.preventDefault();
          first.focus();
        } else if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
        return;
      }
      if (event.key !== "Escape") return;
      setSidebarOpen(false);
      setHovered(false);
      setFocused(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [expanded, pinned]);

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
          className="fixed inset-0 z-[45] bg-black/50 lg:hidden"
        />
      ) : null}

      <aside
        ref={asideRef}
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
          "lg:top-[60px] lg:z-[31] lg:w-[4.5rem] lg:data-[expanded=true]:w-60",
        ].join(" ")}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-border pl-4 pr-2 lg:hidden">
          {header}
          <button
            ref={closeRef}
            type="button"
            aria-label={closeLabel}
            onClick={closeAll}
            className="flex size-10 cursor-pointer items-center justify-center rounded-lg hover:bg-foreground/10"
          >
            <X size={22} aria-hidden="true" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overflow-x-hidden px-3 py-3 [scrollbar-color:transparent_transparent] hover:[scrollbar-color:color-mix(in_srgb,var(--foreground)_50%,transparent)_transparent] [scrollbar-width:thin] lg:py-4 lg:group-data-[expanded=false]/sb:[scrollbar-width:none]">
          {children}
        </div>
      </aside>
    </>
  );
}
