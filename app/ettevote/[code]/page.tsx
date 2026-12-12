import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { companyFull } from "@/lib/companies";
import { fmtDate } from "@/components/ui";

type P = { params: Promise<{ code: string }> };

const eur = (v: number | null | undefined) =>
  v == null ? "–" : new Intl.NumberFormat("et-EE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(v);

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { code } = await params;
  const d = /^\d{8}$/.test(code) ? await companyFull(code) : null;
  return d ? { title: `${d.c.name} (${d.c.registry_code})`, description: `${d.c.name}: registriandmed, maksud, majandusnäitajad.`, robots: d.c.index_status === "indexed" ? undefined : { index: false } } : { title: "Firmat ei leitud" };
}

export default async function Company({ params }: P) {
  const { code } = await params;
  if (!/^\d{8}$/.test(code)) notFound();
  const d = await companyFull(code);
  if (!d) notFound();
  const { c, details, annual, taxes, debt, roles, owners, pledges } = d;
  const status = (c.status ?? "").toLowerCase();
  return (
    <>
      <p className="small"><Link href="/ettevotted">← Firmaotsing</Link></p>
      <h1>{c.name}</h1>
      <p className="row">
        <span className={`badge ${status.includes("kantud") ? "ok" : status.includes("kustutatud") ? "err" : "warn"}`}>{c.status ?? "–"}</span>
        {debt ? <span className="badge err">Maksuvõlg {eur(debt.debt_eur)}</span> : <span className="badge ok">Maksuvõlga pole</span>}
      </p>

      <div className="layout2">
        <div>
          <section aria-labelledby="pohiandmed">
            <h2 id="pohiandmed">Põhiandmed</h2>
            <div className="table-wrap"><table><tbody>
              <tr><th>Registrikood</th><td>{c.registry_code}</td></tr>
              <tr><th>KMKR number</th><td>{details?.vat_number ?? "–"}</td></tr>
              <tr><th>Õiguslik vorm</th><td>{c.legal_form ?? "–"}</td></tr>
              <tr><th>Registreeritud</th><td>{fmtDate(c.founded_on)}</td></tr>
              <tr><th>Aadress</th><td>{c.address ?? "–"}</td></tr>
              <tr><th>Kapital</th><td>{details?.capital_amount != null ? `${details.capital_amount.toLocaleString("et-EE")} ${details.capital_currency ?? ""}` : "–"}</td></tr>
              <tr><th>Põhitegevusala</th><td>{c.activity ?? "–"}{details?.main_activity_code && <span className="muted small"> (EMTAK {details.main_activity_code})</span>}</td></tr>
              <tr><th>Veebileht</th><td>{details?.website ? <a href={details.website} rel="noopener nofollow" target="_blank">{details.website.replace(/^https?:\/\//, "")}</a> : "–"}</td></tr>
            </tbody></table></div>
            {details && details.activities.length > 1 && (
              <p className="small">Muud tegevusalad: {details.activities.filter((a) => !a.pohitegevusala).map((a) => a.nimi).join(", ")}</p>
            )}
          </section>

          <section aria-labelledby="maksud">
            <h2 id="maksud">Maksud, käive ja töötajad</h2>
            {debt && (
              <p className="flash flash-err">
                Maksuvõlg {fmtDate(debt.as_of)} seisuga: <strong>{eur(debt.debt_eur)}</strong>
                {debt.scheduled_eur ? `, sellest ajatatud ${eur(debt.scheduled_eur)}` : ""}{debt.disputed_eur ? `, vaidlustatud ${eur(debt.disputed_eur)}` : ""}.
              </p>
            )}
            {taxes.length ? (
              <div className="table-wrap"><table>
                <thead><tr><th>Kvartal</th><th>Riiklikud maksud</th><th>Tööjõumaksud</th><th>Käive</th><th>Töötajaid</th></tr></thead>
                <tbody>{taxes.map((t) => (
                  <tr key={`${t.year}-${t.quarter}`}><td>{t.year} Q{t.quarter}</td><td>{eur(t.state_taxes)}</td><td>{eur(t.labour_taxes)}</td><td>{eur(t.turnover)}</td><td>{t.employees ?? "–"}</td></tr>))}
                </tbody></table></div>
            ) : <p className="muted">Maksuandmeid pole.</p>}
          </section>

          <section aria-labelledby="aruanded">
            <h2 id="aruanded">Majandusaasta aruannete näitajad</h2>
            {annual.length ? (
              <div className="table-wrap"><table>
                <thead><tr><th>Aasta</th><th>Müügitulu</th><th>Ärikasum</th><th>Puhaskasum</th><th>Varad</th><th>Omakapital</th><th>Töötajaid</th></tr></thead>
                <tbody>{annual.map((a) => (
                  <tr key={a.year}><td>{a.year}</td><td>{eur(a.revenue)}</td><td>{eur(a.operating_profit)}</td><td>{eur(a.net_profit)}</td><td>{eur(a.assets)}</td><td>{eur(a.equity)}</td><td>{a.employees ?? "–"}</td></tr>))}
                </tbody></table></div>
            ) : <p className="muted">Aruandeid pole.</p>}
          </section>

          {pledges.length > 0 && (
            <section aria-labelledby="pandid">
              <h2 id="pandid">Kommertspandid</h2>
              <div className="table-wrap"><table>
                <thead><tr><th>Number</th><th>Summa</th><th>Olek</th><th>Kantud</th><th>Pandipidaja</th></tr></thead>
                <tbody>{pledges.map((p, i) => <tr key={i}><td>{p.pledge_no ?? "–"}</td><td>{eur(p.amount)}</td><td>{p.status ?? "–"}</td><td>{fmtDate(p.entry_date)}</td><td>{p.pledgee ?? "–"}</td></tr>)}</tbody>
              </table></div>
            </section>
          )}
        </div>

        <aside>
          <section className="card" aria-labelledby="juhatus">
            <h2 id="juhatus" className="small">Juhatus ja esindajad</h2>
            {roles.length ? <ul className="small">{roles.map((r) => <li key={r.person_name + r.role}>{r.person_name} – {r.role}{r.start_date && <span className="muted"> (alates {fmtDate(r.start_date)})</span>}</li>)}</ul> : <p className="small muted">Andmed puuduvad.</p>}
          </section>
          <section className="card" aria-labelledby="osanikud">
            <h2 id="osanikud" className="small">Osanikud</h2>
            {owners.length ? <ul className="small">{owners.map((o) => <li key={o.name}>{o.name}{o.share_pct != null && ` – ${o.share_pct.toLocaleString("et-EE")}%`}</li>)}</ul> : <p className="small muted">Andmed puuduvad.</p>}
          </section>
          <section className="card small">
            <p>Allikad: Äriregistri avaandmed (CC BY 4.0), Maksu- ja Tolliameti avaandmed. Põhiandmed seisuga {fmtDate(c.source_updated_on)}.</p>
            <p>Ametlik ja kehtiv info: e-äriregister.</p>
            <p><Link href={`/teata?url=${encodeURIComponent(`/ettevote/${code}`)}&tuup=ettevote`}>Teata veast või taotle parandust</Link></p>
          </section>
        </aside>
      </div>
    </>
  );
}
