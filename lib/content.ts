import { Marked } from "marked";
import sanitizeHtml from "sanitize-html";
import { parse } from "node-html-parser";

/**
 * Artikli sisu salvestatakse piiratud Markdownina. Renderdamisel:
 * 1) toores HTML neutraliseeritakse, 2) Markdown → HTML, 3) sanitize-html lubatud siltide
 * nimekirjaga, 4) pealkirjadele id-d ja sisukord, 5) [^n] viitemärgid → klikitavad viited.
 */
const marked = new Marked({ gfm: true, breaks: false });

export type TocItem = { id: string; text: string; level: number };

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

const SANITIZE: sanitizeHtml.IOptions = {
  allowedTags: ["h2", "h3", "h4", "p", "ul", "ol", "li", "strong", "em", "a", "blockquote", "code", "pre", "table", "thead", "tbody", "tr", "th", "td", "br", "hr", "sup"],
  allowedAttributes: { a: ["href", "rel", "target"] },
  allowedSchemes: ["http", "https"],
  allowProtocolRelative: false,
  transformTags: {
    h1: "h2",
    h5: "h4",
    h6: "h4",
    a: (tagName, attribs) => ({
      tagName,
      attribs: { ...attribs, rel: "nofollow ugc noopener", target: "_blank" },
    }),
  },
};

export function renderArticle(markdown: string, citationCount: number): { html: string; toc: TocItem[] } {
  const neutralized = markdown.replace(/</g, "&lt;");
  const withRefs = neutralized.replace(/\[\^(\d{1,3})\]/g, (_m, n) => `ESTICREF${n}ESTICREF`);
  const raw = marked.parse(withRefs, { async: false }) as string;
  const clean = sanitizeHtml(raw, SANITIZE);

  const root = parse(clean);
  const toc: TocItem[] = [];
  const used = new Set<string>();
  for (const h of root.querySelectorAll("h2, h3")) {
    let id = slugify(h.text) || "jaotis";
    let i = 2;
    while (used.has(id)) id = `${slugify(h.text)}-${i++}`;
    used.add(id);
    h.setAttribute("id", id);
    toc.push({ id, text: h.text, level: h.tagName === "H2" ? 2 : 3 });
  }
  const html = root.toString().replace(/ESTICREF(\d{1,3})ESTICREF/g, (_m, n) => {
    const num = Number(n);
    if (num < 1 || num > citationCount) return `[${num}]`;
    return `<sup class="ref"><a href="#viide-${num}" id="viitemark-${num}">[${num}]</a></sup>`;
  });
  return { html, toc };
}

/** Tekstiväljade jaoks: eemalda kõik sildid. */
export function plain(text: string): string {
  return sanitizeHtml(text, { allowedTags: [], allowedAttributes: {} });
}

// ---------------- Keelatud isikuandmete kontroll ----------------

/** Eesti isikukoodi kontrollsumma (11 numbrit). */
export function isValidIsikukood(code: string): boolean {
  if (!/^[1-6]\d{10}$/.test(code)) return false;
  const d = code.split("").map(Number);
  const w1 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 1];
  const w2 = [3, 4, 5, 6, 7, 8, 9, 1, 2, 3];
  let s = w1.reduce((a, w, i) => a + w * d[i], 0) % 11;
  if (s === 10) {
    s = w2.reduce((a, w, i) => a + w * d[i], 0) % 11;
    if (s === 10) s = 0;
  }
  return s === d[10];
}

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
// +372 eesliitega mobiilinumber blokeeritakse; ilma eesliiteta numbrikuju märgitakse (võib olla ka arv, nt "5123 4567").
const PHONE_RE = /\+372[\s-]?5\d(?:[\s-]?\d){5,6}\b/;
const MAYBE_PHONE_RE = /\b5\d{3}[\s-]\d{3,4}\b|\b5\d{6,7}\b/;
const SENSITIVE_TERMS = [
  // Süüteo- ja eriliiki isikuandmetele viitavad märksõnad. Neid sisaldavad ettepanekud
  // suunatakse käsitsi ülevaatusele ja ei avaldata automaatselt.
  "pedofiil", "süüdi mõistetud", "süüdimõistetu", "kriminaalasi", "karistusregister",
  "vägistaja", "seksuaalkurjategija", "diagnoos", "haiguslugu",
];

export type GuardResult = { blocked: string[]; flagged: string[] };

/**
 * blocked – sisu ei tohi salvestada (isikukood, e-posti aadress, mobiilinumber).
 * flagged – toimetaja peab enne avaldamist eraldi kinnitama, et sisu vastab reeglitele.
 */
export function guardContent(text: string): GuardResult {
  const blocked: string[] = [];
  const flagged: string[] = [];
  for (const m of text.matchAll(/\b\d{11}\b/g)) {
    if (isValidIsikukood(m[0])) {
      blocked.push("Tekst sisaldab isikukoodi. Isikukoode ESTICus ei avaldata.");
      break;
    }
  }
  if (EMAIL_RE.test(text)) blocked.push("Tekst sisaldab e-posti aadressi. Isiklikke e-posti aadresse ei avaldata.");
  if (PHONE_RE.test(text)) blocked.push("Tekst sisaldab mobiilinumbrit. Isiklikke telefoninumbreid ei avaldata.");
  if (!PHONE_RE.test(text) && MAYBE_PHONE_RE.test(text)) flagged.push("võimalik telefoninumber");
  const lower = text.toLowerCase();
  for (const t of SENSITIVE_TERMS) if (lower.includes(t)) flagged.push(t);
  return { blocked, flagged };
}
