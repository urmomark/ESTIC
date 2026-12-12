import { createHash } from "node:crypto";
import { one, pool, q } from "../db";
import { extractPage, looksLikeLoginUrl, normalizeUrl } from "./extract";
import { isAllowed, parseRobots, type RobotsRules } from "./robots";

/**
 * ESTICbot – viisakas veebiroomik.
 *  - austab robots.txt-i, Crawl-delay't, meta robots ja X-Robots-Tag päiseid;
 *  - vaikimisi 5 s paus sama domeeni päringute vahel, korraga üks päring domeeni kohta;
 *  - ei logi sisse, ei möödu piirangutest ega ignoreeri 401/403/429 vastuseid;
 *  - jätab vahele sisselogimise/konto lehed ja paroolivormiga lehed;
 *  - eemaldatud/blokeeritud domeene ja lehti uuesti ei loe.
 */
export type CrawlConfig = {
  userAgent: string;
  scopeSuffixes: string[];       // nt [".ee"]
  allowLocal: boolean;           // ainult testideks (localhost)
  newDomainStatus: "lubatud" | "ootel";
  maxDepth: number;
  maxPagesPerDomain: number;
  maxBytes: number;
  timeoutMs: number;
  recrawlDays: number;
  minTextChars: number;
};

export function configFromEnv(): CrawlConfig {
  const site = process.env.SITE_URL ?? "https://estic.ee";
  return {
    userAgent: `ESTICbot/0.1 (+${site}/bot)`,
    scopeSuffixes: (process.env.CRAWL_SCOPE ?? ".ee").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
    allowLocal: process.env.CRAWL_ALLOW_LOCAL === "true",
    newDomainStatus: process.env.CRAWL_NEW_DOMAINS === "ootel" ? "ootel" : "lubatud",
    maxDepth: Number(process.env.CRAWL_MAX_DEPTH ?? 6),
    maxPagesPerDomain: Number(process.env.CRAWL_MAX_PAGES_PER_DOMAIN ?? 5000),
    maxBytes: 2 * 1024 * 1024,
    timeoutMs: 15_000,
    recrawlDays: Number(process.env.CRAWL_RECRAWL_DAYS ?? 14),
    minTextChars: 200,
  };
}

export function inScope(url: string, cfg: CrawlConfig): boolean {
  const u = new URL(url);
  const host = u.hostname;
  if (cfg.allowLocal && (host === "localhost" || host === "127.0.0.1")) return true;
  if (host === "localhost" || /^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(":")) return false; // IP-d ja sisevõrk välja
  return cfg.scopeSuffixes.some((s) => host === s.replace(/^\./, "") || host.endsWith(s));
}

function hostKey(url: string) {
  const u = new URL(url);
  return u.port ? `${u.hostname}:${u.port}` : u.hostname;
}

/** Lisa URL järjekorda (kui see on ulatuses ja domeen pole blokeeritud). */
export async function enqueue(url: string, depth: number, cfg: CrawlConfig): Promise<boolean> {
  const norm = normalizeUrl(url, url);
  if (!norm || !inScope(norm, cfg) || looksLikeLoginUrl(norm) || depth > cfg.maxDepth) return false;
  const host = hostKey(norm);
  const d = await one<{ id: string; status: string; pages: number }>(
    `WITH ins AS (
       INSERT INTO web_domains (host, status) VALUES ($1, $2) ON CONFLICT (host) DO NOTHING RETURNING id, status
     )
     SELECT id::text, status::text, 0 AS pages FROM ins
     UNION ALL
     SELECT id::text, status::text, (SELECT count(*)::int FROM web_pages WHERE domain_id = web_domains.id) FROM web_domains WHERE host = $1`,
    [host, cfg.newDomainStatus],
  );
  if (!d || d.status === "blokeeritud" || d.pages >= cfg.maxPagesPerDomain) return false;
  const r = await q(`INSERT INTO web_pages (url, domain_id, depth) VALUES ($1,$2,$3) ON CONFLICT (url) DO NOTHING RETURNING id`, [norm, d.id, depth]);
  return r.length > 0;
}

