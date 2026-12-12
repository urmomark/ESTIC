/**
 * Maksu- ja Tolliameti avaandmed:
 *
 *   npm run import:emta -- maksud tasutud_maksud_kaesolev_aasta.csv [--aasta 2026 --kvartal 3]
 *     Tasutud maksud, käive ja töötajate arv kvartalite kaupa (EMTA avaandmed, uueneb kvartali järgneva kuu 10. kuupäeval).
 *     Allalaadimine: https://www.emta.ee/ariklient/amet-uudised-ja-kontakt/uudised-pressiinfo-statistika/statistika-ja-avaandmed
 *
 *   npm run import:emta -- volad maksuvolad.csv --seisuga 2026-12-01
 *     Maksuvõlad (juriidilised isikud). Veerud: registrikood;volg;vaidlustatud;ajatatud
 *     Allikas lepitakse kokku (EMTA avalik päring / API leping); kuni selleni täidetakse käsitsi kinnitatud failist.
 *
 * Lisa --naita, et näha faili päist ja esimest rida.
 */
import { readFileSync } from "node:fs";
import { pool } from "../lib/db";
import { parseCsv } from "../lib/csv";
import { num } from "../lib/jsonstream";

function detectDelimiter(text: string) {
  const first = text.split("\n", 1)[0];
  return (first.match(/;/g)?.length ?? 0) >= (first.match(/,/g)?.length ?? 0) ? ";" : ",";
}
function col(h: string[], ...pats: RegExp[]) {
  const low = h.map((x) => x.trim().toLowerCase());
  for (const p of pats) { const i = low.findIndex((x) => p.test(x)); if (i >= 0) return i; }
  return -1;
}

async function main() {
  const a = process.argv.slice(2);
  const [cmd, file] = a;
  const arg = (k: string) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  const text = readFileSync(file, "utf8").replace(/^﻿/, "");
  const rows = parseCsv(text, detectDelimiter(text));
  const h = rows.shift() ?? [];
  if (a.includes("--naita")) { console.log(h.join(" | ")); console.log(rows[0]?.join(" | ")); return pool.end(); }

  const ids = new Map<string, string>();
  for (const r of (await pool.query<{ id: string; registry_code: string }>(`SELECT id::text, registry_code FROM companies`)).rows) ids.set(r.registry_code, r.id);
  const ci = col(h, /registr|registry code|^kood$/);
  if (ci < 0) throw new Error("Registrikoodi veergu ei leitud: " + h.join(";"));
  let n = 0;

  if (cmd === "maksud") {
    const yi = col(h, /^aasta$|^year$/), qi = col(h, /kvartal|quarter/);
    const si = col(h, /riiklikud maksud|state taxes/), li = col(h, /tööjõu|labour taxes/), ti = col(h, /käive|turnover/), ei = col(h, /töötaja|employees/);
    for (const r of rows) {
      const id = ids.get(r[ci]?.trim());
      if (!id) continue;
      const year = yi >= 0 ? Number(r[yi]) : Number(arg("--aasta"));
      const q = qi >= 0 ? Number(String(r[qi]).replace(/\D/g, "")) : Number(arg("--kvartal"));
      if (!year || !q) throw new Error("Aasta/kvartal puudub: lisa --aasta ja --kvartal");
      await pool.query(
        `INSERT INTO company_tax_quarters (company_id, year, quarter, state_taxes, labour_taxes, turnover, employees) VALUES ($1,$2,$3,$4,$5,$6,$7)
         ON CONFLICT (company_id, year, quarter) DO UPDATE SET state_taxes=EXCLUDED.state_taxes, labour_taxes=EXCLUDED.labour_taxes,
           turnover=EXCLUDED.turnover, employees=EXCLUDED.employees`,
        [id, year, q, si >= 0 ? num(r[si]) : null, li >= 0 ? num(r[li]) : null, ti >= 0 ? num(r[ti]) : null, ei >= 0 ? num(r[ei]) : null]);
      n++;
    }
    console.log(`Maksuandmeid: ${n}`);
  } else if (cmd === "volad") {
    const asOf = arg("--seisuga");
    if (!asOf || !/^\d{4}-\d{2}-\d{2}$/.test(asOf)) throw new Error("Lisa --seisuga AAAA-KK-PP");
    const di = col(h, /^võlg|^volg|maksuvõlg|debt/), vi = col(h, /vaidlust|disput/), ai = col(h, /ajatat|schedul/);
    await pool.query(`DELETE FROM company_tax_debts WHERE source = 'emta'`);
    for (const r of rows) {
      const id = ids.get(r[ci]?.trim());
      const debt = num(r[di]);
      if (!id || !debt || debt <= 0) continue;
      await pool.query(
        `INSERT INTO company_tax_debts (company_id, debt_eur, disputed_eur, scheduled_eur, as_of, source) VALUES ($1,$2,$3,$4,$5,'emta')
         ON CONFLICT (company_id) DO UPDATE SET debt_eur=EXCLUDED.debt_eur, disputed_eur=EXCLUDED.disputed_eur, scheduled_eur=EXCLUDED.scheduled_eur, as_of=EXCLUDED.as_of`,
        [id, debt, vi >= 0 ? num(r[vi]) : null, ai >= 0 ? num(r[ai]) : null, asOf]);
      n++;
    }
    console.log(`Maksuvõlgu: ${n}`);
  } else throw new Error("Käsk: maksud | volad");
  await pool.query(`INSERT INTO audit_events (action, target_type, target_id, details) VALUES ($1,'allikas','emta.ee',$2)`, [`import.emta.${cmd}`, JSON.stringify({ rows: n })]);
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
