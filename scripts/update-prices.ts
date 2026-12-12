/**
 * Toiduhindade igapäevane uuendus (käivita cron'iga nt kell 06:00):  npm run prices:update
 *
 * Hinnad loetakse AINULT poodide või partnerite ametlikest andmevoogudest (stores.feed_url),
 * mille kasutustingimused omanik on haldusvaates kinnitanud (terms_status = 'lubatud').
 * Poodide veebilehti ei kraabita.
 *
 * Voo formaat (CSV, eraldaja ;):  ean;nimi;kategooria;uhik;suurus;hind;uhikuhind;kampaania
 *   uhik = kg | l | tk,  suurus = nt 0.5,  kampaania = 1/0
 * Kohalik fail: --file pood-slug=tee/fail.csv (testimiseks või käsitsi üleslaadimiseks)
 */
import { readFileSync } from "node:fs";
import { pool } from "../lib/db";
import { parseCsv } from "../lib/csv";

async function loadFeed(text: string, storeId: string) {
  const rows = parseCsv(text.replace(/^﻿/, ""));
  rows.shift();
  let n = 0;
  for (const r of rows) {
    const [ean, name, category, unit, size, price, unitPrice, campaign] = r.map((x) => x?.trim());
    const p = Number((price ?? "").replace(",", "."));
    if (!name || !Number.isFinite(p) || p <= 0 || p > 10000) continue;
    const prod = await pool.query(
      ean
        ? `INSERT INTO products (ean, name, category, unit, unit_size) VALUES ($1,$2,$3,$4,$5)
           ON CONFLICT (ean) DO UPDATE SET name=EXCLUDED.name, category=COALESCE(EXCLUDED.category, products.category) RETURNING id`
        : `WITH f AS (SELECT id FROM products WHERE ean IS NULL AND lower(name)=lower($2) LIMIT 1),
                i AS (INSERT INTO products (ean, name, category, unit, unit_size) SELECT $1,$2,$3,$4,$5 WHERE NOT EXISTS (SELECT 1 FROM f) RETURNING id)
           SELECT id FROM f UNION ALL SELECT id FROM i`,
      [ean || null, name, category || null, ["kg", "l", "tk"].includes(unit ?? "") ? unit : "tk", size ? Number(size.replace(",", ".")) : null],
    );
    const up = unitPrice ? Number(unitPrice.replace(",", ".")) : null;
    await pool.query(
      `INSERT INTO prices (store_id, product_id, price_eur, unit_price_eur, is_campaign, price_date) VALUES ($1,$2,$3,$4,$5,current_date)
       ON CONFLICT (store_id, product_id, price_date) DO UPDATE SET price_eur=EXCLUDED.price_eur, unit_price_eur=EXCLUDED.unit_price_eur, is_campaign=EXCLUDED.is_campaign`,
      [storeId, prod.rows[0].id, p, Number.isFinite(up) ? up : null, campaign === "1"],
    );
    n++;
  }
  return n;
}

async function main() {
  const files = new Map<string, string>();
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) if (a[i] === "--file") { const [slug, path] = a[++i].split("="); files.set(slug, path); }

  const stores = (await pool.query(`SELECT id::text, slug, name, feed_url, terms_status FROM stores ORDER BY slug`)).rows;
  for (const s of stores) {
    if (s.terms_status !== "lubatud") { console.log(`- ${s.name}: tingimused kinnitamata, vahele jäetud`); continue; }
    try {
      let text: string | null = null;
      if (files.has(s.slug)) text = readFileSync(files.get(s.slug)!, "utf8");
      else if (s.feed_url) {
        const res = await fetch(s.feed_url, { headers: { "User-Agent": `ESTIC/0.1 ${process.env.SITE_URL ?? ""}` } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        text = await res.text();
      }
      if (!text) { console.log(`- ${s.name}: andmevoog puudub`); continue; }
      const n = await loadFeed(text, s.id);
      await pool.query(`UPDATE stores SET last_update_at=now() WHERE id=$1`, [s.id]);
      console.log(`✓ ${s.name}: ${n} hinda`);
    } catch (e) {
      console.error(`✗ ${s.name}: ${(e as Error).message}`);
    }
  }
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