type Job = { id: string; url: string; depth: number; domain_id: string; host: string; robots_txt: string | null; robots_fetched_at: Date | null };

/** Võta järgmine töö: domeen lubatud, viisakuspaus möödas, keegi teine sama domeeni ei loe. */
async function claimJob(): Promise<Job | null> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const res = await client.query<Job>(
      `SELECT p.id::text, p.url, p.depth, d.id::text AS domain_id, d.host, d.robots_txt, d.robots_fetched_at
         FROM web_pages p JOIN web_domains d ON d.id = p.domain_id
        WHERE d.status = 'lubatud'
          AND ((p.status = 'jarjekorras') OR (p.status IN ('loetud','viga') AND p.next_fetch_at < now()))
          AND (d.last_fetch_at IS NULL OR d.last_fetch_at + make_interval(secs => d.crawl_delay_ms / 1000.0) < now())
        ORDER BY (p.status = 'jarjekorras') DESC, p.depth, p.next_fetch_at
        LIMIT 1
        FOR UPDATE OF p, d SKIP LOCKED`,
    );
    const job = res.rows[0] ?? null;
    if (job) await client.query(`UPDATE web_domains SET last_fetch_at = now() WHERE id = $1`, [job.domain_id]);
    await client.query("COMMIT");
    return job;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

async function fetchLimited(url: string, cfg: CrawlConfig): Promise<{ status: number; headers: Headers; body: string; finalUrl: string }> {
  let current = url;
  for (let hop = 0; hop < 5; hop++) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), cfg.timeoutMs);
    try {
      const res = await fetch(current, {
        redirect: "manual",
        signal: ctrl.signal,
        headers: { "User-Agent": cfg.userAgent, Accept: "text/html,application/xhtml+xml;q=0.9,text/plain;q=0.5", "Accept-Language": "et,en;q=0.5" },
      });
      if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
        const next = normalizeUrl(res.headers.get("location")!, current);
        if (!next || !inScope(next, cfg)) return { status: res.status, headers: res.headers, body: "", finalUrl: current };
        current = next;
        continue;
      }
      const reader = res.body?.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      if (reader) {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > cfg.maxBytes) { await reader.cancel(); break; }
          chunks.push(value);
        }
      }
      return { status: res.status, headers: res.headers, body: Buffer.concat(chunks).toString("utf8"), finalUrl: current };
    } finally {
      clearTimeout(t);
    }
  }
  throw new Error("Liiga palju ümbersuunamisi");
}

async function robotsFor(job: Job, cfg: CrawlConfig): Promise<RobotsRules> {
  const fresh = job.robots_fetched_at && Date.now() - new Date(job.robots_fetched_at).getTime() < 24 * 3600_000;
  let txt = job.robots_txt;
  if (!fresh) {
    const origin = new URL(job.url).origin;
    try {
      const r = await fetchLimited(`${origin}/robots.txt`, { ...cfg, maxBytes: 500_000 });
      if (r.status >= 200 && r.status < 300) txt = r.body;
      else if (r.status >= 400 && r.status < 500) txt = ""; // RFC 9309: 4xx → piiranguid pole
      else txt = "User-agent: *\nDisallow: /"; // 5xx → käsitle kõike keelatuna
    } catch {
      txt = "User-agent: *\nDisallow: /";
    }
    const rules = parseRobots(txt ?? "", "ESTICbot");
    const delay = Math.max(5000, rules.crawlDelayMs ?? 0);
    await q(`UPDATE web_domains SET robots_txt=$2, robots_fetched_at=now(), crawl_delay_ms=$3 WHERE id=$1`, [job.domain_id, txt, delay]);
  }
  return parseRobots(txt ?? "", "ESTICbot");
}

async function finish(job: Job, fields: Record<string, unknown>, cfg: CrawlConfig, retryDays?: number) {
  const keys = Object.keys(fields);
  const sets = keys.map((k, i) => `${k} = $${i + 2}`).join(", ");
  const days = retryDays ?? cfg.recrawlDays;
  await q(
    `UPDATE web_pages SET ${sets}${sets ? "," : ""} fetched_at = now(), next_fetch_at = now() + make_interval(days => ${Number(days)}) WHERE id = $1 AND status <> 'eemaldatud'`,
    [job.id, ...keys.map((k) => fields[k])],
  );
}

