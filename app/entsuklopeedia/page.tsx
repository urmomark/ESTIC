import type { Metadata } from "next";
import Link from "next/link";
import { listCategories, recentArticles } from "@/lib/articles";
import { fmtDate } from "@/components/ui";

export const metadata: Metadata = { title: "Entsüklopeedia" };

export default async function Encyclopedia() {
  const [cats, recent] = await Promise.all([listCategories(), recentArticles(12)]);
  return (
    <>
      <h1>ESTIC entsüklopeedia</h1>
      <p className="intro">Eestikeelsed artiklid Eesti paikadest, ajaloost, ühiskonnast, asutustest, ettevõtlusest ja avalikest teenustest. Iga väite juures on allikas ning iga muudatus on ajaloos nähtav.</p>
      <form className="search" action="/otsing">
        <input type="hidden" name="t" value="entsuklopeedia" />
        <label htmlFor="eq" className="sr-only">Otsi entsüklopeediast</label>
        <input id="eq" type="search" name="q" placeholder="Otsi artiklitest…" maxLength={200} />
        <button type="submit">Otsi</button>
      </form>
      <p className="row small"><Link href="/juhuslik">Juhuslik artikkel</Link> · <Link href="/uus-artikkel">Paku uut artiklit</Link> · <Link href="/panusta">Kuidas panustada?</Link></p>
      <h2>Kategooriad</h2>
      <div className="grid">
        {cats.map((c) => (
          <div className="card" key={c.slug}>
            <h3><Link href={`/kategooria/${c.slug}`}>{c.name}</Link></h3>
            <p className="small muted">{c.description} · {c.count} artiklit</p>
          </div>
        ))}
      </div>
      <h2>Viimati uuendatud</h2>
      <ul>
        {recent.map((a) => <li key={a.slug}><Link href={`/artikkel/${a.slug}`}>{a.title}</Link> <span className="small muted">{fmtDate(a.published_at)}</span></li>)}
      </ul>
    </>
  );
}
