import "server-only";
import type { PoolClient } from "pg";
import { one, q, tx } from "./db";
import { audit } from "./audit";
import { guardContent } from "./content";
import { UserError } from "./forms";
import type { CitationInput } from "./validation";
import { makeSlug } from "./validation";

export type Article = {
  id: string; slug: string; title: string; intro: string; content: string;
  status: string; index_status: string; index_note: string | null;
  current_version: number | null; published_at: Date | null;
};
export type Citation = { position: number; text: string; url: string | null; accessed_on: string | null };
export type Category = { id: string; slug: string; name: string; description: string };

const PUBLIC = `a.status = 'avaldatud' AND a.index_status <> 'removed'`;

export async function getArticle(slug: string) {
  return one<Article>(`SELECT * FROM articles WHERE slug = $1`, [slug]);
}

export async function getPublicArticle(slug: string) {
  return one<Article>(`SELECT a.* FROM articles a WHERE a.slug = $1 AND ${PUBLIC}`, [slug]);
}

export async function getCitations(articleId: string) {
  return q<Citation>(
    `SELECT position, text, url, to_char(accessed_on,'YYYY-MM-DD') AS accessed_on
       FROM source_citations WHERE article_id = $1 ORDER BY position`,
    [articleId],
  );
}

export async function getArticleCategories(articleId: string) {
  return q<Category>(
    `SELECT c.id::text, c.slug, c.name, c.description FROM categories c
       JOIN article_categories ac ON ac.category_id = c.id WHERE ac.article_id = $1 ORDER BY c.sort_order, c.name`,
    [articleId],
  );
}

export async function listCategories() {
  return q<Category & { count: number }>(
    `SELECT c.id::text, c.slug, c.name, c.description,
            (SELECT count(*)::int FROM article_categories ac JOIN articles a ON a.id = ac.article_id
              WHERE ac.category_id = c.id AND ${PUBLIC}) AS count
       FROM categories c ORDER BY c.sort_order, c.name`,
  );
}

export async function articlesInCategory(slug: string) {
  return q<Article>(
    `SELECT a.* FROM articles a JOIN article_categories ac ON ac.article_id = a.id
       JOIN categories c ON c.id = ac.category_id
      WHERE c.slug = $1 AND ${PUBLIC} ORDER BY a.title`,
    [slug],
  );
}

export async function recentArticles(limit = 6) {
  return q<Article>(`SELECT a.* FROM articles a WHERE ${PUBLIC} ORDER BY a.published_at DESC NULLS LAST LIMIT $1`, [limit]);
}

export async function randomArticleSlug() {
  const r = await one<{ slug: string }>(`SELECT a.slug FROM articles a WHERE ${PUBLIC} AND a.index_status = 'indexed' ORDER BY random() LIMIT 1`);
  return r?.slug ?? null;
}

export type RevisionRow = {
  id: string; version: number | null; title: string; intro: string; content: string;
  citations: CitationInput[]; category_ids: string[]; summary: string; status: string;
  author_name: string | null; author_id: string | null; reviewer_name: string | null;
  restored_from_version: number | null; created_at: Date; published_at: Date | null;
};

const REV_SELECT = `SELECT r.id::text, r.version, r.title, r.intro, r.content, r.citations,
  r.category_ids::text[] AS category_ids, r.summary, r.status, r.restored_from_version,
  r.created_at, r.published_at, r.author_id::text,
  au.display_name AS author_name, rv.display_name AS reviewer_name
  FROM article_revisions r
  LEFT JOIN users au ON au.id = r.author_id
  LEFT JOIN users rv ON rv.id = r.reviewer_id`;

export async function publishedRevisions(articleId: string) {
  return q<RevisionRow>(`${REV_SELECT} WHERE r.article_id = $1 AND r.version IS NOT NULL ORDER BY r.version DESC`, [articleId]);
}
export async function revisionByVersion(articleId: string, version: number) {
  return one<RevisionRow>(`${REV_SELECT} WHERE r.article_id = $1 AND r.version = $2`, [articleId, version]);
}
export async function revisionById(id: string) {
  return one<RevisionRow & { article_id: string }>(`${REV_SELECT.replace("SELECT ", "SELECT r.article_id::text, ")} WHERE r.id = $1`, [id]);
}

// ---------------------------------------------------------------------------
// Muudatusettepanekud
// ---------------------------------------------------------------------------

export type ProposalData = {
  title: string; intro: string; content: string; summary: string; reason: string;
  categoryIds: number[]; citations: CitationInput[];
};

