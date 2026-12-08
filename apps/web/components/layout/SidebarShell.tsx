"use client";

import { X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FocusEvent,
  type ReactNode,
} from "react";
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

function subscribeDesktop(callback: () => void) {
  const query = window.matchMedia("(min-width: 1024px)");
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

function useIsDesktop() {
  return useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia("(min-width: 1024px)").matches,
    () => false,
  );
}

// Desktop: the column the fixed sidebar stands in. It is 72px (the icon rail) and shrinks to 0 when the
// menu button hides the rail, so the page uses the whole width. Hovering only floats the wider panel over
// the page, so nothing jumps.
export function SidebarSpacer() {
  const hidden = useSidebarOpen();
  return (
    <div
      aria-hidden="true"
      className={
        "hidden shrink-0 transition-[width] duration-200 motion-reduce:transition-none lg:block " +
        (hidden ? "w-0" : "w-[4.5rem]")
      }
    />
  );
}

// Desktop (lg+): an icon rail that is always there. When the mouse is on it, it opens fully (240px, labels)
// and floats OVER the page. The menu button hides the whole rail and shows it again.
// Phone and tablet: the rail is a drawer that slides in from the left when the menu button is pressed.
// "pinned" (the store) means: drawer open on phone, rail hidden on desktop.
export function SidebarShell({ label, closeLabel, header, children }: Props) {
  const pinned = useSidebarOpen();
  const desktop = useIsDesktop();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const timer = useRef(0);
  const asideRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const hidden = desktop && pinned;
  const expanded = desktop ? !pinned && (hovered || focused) : pinned;
  const active = desktop ? expanded : pinned;

  const closeAll = useCallback(() => {
    window.clearTimeout(timer.current);
    // Phone: close the drawer. Desktop: only fold the hover panel back to the rail (do not hide the rail).
    if (!desktop) setSidebarOpen(false);
    setHovered(false);
    setFocused(false);
  }, [desktop]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Phone drawer: focus moves into it when it opens and goes back to the menu button when it closes.
  useEffect(() => {
    if (!pinned || desktop) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    return () => {
      if (opener && opener.isConnected) opener.focus();
    };
  }, [pinned, desktop]);

  useEffect(() => {
    if (!active) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Tab" && pinned && !desktop) {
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
      closeAll();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [active, pinned, desktop, closeAll]);

  function handleFocus(event: FocusEvent<HTMLElement>) {
    // Only keyboard focus opens it. A mouse click on a link must not keep it open.
    if (event.target.matches(":focus-visible")) setFocused(true);
  }

  function handleBlur(event: FocusEvent<HTMLElement>) {
    if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
  }

  return (
    <>
      {pinned && !desktop ? (
        <div aria-hidden="true" onClick={closeAll} className="fixed inset-0 z-[45] bg-black/50" />
      ) : null}

      <aside
        ref={asideRef}
        id="site-sidebar"
        aria-label={label}
        data-expanded={String(expanded)}
        data-hidden={String(hidden)}
        onPointerEnter={(event) => {
          if (event.pointerType !== "mouse" || !desktop) return;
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
          // Desktop: starts under the 60px header; 72px rail, 240px when hovered; fully hidden by the menu button.
          "lg:top-[60px] lg:z-[31] lg:w-[4.5rem] lg:data-[expanded=true]:z-[50] lg:data-[expanded=true]:w-60",
          "lg:data-[hidden=true]:invisible lg:data-[hidden=true]:-translate-x-full",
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
