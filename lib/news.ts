import { parse } from "node-html-parser";

/**
 * Lihtne märksõnapõhine positiivsuse hinnang eestikeelsetele pealkirjadele.
 * See on algversioon: toimetaja saab uudise käsitsi peita või esile tõsta.
 */
const POSITIVE = [
  "võit", "võitis", "võitsid", "rekord", "auhind", "tunnustus", "kuld", "medal", "edu", "edukas", "avati", "avab",
  "uus park", "päästis", "aitas", "abistas", "annetus", "heategev", "vabatahtlik", "tähista", "juubel", "sündis",
  "kasv", "kasvas", "paranes", "rõõm", "rõõmus", "ilus", "parim", "maailmameister", "eestimeister", "läbimurre",
  "toetus", "investeering", "valmis", "tänu", "kangelane", "taastati", "puhtam", "säästis", "festival", "kontsert",
];
const NEGATIVE = [
  "surm", "suri", "hukkus", "õnnetus", "avarii", "tulekahju", "põleng", "kuritegu", "kurjategija", "vägivald",
  "mõrv", "tapp", "pettus", "kahtlus", "kohus", "vangi", "sõda", "rünnak", "plahvatus", "koondamine", "pankrot",
  "kriis", "skandaal", "uppus", "vigastada", "vigastus", "politsei", "kinni peeti", "haigus", "puudus", "langes",
  "kahju", "oht", "hoiatus", "torm", "streik", "protest",
];

export function positivityScore(text: string): number {
  const t = text.toLowerCase();
  let s = 0;
  for (const w of POSITIVE) if (t.includes(w)) s += 1;
  for (const w of NEGATIVE) if (t.includes(w)) s -= 2; // negatiivne kaalub rohkem: parem jätta välja kui eksida
  return s;
}

export type FeedItem = { url: string; title: string; summary: string | null; publishedAt: Date | null };

function tag(block: string, name: string): string | null {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return m ? m[1] : null;
}
function clean(s: string | null): string {
  if (!s) return "";
  const noCdata = s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  return parse(noCdata).text.replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
}

/** RSS 2.0 ja Atom (regulaaravaldistega, sest HTML-parser käsitleb <link> tühja elemendina). */
export function parseFeed(xml: string): FeedItem[] {
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) ?? [];
  const out: FeedItem[] = [];
  for (const b of blocks) {
    const title = clean(tag(b, "title"));
    let link = clean(tag(b, "link"));
    if (!link) link = b.match(/<link[^>]*href="([^"]+)"/i)?.[1] ?? clean(tag(b, "guid"));
    const summary = clean(tag(b, "description") ?? tag(b, "summary")).slice(0, 400) || null;
    const date = clean(tag(b, "pubDate") ?? tag(b, "published") ?? tag(b, "updated"));
    try {
      const u = new URL(link);
      if ((u.protocol !== "https:" && u.protocol !== "http:") || !title) continue;
      const d = date ? new Date(date) : null;
      out.push({ url: u.toString(), title: title.slice(0, 300), summary, publishedAt: d && !isNaN(d.getTime()) ? d : null });
    } catch {
      continue;
    }
  }
  return out;
}

/** Avalehe voost jäetakse välja poliitika (otsingus on kõik uudised endiselt leitavad). */
const POLITICS = [
  "riigikogu", "valitsus", "minister", "peaminister", "president", "erakond", "reformierakond", "keskerakond",
  "isamaa", "ekre", "sotsiaaldemokraat", "eesti 200", "parempoolsed", "koalitsioon", "opositsioon", "valimised",
  "valimis", "umbusald", "poliitik", "seaduseelnõu", "eelnõu", "parlament", "volikogu", "linnapea", "vallavanem",
  "nato", "euroopa liit", "europarlament", "kremlin", "putin", "sanktsioon", "maksutõus", "maksumuudatus", "riigieelarve",
];
export function isPolitical(text: string): boolean {
  const t = text.toLowerCase();
  return POLITICS.some((w) => t.includes(w));
}
