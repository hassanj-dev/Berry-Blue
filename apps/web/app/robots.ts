import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  // Staging and preview: the whole site is closed.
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
        "/room/",
        "/offline.html",
        "/*?*sort=",
        "/*?*device=",
        "/*?*tag=",
        "/*?*category=",
      ],
    },
    sitemap: siteConfig.url + "/sitemap.xml",
  };
}
