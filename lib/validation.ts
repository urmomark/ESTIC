import { z } from "zod";
import { slugify } from "./content";

export type CitationInput = { text: string; url: string | null; accessed_on: string | null };

/**
 * Viited sisestatakse ühe reana viite kohta:  Viite tekst | https://aadress | 2026-12-01
 * URL ja kuupäev on valikulised.
 */
export function parseCitations(raw: string): CitationInput[] {
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length > 200) throw new z.ZodError([{ code: "custom", message: "Liiga palju viiteid (max 200).", path: ["viited"], input: raw }]);
  return lines.map((line, i) => {
    const [text = "", url = "", date = ""] = line.split("|").map((s) => s.trim());
    const errs: string[] = [];
    if (text.length < 3 || text.length > 500) errs.push(`Viide ${i + 1}: tekst peab olema 3–500 märki.`);
    let cleanUrl: string | null = null;
    if (url) {
      try {
        const u = new URL(url);
        if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error();
        if (u.username || u.password) throw new Error();
        cleanUrl = u.toString();
      } catch {
        errs.push(`Viide ${i + 1}: URL ei ole korrektne http(s) aadress.`);
      }
    }
    let accessed: string | null = null;
    if (date) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date))) errs.push(`Viide ${i + 1}: kuupäev peab olema kujul AAAA-KK-PP.`);
      else accessed = date;
    }
    if (errs.length) throw new z.ZodError(errs.map((message) => ({ code: "custom" as const, message, path: ["viited"], input: line })));
    return { text, url: cleanUrl, accessed_on: accessed };
  });
}

export function citationsToText(c: CitationInput[]): string {
  return c.map((x) => [x.text, x.url ?? "", x.accessed_on ?? ""].join(" | ").replace(/(\s\|\s)+$/, "")).join("\n");
}

export const articleInput = z.object({
  title: z.string().trim().min(2, "Pealkiri on liiga lühike.").max(150, "Pealkiri on liiga pikk."),
  intro: z.string().trim().min(20, "Sissejuhatus peab olema vähemalt 20 märki.").max(1500, "Sissejuhatus on liiga pikk."),
  content: z.string().max(150_000, "Sisu on liiga pikk."),
  summary: z.string().trim().min(5, "Lisa muudatuse kokkuvõte (vähemalt 5 märki).").max(300, "Kokkuvõte on liiga pikk."),
  reason: z.string().trim().max(2000, "Põhjendus on liiga pikk."),
  categoryIds: z.array(z.coerce.number().int().positive()).max(10, "Vali kuni 10 kategooriat."),
});

export const registerInput = z.object({
  email: z.string().trim().toLowerCase().email("E-posti aadress ei ole korrektne.").max(200),
  displayName: z
    .string()
    .trim()
    .min(3, "Kasutajanimi peab olema vähemalt 3 märki.")
    .max(40, "Kasutajanimi on liiga pikk.")
    .regex(/^[\p{L}\p{N} _.-]+$/u, "Kasutajanimes on lubamatuid märke."),
  password: z.string().min(12, "Parool peab olema vähemalt 12 märki.").max(200, "Parool on liiga pikk."),
});

export function makeSlug(title: string) {
  return slugify(title) || "artikkel";
}

export const reportInput = z.object({
  reason: z.enum(["vandalism", "autoriõigus", "ebatäpsus", "privaatsus", "muu"], { message: "Vali teatamise põhjus." }),
  details: z.string().trim().min(10, "Kirjelda probleemi vähemalt 10 märgiga.").max(5000, "Kirjeldus on liiga pikk."),
  contact: z.union([z.literal(""), z.string().trim().email("Kontakt-e-post ei ole korrektne.").max(200)]),
  pageUrl: z.string().trim().max(2000),
  targetType: z.enum(["artikkel", "veebileht", "ettevote", "muu"]),
});
