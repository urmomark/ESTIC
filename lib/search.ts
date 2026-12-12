import "server-only";
import { q } from "./db";

/** Muudab kasutaja päringu ohutuks prefiksotsingu tsquery'ks (ainult tähed ja numbrid). */
export function toTsQuery(input: string): string | null {
  const tokens = (input.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).slice(0, 8);
  if (!tokens.length) return null;
  return tokens.map((t) => `${t}:*`).join(" & ");
}

// ts_headline märgendid; kasutajaliides asendab need <mark> elementidega pärast HTML-i escape'imist.
export const HL_START = "⟦";
export const HL_END = "⟧";
const HL_OPTS = `StartSel=${HL_START}, StopSel=${HL_END}, MaxWords=35, MinWords=15, MaxFragments=2, FragmentDelimiter=" … "`;

export type ArticleHit = { slug: string; title: string; intro: string; snippet: string; published_at: Date | null; categories: string | null; rank: number };
export type WebHit = { url: string; title: string | null; snippet: string; host: string; trust: number; fetched_at: Date | null; rank: number };
export type CompanyHit = { registry_code: string; name: string; legal_form: string | null; status: string | null; address: string | null; activity: string | null };

export async function searchArticles(query: string, limit = 10, offset = 0): Promise<ArticleHit[]> {
  const tsq = toTsQuery(query);
  if (!tsq) return [];
  const rows = await q<ArticleHit>(
    `SELECT a.slug, a.title, a.intro, a.published_at,
            ts_headline('simple', a.intro || ' ' || a.content, to_tsquery('simple', $1), '${HL_OPTS}') AS snippet,
            (SELECT string_agg(c.name, ', ' ORDER BY c.sort_order) FROM article_categories ac JOIN categories c ON c.id = ac.category_id WHERE ac.article_id = a.id) AS categories,
            ts_rank_cd(a.search_vector, to_tsquery('simple', $1)) + CASE WHEN lower(a.title) = lower($2) THEN 10 ELSE 0 END AS rank
       FROM articles a
      WHERE a.status = 'avaldatud' AND a.index_status = 'indexed'
        AND a.search_vector @@ to_tsquery('simple', $1)
      ORDER BY rank DESC, a.title LIMIT $3 OFFSET $4`,
    [tsq, query.trim(), limit, offset],
  );
  if (rows.length || offset > 0) return rows;
  // Kirjavigade korral: sarnaseima pealkirjaga artiklid (pg_trgm)
  return q<ArticleHit>(
    `SELECT a.slug, a.title, a.intro, a.intro AS snippet, a.published_at, NULL AS categories, similarity(lower(a.title), lower($1)) AS rank
       FROM articles a
      WHERE a.status = 'avaldatud' AND a.index_status = 'indexed' AND similarity(lower(a.title), lower($1)) > 0.3
      ORDER BY rank DESC LIMIT $2`,
    [query.trim(), limit],
  );
}

export async function searchWeb(query: string, limit = 10, offset = 0): Promise<{ hits: WebHit[]; total: number }> {
  const tsq = toTsQuery(query);
  if (!tsq) return { hits: [], total: 0 };
  const hits = await q<WebHit & { total: number }>(
    `WITH m AS (
       SELECT p.id, p.url, p.title, p.body_text, p.description, p.fetched_at, d.host, d.trust,
              ts_rank_cd(p.search_vector, to_tsquery('simple', $1)) * (1 + d.trust * 0.5) AS rank
         FROM web_pages p JOIN web_domains d ON d.id = p.domain_id
        WHERE p.status = 'loetud' AND d.status = 'lubatud'
          AND p.search_vector @@ to_tsquery('simple', $1)
     )
     SELECT url, title, host, trust, fetched_at, rank, count(*) OVER ()::int AS total,
            ts_headline('simple', coalesce(description,'') || ' ' || left(body_text, 20000), to_tsquery('simple', $1), '${HL_OPTS}') AS snippet
       FROM m ORDER BY rank DESC, url LIMIT $2 OFFSET $3`,
    [tsq, limit, offset],
  );
  return { hits, total: hits[0]?.total ?? 0 };
}

export async function searchCompanies(query: string, limit = 5): Promise<CompanyHit[]> {
  const trimmed = query.trim();
  if (/^\d{8}$/.test(trimmed)) {
    return q<CompanyHit>(`SELECT registry_code, name, legal_form, status, address, activity FROM companies WHERE registry_code=$1 AND index_status='indexed'`, [trimmed]);
  }
  const tsq = toTsQuery(query);
  if (!tsq) return [];
  return q<CompanyHit>(
    `SELECT registry_code, name, legal_form, status, address, activity
       FROM companies
      WHERE index_status='indexed' AND search_vector @@ to_tsquery('simple', $1)
      ORDER BY ts_rank_cd(search_vector, to_tsquery('simple', $1)) DESC, similarity(lower(name), lower($2)) DESC
      LIMIT $3`,
    [tsq, trimmed, limit],
  );
}
