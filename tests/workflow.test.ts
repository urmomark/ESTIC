/**
 * Integratsioonitest: ettepanek → täpsustus → kinnitamine → taastamine → tagasilükkamine.
 * Vajab töötavat PostgreSQL-i (DATABASE_URL) ja migratsioone.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pool } from "../lib/db";
import { createProposal, getCitations, restoreVersion, reviewProposal, updateProposalByAuthor, publishedRevisions } from "../lib/articles";

let author = "", editor = "";
const slugBase = `testartikkel-${Date.now()}`;

beforeAll(async () => {
  author = (await pool.query(`INSERT INTO users (email, display_name, password_hash) VALUES ($1,$2,'!') RETURNING id::text`, [`a${Date.now()}@t.invalid`, `Autor ${Date.now()}`])).rows[0].id;
  editor = (await pool.query(`INSERT INTO users (email, display_name, password_hash, role) VALUES ($1,$2,'!','toimetaja') RETURNING id::text`, [`e${Date.now()}@t.invalid`, `Toimetaja ${Date.now()}`])).rows[0].id;
});
afterAll(async () => {
  await pool.query(`DELETE FROM articles WHERE slug LIKE $1`, [`${slugBase}%`]);
  await pool.query(`DELETE FROM audit_events WHERE actor_id IN ($1,$2)`, [author, editor]);
  await pool.query(`DELETE FROM users WHERE id IN ($1,$2)`, [author, editor]);
  await pool.end();
});

const base = { intro: "Fiktiivne testartikkel töövoo kontrollimiseks.", reason: "", categoryIds: [] as number[] };

describe("toimetamisvoog", () => {
  it("läbib kogu töövoo", async () => {
    const p1 = await createProposal(author, null, { ...base, title: slugBase, content: "## Algus\n\nEsimene[^1].", summary: "Loon artikli", citations: [{ text: "Allikas A", url: "https://example.org/a", accessed_on: null }] });
    const art = (await pool.query(`SELECT id::text, slug, status FROM articles WHERE slug=$1`, [slugBase])).rows[0];
    expect(art.status).toBe("mustand");

    await reviewProposal(editor, p1, "tapsusta", "Lisa kuupäev");
    expect((await pool.query(`SELECT status FROM edit_proposals WHERE id=$1`, [p1])).rows[0].status).toBe("vajab_tapsustust");
    await updateProposalByAuthor(author, p1, { ...base, title: slugBase, content: "## Algus\n\nEsimene 2026[^1].", summary: "Loon artikli", citations: [{ text: "Allikas A", url: "https://example.org/a", accessed_on: "2026-12-01" }] });

    expect((await reviewProposal(editor, p1, "kinnita", "")).version).toBe(1);
    const cites = await getCitations(art.id);
    expect(cites).toHaveLength(1);
    expect(cites[0].accessed_on).toBe("2026-12-01");

    const p2 = await createProposal(author, slugBase, { ...base, title: slugBase, content: "VANDALISM", summary: "Muudan", citations: [] });
    await reviewProposal(editor, p2, "kinnita", "");
    expect((await pool.query(`SELECT content, current_version FROM articles WHERE id=$1`, [art.id])).rows[0]).toMatchObject({ content: "VANDALISM", current_version: 2 });

    const v = await restoreVersion(editor, art.id, 1);
    expect(v).toBe(3);
    const restored = (await pool.query(`SELECT content FROM articles WHERE id=$1`, [art.id])).rows[0];
    expect(restored.content).toContain("Esimene 2026");
    expect(await getCitations(art.id)).toHaveLength(1);
    const revs = await publishedRevisions(art.id);
    expect(revs[0]).toMatchObject({ version: 3, restored_from_version: 1, reviewer_name: expect.any(String) });

    const p3 = await createProposal(author, slugBase, { ...base, title: slugBase, content: "x", summary: "Halb muudatus", citations: [] });
    await expect(reviewProposal(editor, p3, "lykka", "")).rejects.toThrow(/põhjus/);
    await reviewProposal(editor, p3, "lykka", "Ilma allikata");
    await expect(reviewProposal(editor, p3, "kinnita", "")).rejects.toThrow(/juba läbi vaadatud/);

    const audit = (await pool.query(`SELECT action FROM audit_events WHERE target_id=$1 ORDER BY id`, [art.id])).rows.map((r) => r.action);
    expect(audit).toEqual(["ettepanek.vajab_tapsustust", "ettepanek.kinnitatud", "ettepanek.kinnitatud", "artikkel.taastatud", "ettepanek.tagasi_lykatud"]);
  });

  it("keelab isikukoodi ja e-posti salvestamise", async () => {
    await expect(createProposal(author, null, { ...base, title: `${slugBase}-x`, content: "Isikukood 37605030299", summary: "test", citations: [] })).rejects.toThrow(/isikukoodi/);
    await expect(createProposal(author, null, { ...base, title: `${slugBase}-y`, content: "mari@example.com", summary: "test", citations: [] })).rejects.toThrow(/e-posti/);
  });
});
