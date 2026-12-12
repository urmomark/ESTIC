"use server";
import { one } from "@/lib/db";
import { errorMessage, fail, ok, str } from "@/lib/forms";
import { limitOrThrow } from "@/lib/request";
import { reportInput } from "@/lib/validation";

export async function reportAction(fd: FormData) {
  const slug = str(fd, "artikkel");
  try {
    await limitOrThrow("report", 10, 60 * 60_000);
    if (str(fd, "website")) return ok("/teata", "Aitäh!"); // mesipott robotitele
    const d = reportInput.parse({
      reason: str(fd, "reason"), details: str(fd, "details"), contact: str(fd, "contact"),
      pageUrl: str(fd, "url"), targetType: str(fd, "tuup") || "muu",
    });
    const art = slug ? await one<{ id: string }>(`SELECT id::text FROM articles WHERE slug=$1`, [slug]) : null;
    await one(
      `INSERT INTO reports (article_id, page_url, reason, details, contact_email, target_type) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [art?.id ?? null, d.pageUrl || (slug ? `/artikkel/${slug}` : null), d.reason, d.details, d.contact || null, d.targetType]);
  } catch (e) {
    fail(`/teata?artikkel=${encodeURIComponent(slug)}`, errorMessage(e));
  }
  ok("/teata", "Aitäh! Teavitus jõudis haldajateni. Sinu kontaktandmeid ei avaldata.");
}
