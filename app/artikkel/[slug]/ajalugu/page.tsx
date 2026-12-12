import Link from "next/link";
import { notFound } from "next/navigation";
import { getArticle, publishedRevisions } from "@/lib/articles";
import { currentUser, hasRole } from "@/lib/auth";
import { q } from "@/lib/db";
import { Flash, fmtDate, type SP } from "@/components/ui";
import { restoreAction } from "@/app/actions/review";

export default async function History({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SP }) {
  const { slug } = await params;
  const sp = await searchParams;
  const a = await getArticle(slug);
  if (!a || a.index_status === "removed") notFound();
  const [revs, user] = await Promise.all([publishedRevisions(a.id), currentUser()]);
  const proposals = await q<{ id: string; status: string; created_at: Date; author: string; summary: string; reviewer_note: string | null }>(
    `SELECT p.id::text, p.status, p.created_at, u.display_name AS author, r.summary, p.reviewer_note
       FROM edit_proposals p JOIN users u ON u.id = p.author_id JOIN article_revisions r ON r.id = p.revision_id
      WHERE p.article_id = $1 ORDER BY p.created_at DESC LIMIT 50`, [a.id]);
  const editor = hasRole(user, "toimetaja");
  return (
    <>
      <Flash sp={sp} />
      <p className="small"><Link href={`/artikkel/${slug}`}>← {a.title}</Link></p>
      <h1>Muudatuste ajalugu</h1>
      <form action={`/artikkel/${slug}/vordle`} className="row small">
        <label htmlFor="va" className="inline">Võrdle versioone</label>
        <select id="va" name="a" defaultValue={revs[1]?.version ?? ""} aria-label="Vanem versioon">{revs.map((r) => <option key={r.id} value={r.version!}>v{r.version}</option>)}</select>
        <select name="b" defaultValue={revs[0]?.version ?? ""} aria-label="Uuem versioon">{revs.map((r) => <option key={r.id} value={r.version!}>v{r.version}</option>)}</select>
        <button type="submit" className="secondary">Võrdle</button>
      </form>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Versioon</th><th>Kuupäev</th><th>Autor</th><th>Toimetaja</th><th>Kokkuvõte</th><th></th></tr></thead>
          <tbody>
            {revs.map((r, i) => (
              <tr key={r.id}>
                <td><Link href={`/artikkel/${slug}/versioon/${r.version}`}>v{r.version}</Link>{r.version === a.current_version && <span className="badge ok"> kehtiv</span>}</td>
                <td>{fmtDate(r.published_at, true)}</td>
                <td>{r.author_name ?? "–"}</td>
                <td>{r.reviewer_name ?? "–"}</td>
                <td>{r.summary}{r.restored_from_version && <span className="badge"> taastatud v{r.restored_from_version}</span>}</td>
                <td className="small">
                  {revs[i + 1] && <Link href={`/artikkel/${slug}/vordle?a=${revs[i + 1].version}&b=${r.version}`}>erinevus</Link>}
                  {editor && r.version !== a.current_version && (
                    <form action={restoreAction} className="inline">
                      <input type="hidden" name="articleId" value={a.id} />
                      <input type="hidden" name="slug" value={slug} />
                      <input type="hidden" name="version" value={r.version!} />
                      {" "}<button type="submit" className="secondary small">Taasta</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2>Muudatusettepanekud</h2>
      {proposals.length ? (
        <ul>
          {proposals.map((p) => (
            <li key={p.id}>
              {fmtDate(p.created_at)} – {p.author}: {p.summary} <span className="badge">{p.status.replace("_", " ")}</span>
              {p.reviewer_note && <span className="small muted"> Toimetaja: {p.reviewer_note}</span>}
              {editor && <> · <Link href={`/haldus/ettepanekud/${p.id}`}>vaata</Link></>}
            </li>
          ))}
        </ul>
      ) : <p className="muted">Ettepanekuid pole.</p>}
    </>
  );
}
