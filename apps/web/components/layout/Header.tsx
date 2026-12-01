import { Shuffle } from "lucide-react";
import Link from "next/link";
import { HeaderSearch } from "@/components/layout/HeaderSearch";
import { LowInternetToggle } from "@/components/layout/LowInternetToggle";
import { Logo } from "@/components/layout/Logo";
import { MenuButton } from "@/components/layout/MenuButton";
import { SearchBox } from "@/components/layout/SearchBox";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { Tip } from "@/components/layout/Tip";
import { t } from "@/i18n";

// Phone: menu button, logo, a search icon and the toggles on the first row; the search box opens under them.
// Tablet: search box on a second row. Desktop (60px high): menu button and logo on the left; search and toggles on the right.
export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="relative flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-2 md:gap-y-3 md:px-6 md:py-3 lg:h-[60px] lg:flex-nowrap lg:py-0">
        <Tip label={t("nav.menu")} align="start" className="order-1">
          <MenuButton label={t("nav.menu")} />
        </Tip>
        <Logo className="order-1 text-lg lg:text-xl" />

        <HeaderSearch label={t("search.label")}>
          <SearchBox />
        </HeaderSearch>

        <div className="order-2 flex items-center gap-1 md:ml-auto lg:order-3 lg:ml-auto">
          <Tip label="Low internet mode">
            <LowInternetToggle />
          </Tip>
          {/* prefetch off: /random answers with a different game each time. */}
          <Tip label="Random game">
            <Link
              href="/random"
              prefetch={false}
              rel="nofollow"
              aria-label="Play a random game"
              className="flex size-9 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-foreground/10 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none"
            >
              <Shuffle size={18} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </Tip>
          <Tip label="Switch theme" align="end">
            <ThemeToggle />
          </Tip>
        </div>
      </div>
    </header>
  );
}
