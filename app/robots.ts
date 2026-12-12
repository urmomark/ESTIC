import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const site = process.env.SITE_URL ?? "http://localhost:3000";
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/otsing", "/haldus", "/minu", "/logi-sisse", "/registreeru", "/teata", "/artikkel/*/muuda", "/artikkel/*/vordle", "/artikkel/*/versioon/", "/uus-artikkel"] }],
    sitemap: `${site}/sitemap.xml`,
  };
}
