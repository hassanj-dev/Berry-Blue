import type { Metadata } from "next";
import { StaticPage } from "@/components/layout/StaticPage";
import { siteConfig } from "@/lib/site";
import { cookies } from "@/lib/static-pages";

export const metadata: Metadata = {
  title: cookies.title,
  description: `How ${siteConfig.name} uses cookies and local storage, and how to control them.`,
  alternates: { canonical: "/cookie-policy" },
};

export default function CookiePolicyPage() {
  return (
    <StaticPage
      page={cookies}
      meta={[
        { label: "Effective date", value: cookies.effective },
        { label: "Last updated", value: cookies.updated ?? cookies.effective },
        { label: "Sections", value: String(cookies.sections.length) },
        {
          label: "Contact",
          value: siteConfig.privacyEmail,
          href: `mailto:${siteConfig.privacyEmail}`,
        },
      ]}
    />
  );
}
