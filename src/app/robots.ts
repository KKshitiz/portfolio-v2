import type { MetadataRoute } from "next";
import { absoluteUrl, SITE } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // The CMS admin and API routes have nothing worth indexing. /og stays
      // crawlable: link-preview bots (Twitterbot, etc.) honour robots.txt.
      disallow: ["/keystatic", "/api/"],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
    host: SITE.url,
  };
}
