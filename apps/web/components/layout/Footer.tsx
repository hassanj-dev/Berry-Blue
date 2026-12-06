import Link from "next/link";
import { FaDiscord, FaInstagram, FaLinkedinIn, FaTiktok, FaYoutube } from "react-icons/fa6";
import { CookieSettingsButton } from "@/components/layout/CookieConsent";
import { t } from "@/i18n";
import { Logo } from "@/components/layout/Logo";
import { siteConfig } from "@/lib/site";
import { socialLinks } from "@/lib/social";

// The shop lives on its own subdomain (Fourthwall), so it is an external link.
// Tip: you can move this into siteConfig (e.g. siteConfig.shopUrl) to reuse it elsewhere.
const SHOP_URL = "https://shop.berryblue.online";

// True for absolute URLs (https://...), which should use a plain <a> instead of next/link.
const isExternal = (href: string) => /^https?:\/\//.test(href);

// An empty href means the page does not exist yet: the name is shown without a link.
const columns = [
  {
    title: "footer.company",
    items: [
      { label: "footer.aboutUs", href: "/about" },
      { label: "footer.contactUs", href: "/contact" },
    ],
  },
  {
    title: "footer.legal",
    items: [
      { label: "footer.privacyPolicy", href: "/privacy-policy" },
      { label: "footer.termsOfService", href: "/terms-of-service" },
      { label: "footer.cookiePolicy", href: "/cookie-policy" },
    ],
  },
  {
    title: "footer.playTitle",
    items: [
      { label: "footer.allGames", href: "/games" },
      { label: "footer.trendingGames", href: "/games?sort=trending" },
      { label: "footer.newGames", href: "/games?sort=new" },
      { label: "footer.myFavorites", href: "/favorites" },
    ],
  },
  {
    title: "footer.resources",
    items: [
      { label: "footer.faqs", href: "/faqs" },
      { label: "footer.gameGuides", href: "/guides" },
      { label: "footer.blog", href: "/blog" },
      { label: "footer.shop", href: SHOP_URL as string },
    ],
  },
] as const;

// Profile addresses are in lib/social.ts. A network with no address there is not shown.
const social = [
  { name: "LinkedIn", Glyph: FaLinkedinIn, url: socialLinks.linkedin },
  { name: "Instagram", Glyph: FaInstagram, url: socialLinks.instagram },
  { name: "TikTok", Glyph: FaTiktok, url: socialLinks.tiktok },
  { name: "Discord", Glyph: FaDiscord, url: socialLinks.discord },
  { name: "YouTube", Glyph: FaYoutube, url: socialLinks.youtube },
].filter((item) => item.url !== "");

const iconClass =
  "flex size-10 items-center justify-center rounded-lg bg-foreground/10 transition hover:-translate-y-0.5 hover:bg-primary hover:text-white";

const linkClass =
  "text-[#858B9A] transition-colors hover:text-white [html[data-theme=light]_&]:text-muted [html[data-theme=light]_&]:hover:text-foreground";

export function Footer() {
  return (
    <footer className="mt-4 overflow-hidden border-t border-border [container-type:inline-size]">
      <div className="mx-auto grid max-w-[1400px] grid-cols-2 gap-x-6 gap-y-10 px-4 pt-14 text-sm md:grid-cols-4 md:px-8 xl:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
        <div className="col-span-2 md:col-span-4 xl:col-span-1">
          <Logo className="text-xl" />
          <p className="mt-3 max-w-xs text-muted">{t("footer.tagline")}</p>
          <ul aria-label={t("footer.social")} className="mt-5 flex flex-wrap gap-2">
            {social.map(({ name, Glyph, url }) => (
              <li key={name}>
                {url ? (
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={name}
                    title={name}
                    className={iconClass}
                  >
                    <Glyph size={18} aria-hidden="true" />
                  </a>
                ) : (
                  <span
                    role="img"
                    aria-label={name + ", " + t("footer.comingSoon")}
                    title={name + ", " + t("footer.comingSoon")}
                    className={iconClass + " text-muted"}
                  >
                    <Glyph size={18} aria-hidden="true" />
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>

        {columns.map((column) => (
          <nav key={column.title} aria-label={t(column.title)}>
            <p className="mb-4 font-semibold">{t(column.title)}</p>
            <ul className="flex flex-col gap-3">
              {column.items.map((item) => (
                <li key={item.label}>
                  {item.href ? (
                    isExternal(item.href) ? (
                      <a href={item.href} target="_blank" rel="noopener" className={linkClass}>
                        {t(item.label)}
                      </a>
                    ) : (
                      <Link href={item.href} className={linkClass}>
                        {t(item.label)}
                      </Link>
                    )
                  ) : (
                    <span className={"cursor-default " + linkClass} title={t("footer.comingSoon")}>
                      {t(item.label)}
                    </span>
                  )}
                </li>
              ))}
              {column.title === "footer.legal" && (
                <li>
                  <CookieSettingsButton className={"cursor-pointer " + linkClass} />
                </li>
              )}
            </ul>
          </nav>
        ))}
      </div>

      <div className="mx-auto mt-12 max-w-[1400px] px-4 pb-7 text-center text-xs text-muted md:px-8">
        <p>{t("footer.copyright", { name: siteConfig.name })}</p>
      </div>
    </footer>
  );
}
