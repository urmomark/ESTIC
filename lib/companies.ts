import "server-only";
import { one, q } from "./db";
import { toTsQuery } from "./search";

export type CompanyRow = {
  registry_code: string; name: string; legal_form: string | null; status: string | null;
  address: string | null; founded_on: Date | null; activity: string | null; tax_debt: number | null;
};

/**
 * Firmaotsing nime, registrikoodi (ka osaline) või aadressi järgi.
 * Järjestus: täpne kood → kehtivad firmad → nimi algab päringuga → tekstivaste.
 */
export async function searchCompaniesFull(query: string, limit = 20, offset = 0) {
  const t = query.trim().slice(0, 120);
  if (/^\d{3,8}$/.test(t)) {
    const rows = await q<CompanyRow & { total: number }>(
      `SELECT registry_code, name, legal_form, status, address, founded_on, activity, (SELECT debt_eur::float FROM company_tax_debts d WHERE d.company_id = companies.id) AS tax_debt, count(*) OVER ()::int AS total
         FROM companies WHERE index_status='indexed' AND registry_code LIKE $1 || '%'
        ORDER BY (registry_code = $1) DESC, registry_code LIMIT $2 OFFSET $3`, [t, limit, offset]);
    return { rows, total: rows[0]?.total ?? 0 };
  }
  const tsq = toTsQuery(t);
  if (!tsq) return { rows: [], total: 0 };
  const rows = await q<CompanyRow & { total: number }>(
    `SELECT registry_code, name, legal_form, status, address, founded_on, activity, (SELECT debt_eur::float FROM company_tax_debts d WHERE d.company_id = companies.id) AS tax_debt, count(*) OVER ()::int AS total
       FROM companies
      WHERE index_status='indexed' AND search_vector @@ to_tsquery('simple', $1)
      ORDER BY (status ILIKE 'registrisse kantud') DESC,
               (lower(name) LIKE lower($2) || '%') DESC,
               ts_rank_cd(search_vector, to_tsquery('simple', $1)) DESC,
               name
      LIMIT $3 OFFSET $4`, [tsq, t, limit, offset]);
  return { rows, total: rows[0]?.total ?? 0 };
}

export async function companyStats() {
  return one<{ total: number; updated: Date | null }>(
    `SELECT count(*)::int AS total, max(source_updated_on) AS updated FROM companies WHERE index_status='indexed'`);
}

/** Kas päring tuli estfirm.ee domeenilt (bränd ja avaleht erinevad). */
export function isEstfirmHost(host: string | null) {
  return !!host && /(^|\.)estfirm\.ee(:\d+)?$|^estfirm\.localhost(:\d+)?$/.test(host.toLowerCase());
}

export async function companyFull(code: string) {
  const c = await one<CompanyRow & { id: string; source: string; source_updated_on: Date | null; index_status: string }>(
    `SELECT id::text, registry_code, name, legal_form, status, address, founded_on, activity, source, source_updated_on, index_status, NULL::float AS tax_debt
       FROM companies WHERE registry_code=$1 AND index_status <> 'removed'`, [code]);
  if (!c) return null;
  const [details, annual, taxes, debt, roles, owners, pledges] = await Promise.all([
    one<{ vat_number: string | null; capital_amount: number | null; capital_currency: string | null; website: string | null; main_activity_code: string | null; activities: { kood: string; nimi: string; pohitegevusala: boolean }[] }>(
      `SELECT vat_number, capital_amount::float, capital_currency, website, main_activity_code, activities FROM company_details WHERE company_id=$1`, [c.id]),
    q<{ year: number; revenue: number | null; operating_profit: number | null; net_profit: number | null; assets: number | null; equity: number | null; employees: number | null }>(
      `SELECT year, revenue::float, operating_profit::float, net_profit::float, assets::float, equity::float, employees::float FROM company_annual WHERE company_id=$1 ORDER BY year DESC LIMIT 6`, [c.id]),
    q<{ year: number; quarter: number; state_taxes: number | null; labour_taxes: number | null; turnover: number | null; employees: number | null }>(
      `SELECT year, quarter, state_taxes::float, labour_taxes::float, turnover::float, employees FROM company_tax_quarters WHERE company_id=$1 ORDER BY year DESC, quarter DESC LIMIT 8`, [c.id]),
    one<{ debt_eur: number; disputed_eur: number | null; scheduled_eur: number | null; as_of: Date }>(
      `SELECT debt_eur::float, disputed_eur::float, scheduled_eur::float, as_of FROM company_tax_debts WHERE company_id=$1`, [c.id]),
    q<{ person_name: string; role: string; start_date: Date | null }>(
      `SELECT person_name, role, start_date FROM company_roles WHERE company_id=$1 AND NOT hidden AND (end_date IS NULL OR end_date > current_date) ORDER BY role, person_name`, [c.id]),
    q<{ name: string; share_pct: number | null; contribution: number | null; currency: string | null }>(
      `SELECT name, share_pct::float, contribution::float, currency FROM company_shareholders WHERE company_id=$1 AND NOT hidden ORDER BY share_pct DESC NULLS LAST`, [c.id]),
    q<{ pledge_no: string | null; amount: number | null; status: string | null; entry_date: Date | null; pledgee: string | null }>(
      `SELECT pledge_no, amount::float, status, entry_date, pledgee FROM company_pledges WHERE company_id=$1 ORDER BY entry_date DESC NULLS LAST`, [c.id]),
  ]);
  return { c, details, annual, taxes, debt, roles, owners, pledges };
}
