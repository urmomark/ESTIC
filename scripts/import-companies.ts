/**
 * Ettevõtete import CSV-st (nt Äriregistri avaandmete "lihtandmed" fail).
 *   npm run import:companies -- --file andmed.csv --source avaandmed.ariregister.rik.ee [--roles isikud.csv]
 *
 * KONTROLLPUNKT: import töötab ainult siis, kui haldusvaate lehel "Allikad" on selle allika
 * domeenil märgitud "import lubatud" (omanik on kontrollinud kasutustingimused ja õigusliku aluse).
 * Juhatuse liikmete import (--roles) nõuab lisaks .env-is IMPORT_COMPANY_ROLES=jah.
 * Isikukoode, sünniaegu ja kodusid aadresse ei impordita kunagi.
 *
 * NB! Kontrolli enne päris faili importi veergude nimesid – avaandmete formaat võib muutuda.
 */
import { readFileSync } from "node:fs";
import { pool } from "../lib/db";
import { parseCsv } from "../lib/csv";

const COLS = {
  registry_code: ["ariregistri_kood", "registrikood", "registry_code"],
  name: ["nimi", "name", "arinimi"],
  legal_form: ["ettevotja_oiguslik_vorm", "oiguslik_vorm", "legal_form"],
  status: ["ettevotja_staatus_tekstina", "ettevotja_staatus", "staatus", "status"],
  address: ["ettevotja_aadress", "aadress", "address", "asukoht_ettevotja_aadressis"],
  founded_on: ["ettevotja_esmakande_kpv", "esmakande_kpv", "founded_on"],
  activity: ["tegevusala", "emtak_tekst", "activity"],
} as const;

function idx(header: string[], names: readonly string[]) {
  const h = header.map((x) => x.trim().toLowerCase());
  for (const n of names) { const i = h.indexOf(n); if (i >= 0) return i; }
  return -1;
}
function toDate(s: string | undefined) {
  if (!s) return null;
  const m = s.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}

async function main() {
  const a = process.argv.slice(2);
  const get = (k: string) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  const file = get("--file");
  const source = get("--source");
  const roles = get("--roles");
  if (!file || !source) { console.error("Kasutus: --file fail.csv --source domeen [--roles isikud.csv]"); process.exit(1); }

  const policy = await pool.query(`SELECT import_allowed, status FROM source_policies WHERE domain=$1`, [source]);
  if (!policy.rows[0]?.import_allowed || policy.rows[0].status !== "lubatud") {
    console.error(`Peatatud: allikal "${source}" puudub omaniku kinnitus (Haldus → Allikad → import lubatud).`);
    process.exit(2);
  }
  const rows = parseCsv(readFileSync(file, "utf8").replace(/^﻿/, ""));
  const header = rows.shift() ?? [];
  const map = Object.fromEntries(Object.entries(COLS).map(([k, v]) => [k, idx(header, v)])) as Record<keyof typeof COLS, number>;
  if (map.registry_code < 0 || map.name < 0) { console.error("CSV-st ei leitud registrikoodi või nime veergu. Päis: " + header.join(";")); process.exit(1); }
  // FIE-d (füüsilisest isikust ettevõtjad) jäetakse vaikimisi välja: nimi on eraisiku nimi ja aadress sageli kodu.
  const includeFie = process.env.IMPORT_INCLUDE_FIE === "jah";
  const batch: (string | null)[][] = [];
  let n = 0, skippedFie = 0;
  const flush = async () => {
    if (!batch.length) return;
    const cols = Array.from({ length: 7 }, (_, i) => batch.map((b) => b[i]));
    await pool.query(
      `INSERT INTO companies (registry_code, name, legal_form, status, address, founded_on, activity, source, source_updated_on)
       SELECT c, nm, lf, st, ad, fo::date, ac, $8, current_date
         FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[], $7::text[]) AS t(c, nm, lf, st, ad, fo, ac)
       ON CONFLICT (registry_code) DO UPDATE SET name=EXCLUDED.name, legal_form=EXCLUDED.legal_form, status=EXCLUDED.status,
         address=EXCLUDED.address, founded_on=EXCLUDED.founded_on, activity=EXCLUDED.activity, source=EXCLUDED.source,
         source_updated_on=EXCLUDED.source_updated_on, imported_at=now()`,
      [...cols, source],
    );
    n += batch.length;
    batch.length = 0;
  };
  for (const r of rows) {
    const v = (k: keyof typeof COLS) => (map[k] >= 0 ? r[map[k]]?.trim() || null : null);
    const code = v("registry_code");
    if (!code || !/^\d{8}$/.test(code) || !v("name")) continue;
    if (!includeFie && /füüsilisest isikust|^fie$/i.test(v("legal_form") ?? "")) { skippedFie++; continue; }
    batch.push([code, v("name"), v("legal_form"), v("status"), v("address"), toDate(v("founded_on") ?? undefined), v("activity")]);
    if (batch.length >= 2000) { await flush(); if (n % 20000 === 0) console.log(`… ${n}`); }
  }
  await flush();
  if (skippedFie) console.log(`FIE-sid jäeti välja: ${skippedFie} (IMPORT_INCLUDE_FIE=jah lisab need)`);
  console.log(`Ettevõtteid imporditud/uuendatud: ${n}`);

  if (roles) {
    if (process.env.IMPORT_COMPANY_ROLES !== "jah") {
      console.error("Juhatuse liikmete import on välja lülitatud (IMPORT_COMPANY_ROLES=jah puudub). Vt docs/OIGUSLIK_KONTROLLPUNKT.md");
    } else {
      const rr = parseCsv(readFileSync(roles, "utf8").replace(/^﻿/, ""));
      const h = rr.shift() ?? [];
      const ci = idx(h, ["ariregistri_kood", "registrikood"]), ni = idx(h, ["nimi", "isiku_nimi", "person_name"]);
      const ri = idx(h, ["roll", "isiku_roll_tekstina", "role"]), si = idx(h, ["algus_kpv", "start_date"]);
      let m = 0;
      for (const r of rr) {
        const c = await pool.query(`SELECT id FROM companies WHERE registry_code=$1`, [r[ci]?.trim()]);
        if (!c.rows[0] || !r[ni]?.trim()) continue;
        await pool.query(`DELETE FROM company_roles WHERE company_id=$1 AND person_name=$2 AND role=$3`, [c.rows[0].id, r[ni].trim(), r[ri]?.trim() ?? ""]);
        await pool.query(`INSERT INTO company_roles (company_id, person_name, role, start_date) VALUES ($1,$2,$3,$4)`,
          [c.rows[0].id, r[ni].trim(), r[ri]?.trim() ?? "", toDate(r[si]?.trim())]);
        m++;
      }
      console.log(`Esindajaid imporditud: ${m}`);
    }
  }
  await pool.query(`INSERT INTO audit_events (action, target_type, target_id, details) VALUES ('import.ettevotted','allikas',$1,$2)`, [source, JSON.stringify({ companies: n })]);
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
