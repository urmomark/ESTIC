/**
 * Äriregistri avaandmete import (https://avaandmed.ariregister.rik.ee, litsents CC BY 4.0, uuenevad iga päev).
 * Laadi failid alla ja paki lahti, seejärel:
 *
 *   npm run import:ariregister -- yldandmed  ettevotja_rekvisiidid__yldandmed.json
 *   npm run import:ariregister -- isikud     ettevotja_rekvisiidid__kaardile_kantud_isikud.json   (IMPORT_COMPANY_ROLES=jah)
 *   npm run import:ariregister -- osanikud   ettevotja_rekvisiidid__osanikud.json                (IMPORT_COMPANY_ROLES=jah)
 *   npm run import:ariregister -- pandid     ettevotja_rekvisiidid__kommertspandid.json
 *   npm run import:ariregister -- aruanded   1.aruannete_yldandmed_….csv 4.2025_aruannete_elemendid_….csv
 *
 * Põhiandmed (nimi, kood, aadress, staatus) tulevad CSV-st: npm run import:companies -- --file ettevotja_rekvisiidid__lihtandmed.csv
 * Lisa --naita, et näha faili esimese kirje struktuuri (kontrolli väljanimesid enne esimest päris importi).
 * Kontrollpunkt: allikas avaandmed.ariregister.rik.ee peab olema Haldus → Allikad all "import lubatud".
 * Kasusaajate faili ei impordita (vt docs/OIGUSLIK_KONTROLLPUNKT.md).
 */
import { readFileSync } from "node:fs";
import { pool } from "../lib/db";
import { parseCsv } from "../lib/csv";
import { arr, date, num, pick, streamJsonArray } from "../lib/jsonstream";

const SOURCE = "avaandmed.ariregister.rik.ee";
const codeOf = (o: unknown) => String(pick(o, "ariregistri_kood", "registrikood", "kood") ?? "");

async function companyIds(): Promise<Map<string, string>> {
  const m = new Map<string, string>();
  const r = await pool.query<{ id: string; registry_code: string }>(`SELECT id::text, registry_code FROM companies`);
  for (const row of r.rows) m.set(row.registry_code, row.id);
  return m;
}