async function assertAllowedContent(data: ProposalData, db: Pick<PoolClient, "query">) {
  const text = [data.title, data.intro, data.content, ...data.citations.map((c) => c.text)].join("\n");
  const g = guardContent(text);
  if (g.blocked.length) throw new UserError(g.blocked.join(" "));
  // Keelatud allikad (source_policies.status = 'keelatud')
  const hosts = data.citations.flatMap((c) => (c.url ? [new URL(c.url).hostname.replace(/^www\./, "")] : []));
  if (hosts.length) {
    const bad = await db.query<{ domain: string }>(
      `SELECT domain FROM source_policies WHERE status = 'keelatud' AND domain = ANY($1::text[])`,
      [hosts],
    );
    if (bad.rows.length) throw new UserError(`Allikas ei ole lubatud: ${bad.rows.map((r) => r.domain).join(", ")}.`);
  }
  return g.flagged;
}

export async function createProposal(userId: string, articleSlug: string | null, data: ProposalData) {
  return tx(async (db) => {
    const flagged = await assertAllowedContent(data, db);
    let articleId: string;
    let baseVersion: number | null = null;
    let isNew = false;
    if (articleSlug) {
      const a = await one<Article>(`SELECT * FROM articles WHERE slug = $1 AND index_status <> 'removed'`, [articleSlug], db);
      if (!a) throw new UserError("Artiklit ei leitud.");
      articleId = a.id;
      baseVersion = a.current_version;
    } else {
      isNew = true;
      const base = makeSlug(data.title);
      let slug = base;
      for (let i = 2; await one(`SELECT 1 FROM articles WHERE slug = $1`, [slug], db); i++) slug = `${base}-${i}`;
      const a = await one<{ id: string }>(
        `INSERT INTO articles (slug, title, intro, content, status) VALUES ($1,$2,$3,'','mustand') RETURNING id::text`,
        [slug, data.title, data.intro],
        db,
      );
      articleId = a!.id;
    }
    const rev = await one<{ id: string }>(
      `INSERT INTO article_revisions (article_id, title, intro, content, citations, category_ids, summary, author_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id::text`,
      [articleId, data.title, data.intro, data.content, JSON.stringify(data.citations), data.categoryIds, data.summary, userId],
      db,
    );
    const reason = flagged.length
      ? `${data.reason}\n\n[Automaatne märge: sisaldab tundlikke märksõnu (${flagged.join(", ")}). Kontrolli enne avaldamist.]`
      : data.reason;
    const p = await one<{ id: string }>(
      `INSERT INTO edit_proposals (article_id, revision_id, base_version, is_new_article, reason, author_id)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id::text`,
      [articleId, rev!.id, baseVersion, isNew, reason, userId],
      db,
    );
    return p!.id;
  });
}

export async function updateProposalByAuthor(userId: string, proposalId: string, data: ProposalData) {
  return tx(async (db) => {
    const p = await one<{ revision_id: string; status: string; author_id: string }>(
      `SELECT revision_id::text, status, author_id::text FROM edit_proposals WHERE id = $1 FOR UPDATE`, [proposalId], db);
    if (!p || p.author_id !== userId) throw new UserError("Ettepanekut ei leitud.");
    if (p.status !== "vajab_tapsustust" && p.status !== "ootel") throw new UserError("Seda ettepanekut ei saa enam muuta.");
    await assertAllowedContent(data, db);
    await db.query(
      `UPDATE article_revisions SET title=$2, intro=$3, content=$4, citations=$5, category_ids=$6, summary=$7 WHERE id=$1`,
      [p.revision_id, data.title, data.intro, data.content, JSON.stringify(data.citations), data.categoryIds, data.summary],
    );
    await db.query(`UPDATE edit_proposals SET status='ootel', reason=$2 WHERE id=$1`, [proposalId, data.reason]);
  });
}

/** Avalda versioon: kirjuta artikli kehtiv sisu, kategooriad ja viited üle. */
async function applyRevision(db: PoolClient, articleId: string, revisionId: string, reviewerId: string, restoredFrom: number | null = null) {
  const a = await one<{ current_version: number | null }>(`SELECT current_version FROM articles WHERE id = $1 FOR UPDATE`, [articleId], db);
  const max = await one<{ v: number | null }>(`SELECT max(version) AS v FROM article_revisions WHERE article_id = $1`, [articleId], db);
  const version = (max?.v ?? 0) + 1;
  const r = await one<{ title: string; intro: string; content: string; citations: CitationInput[]; category_ids: string[] }>(
    `UPDATE article_revisions SET version=$2, status='avaldatud', reviewer_id=$3, published_at=now(), restored_from_version=$4
      WHERE id=$1 RETURNING title, intro, content, citations, category_ids::text[]`,
    [revisionId, version, reviewerId, restoredFrom], db);
  if (!r || !a) throw new UserError("Versiooni ei leitud.");
  await db.query(
    `UPDATE articles SET title=$2, intro=$3, content=$4, status='avaldatud', current_version=$5, published_at=now() WHERE id=$1`,
    [articleId, r.title, r.intro, r.content, version]);
  await db.query(`DELETE FROM article_categories WHERE article_id=$1`, [articleId]);
  if (r.category_ids.length)
    await db.query(
      `INSERT INTO article_categories (article_id, category_id) SELECT $1, unnest($2::bigint[]) ON CONFLICT DO NOTHING`,
      [articleId, r.category_ids]);
  await db.query(`DELETE FROM source_citations WHERE article_id=$1`, [articleId]);
  for (const [i, c] of r.citations.entries())
    await db.query(
      `INSERT INTO source_citations (article_id, position, text, url, accessed_on) VALUES ($1,$2,$3,$4,$5)`,
      [articleId, i + 1, c.text, c.url, c.accessed_on]);
  return version;
}

