import Link from "next/link";
import { listCategories, recentArticles } from "@/lib/articles";
import { bestDeals, homeNews, weatherNow } from "@/lib/portal";
import { symbolToEt } from "@/lib/weather/providers";
import { Flash, fmtDate, type SP } from "@/components/ui";

export default async function Home({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const [news, weather, deals, cats, recent] = await Promise.all([homeNews(9), weatherNow(), bestDeals(5), listCategories(), recentArticles(4)]);
  const wxMain = weather.filter((w) => ["tallinn", "tartu", "parnu", "narva", "kuressaare", "viljandi"].includes(w.slug));
  return (
    <>
      <Flash sp={sp} />
      <section className="hero" aria-labelledby="otsing-pealkiri">
        <h1 id="otsing-pealkiri" className="sr-only">ESTIC otsing</h1>
        <span className="logo" aria-hidden="true">EST<span>IC</span></span>
        <form className="search" action="/otsing" role="search">
          <label htmlFor="q" className="sr-only">Otsi Eesti veebist</label>
          <input id="q" type="search" name="q" placeholder="Otsi Eesti veebist, ettevõtteid, hindu…" autoComplete="off" maxLength={200} />
          <button type="submit">Otsi</button>
        </form>
        <p className="muted small">Eesti veeb, entsüklopeedia, ettevõtted, ilm ja toiduhinnad ühest kohast.</p>
      </section>

      <div className="layout2">
        <div>
          <section aria-labelledby="uudised">
            <h2 id="uudised">Head uudised</h2>
            {news.length ? (
              <div className="news">
                {news.map((n) => (
                  <a key={n.url} className="item" href={n.url} rel="noopener" target="_blank">
                    <div className="src">{n.source} · {fmtDate(n.published_at)}</div>
                    <div className="t">{n.title}</div>
                    {n.summary && <div className="small muted">{n.summary.slice(0, 140)}</div>}
                  </a>
                ))}
              </div>
            ) : (
              <p className="muted">Uudisvood pole veel seadistatud.</p>
            )}
            <p className="small"><Link href="/uudised">Kõik head uudised →</Link></p>
          </section>

          <section aria-labelledby="entsu">
            <h2 id="entsu">Entsüklopeedia</h2>
            <div className="grid">
              {recent.map((a) => (
                <div className="card" key={a.slug}>
                  <h3><Link href={`/artikkel/${a.slug}`}>{a.title}</Link></h3>
                  <p className="small muted">{a.intro.slice(0, 120)}…</p>
                </div>
              ))}
            </div>
            <p className="small">
              {cats.map((c, i) => (
                <span key={c.slug}>{i > 0 && " · "}<Link href={`/kategooria/${c.slug}`}>{c.name}</Link></span>
              ))}
              {" · "}<Link href="/juhuslik">Juhuslik artikkel</Link>{" · "}<Link href="/panusta">Kuidas panustada?</Link>
            </p>
          </section>
        </div>

        <aside>
          <section aria-labelledby="ilm" className="card">
            <h2 id="ilm" className="small">Ilm praegu</h2>
            {wxMain.length ? (
              <ul className="small">
                {wxMain.map((w) => (
                  <li key={w.slug}>
                    <Link href={`/ilm?koht=${w.slug}`}>{w.name}</Link>: <strong>{w.temp_c != null ? `${Math.round(w.temp_c)}°` : "–"}</strong> {symbolToEt(w.symbol)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="small muted">Ilmaandmeid pole veel laaditud.</p>
            )}
            <p className="small"><Link href="/ilm">Prognoos →</Link></p>
          </section>
          <section aria-labelledby="hinnad" className="card">
            <h2 id="hinnad" className="small">Täna soodsaim</h2>
            {deals.length ? (
              <ul className="small">
                {deals.map((d) => (
                  <li key={d.product}>{d.product}: <strong>{d.price_eur.toFixed(2)} €</strong> ({d.store})</li>
                ))}
              </ul>
            ) : (
              <p className="small muted">Hinnaandmeid pole veel.</p>
            )}
            <p className="small"><Link href="/hinnad">Võrdle hindu →</Link></p>
          </section>
          <section className="card small">
            <h2 className="small">Abi ja turvalisus</h2>
            <p>Hädaabi <strong>112</strong> · Lasteabi <strong>116 111</strong></p>
            <p><Link href="/laste-turvalisus">Laste turvalisus →</Link></p>
          </section>
        </aside>
      </div>
    </>
  );
}
