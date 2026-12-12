import { createReadStream } from "node:fs";

/**
 * Loeb suurt JSON-massiivi (nt Äriregistri mitme GB suurune fail) element-haaval ilma kogu faili mällu laadimata.
 * Eeldab kuju: [ {...}, {...}, ... ]
 */
export async function* streamJsonArray(path: string): AsyncGenerator<unknown> {
  let depth = 0, inStr = false, esc = false, buf = "", started = false;
  for await (const chunk of createReadStream(path, { encoding: "utf8", highWaterMark: 1 << 20 })) {
    for (let i = 0; i < chunk.length; i++) {
      const c = chunk[i];
      if (!started) { if (c === "[") started = true; continue; }
      if (depth === 0) {
        if (c === "{" ) { depth = 1; buf = "{"; }
        continue;
      }
      buf += c;
      if (inStr) {
        if (esc) esc = false;
        else if (c === "\\") esc = true;
        else if (c === '"') inStr = false;
        continue;
      }
      if (c === '"') inStr = true;
      else if (c === "{" || c === "[") depth++;
      else if (c === "}" || c === "]") {
        depth--;
        if (depth === 0) { yield JSON.parse(buf); buf = ""; }
      }
    }
  }
}

/** Võtab objektist esimese olemasoleva välja (andmeformaadi väikesed erinevused). */
export function pick(o: unknown, ...keys: string[]): unknown {
  if (!o || typeof o !== "object") return undefined;
  const rec = o as Record<string, unknown>;
  for (const k of keys) if (rec[k] !== undefined && rec[k] !== null && rec[k] !== "") return rec[k];
  return undefined;
}
export function arr(v: unknown): unknown[] {
  return Array.isArray(v) ? v : v && typeof v === "object" ? [v] : [];
}
export function num(v: unknown): number | null {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(String(v).replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}
export function date(v: unknown): string | null {
  if (!v) return null;
  const s = String(v);
  const m = s.match(/^(\d{2})\.(\d{2})\.(\d{4})/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null;
}