export type CrawlResult = { url: string; outcome: string };

/** Loe üks leht. Tagastab null, kui praegu pole ühtegi tööd. */
export async function crawlOne(cfg: CrawlConfig): Promise<CrawlResult | null> {
  const job = await claimJob();
  if (!job) return null;
  const path = new URL(job.url).pathname + new URL(job.url).search;
  const robots = await robotsFor(job, cfg);
  if (!isAllowed(robots, path)) {
    await finish(job, { status: "valistatud", error: "robots.txt keelab" }, cfg, 30);
    return { url: job.url, outcome: "robots.txt keelab" };
  }
  let res;
  try {
    res = await fetchLimited(job.url, cfg);
  } catch (e) {
    await finish(job, { status: "viga", error: String((e as Error).message).slice(0, 200) }, cfg, 3);
    return { url: job.url, outcome: "viga" };
  }
  if (res.status === 429 || res.status === 503) {
    // Server palub aeglustada: pikenda domeeni pausi
    await q(`UPDATE web_domains SET crawl_delay_ms = LEAST(crawl_delay_ms * 2, 300000) WHERE id=$1`, [job.domain_id]);
    await finish(job, { status: "viga", http_status: res.status, error: "aeglusta" }, cfg, 1);
    return { url: job.url, outcome: `HTTP ${res.status}` };
  }
  if (res.status === 401 || res.status === 403) {
    await finish(job, { status: "valistatud", http_status: res.status, error: "juurdepääs piiratud" }, cfg, 60);
    return { url: job.url, outcome: "juurdepääs piiratud – jäetakse vahele" };
  }
  if (res.status < 200 || res.status >= 300) {
    await finish(job, { status: "viga", http_status: res.status, error: `HTTP ${res.status}` }, cfg, 7);
    return { url: job.url, outcome: `HTTP ${res.status}` };
  }
  const ctype = res.headers.get("content-type") ?? "";
  if (!/text\/html|application\/xhtml/.test(ctype)) {
    await finish(job, { status: "valistatud", http_status: res.status, error: "pole HTML" }, cfg, 60);
    return { url: job.url, outcome: "pole HTML" };
  }
  const xRobots = (res.headers.get("x-robots-tag") ?? "").toLowerCase();
  const page = extractPage(res.body, res.finalUrl);
  const noindex = page.noindex || /noindex|none/.test(xRobots);
  const nofollow = page.nofollow || /nofollow|none/.test(xRobots);

  if (!nofollow && !page.hasPasswordField) {
    for (const link of page.links) await enqueue(link, job.depth + 1, cfg);
  }
  if (page.canonical && page.canonical !== job.url && inScope(page.canonical, cfg)) {
    await enqueue(page.canonical, job.depth, cfg);
  }
  if (noindex || page.hasPasswordField) {
    await finish(job, { status: "valistatud", http_status: res.status, error: page.hasPasswordField ? "sisselogimise leht" : "noindex", body_text: null }, cfg, 30);
    return { url: job.url, outcome: "noindex/sisselogimine – ei indekseerita" };
  }
  if (page.text.length < cfg.minTextChars) {
    await finish(job, { status: "valistatud", http_status: res.status, error: "liiga vähe sisu", body_text: null }, cfg, 30);
    return { url: job.url, outcome: "liiga vähe sisu" };
  }
  const hash = createHash("sha256").update(page.text).digest("hex");
  const dup = await one(`SELECT 1 FROM web_pages WHERE content_hash=$1 AND id<>$2 AND status='loetud'`, [hash, job.id]);
  if (dup) {
    await finish(job, { status: "valistatud", http_status: res.status, error: "duplikaat", content_hash: hash, body_text: null }, cfg, 30);
    return { url: job.url, outcome: "duplikaat" };
  }
  await finish(job, {
    status: "loetud", http_status: res.status, title: page.title, description: page.description,
    body_text: page.text, lang: page.lang, content_hash: hash, error: null,
  }, cfg);
  return { url: job.url, outcome: "indekseeritud" };
}
