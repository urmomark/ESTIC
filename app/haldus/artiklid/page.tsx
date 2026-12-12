import Link from "next/link";
import { q } from "@/lib/db";
import { currentUser, hasRole } from "@/lib/auth";
import { AdminNav } from "@/components/admin-nav";
import { Flash, fmtDate, type SP } from "@/components/ui";
import { indexStatusAction, purgeAction } from "@/app/actions/review";

export default async function Articles({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const user = await currentUser();
  const rows = await q<{ id: string; slug: string; title: string; status: string; index_status: string; index_note: string | null; current_version: number | null; published_at: Date | null }>(
    `SELECT id::text, slug, title, status, index_status, index_note, current_version, published_at FROM articles ORDER BY title LIMIT 1000`);
  return (
    <>
      <h1>Artiklid</h1>
      <AdminNav active="/haldus/artiklid" />
      <Flash sp={sp} />
      <div className="table-wrap"><table>
        <thead><tr><th>Artikkel</th><th>Olek</th><th>Nähtavus</th><th>Muuda nähtavust</th>{hasRole(user, "admin") && <th>Lõplik kustutamine</th>}</tr></thead>
        <tbody>{rows.map((a) => (
          <tr key={a.id}>
            <td><Link href={`/artikkel/${a.slug}/ajalugu`}>{a.title}</Link><div className="small muted">v{a.current_version ?? "–"} · {fmtDate(a.published_at)}</div></td>
            <td>{a.status}</td>
            <td><span className={`badge ${a.index_status === "indexed" ? "ok" : "err"}`}>{a.index_status}</span>{a.index_note && <div className="small muted">{a.index_note}</div>}</td>
            <td>
              <form action={indexStatusAction} className="row">
                <input type="hidden" name="articleId" value={a.id} />
                <select name="status" defaultValue={a.index_status} aria-label="Nähtavus">
                  <option value="indexed">nähtav ja otsitav</option>
                  <option value="hidden">peidetud otsingust (kontrolli ajaks)</option>
                  <option value="removed">eemaldatud avalikust vaatest</option>
                </select>
                <input type="text" name="note" placeholder="Põhjus" aria-label="Põhjus" />
                <button type="submit" className="secondary">OK</button>
              </form>
            </td>
            {hasRole(user, "admin") && (
              <td>
                <form action={purgeAction} className="row">
                  <input type="hidden" name="articleId" value={a.id} />
                  <input type="text" name="reason" placeholder="Põhjus" aria-label="Kustutamise põhjus" />
                  <input type="text" name="kinnitus" placeholder='Kirjuta "KUSTUTA"' aria-label="Kinnitus" />
                  <button type="submit" className="danger">Kustuta</button>
                </form>
              </td>
            )}
          </tr>))}
        </tbody></table></div>
    </>
  );
}