async function yldandmed(file: string) {
  const ids = await companyIds();
  let n = 0;
  for await (const rec of streamJsonArray(file)) {
    const id = ids.get(codeOf(rec));
    if (!id) continue;
    const y = pick(rec, "yldandmed") ?? rec;
    const capital = arr(pick(y, "kapitalid", "kapital"))[0];
    const contacts = arr(pick(y, "sidevahendid", "kontaktid"));
    // Ainult veebileht: firma e-post ja telefon on väikefirmadel sageli isiklikud, neid ei kuvata.
    const web = contacts.find((c) => /www|veeb|internet/i.test(String(pick(c, "liik", "liik_tekstina", "tyyp") ?? "")));
    const acts = arr(pick(y, "teatatud_tegevusalad", "tegevusalad")).map((a) => ({
      kood: String(pick(a, "emtak_kood", "kood") ?? ""),
      nimi: String(pick(a, "emtak_tekstina", "nimetus", "tekst") ?? ""),
      pohitegevusala: /true|jah|1/i.test(String(pick(a, "on_pohitegevusala", "pohitegevusala") ?? "")),
    }));
    const main = acts.find((a) => a.pohitegevusala) ?? acts[0];
    let website = web ? String(pick(web, "sisu", "vaartus", "vaartus_tekstina") ?? "") : null;
    if (website && !/^https?:\/\//.test(website)) website = `https://${website}`;
    try { if (website) new URL(website); } catch { website = null; }
    await pool.query(
      `INSERT INTO company_details (company_id, vat_number, capital_amount, capital_currency, website, main_activity_code, main_activity, activities, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,now())
       ON CONFLICT (company_id) DO UPDATE SET vat_number=EXCLUDED.vat_number, capital_amount=EXCLUDED.capital_amount, capital_currency=EXCLUDED.capital_currency,
         website=EXCLUDED.website, main_activity_code=EXCLUDED.main_activity_code, main_activity=EXCLUDED.main_activity, activities=EXCLUDED.activities, updated_at=now()`,
      [id, (pick(rec, "kmkr_nr") ?? pick(y, "kmkr_nr", "kmkr")) as string ?? null,
       num(pick(capital, "kapitali_suurus", "summa", "suurus")), (pick(capital, "kapitali_valuuta", "valuuta") as string) ?? null,
       website, main?.kood ?? null, main?.nimi ?? null, JSON.stringify(acts)]);
    if (main?.nimi) await pool.query(`UPDATE companies SET activity=$2 WHERE id=$1`, [id, main.nimi]);
    if (++n % 20000 === 0) console.log(`… ${n}`);
  }
  console.log(`Üldandmed: ${n} firmat`);
}

function requireRolesFlag() {
  if (process.env.IMPORT_COMPANY_ROLES !== "jah") {
    console.error("Isikuandmete import on välja lülitatud (IMPORT_COMPANY_ROLES=jah puudub). Vt docs/OIGUSLIK_KONTROLLPUNKT.md");
    process.exit(2);
  }
}

async function isikud(file: string) {
  requireRolesFlag();
  const ids = await companyIds();
  let n = 0;
  for await (const rec of streamJsonArray(file)) {
    const id = ids.get(codeOf(rec));
    if (!id) continue;
    await pool.query(`DELETE FROM company_roles WHERE company_id=$1`, [id]);
    for (const p of arr(pick(rec, "kaardile_kantud_isikud", "isikud"))) {
      const name = [pick(p, "eesnimi"), pick(p, "nimi_arinimi", "perenimi", "nimi")].filter(Boolean).join(" ").trim();
      if (!name) continue;
      await pool.query(
        `INSERT INTO company_roles (company_id, person_name, role, start_date, end_date) VALUES ($1,$2,$3,$4,$5)`,
        [id, name, String(pick(p, "isiku_roll_tekstina", "roll_tekstina", "isiku_roll") ?? ""), date(pick(p, "algus_kpv", "algus")), date(pick(p, "lopp_kpv", "lopp"))]);
      n++;
    }
  }
  console.log(`Esindajaid: ${n}`);
}

async function osanikud(file: string) {
  requireRolesFlag();
  const ids = await companyIds();
  let n = 0;
  for await (const rec of streamJsonArray(file)) {
    const id = ids.get(codeOf(rec));
    if (!id) continue;
    await pool.query(`DELETE FROM company_shareholders WHERE company_id=$1`, [id]);
    for (const p of arr(pick(rec, "osanikud"))) {
      if (date(pick(p, "lopp_kpv"))) continue; // ainult kehtivad
      const name = [pick(p, "eesnimi"), pick(p, "nimi_arinimi", "nimi")].filter(Boolean).join(" ").trim();
      if (!name) continue;
      const legal = /^(j|juriidiline)/i.test(String(pick(p, "isiku_tyyp", "tyyp") ?? ""));
      await pool.query(
        `INSERT INTO company_shareholders (company_id, name, share_pct, contribution, currency, is_legal_person) VALUES ($1,$2,$3,$4,$5,$6)`,
        [id, name, num(pick(p, "osaluse_protsent", "osalus_protsent")), num(pick(p, "osaluse_suurus", "sissemakse_suurus")),
         (pick(p, "osaluse_valuuta", "valuuta") as string) ?? null, legal]);
      n++;
    }
  }
  console.log(`Osanikke: ${n}`);
}

async function pandid(file: string) {
  const ids = await companyIds();
  let n = 0;
  for await (const rec of streamJsonArray(file)) {
    const id = ids.get(codeOf(rec));
    if (!id) continue;
    await pool.query(`DELETE FROM company_pledges WHERE company_id=$1`, [id]);
    for (const p of arr(pick(rec, "kommertspandid", "pandid"))) {
      await pool.query(
        `INSERT INTO company_pledges (company_id, pledge_no, amount, status, entry_date, pledgee) VALUES ($1,$2,$3,$4,$5,$6)`,
        [id, (pick(p, "pandi_number", "number") as string) ?? null, num(pick(p, "pandi_summa", "summa")),
         (pick(p, "pandi_olek_tekstina", "olek") as string) ?? null, date(pick(p, "kande_kpv", "algus_kpv")),
         (pick(p, "pandipidaja_nimi", "pandipidaja") as string) ?? null]);
      n++;
    }
  }
  console.log(`Kommertspante: ${n}`);
}

function headerIdx(h: string[], ...pats: RegExp[]) {
  const low = h.map((x) => x.trim().toLowerCase());
  for (const p of pats) { const i = low.findIndex((x) => p.test(x)); if (i >= 0) return i; }
  return -1;
}

const ELEMENTS: [keyof Annual, RegExp][] = [
  ["revenue", /^(müügitulu|revenue)$/i],
  ["operating_profit", /^(ärikasum|ärikahjum|ärikasum \(kahjum\)|totalprofitloss.*operating|operatingprofit)/i],
  ["net_profit", /^(aruandeaasta kasum|aruandeaasta kasum \(kahjum\)|totalannualprofit|profit\(loss\))/i],
  ["assets", /^(varad|varad kokku|assets|totalassets)$/i],
  ["equity", /^(omakapital|omakapital kokku|equity|totalequity)$/i],
  ["employees", /(töötajate keskmine arv|averagenumberofemployees)/i],
];
type Annual = { revenue?: number; operating_profit?: number; net_profit?: number; assets?: number; equity?: number; employees?: number };

async function aruanded(generalFile: string, elementsFile: string) {
  const ids = await companyIds();
  const g = parseCsv(readFileSync(generalFile, "utf8").replace(/^﻿/, ""));
  const gh = g.shift() ?? [];
  const gi = { rid: headerIdx(gh, /report_id/), code: headerIdx(gh, /registrikood|ariregistri_kood/), year: headerIdx(gh, /aruandeaast|^aasta|year/) };
  if (gi.rid < 0 || gi.code < 0) throw new Error("Aruannete üldandmete failist ei leitud report_id / registrikood veergu: " + gh.join(";"));
  const reports = new Map<string, { id: string; year: number }>();
  for (const r of g) {
    const id = ids.get(r[gi.code]?.trim());
    const year = gi.year >= 0 ? Number(String(r[gi.year]).slice(0, 4)) : NaN;
    if (id && Number.isFinite(year)) reports.set(r[gi.rid].trim(), { id, year });
  }
  const e = parseCsv(readFileSync(elementsFile, "utf8").replace(/^﻿/, ""));
  const eh = e.shift() ?? [];
  const ei = { rid: headerIdx(eh, /report_id/), el: headerIdx(eh, /elemendi_nimi|^element|elemendi_label|nimetus/), val: headerIdx(eh, /vaartus|väärtus|value/) };
  if (ei.rid < 0 || ei.el < 0 || ei.val < 0) throw new Error("Aruannete elementide failist ei leitud veerge: " + eh.join(";"));
  const agg = new Map<string, Annual & { id: string; year: number }>();
  for (const r of e) {
    const rep = reports.get(r[ei.rid]?.trim());
    if (!rep) continue;
    const match = ELEMENTS.find(([, re]) => re.test(r[ei.el]?.trim() ?? ""));
    if (!match) continue;
    const key = `${rep.id}:${rep.year}`;
    const a = agg.get(key) ?? { id: rep.id, year: rep.year };
    const v = num(r[ei.val]);
    if (v !== null) a[match[0]] = v;
    agg.set(key, a);
  }
  for (const a of agg.values())
    await pool.query(
      `INSERT INTO company_annual (company_id, year, revenue, operating_profit, net_profit, assets, equity, employees) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (company_id, year) DO UPDATE SET revenue=EXCLUDED.revenue, operating_profit=EXCLUDED.operating_profit, net_profit=EXCLUDED.net_profit,
         assets=EXCLUDED.assets, equity=EXCLUDED.equity, employees=EXCLUDED.employees`,
      [a.id, a.year, a.revenue ?? null, a.operating_profit ?? null, a.net_profit ?? null, a.assets ?? null, a.equity ?? null, a.employees ?? null]);
  console.log(`Majandusaasta aruandeid: ${agg.size}`);
}

async function main() {
  const [cmd, f1, f2] = process.argv.slice(2).filter((a) => a !== "--naita");
  if (process.argv.includes("--naita")) {
    for await (const rec of streamJsonArray(f1)) { console.log(JSON.stringify(rec, null, 2).slice(0, 4000)); break; }
    return pool.end();
  }
  const pol = await pool.query(`SELECT import_allowed, status FROM source_policies WHERE domain=$1`, [SOURCE]);
  if (!pol.rows[0]?.import_allowed || pol.rows[0].status !== "lubatud") {
    console.error(`Peatatud: allikal ${SOURCE} puudub omaniku kinnitus (Haldus → Allikad → import lubatud).`);
    process.exit(2);
  }
  if (cmd === "yldandmed") await yldandmed(f1);
  else if (cmd === "isikud") await isikud(f1);
  else if (cmd === "osanikud") await osanikud(f1);
  else if (cmd === "pandid") await pandid(f1);
  else if (cmd === "aruanded") await aruanded(f1, f2);
  else { console.error("Tundmatu käsk. Vt faili päist."); process.exit(1); }
  await pool.query(`INSERT INTO audit_events (action, target_type, target_id) VALUES ($1,'allikas',$2)`, [`import.ariregister.${cmd}`, SOURCE]);
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
