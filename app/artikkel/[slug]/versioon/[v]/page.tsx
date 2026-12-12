import Link from "next/link";
import { notFound } from "next/navigation";
import { getArticle, revisionByVersion } from "@/lib/articles";
import { renderArticle } from "@/lib/content";
import { fmtDate } from "@/components/ui";

export const metadata = { robots: { index: false } };

export default async function VersionPage({ params }: { params: Promise<{ slug: string; v: string }> }) {
  const { slug, v } = await params;
  const a = await getArticle(slug);
  if (!a || a.index_status === "removed") notFound();
  const r = await revisionByVersion(a.id, Number(v));
  if (!r) notFound();
  const { html } = renderArticle(r.content, r.citations.length);
  return (
    <article>
      <p className="notice">Vaatad artikli vana versiooni v{r.version} ({fmtDate(r.published_at, true)}, autor {r.author_name ?? "–"}). <Link href={`/artikkel/${slug}`}>Ava kehtiv versioon</Link>.</p>
      <h1>{r.title}</h1>
      <p className="intro">{r.intro}</p>
      <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />
      <h2>Viited</h2>
      <ol className="refs">
        {r.citations.map((c, i) => <li key={i} id={`viide-${i + 1}`}>{c.url ? <a href={c.url} rel="noopener nofollow">{c.text}</a> : c.text}</li>)}
      </ol>
    </article>
  );
}
