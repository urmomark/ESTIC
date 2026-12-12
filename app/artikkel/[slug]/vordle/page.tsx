import Link from "next/link";
import { notFound } from "next/navigation";
import { getArticle, revisionByVersion } from "@/lib/articles";
import { diffRevisions, revisionText } from "@/lib/diff";
import { DiffView } from "@/components/diff";
import { first, type SP } from "@/components/ui";

export const metadata = { robots: { index: false } };

export default async function Compare({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SP }) {
  const { slug } = await params;
  const sp = await searchParams;
  const a = await getArticle(slug);
  if (!a || a.index_status === "removed") notFound();
  const va = Number(first(sp.a)), vb = Number(first(sp.b));
  const [ra, rb] = await Promise.all([revisionByVersion(a.id, va), revisionByVersion(a.id, vb)]);
  if (!ra || !rb) notFound();
  return (
    <>
      <p className="small"><Link href={`/artikkel/${slug}/ajalugu`}>← Ajalugu</Link></p>
      <h1>{a.title}: v{va} → v{vb}</h1>
      <p className="small muted"><del>Eemaldatud</del> · <ins>Lisatud</ins></p>
      <DiffView parts={diffRevisions(revisionText(ra), revisionText(rb))} />
    </>
  );
}
