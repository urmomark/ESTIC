import "server-only";
import { q } from "./db";
import { toTsQuery } from "./search";

export type NewsItem = { url: string; title: string; summary: string | null; published_at: Date | null; source: string };

/** Avalehe uudisvoog: positiivsed/igapäevased, ilma poliitikata; toimetaja esiletõstetud eespool. */
export async function homeNews(limit = 9) {
  return q<NewsItem>(
    `SELECT n.url, n.title, n.summary, n.published_at, f.name AS source
       FROM news_items n JOIN news_feeds f ON f.id = n.feed_id
      WHERE f.terms_status = 'lubatud' AND n.state <> 'peidetud'
        AND (n.state = 'esile_tostetud' OR (n.score > 0 AND NOT n.is_political))
      ORDER BY (n.state = 'esile_tostetud') DESC, n.published_at DESC NULLS LAST LIMIT $1`,
    [limit],
  );
}

export type WeatherNow = { slug: string; name: string; temp_c: number | null; wind_ms: number | null; precip_mm: number | null; symbol: string | null; valid_from: Date };

/** Iga asukoha lähim prognoosipunkt praegusest hetkest. */
export async function weatherNow() {
  return q<WeatherNow>(
    `SELECT DISTINCT ON (l.id) l.slug, l.name, f.temp_c::float, f.wind_ms::float, f.precip_mm::float, f.symbol, f.valid_from
       FROM weather_locations l JOIN weather_forecasts f ON f.location_id = l.id
      WHERE f.valid_from >= now() - interval '1 hour'
      ORDER BY l.id, f.valid_from`,
  );
}

export async function weatherFor(slug: string) {
  return q<{ valid_from: Date; temp_c: number | null; wind_ms: number | null; precip_mm: number | null; symbol: string | null }>(
    `SELECT f.valid_from, f.temp_c::float, f.wind_ms::float, f.precip_mm::float, f.symbol
       FROM weather_forecasts f JOIN weather_locations l ON l.id = f.location_id
      WHERE l.slug = $1 AND f.valid_from >= now() - interval '1 hour' ORDER BY f.valid_from LIMIT 48`,
    [slug],
  );
}

export async function weatherLocations() {
  return q<{ slug: string; name: string }>(`SELECT slug, name FROM weather_locations ORDER BY name`);
}

export type PriceRow = { product: string; product_id: string; store: string; price_eur: number; unit_price_eur: number | null; unit: string; is_campaign: boolean; price_date: Date; rank: number };

/** Tänased (viimased) hinnad tootele kõikides poodides, odavaim esimesena. */
export async function cheapestFor(query: string, products = 5) {
  const tsq = toTsQuery(query);
  if (!tsq) return [];
  return q<PriceRow>(
    `WITH p AS (
       SELECT id, name, unit FROM products WHERE search_vector @@ to_tsquery('simple', $1)
       ORDER BY similarity(lower(name), lower($2)) DESC LIMIT $3
     ), latest AS (
       SELECT DISTINCT ON (pr.store_id, pr.product_id) pr.*, s.name AS store
         FROM prices pr JOIN stores s ON s.id = pr.store_id JOIN p ON p.id = pr.product_id
        WHERE s.terms_status = 'lubatud' AND pr.price_date >= current_date - 3
        ORDER BY pr.store_id, pr.product_id, pr.price_date DESC
     )
     SELECT p.name AS product, p.id::text AS product_id, l.store, l.price_eur::float, l.unit_price_eur::float, p.unit, l.is_campaign, l.price_date,
            rank() OVER (PARTITION BY p.id ORDER BY l.price_eur) AS rank
       FROM latest l JOIN p ON p.id = l.product_id
      ORDER BY p.name, l.price_eur`,
    [tsq, query.trim(), products],
  );
}

/** Avalehe "päeva parimad pakkumised": suurim vahe kalleima ja odavaima poe vahel. */
export async function bestDeals(limit = 6) {
  return q<{ product: string; store: string; price_eur: number; max_eur: number }>(
    `WITH latest AS (
       SELECT DISTINCT ON (pr.store_id, pr.product_id) pr.product_id, pr.price_eur, s.name AS store
         FROM prices pr JOIN stores s ON s.id = pr.store_id
        WHERE s.terms_status = 'lubatud' AND pr.price_date >= current_date - 3
        ORDER BY pr.store_id, pr.product_id, pr.price_date DESC
     ), agg AS (
       SELECT product_id, min(price_eur) AS mn, max(price_eur) AS mx, count(*) AS n FROM latest GROUP BY product_id HAVING count(*) > 1
     )
     SELECT p.name AS product, (SELECT l.store FROM latest l WHERE l.product_id = a.product_id ORDER BY l.price_eur LIMIT 1) AS store,
            a.mn::float AS price_eur, a.mx::float AS max_eur
       FROM agg a JOIN products p ON p.id = a.product_id
      ORDER BY (a.mx - a.mn) / a.mx DESC LIMIT $1`,
    [limit],
  );
}

export async function storeCheapestBasket() {
  // Lihtne ostukorv: tooted, mis on olemas kõigis poodides; summa poe kaupa
  return q<{ store: string; total: number; items: number }>(
    `WITH latest AS (
       SELECT DISTINCT ON (pr.store_id, pr.product_id) pr.product_id, pr.store_id, pr.price_eur
         FROM prices pr JOIN stores s ON s.id = pr.store_id
        WHERE s.terms_status = 'lubatud' AND pr.price_date >= current_date - 3
        ORDER BY pr.store_id, pr.product_id, pr.price_date DESC
     ), common AS (
       SELECT product_id FROM latest GROUP BY product_id HAVING count(*) = (SELECT count(DISTINCT store_id) FROM latest)
     )
     SELECT s.name AS store, sum(l.price_eur)::float AS total, count(*)::int AS items
       FROM latest l JOIN common c USING (product_id) JOIN stores s ON s.id = l.store_id
      GROUP BY s.name ORDER BY total`,
  );
}
