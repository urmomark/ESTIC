import Link from "next/link";
import { one } from "@/lib/db";
import { AdminNav } from "@/components/admin-nav";
import { Flash, type SP } from "@/components/ui";

export default async function Dashboard({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const s = await one<Record<string, number>>(`SELECT
    (SELECT count(*)::int FROM edit_proposals WHERE status='ootel') AS proposals,
    (SELECT count(*)::int FROM reports WHERE status IN ('uus','menetluses')) AS reports,
    (SELECT count(*)::int FROM articles WHERE status='avaldatud') AS articles,
    (SELECT count(*)::int FROM web_pages WHERE status='loetud') AS pages,
    (SELECT count(*)::int FROM web_pages WHERE status='jarjekorras') AS queued,
    (SELECT count(*)::int FROM web_domains WHERE status='lubatud') AS domains,
    (SELECT count(*)::int FROM companies) AS companies,
    (SELECT count(*)::int FROM news_items) AS news,
    (SELECT count(*)::int FROM prices WHERE price_date = current_date) AS prices_today`);
  const card = (label: string, v: number | undefined, href: string) => (
    <div className="card"><div className="small muted">{label}</div><div className="t"><Link href={href}><strong>{v ?? 0}</strong></Link></div></div>
  );
  return (
    <>
      <h1>Haldus</h1>
      <AdminNav active="/haldus" />
      <Flash sp={sp} />
      <div className="grid">
        {card("Ootel ettepanekud", s?.proposals, "/haldus/ettepanekud")}
        {card("Lahendamata teated", s?.reports, "/haldus/teated")}
        {card("Avaldatud artiklid", s?.articles, "/haldus/artiklid")}
        {card("Indekseeritud veebilehed", s?.pages, "/haldus/domeenid")}
        {card("Roomiku järjekord", s?.queued, "/haldus/domeenid")}
        {card("Lubatud domeenid", s?.domains, "/haldus/domeenid")}
        {card("Ettevõtted", s?.companies, "/haldus/allikad")}
        {card("Uudised", s?.news, "/haldus/allikad")}
        {card("Tänased hinnad", s?.prices_today, "/haldus/allikad")}
      </div>
    </>
  );
}
