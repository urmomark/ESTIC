import { q } from "@/lib/db";
import { AdminNav } from "@/components/admin-nav";
import { Flash, fmtDate, type SP } from "@/components/ui";
import { companyVisibilityAction, feedAction, newsStateAction, sourcePolicyAction, storeAction } from "@/app/actions/admin";

export default async function Sources({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const [policies, stores, feeds, news] = await Promise.all([
    q<{ domain: string; status: string; import_allowed: boolean; legal_basis_note: string | null; confirmed_at: Date | null }>(`SELECT domain, status, import_allowed, legal_basis_note, confirmed_at FROM source_policies ORDER BY domain`),
    q<{ name: string; terms_status: string; terms_note: string | null; feed_url: string | null; last_update_at: Date | null }>(`SELECT name, terms_status, terms_note, feed_url, last_update_at FROM stores ORDER BY name`),
    q<{ name: string; url: string; terms_status: string; last_fetch_at: Date | null }>(`SELECT name, url, terms_status, last_fetch_at FROM news_feeds ORDER BY name`),
    q<{ id: string; title: string; score: number; is_political: boolean; state: string; url: string }>(`SELECT id::text, title, score::float, is_political, state, url FROM news_items ORDER BY published_at DESC NULLS LAST LIMIT 40`),
  ]);
  const badge = (s: string) => <span className={`badge ${s === "lubatud" ? "ok" : s === "keelatud" ? "err" : "warn"}`}>{s}</span>;
  return (
    <>
      <h1>Allikad, poed ja uudisvood</h1>
      <AdminNav active="/haldus/allikad" />
      <Flash sp={sp} />
      <p className="notice small"><strong>Kontrollpunkt:</strong> enne päris andmete laadimist kinnita iga allika kasutustingimused ja avaldamise õiguslik alus. Kinnitamata allikaid uuendusskriptid ei loe.</p>

      <h2>Andmeallikad (import ja viidete kontroll)</h2>
      <div className="table-wrap"><table><thead><tr><th>Domeen</th><th>Olek</th><th>Import</th><th>Õiguslik alus</th><th>Kinnitatud</th></tr></thead>
        <tbody>{policies.map((p) => <tr key={p.domain}><td>{p.domain}</td><td>{badge(p.status)}</td><td>{p.import_allowed ? "lubatud" : "–"}</td><td className="small">{p.legal_basis_note}</td><td>{fmtDate(p.confirmed_at)}</td></tr>)}</tbody></table></div>
      <form action={sourcePolicyAction} className="card">
        <div className="grid">
          <div><label htmlFor="pd">Domeen</label><input id="pd" name="domain" type="text" required /></div>
          <div><label htmlFor="ps">Olek</label><select id="ps" name="status"><option>kontrollimisel</option><option>lubatud</option><option>keelatud</option></select></div>
          <div><label htmlFor="pt">Kasutustingimuste URL</label><input id="pt" name="terms_url" type="text" /></div>
        </div>
        <label htmlFor="pl">Õiguslik alus / märkus</label><input id="pl" name="legal_basis_note" type="text" />
        <label className="checks"><input type="checkbox" name="import_allowed" value="jah" /> Luban importi (olen tingimused ja õigusliku aluse kontrollinud)</label>
        <p><button type="submit">Salvesta</button></p>
      </form>

      <h2>Poed (toiduhinnad)</h2>
      <div className="table-wrap"><table><thead><tr><th>Pood</th><th>Tingimused</th><th>Andmevoog</th><th>Uuendatud</th></tr></thead>
        <tbody>{stores.map((s) => <tr key={s.name}><td>{s.name}</td><td>{badge(s.terms_status)} <span className="small">{s.terms_note}</span></td><td className="small">{s.feed_url ?? "fail käsitsi"}</td><td>{fmtDate(s.last_update_at, true)}</td></tr>)}</tbody></table></div>
      <form action={storeAction} className="card">
        <div className="grid">
          <div><label htmlFor="sn">Poe nimi</label><input id="sn" name="name" type="text" required /></div>
          <div><label htmlFor="sw">Koduleht</label><input id="sw" name="website" type="text" /></div>
          <div><label htmlFor="sf">Ametlik andmevoog (https)</label><input id="sf" name="feed_url" type="text" /></div>
          <div><label htmlFor="st">Tingimused</label><select id="st" name="terms_status"><option>kontrollimata</option><option>lubatud</option><option>keelatud</option></select></div>
        </div>
        <label htmlFor="sm">Alus (nt leping, avaliku API tingimused)</label><input id="sm" name="terms_note" type="text" />
        <p><button type="submit">Salvesta</button></p>
      </form>

      <h2>Uudisvood</h2>
      <div className="table-wrap"><table><thead><tr><th>Nimi</th><th>URL</th><th>Tingimused</th><th>Loetud</th></tr></thead>
        <tbody>{feeds.map((f) => <tr key={f.url}><td>{f.name}</td><td className="small">{f.url}</td><td>{badge(f.terms_status)}</td><td>{fmtDate(f.last_fetch_at, true)}</td></tr>)}</tbody></table></div>
      <form action={feedAction} className="card row">
        <input name="name" type="text" placeholder="Nimi" aria-label="Voo nimi" />
        <input name="url" type="text" placeholder="https://…/rss" aria-label="Voo URL" required />
        <select name="terms_status" aria-label="Tingimused"><option>kontrollimata</option><option>lubatud</option><option>keelatud</option></select>
        <button type="submit">Salvesta</button>
      </form>

      <h2>Viimased uudised</h2>
      <p className="small muted">Avalehel näidatakse uudiseid, mille positiivsuse hinnang on &gt; 0 ja mis ei ole poliitilised, või mis on esile tõstetud.</p>
      <div className="table-wrap"><table><thead><tr><th>Pealkiri</th><th>Hinnang</th><th>Poliitika</th><th>Olek</th></tr></thead>
        <tbody>{news.map((n) => (
          <tr key={n.id}><td><a href={n.url} rel="noopener">{n.title}</a></td><td>{n.score}</td><td>{n.is_political ? "jah" : ""}</td>
            <td><form action={newsStateAction} className="row"><input type="hidden" name="id" value={n.id} />
              <select name="state" defaultValue={n.state} aria-label="Olek"><option value="automaatne">automaatne</option><option value="esile_tostetud">esile tõstetud</option><option value="peidetud">peidetud</option></select>
              <button type="submit" className="secondary small">OK</button></form></td></tr>))}
        </tbody></table></div>

      <h2>Ettevõtte nähtavus</h2>
      <form action={companyVisibilityAction} className="card row">
        <input name="code" type="text" placeholder="Registrikood" aria-label="Registrikood" required pattern="\d{8}" />
        <select name="status" aria-label="Nähtavus"><option value="indexed">nähtav</option><option value="hidden">peidetud otsingust</option><option value="removed">eemaldatud</option></select>
        <button type="submit">Salvesta</button>
      </form>
    </>
  );
}
