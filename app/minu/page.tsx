import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { Flash, fmtDate, type SP } from "@/components/ui";

export const metadata = { title: "Minu ettepanekud", robots: { index: false } };

export default async function Mine({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const user = await requireUser("kasutaja", "/minu");
  const rows = await q<{ id: string; status: string; created_at: Date; title: string; slug: string; summary: string; reviewer_note: string | null }>(
    `SELECT p.id::text, p.status, p.created_at, r.title, a.slug, r.summary, p.reviewer_note
       FROM edit_proposals p JOIN article_revisions r ON r.id = p.revision_id JOIN articles a ON a.id = p.article_id
      WHERE p.author_id = $1 ORDER BY p.created_at DESC LIMIT 100`, [user.id]);
  return (
    <>
      <Flash sp={sp} />
      <h1>Tere, {user.display_name}</h1>
      <p><Link href="/uus-artikkel" className="btn">Paku uut artiklit</Link></p>
      <h2>Minu ettepanekud</h2>
      {rows.length ? (
        <div className="table-wrap"><table>
          <thead><tr><th>Artikkel</th><th>Kokkuvõte</th><th>Olek</th><th>Esitatud</th><th>Toimetaja märkus</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}>
              <td>{r.title}</td><td>{r.summary}</td>
              <td><span className={`badge ${r.status === "kinnitatud" ? "ok" : r.status === "tagasi_lykatud" ? "err" : "warn"}`}>{r.status.replace("_", " ")}</span></td>
              <td>{fmtDate(r.created_at)}</td>
              <td>{r.reviewer_note}{(r.status === "vajab_tapsustust" || r.status === "ootel") && <> <Link href={`/minu/ettepanek/${r.id}`}>Muuda</Link></>}</td>
            </tr>))}
          </tbody></table></div>
      ) : <p className="muted">Sa pole veel ettepanekuid teinud.</p>}
    </>
  );
}
