import { Shuffle } from "lucide-react";
import Link from "next/link";
import { LowInternetToggle } from "@/components/layout/LowInternetToggle";
import { Logo } from "@/components/layout/Logo";
import { MenuButton } from "@/components/layout/MenuButton";
import { SearchBox } from "@/components/layout/SearchBox";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { t } from "@/i18n";

// Phone: menu button, logo and toggles on the first row, search under them.
// Desktop (64px high): menu button and logo on the left; search and toggles on the right. The rail starts under it.
export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2 px-4 py-2 md:gap-y-3 md:px-6 md:py-3 lg:h-16 lg:flex-nowrap lg:gap-x-3 lg:py-0">
        <MenuButton label={t("nav.menu")} />
        <Logo className="order-1" />

        <div className="order-2 ml-auto flex items-center lg:order-3 lg:ml-0">
          <LowInternetToggle />
          {/* prefetch off: /random answers with a different game each time. */}
          <Link
            href="/random"
            prefetch={false}
            rel="nofollow"
            aria-label="Play a random game"
            title="Random game"
            className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:text-foreground"
          >
            <Shuffle size={20} strokeWidth={1.5} aria-hidden="true" />
          </Link>
          <ThemeToggle />
        </div>

        <div className="order-3 w-full lg:order-2 lg:ml-auto lg:w-80 xl:w-96">
          <SearchBox />
        </div>
      </div>
    </header>
  );
}
