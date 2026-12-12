import { q } from "@/lib/db";
import { AdminNav } from "@/components/admin-nav";
import { Flash, first, fmtDate, type SP } from "@/components/ui";
import { addSeedAction, domainStatusAction, removeUrlAction } from "@/app/actions/admin";

export default async function Domains({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const filter = first(sp.f).toLowerCase().slice(0, 100);
  const [domains, stats, recent] = await Promise.all([
    q<{ host: string; status: string; trust: number; crawl_delay_ms: number; last_fetch_at: Date | null; pages: number; indexed: number }>(
      `SELECT d.host, d.status, d.trust, d.crawl_delay_ms, d.last_fetch_at,
              count(p.id)::int AS pages, count(p.id) FILTER (WHERE p.status='loetud')::int AS indexed
         FROM web_domains d LEFT JOIN web_pages p ON p.domain_id = d.id
        WHERE ($1 = '' OR d.host LIKE '%' || $1 || '%')
        GROUP BY d.id ORDER BY indexed DESC, d.host LIMIT 300`, [filter]),
    q<{ status: string; n: number }>(`SELECT status::text, count(*)::int AS n FROM web_pages GROUP BY status ORDER BY status`),
    q<{ url: string; status: string; error: string | null; fetched_at: Date | null }>(
      `SELECT url, status, error, fetched_at FROM web_pages WHERE fetched_at IS NOT NULL ORDER BY fetched_at DESC LIMIT 25`),
  ]);
  return (
    <>
      <h1>Roomik ja domeenid</h1>
      <AdminNav active="/haldus/domeenid" />
      <Flash sp={sp} />
      <p className="row small">{stats.map((s) => <span key={s.status} className="badge">{s.status}: {s.n}</span>)}</p>
      <p className="small muted">Roomikut käivitatakse serveris: <code>npm run crawl -- --workers 8 --max 10000</code>. Päris veebi roomimine nõuab omaniku kinnitust (CRAWL_LEGAL_CONFIRMED=jah).</p>

      <div className="grid">
        <form action={addSeedAction} className="card">
          <h2 className="small">Lisa algaadressid</h2>
          <label htmlFor="urls">URL-id (tühiku või reavahetusega)</label>
          <textarea id="urls" name="urls" rows={4} placeholder="https://www.example.ee/" />
          <p><button type="submit">Lisa järjekorda</button></p>
        </form>
        <form action={domainStatusAction} className="card">
          <h2 className="small">Domeeni olek</h2>
          <label htmlFor="host">Domeen</label><input id="host" name="host" type="text" required placeholder="www.example.ee" />
          <label htmlFor="ds">Olek</label>
          <select id="ds" name="status" defaultValue="lubatud"><option value="lubatud">lubatud</option><option value="ootel">ootel</option><option value="blokeeritud">blokeeritud (eemaldab kõik lehed)</option></select>
          <label htmlFor="trust">Usaldus (0–3, 3 = ametlik allikas)</label><input id="trust" name="trust" type="number" min={0} max={3} defaultValue={1} />
          <label htmlFor="dn">Märkus</label><input id="dn" name="note" type="text" />
          <p><button type="submit">Salvesta</button></p>
        </form>
        <form action={removeUrlAction} className="card">
          <h2 className="small">Eemalda leht indeksist</h2>
          <label htmlFor="ru">Täpne URL</label><input id="ru" name="url" type="text" required />
          <label htmlFor="rn">Põhjus</label><input id="rn" name="note" type="text" />
          <p><button type="submit" className="danger">Eemalda</button></p>
        </form>
      </div>

      <h2>Domeenid</h2>
      <form className="row"><input type="text" name="f" defaultValue={filter} placeholder="Filtreeri domeeni järgi" aria-label="Filtreeri" /><button type="submit" className="secondary">Filtreeri</button></form>
      <div className="table-wrap"><table>
        <thead><tr><th>Domeen</th><th>Olek</th><th>Usaldus</th><th>Lehti / indeksis</th><th>Paus</th><th>Viimati loetud</th></tr></thead>
        <tbody>{domains.map((d) => (
          <tr key={d.host}><td>{d.host}</td><td><span className={`badge ${d.status === "lubatud" ? "ok" : d.status === "blokeeritud" ? "err" : "warn"}`}>{d.status}</span></td>
            <td>{d.trust}</td><td>{d.pages} / {d.indexed}</td><td>{(d.crawl_delay_ms / 1000).toFixed(0)} s</td><td>{fmtDate(d.last_fetch_at, true)}</td></tr>))}
        </tbody></table></div>
      <h2>Viimati loetud lehed</h2>
      <ul className="small">{recent.map((r) => <li key={r.url}><span className="badge">{r.status}</span> {r.url} {r.error && <span className="muted">({r.error})</span>}</li>)}</ul>
    </>
  );
}
