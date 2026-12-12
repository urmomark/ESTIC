import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { companyStats, isEstfirmHost, searchCompaniesFull } from "@/lib/companies";
import { limitOrThrow, RateLimitError } from "@/lib/request";
import { first, fmtDate, type SP } from "@/components/ui";

export async function generateMetadata(): Promise<Metadata> {
  const estfirm = isEstfirmHost((await headers()).get("host"));
  return {
    title: estfirm ? { absolute: "ESTFIRM – kõik Eesti firmad ühest kohast" } : "Ettevõtted",
    description: "Otsi Eesti ettevõtteid nime, registrikoodi või aadressi järgi. Andmed Äriregistri avaandmetest, ilma reklaamideta.",
  };
}

const PER = 20;

export default async function Companies({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const query = first(sp.q).slice(0, 120).trim();
  const page = Math.max(1, Math.min(100, Number(first(sp.lk)) || 1));
  const estfirm = isEstfirmHost((await headers()).get("host"));
  const base = estfirm ? "/" : "/ettevotted";
  const stats = await companyStats();

  let rateLimited = false;
  let result = { rows: [] as Awaited<ReturnType<typeof searchCompaniesFull>>["rows"], total: 0 };
  if (query) {
    try {
      await limitOrThrow("firmaotsing", 60, 60_000);
      result = await searchCompaniesFull(query, PER, (page - 1) * PER);
    } catch (e) {
      if (!(e instanceof RateLimitError)) throw e;
      rateLimited = true;
    }
  }
  const link = (lk: number) => `${base}?${new URLSearchParams({ q: query, lk: String(lk) })}`;
  const badge = (s: string | null) => {
    const v = (s ?? "").toLowerCase();
    return <span className={`badge ${v.includes("kantud") ? "ok" : v.includes("kustutatud") ? "err" : "warn"}`}>{s ?? "–"}</span>;
  };

  return (
    <>
      <section className="firm-hero">
        <h1>Kõik Eesti firmad. Ühest kohast.</h1>
        <p>Otsi nime, registrikoodi või aadressi järgi. Andmed Äriregistri avaandmetest – ilma reklaamideta.</p>
        <form className="search" action={base} role="search">
          <label htmlFor="fq" className="sr-only">Otsi firmat</label>
          <input id="fq" type="search" name="q" defaultValue={query} placeholder="nt Rannakivi, 12345678 või Tartu" maxLength={120} autoComplete="off" autoFocus={!query} />
          <button type="submit">Otsi</button>
        </form>
        <p className="small firm-stats">{(stats?.total ?? 0).toLocaleString("et-EE")} firmat · andmed uuendatud {fmtDate(stats?.updated)}</p>
      </section>

      {rateLimited && <p className="flash flash-err" role="alert">Liiga palju päringuid. Proovi mõne aja pärast uuesti.</p>}
      {query && !rateLimited && (
        <>
          <p className="small muted">{result.total ? `Leiti ${result.total.toLocaleString("et-EE")} firmat` : "Ühtegi firmat ei leitud."}</p>
          <ol className="firm-list">
            {result.rows.map((c) => (
              <li key={c.registry_code}>
                <Link href={`/ettevote/${c.registry_code}`} className="firm-card">
                  <strong className="firm-name">{c.name}</strong>
                  <span className="firm-meta">
                    <span>{c.registry_code}</span>
                    {c.address && <span>{c.address}</span>}
                    {badge(c.status)}
                    {c.tax_debt ? <span className="badge err">maksuvõlg</span> : null}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
          <nav className="pager" aria-label="Lehekülgede valik">
            {page > 1 && <Link href={link(page - 1)}>← Eelmine</Link>}
            {result.total > page * PER && <Link href={link(page + 1)}>Järgmine →</Link>}
          </nav>
        </>
      )}
      <p className="small muted">
        Ametlikud ja kehtivad andmed: e-äriregister. Füüsilisest isikust ettevõtjaid ei kuvata. Viga andmetes? <Link href="/teata?tuup=ettevote">Teata</Link>.
      </p>
    </>
  );
}
