import { homeNews } from "@/lib/portal";
import { fmtDate } from "@/components/ui";

export const metadata = { title: "Head uudised" };

export default async function News() {
  const news = await homeNews(60);
  return (
    <>
      <h1>Head uudised</h1>
      <p className="muted">Igapäevaelu, kogukond, kultuur, sport, teadus ja head teod Eesti meediast. Poliitikat siin ei kajastata – see on leitav tavalisest otsingust.</p>
      {news.length ? (
        <div className="news">
          {news.map((n) => (
            <a key={n.url} className="item" href={n.url} rel="noopener" target="_blank">
              <div className="src">{n.source} · {fmtDate(n.published_at, true)}</div>
              <div className="t">{n.title}</div>
              {n.summary && <div className="small muted">{n.summary}</div>}
            </a>
          ))}
        </div>
      ) : <p>Uudisvood pole veel seadistatud.</p>}
    </>
  );
}
