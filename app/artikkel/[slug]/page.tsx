import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getArticleCategories, getCitations, getPublicArticle } from "@/lib/articles";
import { renderArticle } from "@/lib/content";
import { Flash, fmtDate, type SP } from "@/components/ui";

type P = { params: Promise<{ slug: string }>; searchParams: SP };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const a = await getPublicArticle((await params).slug);
  if (!a) return { title: "Artiklit ei leitud" };
  return {
    title: a.title,
    description: a.intro.slice(0, 160),
    alternates: { canonical: `/artikkel/${a.slug}` },
    robots: a.index_status === "indexed" ? undefined : { index: false },
  };
}

export default async function ArticlePage({ params, searchParams }: P) {
  const { slug } = await params;
  const sp = await searchParams;
  const a = await getPublicArticle(slug);
  if (!a) notFound();
  const [cites, cats] = await Promise.all([getCitations(a.id), getArticleCategories(a.id)]);
  const { html, toc } = renderArticle(a.content, cites.length);
  return (
    <article>
      <Flash sp={sp} />
      <div className="article-head">
        <p className="small">
          <Link href="/entsuklopeedia">Entsüklopeedia</Link>
          {cats.map((c) => <span key={c.slug}> › <Link href={`/kategooria/${c.slug}`}>{c.name}</Link></span>)}
        </p>
        <h1>{a.title}</h1>
        <div className="article-tools">
          <span className="muted">Versioon {a.current_version} · kinnitatud {fmtDate(a.published_at, true)}</span>
          <Link href={`/artikkel/${a.slug}/ajalugu`}>Muudatuste ajalugu</Link>
          <Link href={`/artikkel/${a.slug}/muuda`}>Paku parandust</Link>
          <Link href={`/teata?artikkel=${a.slug}&tuup=artikkel`}>Teata probleemist</Link>
        </div>
      </div>
      {a.index_status === "hidden" && (
        <p className="notice" role="note">See artikkel on kontrolli ajaks otsingutulemustest eemaldatud.</p>
      )}
      <p className="intro">{a.intro}</p>
      {toc.length > 1 && (
        <nav className="toc" aria-labelledby="sisukord">
          <strong id="sisukord">Sisukord</strong>
          <ol>
            {toc.map((t) => <li key={t.id} className={t.level === 3 ? "l3" : undefined}><a href={`#${t.id}`}>{t.text}</a></li>)}
          </ol>
        </nav>
      )}
      {/* html on puhastatud lib/content.ts renderArticle() kaudu (lubatud siltide nimekiri) */}
      <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />
      <section aria-labelledby="viited">
        <h2 id="viited">Viited ja allikad</h2>
        {cites.length ? (
          <ol className="refs">
            {cites.map((c) => (
              <li key={c.position} id={`viide-${c.position}`}>
                {c.url ? <a href={c.url} rel="noopener nofollow" target="_blank">{c.text}</a> : c.text}
                {c.accessed_on && <span className="small muted"> (vaadatud {fmtDate(c.accessed_on)})</span>}
                {" "}<a href={`#viitemark-${c.position}`} className="small" aria-label="Tagasi teksti juurde">↑</a>
              </li>
            ))}
          </ol>
        ) : <p className="notice">Sellel artiklil pole veel allikaid. <Link href={`/artikkel/${a.slug}/muuda`}>Lisa allikas</Link>.</p>}
      </section>
      <section aria-labelledby="arutelu" className="card small">
        <h2 id="arutelu" className="small">Arutelu ja parandused</h2>
        <p>Kas märkasid viga või puuduvat allikat? <Link href={`/artikkel/${a.slug}/muuda`}>Tee muudatusettepanek</Link> – toimetaja vaatab selle üle. Vaata ka <Link href={`/artikkel/${a.slug}/ajalugu`}>varasemaid ettepanekuid ja versioone</Link>.</p>
        <p>Isikuandmete, autoriõiguse või ebatäpsuse probleemi korral <Link href={`/teata?artikkel=${a.slug}&tuup=artikkel`}>saada teavitus</Link>. Teataja kontaktandmeid ei avaldata.</p>
      </section>
    </article>
  );
}
