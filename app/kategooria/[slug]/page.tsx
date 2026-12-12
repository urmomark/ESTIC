import Link from "next/link";
import { notFound } from "next/navigation";
import { articlesInCategory, listCategories } from "@/lib/articles";
import { fmtDate } from "@/components/ui";

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const cat = (await listCategories()).find((c) => c.slug === slug);
  if (!cat) notFound();
  const arts = await articlesInCategory(slug);
  return (
    <>
      <p className="small"><Link href="/entsuklopeedia">Entsüklopeedia</Link> ›</p>
      <h1>{cat.name}</h1>
      <p className="muted">{cat.description}</p>
      {arts.length ? (
        <ol className="results">
          {arts.map((a) => (
            <li key={a.slug}>
              <Link className="result-title" href={`/artikkel/${a.slug}`}>{a.title}</Link>
              <p>{a.intro}</p>
              <div className="result-meta">Viimane kinnitatud muudatus {fmtDate(a.published_at)}</div>
            </li>
          ))}
        </ol>
      ) : <p>Selles kategoorias pole veel artikleid. <Link href="/uus-artikkel">Paku esimest!</Link></p>}
    </>
  );
}
