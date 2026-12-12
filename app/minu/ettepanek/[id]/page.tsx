import { notFound } from "next/navigation";
import { listCategories, revisionById } from "@/lib/articles";
import { requireUser } from "@/lib/auth";
import { one } from "@/lib/db";
import { citationsToText } from "@/lib/validation";
import { ArticleFields } from "@/components/article-form";
import { Flash, type SP } from "@/components/ui";
import { resubmitAction } from "@/app/actions/proposals";

export const metadata = { title: "Muuda ettepanekut", robots: { index: false } };

export default async function EditProposal({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser("kasutaja", `/minu/ettepanek/${id}`);
  if (!/^\d+$/.test(id)) notFound();
  const p = await one<{ revision_id: string; author_id: string; status: string; reviewer_note: string | null; reason: string }>(
    `SELECT revision_id::text, author_id::text, status, reviewer_note, reason FROM edit_proposals WHERE id=$1`, [id]);
  if (!p || p.author_id !== user.id) notFound();
  const [r, cats] = await Promise.all([revisionById(p.revision_id), listCategories()]);
  if (!r) notFound();
  return (
    <>
      <h1>Muuda ettepanekut</h1>
      {p.reviewer_note && <p className="notice">Toimetaja märkus: {p.reviewer_note}</p>}
      <Flash sp={sp} />
      <form action={resubmitAction}>
        <input type="hidden" name="proposalId" value={id} />
        <ArticleFields categories={cats} d={{ title: r.title, intro: r.intro, content: r.content, citations: citationsToText(r.citations), categoryIds: r.category_ids }} />
        <p><button type="submit">Saada uuesti</button></p>
      </form>
    </>
  );
}
