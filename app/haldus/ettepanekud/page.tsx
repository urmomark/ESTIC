import Link from "next/link";
import { q } from "@/lib/db";
import { AdminNav } from "@/components/admin-nav";
import { Flash, first, fmtDate, type SP } from "@/components/ui";

export default async function Proposals({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const status = ["ootel", "vajab_tapsustust", "kinnitatud", "tagasi_lykatud"].includes(first(sp.olek)) ? first(sp.olek) : "ootel";
  const rows = await q<{ id: string; title: string; summary: string; author: string; created_at: Date; is_new_article: boolean; flagged: boolean }>(
    `SELECT p.id::text, r.title, r.summary, u.display_name AS author, p.created_at, p.is_new_article, p.reason LIKE '%[Automaatne märge%' AS flagged
       FROM edit_proposals p JOIN article_revisions r ON r.id = p.revision_id JOIN users u ON u.id = p.author_id
      WHERE p.status = $1 ORDER BY p.created_at LIMIT 200`, [status]);
  return (
    <>
      <h1>Muudatusettepanekud</h1>
      <AdminNav active="/haldus/ettepanekud" />
      <Flash sp={sp} />
      <p className="row small">{["ootel", "vajab_tapsustust", "kinnitatud", "tagasi_lykatud"].map((s) => <Link key={s} href={`?olek=${s}`} aria-current={s === status ? "page" : undefined}>{s.replace("_", " ")}</Link>)}</p>
      <div className="table-wrap"><table>
        <thead><tr><th>Artikkel</th><th>Kokkuvõte</th><th>Autor</th><th>Esitatud</th><th></th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.id}>
            <td>{r.title} {r.is_new_article && <span className="badge">uus</span>} {r.flagged && <span className="badge err">tundlik?</span>}</td>
            <td>{r.summary}</td><td>{r.author}</td><td>{fmtDate(r.created_at, true)}</td>
            <td><Link href={`/haldus/ettepanekud/${r.id}`}>Vaata</Link></td>
          </tr>))}
        </tbody></table></div>
      {!rows.length && <p className="muted">Ettepanekuid pole.</p>}
    </>
  );
}
