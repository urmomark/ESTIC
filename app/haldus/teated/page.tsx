import Link from "next/link";
import { q } from "@/lib/db";
import { AdminNav } from "@/components/admin-nav";
import { Flash, fmtDate, type SP } from "@/components/ui";
import { reportStatusAction } from "@/app/actions/admin";

export default async function Reports({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const rows = await q<{ id: string; reason: string; details: string; contact_email: string | null; status: string; created_at: Date; page_url: string | null; target_type: string; slug: string | null }>(
    `SELECT r.id::text, r.reason, r.details, r.contact_email, r.status, r.created_at, r.page_url, r.target_type, a.slug
       FROM reports r LEFT JOIN articles a ON a.id = r.article_id
      ORDER BY (r.status IN ('uus','menetluses')) DESC, (r.reason = 'privaatsus') DESC, r.created_at LIMIT 200`);
  return (
    <>
      <h1>Teated ja eemaldustaotlused</h1>
      <AdminNav active="/haldus/teated" />
      <Flash sp={sp} />
      <p className="small muted">Privaatne järjekord. Kontakt-e-post on nähtav ainult siin ja kustutatakse lahendamisel. Privaatsusteated on eespool: eemalda vaidlustatud isikuinfo otsingust kontrolli ajaks (Artiklid → peida, Roomik → eemalda URL).</p>
      {rows.map((r) => (
        <div className="card" key={r.id}>
          <p className="row">
            <span className={`badge ${r.reason === "privaatsus" ? "err" : "warn"}`}>{r.reason}</span>
            <span className="badge">{r.target_type}</span>
            <span className="badge">{r.status}</span>
            <span className="small muted">{fmtDate(r.created_at, true)}</span>
          </p>
          <p className="small">Leht: {r.slug ? <Link href={`/artikkel/${r.slug}`}>/artikkel/{r.slug}</Link> : <code>{r.page_url ?? "–"}</code>}</p>
          <p className="diff">{r.details}</p>
          {r.contact_email && <p className="small">Kontakt (privaatne): {r.contact_email}</p>}
          <form action={reportStatusAction} className="row">
            <input type="hidden" name="id" value={r.id} />
            <label htmlFor={`n${r.id}`} className="sr-only">Märkus</label>
            <input id={`n${r.id}`} type="text" name="note" placeholder="Sisemine märkus" />
            <select name="status" defaultValue={r.status} aria-label="Olek">
              <option value="uus">uus</option><option value="menetluses">menetluses</option>
              <option value="lahendatud">lahendatud</option><option value="tagasi_lykatud">tagasi lükatud</option>
            </select>
            <button type="submit" className="secondary">Salvesta</button>
          </form>
        </div>
      ))}
      {!rows.length && <p className="muted">Teateid pole.</p>}
    </>
  );
}
