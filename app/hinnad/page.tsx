import { q } from "@/lib/db";
import { bestDeals, cheapestFor, storeCheapestBasket } from "@/lib/portal";
import { first, fmtDate, type SP } from "@/components/ui";

export const metadata = { title: "Toiduhinnad" };

export default async function Prices({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const query = first(sp.q).slice(0, 100);
  const [rows, deals, basket, stores] = await Promise.all([
    query ? cheapestFor(query, 20) : Promise.resolve([]),
    bestDeals(10),
    storeCheapestBasket(),
    q<{ name: string; last_update_at: Date | null }>(`SELECT name, last_update_at FROM stores WHERE terms_status='lubatud' ORDER BY name`),
  ]);
  const groups = new Map<string, typeof rows>();
  for (const r of rows) groups.set(r.product, [...(groups.get(r.product) ?? []), r]);
  return (
    <>
      <h1>Toiduhinnad</h1>
      <p>Kus on täna kõige soodsam? Hinnad uuenevad iga päev poodide ametlikest andmevoogudest.</p>
      <form className="search" action="/hinnad">
        <label htmlFor="pq" className="sr-only">Otsi toodet</label>
        <input id="pq" type="search" name="q" defaultValue={query} placeholder="nt piim, rukkileib, kartul" maxLength={100} />
        <button type="submit">Otsi</button>
      </form>
      {query && (groups.size ? [...groups.entries()].map(([product, list]) => (
        <section key={product} className="card">
          <h2 className="small">{product}</h2>
          <table><thead><tr><th>Pood</th><th>Hind</th><th>Ühikuhind</th><th></th></tr></thead>
            <tbody>{list.map((r) => (
              <tr key={r.store}><td>{r.store}</td><td><strong>{r.price_eur.toFixed(2)} €</strong></td>
                <td>{r.unit_price_eur != null ? `${r.unit_price_eur.toFixed(2)} €/${r.unit}` : "–"}</td>
                <td>{r.rank === 1 && <span className="badge ok">soodsaim</span>} {r.is_campaign && <span className="badge warn">kampaania</span>}</td></tr>))}
            </tbody></table>
        </section>
      )) : <p>Toodet ei leitud.</p>)}
      <h2>Ostukorv poodide kaupa</h2>
      {basket.length ? (
        <ol>{basket.map((b) => <li key={b.store}>{b.store}: <strong>{b.total.toFixed(2)} €</strong> <span className="small muted">({b.items} ühist toodet)</span></li>)}</ol>
      ) : <p className="muted">Hinnaandmeid pole veel.</p>}
      <h2>Suurimad hinnavahed täna</h2>
      <ul>{deals.map((d) => <li key={d.product}>{d.product}: {d.store} <strong>{d.price_eur.toFixed(2)} €</strong> <span className="muted small">(kalleim {d.max_eur.toFixed(2)} €)</span></li>)}</ul>
      <p className="small muted">Andmeallikad: {stores.map((s) => `${s.name} (uuendatud ${fmtDate(s.last_update_at, true)})`).join(", ") || "pole seadistatud"}. Hinnad on informatiivsed, kehtiv hind on poes.</p>
    </>
  );
}