export async function reviewProposal(
  reviewerId: string, proposalId: string, decision: "kinnita" | "lykka" | "tapsusta", note: string,
) {
  return tx(async (db) => {
    const p = await one<{ id: string; article_id: string; revision_id: string; status: string; is_new_article: boolean }>(
      `SELECT id::text, article_id::text, revision_id::text, status, is_new_article FROM edit_proposals WHERE id=$1 FOR UPDATE`,
      [proposalId], db);
    if (!p) throw new UserError("Ettepanekut ei leitud.");
    if (p.status !== "ootel" && p.status !== "vajab_tapsustust") throw new UserError("Ettepanek on juba läbi vaadatud.");
    if (decision === "kinnita") {
      const version = await applyRevision(db, p.article_id, p.revision_id, reviewerId);
      await db.query(`UPDATE edit_proposals SET status='kinnitatud', reviewer_id=$2, reviewer_note=$3, reviewed_at=now() WHERE id=$1`, [proposalId, reviewerId, note || null]);
      await audit(reviewerId, "ettepanek.kinnitatud", "artikkel", p.article_id, { proposal: proposalId, version }, db);
      return { version };
    }
    if (decision === "lykka") {
      if (!note) throw new UserError("Lisa tagasilükkamise põhjus.");
      await db.query(`UPDATE edit_proposals SET status='tagasi_lykatud', reviewer_id=$2, reviewer_note=$3, reviewed_at=now() WHERE id=$1`, [proposalId, reviewerId, note]);
      await db.query(`UPDATE article_revisions SET status='tagasi_lykatud', reviewer_id=$2 WHERE id=$1`, [p.revision_id, reviewerId]);
      await audit(reviewerId, "ettepanek.tagasi_lykatud", "artikkel", p.article_id, { proposal: proposalId }, db);
      return {};
    }
    if (!note) throw new UserError("Kirjuta, mida tuleks täpsustada.");
    await db.query(`UPDATE edit_proposals SET status='vajab_tapsustust', reviewer_id=$2, reviewer_note=$3, reviewed_at=now() WHERE id=$1`, [proposalId, reviewerId, note]);
    await audit(reviewerId, "ettepanek.vajab_tapsustust", "artikkel", p.article_id, { proposal: proposalId }, db);
    return {};
  });
}

/** Taasta varasem versioon: luuakse uus versioon, mille sisu on vana versiooni koopia. */
export async function restoreVersion(reviewerId: string, articleId: string, fromVersion: number) {
  return tx(async (db) => {
    const old = await one<RevisionRow>(`SELECT * FROM article_revisions WHERE article_id=$1 AND version=$2`, [articleId, fromVersion], db);
    if (!old) throw new UserError("Versiooni ei leitud.");
    const rev = await one<{ id: string }>(
      `INSERT INTO article_revisions (article_id, title, intro, content, citations, category_ids, summary, author_id)
       SELECT article_id, title, intro, content, citations, category_ids, $3, $4 FROM article_revisions
        WHERE article_id=$1 AND version=$2 RETURNING id::text`,
      [articleId, fromVersion, `Taastatud versioon ${fromVersion}`, reviewerId], db);
    const version = await applyRevision(db, articleId, rev!.id, reviewerId, fromVersion);
    await audit(reviewerId, "artikkel.taastatud", "artikkel", articleId, { from: fromVersion, version }, db);
    return version;
  });
}

export async function setArticleIndexStatus(actorId: string, articleId: string, status: "indexed" | "hidden" | "removed", note: string) {
  await tx(async (db) => {
    await db.query(`UPDATE articles SET index_status=$2, index_note=$3 WHERE id=$1`, [articleId, status, note || null]);
    await audit(actorId, `artikkel.indeks.${status}`, "artikkel", articleId, { note }, db);
  });
}

/** Lõplik kustutamine (nt õiguslik nõue). Auditisse jääb ainult fakt ja slug, mitte sisu. */
export async function purgeArticle(actorId: string, articleId: string, reason: string) {
  await tx(async (db) => {
    const a = await one<{ slug: string }>(`DELETE FROM articles WHERE id=$1 RETURNING slug`, [articleId], db);
    if (!a) throw new UserError("Artiklit ei leitud.");
    await audit(actorId, "artikkel.kustutatud_jaadavalt", "artikkel", articleId, { slug: a.slug, reason }, db);
  });
}
