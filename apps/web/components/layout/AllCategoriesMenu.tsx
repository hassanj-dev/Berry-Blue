"use client";

import {
  ArrowRight,
  Bike,
  Bot,
  Box,
  Brain,
  Car,
  Castle,
  Cat,
  ChefHat,
  CircleHelp,
  Coffee,
  Compass,
  Crosshair,
  Crown,
  Dices,
  Dog,
  Fish,
  Flame,
  Gamepad2,
  Ghost,
  Gift,
  Globe,
  MousePointerClick,
  Music,
  PawPrint,
  Pencil,
  Puzzle,
  Rocket,
  Search,
  Shapes,
  Shirt,
  Skull,
  Sparkles,
  Spade,
  Swords,
  Target,
  Trophy,
  Truck,
  Type,
  Users,
  Utensils,
  Volleyball,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { NavLink } from "@/components/layout/NavLink";
import { cn } from "@/lib/cn";

export type CategoryMenuItem = {
  slug: string;
  name: string;
  href: string;
  count?: number | undefined;
};

type Props = {
  items: CategoryMenuItem[];
  icon: ReactNode;
  itemClass: string;
  labelClass: string;
  label?: string;
  popularSlugs?: string[];
  browseHref?: string;
  // Search is hidden by default. Pass showSearch to bring it back.
  showSearch?: boolean;
};

const DESKTOP = "(min-width: 1024px)";
const DEFAULT_POPULAR = ["action", "racing", "puzzle", "shooting", "sports"];

// Hover timing. A short wait before opening stops the panel from flashing when the mouse only
// passes over the button. A longer wait before closing lets the mouse cross small gaps.
const OPEN_DELAY = 100;
const CLOSE_DELAY = 400;
// How many extra categories the small desktop panel shows. The phone sheet shows all of them.
const FLYOUT_MORE = 10;

const ICONS: Record<string, LucideIcon> = {
  action: Flame,
  adventure: Compass,
  arcade: Gamepad2,
  strategy: Castle,
  simulation: Wrench,
  multiplayer: Users,
  io: Globe,
  brain: Brain,
  puzzle: Puzzle,
  racing: Car,
  shooting: Crosshair,
  shooter: Crosshair,
  sports: Trophy,
  fighting: Swords,
  casual: Coffee,
  clicker: MousePointerClick,
  skill: Target,
  ball: Volleyball,
  beauty: Sparkles,
  "3d": Box,
  "2-player": Users,
  animal: PawPrint,
  cat: Cat,
  dog: Dog,
  bike: Bike,
  car: Car,
  truck: Truck,
  cooking: ChefHat,
  food: Utensils,
  "dress-up": Shirt,
  fashion: Shirt,
  girls: Sparkles,
  music: Music,
  word: Type,
  quiz: CircleHelp,
  horror: Ghost,
  zombie: Skull,
  space: Rocket,
  robot: Bot,
  fishing: Fish,
  chess: Crown,
  card: Spade,
  board: Dices,
  christmas: Gift,
  halloween: Ghost,
  drawing: Pencil,
  football: Volleyball,
  basketball: Volleyball,
  "first-person-shooter": Crosshair,
};

// "racing-games", "Racing Games" and "racing" all become "racing".
const toKey = (value: string | undefined) =>
  (value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-?games?$/, "");

// The slug, or the last part of the link when an item comes without a slug.
const slugOf = (item: CategoryMenuItem) =>
  toKey(item.slug || item.href?.split(/[?#]/)[0]?.split("/").filter(Boolean).pop() || item.name);

const lookup = (key: string) => ICONS[key] ?? ICONS[key.replace(/s$/, "")];

function iconFor(item: CategoryMenuItem): LucideIcon {
  const keys = [slugOf(item), toKey(item.name)];
  // Whole slug or name first, then single words ("monster-truck" finds "truck").
  for (const key of [...keys, ...keys.flatMap((k) => k.split("-").reverse())]) {
    const found = lookup(key);
    if (found) return found;
  }
  return Shapes;
}

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const shortName = (name = "") => name.replace(/\s+games?$/i, "").trim() || name;

type View = { kind: "sheet" } | { kind: "flyout"; left: number; top: number; maxHeight: number };

export function AllCategoriesMenu({
  items,
  icon,
  itemClass,
  labelClass,
  label = "All Categories",
  popularSlugs = DEFAULT_POPULAR,
  browseHref = "/categories",
  showSearch = false,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();

  const itemRef = useRef<HTMLLIElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const openTimer = useRef<number | undefined>(undefined);
  // Set when the keyboard or typing is in use, so moving the mouse away does not close the panel.
  const pinned = useRef(false);

  const [view, setView] = useState<View | null>(null);
  const [query, setQuery] = useState("");

  const isOpen = view !== null;
  const isSheet = view?.kind === "sheet";

  const close = useCallback(() => {
    window.clearTimeout(timer.current);
    window.clearTimeout(openTimer.current);
    pinned.current = false;
    setView(null);
    setQuery("");
  }, []);

  const cancelClose = useCallback(() => window.clearTimeout(timer.current), []);

  const closeSoon = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (!pinned.current) close();
    }, CLOSE_DELAY);
  }, [close]);

  const openFlyout = useCallback(() => {
    window.clearTimeout(timer.current);
    const element = itemRef.current;
    if (!element || !window.matchMedia(DESKTOP).matches) return;

    const rect = element.getBoundingClientRect();
    const top = Math.max(8, Math.min(rect.top - 8, window.innerHeight - 380));
    setView((current) =>
      current?.kind === "flyout"
        ? current
        : {
            kind: "flyout",
            left: rect.right,
            top,
            maxHeight: Math.min(480, window.innerHeight - top - 16),
          },
    );
  }, []);

  const openSoon = useCallback(() => {
    window.clearTimeout(timer.current);
    window.clearTimeout(openTimer.current);
    openTimer.current = window.setTimeout(openFlyout, OPEN_DELAY);
  }, [openFlyout]);

  const leaveItem = useCallback(() => {
    window.clearTimeout(openTimer.current);
    closeSoon();
  }, [closeSoon]);

  // Close the menu when the page changes. State is adjusted while rendering (not in an effect),
  // which is the pattern React recommends for "reset state when a value changes".
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setView(null);
    setQuery("");
  }

  // Refs cannot be touched during render, so they are reset here. No setState in this effect.
  useEffect(() => {
    window.clearTimeout(timer.current);
    window.clearTimeout(openTimer.current);
    pinned.current = false;
  }, [pathname]);

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      window.clearTimeout(openTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (isSheet) panelRef.current?.focus({ preventScroll: true });
  }, [isSheet]);

  useEffect(() => {
    if (!isSheet) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, [isSheet]);

  useEffect(() => {
    if (!isOpen) return;

    const outside = (target: Node) =>
      !panelRef.current?.contains(target) && !itemRef.current?.contains(target);

    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      close();
      itemRef.current?.querySelector("a")?.focus();
    }
    function onAway(event: Event) {
      if (outside(event.target as Node)) close();
    }
    function onScroll(event: Event) {
      if (isSheet || panelRef.current?.contains(event.target as Node)) return;
      close();
    }

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onAway);
    document.addEventListener("focusin", onAway);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onAway);
      document.removeEventListener("focusin", onAway);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [isOpen, isSheet, close]);

  const popular = popularSlugs.flatMap((slug) => {
    const found = items.find((item) => slugOf(item) === toKey(slug));
    return found ? [found] : [];
  });

  // The small desktop panel: the biggest categories that are not already shown as chips.
  const popularHrefs = new Set(popular.map((item) => item.href));
  const more = items
    .filter((item) => !popularHrefs.has(item.href))
    .sort((a, b) => (b.count ?? 0) - (a.count ?? 0))
    .slice(0, FLYOUT_MORE);

  const needle = showSearch ? query.trim().toLowerCase() : "";
  const filtered = needle
    ? items.filter((item) => shortName(item.name).toLowerCase().includes(needle))
    : items;
  const shown = needle || isSheet ? filtered : more;

  const links = () =>
    Array.from(panelRef.current?.querySelectorAll<HTMLAnchorElement>("a[data-cat]") ?? []);

  // Arrow keys move between categories.
  function onPanelKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const all = links();
    const index = all.indexOf(document.activeElement as HTMLAnchorElement);
    if (index < 0) return;
    const columns = listRef.current
      ? getComputedStyle(listRef.current).gridTemplateColumns.split(" ").length
      : 1;
    const steps: Record<string, number> = {
      ArrowRight: 1,
      ArrowLeft: -1,
      ArrowDown: columns,
      ArrowUp: -columns,
    };
    const step = steps[event.key];
    if (step === undefined) return;
    event.preventDefault();
    all[Math.max(0, Math.min(all.length - 1, index + step))]?.focus();
  }

  // React sends events from a portal up to this <li> too. Only handle the sidebar item itself,
  // otherwise taps inside the phone sheet get blocked.
  function onItemClickCapture(event: ReactMouseEvent<HTMLLIElement>) {
    if (!itemRef.current?.contains(event.target as Node)) return;
    if (window.matchMedia(DESKTOP).matches) return;
    event.preventDefault();
    event.stopPropagation();
    setView({ kind: "sheet" });
  }

  function onItemKeyDown(event: ReactKeyboardEvent<HTMLLIElement>) {
    if (!itemRef.current?.contains(event.target as Node)) return;
    if (event.key !== "ArrowRight" || !window.matchMedia(DESKTOP).matches) return;
    event.preventDefault();
    pinned.current = true;
    openFlyout();
    // Wait for the panel to be on screen, then focus the first category.
    window.requestAnimationFrame(() => links()[0]?.focus());
  }

  const panel = (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="All categories"
      aria-modal={isSheet ? true : undefined}
      tabIndex={-1}
      onKeyDown={onPanelKeyDown}
      style={view?.kind === "flyout" ? { maxHeight: view.maxHeight } : undefined}
      className={cn(
        "flex flex-col bg-surface outline-none",
        isSheet
          ? "h-full w-full pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]"
          : "w-[min(26rem,calc(100vw-9rem))] overflow-hidden rounded-2xl border border-border shadow-xl shadow-black/20",
      )}
    >
      <div className="flex shrink-0 items-center justify-between gap-3 px-4 pb-2 pt-4">
        <div>
          <p className="text-base font-semibold tracking-tight">All categories</p>
          <p className="text-xs text-muted">{items.length} categories</p>
        </div>
        {isSheet ? (
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="flex size-10 items-center justify-center rounded-full bg-foreground/5 text-muted hover:bg-foreground/10 hover:text-foreground"
          >
            <X size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {showSearch ? (
        <div className="relative shrink-0 px-4 pb-3">
          <Search
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute left-8 top-3 text-muted"
          />
          <input
            type="search"
            aria-label="Search categories"
            placeholder="Search categories"
            autoComplete="off"
            value={query}
            onChange={(event) => {
              pinned.current = true;
              setQuery(event.target.value);
            }}
            onKeyDown={(event) => {
              const first = filtered[0];
              if (event.key === "Enter" && needle && first) {
                close();
                router.push(first.href);
              } else if (event.key === "ArrowDown") {
                event.preventDefault();
                links()[0]?.focus();
              }
            }}
            className="h-10 w-full rounded-xl border border-border bg-background pl-11 pr-3 text-sm placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-3">
        {!needle && popular.length > 0 ? (
          <section aria-label="Popular categories" className="pb-3">
            <p className="mb-2 text-xs font-medium text-muted">Popular</p>
            <ul className="flex flex-wrap gap-1.5">
              {popular.map((item) => {
                const Icon = iconFor(item);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      prefetch={false}
                      onClick={close}
                      className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium transition hover:border-brand hover:text-brand"
                    >
                      <Icon size={14} aria-hidden="true" className="text-muted" />
                      {shortName(item.name)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        {!needle ? (
          <p className="mb-1 text-xs font-medium text-muted">{isSheet ? "Browse" : "More"}</p>
        ) : null}

        {shown.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">No category found.</p>
        ) : (
          <ul ref={listRef} className="grid grid-cols-2 gap-x-1 md:grid-cols-3 lg:grid-cols-2">
            {shown.map((item) => {
              const Icon = iconFor(item);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    prefetch={false}
                    data-cat
                    title={item.name}
                    onClick={close}
                    className="group flex min-h-10 items-center gap-2.5 rounded-lg px-2 py-1.5 transition hover:bg-foreground/5 focus-visible:outline-2 focus-visible:outline-brand"
                  >
                    <Icon
                      size={18}
                      strokeWidth={1.75}
                      aria-hidden="true"
                      className="shrink-0 text-muted transition-colors group-hover:text-brand"
                    />
                    <span className="min-w-0">
                      <span className="block break-words text-sm leading-snug">
                        {shortName(item.name)}
                      </span>
                      {isSheet && item.count !== undefined ? (
                        <span className="block text-xs text-muted">
                          {compact.format(item.count)} games
                        </span>
                      ) : null}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="shrink-0 border-t border-border p-2">
        <Link
          href={browseHref}
          onClick={close}
          className="flex h-9 items-center justify-center gap-1.5 rounded-lg text-sm font-medium text-brand transition hover:bg-brand/10 focus-visible:outline-2 focus-visible:outline-brand"
        >
          Browse all {items.length} categories
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );

  return (
    <li
      ref={itemRef}
      onMouseEnter={openSoon}
      onMouseLeave={leaveItem}
      onClickCapture={onItemClickCapture}
      onKeyDown={onItemKeyDown}
    >
      <NavLink href={browseHref} className={itemClass} title={label}>
        {icon}
        <span className={labelClass}>{label}</span>
      </NavLink>

      {view
        ? createPortal(
            view.kind === "sheet" ? (
              <div className="fixed inset-0 z-[80] bg-surface">{panel}</div>
            ) : (
              <div
                onMouseEnter={cancelClose}
                onMouseLeave={closeSoon}
                style={{ left: view.left, top: view.top }}
                className="fixed z-[70] pl-2"
              >
                {panel}
              </div>
            ),
            document.body,
          )
        : null}
    </li>
  );
}
