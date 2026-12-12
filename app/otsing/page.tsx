import type { Metadata } from "next";
import Link from "next/link";
import { searchArticles, searchCompanies, searchWeb } from "@/lib/search";
import { cheapestFor, weatherNow } from "@/lib/portal";
import { symbolToEt } from "@/lib/weather/providers";
import { limitOrThrow, RateLimitError } from "@/lib/request";
import { first, fmtDate, Highlight, type SP } from "@/components/ui";

export const metadata: Metadata = { title: "Otsing", robots: { index: false, follow: true } };

const TABS = [
  ["", "Kõik"], ["veeb", "Veeb"], ["entsuklopeedia", "Entsüklopeedia"], ["ettevotted", "Ettevõtted"], ["hinnad", "Hinnad"],
] as const;
const PER_PAGE = 10;

export default async function SearchPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const query = first(sp.q).slice(0, 200).trim();
  const tab = first(sp.t);
  const page = Math.max(1, Math.min(50, Number(first(sp.lk)) || 1));
  const offset = (page - 1) * PER_PAGE;

  const form = (
    <form className="search" action="/otsing" role="search">
      <label htmlFor="q" className="sr-only">Otsing</label>
      <input id="q" type="search" name="q" defaultValue={query} maxLength={200} autoComplete="off" />
      {tab && <input type="hidden" name="t" value={tab} />}
      <button type="submit">Otsi</button>
    </form>
  );
  if (!query) return <>{form}<p className="muted">Sisesta otsingusõna.</p></>;

  try {
    await limitOrThrow("search", 60, 60_000);
  } catch (e) {
    if (e instanceof RateLimitError) return <>{form}<p className="flash flash-err" role="alert">{e.message}</p></>;
    throw e;
  }

  const all = tab === "";
  const [articles, web, companies, prices, weather] = await Promise.all([
    all || tab === "entsuklopeedia" ? searchArticles(query, all ? 3 : PER_PAGE, all ? 0 : offset) : Promise.resolve([]),
    all || tab === "veeb" ? searchWeb(query, PER_PAGE, offset) : Promise.resolve({ hits: [], total: 0 }),
    all || tab === "ettevotted" ? searchCompanies(query, all ? 3 : 20) : Promise.resolve([]),
    all || tab === "hinnad" ? cheapestFor(query, all ? 3 : 10) : Promise.resolve([]),
    all && /\bilm/i.test(query) ? weatherNow() : Promise.resolve([]),
  ]);
  const top = articles[0];
  const wxCity = weather.find((w) => query.toLowerCase().includes(w.name.toLowerCase().slice(0, 4))) ?? weather.find((w) => w.slug === "tallinn");
  const priceGroups = new Map<string, typeof prices>();
  for (const p of prices) priceGroups.set(p.product, [...(priceGroups.get(p.product) ?? []), p]);
  const qs = (extra: Record<string, string>) => "/otsing?" + new URLSearchParams({ q: query, ...(tab ? { t: tab } : {}), ...extra }).toString();
  const nothing = !articles.length && !web.hits.length && !companies.length && !prices.length && !wxCity;

  return (
    <>
      {form}
      <nav className="tabs" aria-label="Tulemuste tüüp">
        {TABS.map(([k, label]) => (
          <Link key={k} href={"/otsing?" + new URLSearchParams({ q: query, ...(k ? { t: k } : {}) }).toString()} aria-current={tab === k ? "page" : undefined}>
            {label}
          </Link>
        ))}
      </nav>

      <div className="layout2">
        <div>
          {all && wxCity && (
            <section className="answer" aria-label="Ilm">
              <div className="label">Ilm</div>
              <h2>{wxCity.name}: {wxCity.temp_c != null ? `${Math.round(wxCity.temp_c)} °C` : "–"}, {symbolToEt(wxCity.symbol)}</h2>
              <p className="small">Tuul {wxCity.wind_ms ?? "–"} m/s · <Link href={`/ilm?koht=${wxCity.slug}`}>48 tunni prognoos</Link></p>
            </section>
          )}
          {priceGroups.size > 0 && (
            <section className="answer" aria-label="Toiduhinnad">
              <div className="label">Toiduhinnad täna</div>
              {[...priceGroups.entries()].map(([product, rows]) => (
                <div key={product}>
                  <h2>{product}</h2>
                  <p className="small">
                    Soodsaim: <strong>{rows[0].store} {rows[0].price_eur.toFixed(2)} €</strong>
                    {rows.slice(1).map((r) => ` · ${r.store} ${r.price_eur.toFixed(2)} €`)}
                  </p>
                </div>
              ))}
              <p className="small"><Link href={`/hinnad?q=${encodeURIComponent(query)}`}>Kõik hinnad →</Link></p>
            </section>
          )}
          {all && top && (
            <section className="answer" aria-label="Entsüklopeedia">
              <div className="label">ESTIC entsüklopeedia</div>
              <h2><Link href={`/artikkel/${top.slug}`}>{top.title}</Link></h2>
              <p>{top.intro}</p>
              <p className="small muted">Viimati kinnitatud {fmtDate(top.published_at)} · allikad artikli lõpus</p>
            </section>
          )}
          {companies.length > 0 && (
            <section className="answer" aria-label="Ettevõtted">
              <div className="label">Ettevõtted (avaandmed)</div>
              <ul>
                {companies.map((c) => (
                  <li key={c.registry_code}>
                    <Link href={`/ettevote/${c.registry_code}`}>{c.name}</Link> <span className="small muted">({c.registry_code}{c.status ? `, ${c.status}` : ""})</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {(tab === "entsuklopeedia" ? articles : []).length > 0 && (
            <ol className="results">
              {articles.map((a) => (
                <li key={a.slug}>
                  <Link className="result-title" href={`/artikkel/${a.slug}`}>{a.title}</Link>
                  <div className="result-meta">{a.categories ?? "Entsüklopeedia"} · viimane kinnitatud muudatus {fmtDate(a.published_at)}</div>
                  <p><Highlight text={a.snippet} /></p>
                </li>
              ))}
            </ol>
          )}

          {(all || tab === "veeb") && (
            <>
              {web.total > 0 && <p className="small muted">Veebitulemusi umbes {web.total}</p>}
              <ol className="results">
                {web.hits.map((h) => (
                  <li key={h.url}>
                    <div className="result-url">{h.host}{h.trust >= 3 && <span className="badge ok"> ametlik</span>}</div>
                    <a className="result-title" href={h.url} rel="noopener nofollow">{h.title || h.url}</a>
                    <p><Highlight text={h.snippet} /></p>
                    <div className="result-actions muted">
                      Loetud {fmtDate(h.fetched_at)} · <Link href={`/teata?url=${encodeURIComponent(h.url)}&tuup=veebileht`}>Teata / taotle eemaldamist</Link>
                    </div>
                  </li>
                ))}
              </ol>
              <nav className="pager" aria-label="Lehekülgede valik">
                {page > 1 && <Link href={qs({ lk: String(page - 1) })}>← Eelmine</Link>}
                {web.total > page * PER_PAGE && <Link href={qs({ lk: String(page + 1) })}>Järgmine →</Link>}
              </nav>
            </>
          )}
          {nothing && <p>Midagi ei leitud. Proovi teisi sõnu või lühemat päringut.</p>}
        </div>
        <aside className="small muted">
          <p>ESTIC otsib Eesti veebist, mida ESTICbot on robots.txt reegleid järgides lugenud. Tulemusi ei järjestata raha eest.</p>
          <p>Kas leidsid ebatäpse või isikuandmeid sisaldava tulemuse? <Link href="/teata">Teata sellest</Link>.</p>
        </aside>
      </div>
    </>
  );
}
