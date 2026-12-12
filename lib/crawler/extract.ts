import { parse } from "node-html-parser";

export type Extracted = {
  title: string | null;
  description: string | null;
  text: string;
  lang: string | null;
  links: string[];
  noindex: boolean;
  nofollow: boolean;
  canonical: string | null;
  hasPasswordField: boolean;
};

const DROP = "script, style, noscript, template, svg, iframe, nav, footer, header, form, aside";

export function extractPage(html: string, baseUrl: string): Extracted {
  const root = parse(html, { comment: false });
  const robotsMeta = root
    .querySelectorAll('meta[name="robots"], meta[name="esticbot"]')
    .map((m) => (m.getAttribute("content") ?? "").toLowerCase())
    .join(",");
  const hasPasswordField = root.querySelector('input[type="password"]') !== null;
  const title = root.querySelector("title")?.text.trim().slice(0, 300) || null;
  const description = root.querySelector('meta[name="description"]')?.getAttribute("content")?.trim().slice(0, 500) || null;
  const lang = root.querySelector("html")?.getAttribute("lang")?.toLowerCase().slice(0, 10) || null;
  const canonicalHref = root.querySelector('link[rel="canonical"]')?.getAttribute("href");

  const links = new Set<string>();
  for (const a of root.querySelectorAll("a[href]")) {
    const rel = (a.getAttribute("rel") ?? "").toLowerCase();
    if (rel.includes("nofollow")) continue;
    const n = normalizeUrl(a.getAttribute("href")!, baseUrl);
    if (n) links.add(n);
  }
  for (const el of root.querySelectorAll(DROP)) el.remove();
  const body = root.querySelector("main") ?? root.querySelector("article") ?? root.querySelector("body") ?? root;
  const text = body.structuredText.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, 500_000);

  return {
    title, description, text, lang,
    links: [...links].slice(0, 500),
    noindex: /\b(noindex|none)\b/.test(robotsMeta),
    nofollow: /\b(nofollow|none)\b/.test(robotsMeta),
    canonical: canonicalHref ? normalizeUrl(canonicalHref, baseUrl) : null,
    hasPasswordField,
  };
}

const TRACKING = /^(utm_|fbclid$|gclid$|mc_|_hs)/;

/** Normaliseeri URL: ainult http(s), ilma fragmendi ja jälgimisparameetriteta. */
export function normalizeUrl(href: string, base: string): string | null {
  try {
    const u = new URL(href, base);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (u.username || u.password) return null;
    u.hash = "";
    u.hostname = u.hostname.toLowerCase();
    for (const k of [...u.searchParams.keys()]) if (TRACKING.test(k)) u.searchParams.delete(k);
    if (/\.(jpg|jpeg|png|gif|webp|svg|pdf|zip|rar|7z|mp3|mp4|avi|mov|docx?|xlsx?|pptx?|exe|dmg|iso|css|js|json|xml|ico|woff2?)$/i.test(u.pathname)) return null;
    return u.toString();
  } catch {
    return null;
  }
}

/** Sisselogimise või isikliku konto lehed jäetakse vahele. */
export function looksLikeLoginUrl(url: string): boolean {
  const p = new URL(url).pathname.toLowerCase();
  return /\/(login|logi-?sisse|sisene|signin|sign-in|auth|oauth|account|konto|minu-?konto|my-?account|cart|ostukorv|checkout|wp-admin|admin)(\/|$|\.)/.test(p);
}
