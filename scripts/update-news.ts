/**
 * Positiivsete uudiste uuendus (cron nt iga 15 min):  npm run news:update
 * Loeb ainult voogusid, mille tingimused omanik on kinnitanud (news_feeds.terms_status='lubatud').
 * Salvestatakse pealkiri, voo lühikokkuvõte ja link – mitte artikli täistekst.
 */
import { readFileSync } from "node:fs";
import { pool } from "../lib/db";
import { isPolitical, parseFeed, positivityScore } from "../lib/news";

async function main() {
  const a = process.argv.slice(2);
  const fileIdx = a.indexOf("--file"); // testimiseks: --file voo-id=fail.xml
  const local = fileIdx >= 0 ? a[fileIdx + 1].split("=") : null;
  const feeds = (await pool.query(`SELECT id::text, name, url, terms_status FROM news_feeds ORDER BY id`)).rows;
  for (const f of feeds) {
    if (f.terms_status !== "lubatud") { console.log(`- ${f.name}: tingimused kinnitamata`); continue; }
    try {
      let xml: string;
      if (local && local[0] === f.id) xml = readFileSync(local[1], "utf8");
      else {
        const res = await fetch(f.url, { headers: { "User-Agent": `ESTIC/0.1 ${process.env.SITE_URL ?? ""}` } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        xml = await res.text();
      }
      const items = parseFeed(xml);
      for (const it of items) {
        await pool.query(
          `INSERT INTO news_items (feed_id, url, title, summary, published_at, score, is_political) VALUES ($1,$2,$3,$4,$5,$6,$7)
           ON CONFLICT (url) DO UPDATE SET title=EXCLUDED.title, summary=EXCLUDED.summary, score=EXCLUDED.score, is_political=EXCLUDED.is_political`,
          [f.id, it.url, it.title, it.summary, it.publishedAt, positivityScore(`${it.title} ${it.summary ?? ""}`), isPolitical(`${it.title} ${it.summary ?? ""}`)]);
      }
      await pool.query(`UPDATE news_feeds SET last_fetch_at=now() WHERE id=$1`, [f.id]);
      console.log(`✓ ${f.name}: ${items.length} uudist`);
    } catch (e) {
      console.error(`✗ ${f.name}: ${(e as Error).message}`);
    }
  }
  await pool.query(`DELETE FROM news_items WHERE fetched_at < now() - interval '30 days' AND state <> 'esile_tostetud'`);
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
