import { redirect } from "next/navigation";
import { z } from "zod";
import { RateLimitError } from "./request";

export function str(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}

/** Suuna tagasi veateatega (töötab ka ilma JavaScriptita). */
export function fail(path: string, message: string): never {
  const sep = path.includes("?") ? "&" : "?";
  redirect(`${path}${sep}viga=${encodeURIComponent(message)}`);
}
export function ok(path: string, message: string): never {
  const sep = path.includes("?") ? "&" : "?";
  redirect(`${path}${sep}teade=${encodeURIComponent(message)}`);
}

export function zodMessage(e: z.ZodError) {
  return e.issues.map((i) => i.message).join(" ");
}

export function errorMessage(e: unknown): string {
  if (e instanceof RateLimitError) return e.message;
  if (e instanceof z.ZodError) return zodMessage(e);
  if (e instanceof UserError) return e.message;
  throw e; // ootamatud vead – ära näita sisemisi detaile kasutajale
}

export class UserError extends Error {}

export function isRedirect(e: unknown) {
  return typeof e === "object" && e !== null && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_REDIRECT");
}
