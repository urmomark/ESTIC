import type { MetadataRoute } from "next";
import { q } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = process.env.SITE_URL ?? "http://localhost:3000";
  const arts = await q<{ slug: string; published_at: Date | null }>(
    `SELECT slug, published_at FROM articles WHERE status='avaldatud' AND index_status='indexed' ORDER BY slug LIMIT 50000`);
  return [
    { url: `${site}/`, changeFrequency: "hourly" },
    { url: `${site}/entsuklopeedia`, changeFrequency: "daily" },
    ...arts.map((a) => ({ url: `${site}/artikkel/${a.slug}`, lastModified: a.published_at ?? undefined })),
  ];
}
