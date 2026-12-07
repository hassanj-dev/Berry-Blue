import type { IconName } from "@/components/layout/icons";
import type { MessageKey } from "@/i18n";

export type NavItem = { href: string; labelKey: MessageKey; icon: IconName };

// Phone bottom bar. Order matters.
export const mainNav: NavItem[] = [
  { href: "/", labelKey: "nav.home", icon: "home" },
  { href: "/games", labelKey: "nav.games", icon: "grid" },
  { href: "/search", labelKey: "nav.search", icon: "search" },
  { href: "/room", labelKey: "nav.multiplayer", icon: "users" },
  { href: "/favorites", labelKey: "nav.favorites", icon: "heart" },
];

// Desktop sidebar. Search lives in the top bar there.
export const sidebarNav: NavItem[] = mainNav.filter((item) => item.href !== "/search");

// Small text links at the bottom of the open sidebar.
// (The legal pages live at /privacy-policy and /terms-of-service, not /privacy and /terms.)
export const footerNav: { href: string; labelKey: MessageKey }[] = [
  { href: "/about", labelKey: "footer.about" },
  { href: "/contact", labelKey: "footer.contact" },
  { href: "/privacy-policy", labelKey: "footer.privacy" },
  { href: "/terms-of-service", labelKey: "footer.terms" },
];
