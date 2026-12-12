import { NextResponse } from "next/server";
import { randomArticleSlug } from "@/lib/articles";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const slug = await randomArticleSlug();
  return NextResponse.redirect(new URL(slug ? `/artikkel/${slug}` : "/entsuklopeedia", req.url), 302);
}
