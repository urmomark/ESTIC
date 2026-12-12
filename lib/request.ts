import { headers } from "next/headers";
import { createHash } from "node:crypto";
import { rateLimit } from "./ratelimit";

/** Kliendi IP räsina – kasutatakse ainult mälus päringute piiramiseks. */
export async function clientKey(): Promise<string> {
  const h = await headers();
  // Usalda X-Forwarded-For ainult siis, kui rakendus on oma pöördproksi taga (TRUST_PROXY=true).
  const ip =
    (process.env.TRUST_PROXY === "true" ? h.get("x-forwarded-for")?.split(",")[0]?.trim() : null) ??
    h.get("x-real-ip") ??
    "local";
  return createHash("sha256").update(ip).digest("hex").slice(0, 16);
}

export async function limitOrThrow(scope: string, limit: number, windowMs: number) {
  const key = await clientKey();
  if (!rateLimit(`${scope}:${key}`, limit, windowMs)) {
    throw new RateLimitError();
  }
}

export class RateLimitError extends Error {
  constructor() {
    super("Liiga palju päringuid. Proovi mõne aja pärast uuesti.");
  }
}
