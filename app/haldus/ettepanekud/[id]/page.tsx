import Link from "next/link";
import { notFound } from "next/navigation";
import { one } from "@/lib/db";
import { revisionById, revisionByVersion } from "@/lib/articles";
import { renderArticle } from "@/lib/content";
import { diffRevisions, revisionText } from "@/lib/diff";
import { AdminNav } from "@/components/admin-nav";
import { DiffView } from "@/components/diff";
import { Flash, fmtDate, type SP } from "@/components/ui";
import { reviewAction } from "@/app/actions/review";

export default async function ReviewPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^\d+$/.test(id)) notFound();
  const p = await one<{ id: string; article_id: string; revision_id: string; base_version: number | null; reason: string; status: string; reviewer_note: string | null; created_at: Date; author: string; slug: string; current_version: number | null }>(
    `SELECT p.id::text, p.article_id::text, p.revision_id::text, p.base_version, p.reason, p.status, p.reviewer_note, p.created_at,
            u.display_name AS author, a.slug, a.current_version
       FROM edit_proposals p JOIN users u ON u.id = p.author_id JOIN articles a ON a.id = p.article_id WHERE p.id = $1`, [id]);
  if (!p) notFound();
  const rev = await revisionById(p.revision_id);
  if (!rev) notFound();
  const current = p.current_version ? await revisionByVersion(p.article_id, p.current_version) : null;
  const parts = diffRevisions(current ? revisionText(current) : "", revisionText(rev));
  const { html } = renderArticle(rev.content, rev.citations.length);
  const flagged = p.reason.includes("[Automaatne märge");
  const open = p.status === "ootel" || p.status === "vajab_tapsustust";
  return (
    <>
      <h1>Ettepanek: {rev.title}</h1>
      <AdminNav active="/haldus/ettepanekud" />
      <Flash sp={sp} />
      <p className="small">Autor <strong>{p.author}</strong> · {fmtDate(p.created_at, true)} · olek <span className="badge">{p.status}</span> · <Link href={`/artikkel/${p.slug}/ajalugu`}>artikli ajalugu</Link></p>
      {p.base_version !== null && p.base_version !== p.current_version && (
        <p className="notice">Ettepanek tehti versiooni v{p.base_version} pealt, kehtiv on v{p.current_version}. Allolev võrdlus näitab erinevust kehtiva versiooniga – kontrolli, et vahepealseid muudatusi üle ei kirjutataks.</p>
      )}
      {flagged && <p className="flash flash-err">Automaatne kontroll leidis tundlikke märksõnu. Kontrolli, et sisu ei sisaldaks süüteo- või eriliiki isikuandmeid.</p>}
      <h2>Kokkuvõte ja põhjendus</h2>
      <p><strong>{rev.summary}</strong></p>
      <p className="diff">{p.reason || "–"}</p>
      <h2>Võrdlus {current ? `kehtiva versiooniga v${current.version}` : "(uus artikkel)"}</h2>
      <DiffView parts={parts} />
      <details><summary>Eelvaade</summary><div className="card prose"><p className="intro">{rev.intro}</p><div dangerouslySetInnerHTML={{ __html: html }} /></div></details>
      {open && (
        <form action={reviewAction} className="card">
          <input type="hidden" name="proposalId" value={p.id} />
          <input type="hidden" name="flagCheck" value={flagged ? "nouab" : ""} />
          <label htmlFor="note">Märkus autorile (kohustuslik tagasilükkamisel ja täpsustamisel)</label>
          <textarea id="note" name="note" rows={3} maxLength={2000} />
          {flagged && <label className="checks"><input type="checkbox" name="kinnitan" value="jah" /> Kontrollisin: sisu vastab toimetamisreeglitele</label>}
          <p className="row">
            <button type="submit" name="otsus" value="kinnita">Kinnita ja avalda</button>
            <button type="submit" name="otsus" value="tapsusta" className="secondary">Palu täpsustust</button>
            <button type="submit" name="otsus" value="lykka" className="danger">Lükka tagasi</button>
          </p>
        </form>
      )}
      {p.reviewer_note && <p>Toimetaja märkus: {p.reviewer_note}</p>}
    </>
  );
}
