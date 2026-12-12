import Link from "next/link";
import { weatherFor, weatherLocations, weatherNow } from "@/lib/portal";
import { symbolToEt } from "@/lib/weather/providers";
import { first, fmtDate, type SP } from "@/components/ui";

export const metadata = { title: "Ilm" };

export default async function Weather({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const slug = first(sp.koht) || "tallinn";
  const [now, locs, fc] = await Promise.all([weatherNow(), weatherLocations(), weatherFor(slug)]);
  const loc = locs.find((l) => l.slug === slug);
  return (
    <>
      <h1>Ilm</h1>
      {now.length ? (
        <div className="wx">
          {now.map((w) => (
            <Link key={w.slug} href={`/ilm?koht=${w.slug}`} className="c" aria-current={w.slug === slug ? "page" : undefined}>
              <div>{w.name}</div>
              <div className="t">{w.temp_c != null ? `${Math.round(w.temp_c)}°` : "–"}</div>
              <div className="small muted">{symbolToEt(w.symbol)}</div>
            </Link>
          ))}
        </div>
      ) : <p className="muted">Ilmaandmeid pole veel laaditud (käivita <code>npm run weather:update</code>).</p>}
      {loc && fc.length > 0 && (
        <>
          <h2>{loc.name}: järgmised 48 tundi</h2>
          <div className="table-wrap"><table>
            <thead><tr><th>Aeg</th><th>Temp.</th><th>Ilm</th><th>Tuul</th><th>Sademed</th></tr></thead>
            <tbody>{fc.map((f) => (
              <tr key={String(f.valid_from)}>
                <td>{fmtDate(f.valid_from, true)}</td><td>{f.temp_c != null ? `${f.temp_c} °C` : "–"}</td>
                <td>{symbolToEt(f.symbol)}</td><td>{f.wind_ms ?? "–"} m/s</td><td>{f.precip_mm ?? 0} mm</td>
              </tr>))}
            </tbody></table></div>
        </>
      )}
      <p className="small muted">Andmed: MET Norway Locationforecast (CC BY 4.0). Ametlikud hoiatused: Keskkonnaagentuur (ilmateenistus.ee).</p>
    </>
  );
}
