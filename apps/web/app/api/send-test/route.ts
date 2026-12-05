import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  // Staging and preview: the whole site is closed.
  // If this is hit on the live site, siteConfig.indexable is false in production.
  // Fix it in lib/site.ts and the production environment variables, not here.
  if (!siteConfig.indexable) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/design-system",
        "/random",
        "/search",
        "/favorites",
        "/pwa-icon",
        "/embed/",
        "/offline.html",
        "/game/demo-",
        "/*?*sort=",
        "/*?*device=",
        "/*?*tag=",
        "/*?*category=",
      ],
    },
    sitemap: siteConfig.url + "/sitemap.xml",
  };
}
