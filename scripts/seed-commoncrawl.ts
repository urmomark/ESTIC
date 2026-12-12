/**
 * Common Crawli algaadresside import: .ee lehtede URL-id ESTICboti järjekorda.
 *
 *   npm run seed:commoncrawl -- [--crawl CC-MAIN-2026-49] [--pages 5] [--per-host 20] [--tld .ee]
 *   npm run seed:commoncrawl -- --file urlid.txt          (üks URL rea kohta, nt varem alla laaditud nimekiri)
 *
 * Common Crawl on avalik veebiarhiiv (https://commoncrawl.org, kasutustingimused: commoncrawl.org/terms-of-use).
 * Siit võetakse AINULT aadressid; lehed loeb ESTICbot ise üle, järgides iga saidi robots.txt-i.
 * Päring CDX indeksile on viisakas: üks korraga, paus päringute vahel, 503 korral ootab.
 * Sama kontrollpunkt kui roomikul: CRAWL_LEGAL_CONFIRMED=jah.
 */
import { readFileSync } from "node:fs";
import { pool } from "../lib/db";
import { configFromEnv, enqueue } from "../lib/crawler/crawler";

const INDEX = process.env.COMMONCRAWL_INDEX_URL ?? "https://index.commoncrawl.org";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function getJson(url: string, ua: string, tries = 5): Promise<string> {
  for (let i = 0; i < tries; i++) {
    const res = await fetch(url, { headers: { "User-Agent": ua } });
    if (res.ok) return res.text();
    if (res.status === 503 || res.status === 429) { await sleep(5000 * (i + 1)); continue; }
    if (res.status === 404) return "";
    throw new Error(`HTTP ${res.status}: ${url}`);
  }
  throw new Error(`Common Crawl ei vasta: ${url}`);
}

async function main() {
  if (process.env.CRAWL_LEGAL_CONFIRMED !== "jah") {
    console.error("Peatatud: CRAWL_LEGAL_CONFIRMED=jah puudub (vt docs/OIGUSLIK_KONTROLLPUNKT.md).");
    process.exit(2);
  }
  const a = process.argv.slice(2);
  const arg = (k: string, d?: string) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const cfg = configFromEnv();
  const perHost = Number(arg("--per-host", "20"));
  const counts = new Map<string, number>();
  let added = 0, seen = 0;

  const offer = async (url: string) => {
    seen++;
    let host: string;
    try { host = new URL(url).hostname; } catch { return; }
    const n = counts.get(host) ?? 0;
    if (n >= perHost) return; // laius enne sügavust: igast saidist piiratud arv algaadresse
    if (await enqueue(url, 1, cfg)) { counts.set(host, n + 1); added++; }
  };

  const file = arg("--file");
  if (file) {
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) if (line.trim()) await offer(line.trim());
  } else {
    const ua = cfg.userAgent;
    let crawl = arg("--crawl");
    if (!crawl) {
      const info = JSON.parse(await getJson(`${INDEX}/collinfo.json`, ua)) as { id: string }[];
      crawl = info[0].id; // uusim
    }
    const tld = (arg("--tld", ".ee") ?? ".ee").replace(/^\./, "");
    const base = `${INDEX}/${crawl}-index?url=${encodeURIComponent(`*.${tld}`)}&output=json&fl=url,status,mime&filter=status:200&filter=mime:text/html`;
    const total = Number((JSON.parse((await getJson(`${base}&showNumPages=true`, ua)) || '{"pages":0}') as { pages: number }).pages);
    const pages = Math.min(total, Number(arg("--pages", "5")));
    const start = Number(arg("--start", "0"));
    console.log(`${crawl}: ${total} lehekülge indeksis, loen ${pages} alates ${start}`);
    for (let p = start; p < start + pages; p++) {
      const body = await getJson(`${base}&page=${p}`, ua);
      for (const line of body.split("\n")) {
        if (!line.trim()) continue;
        try { await offer((JSON.parse(line) as { url: string }).url); } catch { /* vigane rida */ }
      }
      console.log(`lk ${p}: läbi vaadatud ${seen}, järjekorda lisatud ${added}, saite ${counts.size}`);
      await sleep(1500);
    }
  }
  console.log(`Valmis: lisatud ${added} aadressi ${counts.size} saidilt.`);
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
