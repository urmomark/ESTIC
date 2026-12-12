"use server";
import { requireUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { one, q, tx } from "@/lib/db";
import { fail, ok, str } from "@/lib/forms";
import { configFromEnv, enqueue } from "@/lib/crawler/crawler";
import { slugify } from "@/lib/content";

// ---------- Teated ----------
export async function reportStatusAction(fd: FormData) {
  const user = await requireUser("toimetaja", "/haldus/teated");
  const id = str(fd, "id");
  const status = str(fd, "status");
  if (!["uus", "menetluses", "lahendatud", "tagasi_lykatud"].includes(status)) fail("/haldus/teated", "Tundmatu olek.");
  const closed = status === "lahendatud" || status === "tagasi_lykatud";
  await tx(async (db) => {
    // Andmete minimeerimine: lahendamisel kustutatakse teataja kontakt
    await db.query(
      `UPDATE reports SET status=$2, handled_by=$3, handler_note=$4, resolved_at = CASE WHEN $5 THEN now() ELSE NULL END,
              contact_email = CASE WHEN $5 THEN NULL ELSE contact_email END WHERE id=$1`,
      [id, status, user.id, str(fd, "note").slice(0, 1000) || null, closed]);
    await audit(user.id, `teade.${status}`, "teade", id, {}, db);
  });
  ok("/haldus/teated", "Teate olek uuendatud.");
}

// ---------- Veebiindeks ----------
export async function removeUrlAction(fd: FormData) {
  const user = await requireUser("toimetaja", "/haldus/domeenid");
  const url = str(fd, "url");
  const note = str(fd, "note").slice(0, 500);
  const r = await q(`UPDATE web_pages SET status='eemaldatud', removal_note=$2, body_text=NULL, description=NULL WHERE url=$1 RETURNING id`, [url, note || null]);
  if (!r.length) fail("/haldus/domeenid", "Sellist URL-i indeksis pole (kontrolli täpset aadressi).");
  await audit(user.id, "veebileht.eemaldatud", "veebileht", url, { note });
  ok("/haldus/domeenid", "Leht eemaldati indeksist ja seda enam ei loeta.");
}

export async function domainStatusAction(fd: FormData) {
  const user = await requireUser("toimetaja", "/haldus/domeenid");
  const host = str(fd, "host").toLowerCase();
  const status = str(fd, "status");
  if (!["lubatud", "ootel", "blokeeritud"].includes(status)) fail("/haldus/domeenid", "Tundmatu olek.");
  const trust = Math.max(0, Math.min(3, Number(str(fd, "trust") || 1)));
  await tx(async (db) => {
    await db.query(
      `INSERT INTO web_domains (host, status, trust, note) VALUES ($1,$2,$3,$4)
       ON CONFLICT (host) DO UPDATE SET status=EXCLUDED.status, trust=EXCLUDED.trust, note=COALESCE(EXCLUDED.note, web_domains.note)`,
      [host, status, trust, str(fd, "note") || null]);
    if (status === "blokeeritud")
      await db.query(`UPDATE web_pages SET status='eemaldatud', body_text=NULL, removal_note='domeen blokeeritud' WHERE domain_id=(SELECT id FROM web_domains WHERE host=$1)`, [host]);
    await audit(user.id, `domeen.${status}`, "domeen", host, { trust }, db);
  });
  ok("/haldus/domeenid", `Domeen ${host}: ${status}.`);
}

export async function addSeedAction(fd: FormData) {
  const user = await requireUser("admin", "/haldus/domeenid");
  const urls = str(fd, "urls").split(/\s+/).filter(Boolean).slice(0, 500);
  const cfg = configFromEnv();
  let n = 0;
  for (const u of urls) if (await enqueue(u, 0, cfg).catch(() => false)) n++;
  await audit(user.id, "roomik.algaadressid", "roomik", null, { count: n });
  ok("/haldus/domeenid", `Järjekorda lisati ${n} aadressi (ulatusest väljas või juba olemas olevad jäeti vahele).`);
}

// ---------- Allikad, poed, uudisvood ----------
export async function sourcePolicyAction(fd: FormData) {
  const user = await requireUser("admin", "/haldus/allikad");
  const domain = str(fd, "domain").toLowerCase().replace(/^www\./, "");
  const status = str(fd, "status");
  if (!domain || !["lubatud", "keelatud", "kontrollimisel"].includes(status)) fail("/haldus/allikad", "Kontrolli välju.");
  const importAllowed = str(fd, "import_allowed") === "jah";
  const basis = str(fd, "legal_basis_note").slice(0, 1000);
  if (importAllowed && (status !== "lubatud" || basis.length < 10)) fail("/haldus/allikad", "Importimise lubamiseks peab allikas olema lubatud ja õiguslik alus kirjeldatud.");
  await q(
    `INSERT INTO source_policies (domain, status, terms_url, legal_basis_note, import_allowed, confirmed_by, confirmed_at)
     VALUES ($1,$2,$3,$4,$5,$6,now())
     ON CONFLICT (domain) DO UPDATE SET status=EXCLUDED.status, terms_url=EXCLUDED.terms_url, legal_basis_note=EXCLUDED.legal_basis_note,
       import_allowed=EXCLUDED.import_allowed, confirmed_by=EXCLUDED.confirmed_by, confirmed_at=now()`,
    [domain, status, str(fd, "terms_url") || null, basis || null, importAllowed, user.id]);
  await audit(user.id, "allikas.poliitika", "allikas", domain, { status, importAllowed });
  ok("/haldus/allikad", "Allika poliitika salvestatud.");
}

export async function storeAction(fd: FormData) {
  const user = await requireUser("admin", "/haldus/allikad");
  const name = str(fd, "name");
  const status = str(fd, "terms_status");
  if (!name || !["kontrollimata", "lubatud", "keelatud"].includes(status)) fail("/haldus/allikad", "Kontrolli poe välju.");
  const note = str(fd, "terms_note").slice(0, 1000);
  if (status === "lubatud" && note.length < 10) fail("/haldus/allikad", "Kirjelda, mille alusel poe andmeid kasutada tohib (leping, avalik API tingimused vms).");
  const feed = str(fd, "feed_url");
  if (feed && !/^https:\/\//.test(feed)) fail("/haldus/allikad", "Andmevoo aadress peab algama https://");
  await q(
    `INSERT INTO stores (slug, name, website, feed_url, terms_status, terms_note, confirmed_by, confirmed_at) VALUES ($1,$2,$3,$4,$5,$6,$7,now())
     ON CONFLICT (slug) DO UPDATE SET name=EXCLUDED.name, website=EXCLUDED.website, feed_url=EXCLUDED.feed_url, terms_status=EXCLUDED.terms_status,
       terms_note=EXCLUDED.terms_note, confirmed_by=EXCLUDED.confirmed_by, confirmed_at=now()`,
    [slugify(name), name, str(fd, "website") || null, feed || null, status, note || null, user.id]);
  await audit(user.id, "pood.salvestatud", "pood", slugify(name), { status });
  ok("/haldus/allikad", "Pood salvestatud.");
}

export async function feedAction(fd: FormData) {
  const user = await requireUser("admin", "/haldus/allikad");
  const url = str(fd, "url");
  const status = str(fd, "terms_status");
  if (!/^https:\/\//.test(url) || !["kontrollimata", "lubatud", "keelatud"].includes(status)) fail("/haldus/allikad", "Kontrolli uudisvoo välju.");
  await q(`INSERT INTO news_feeds (name, url, terms_status) VALUES ($1,$2,$3) ON CONFLICT (url) DO UPDATE SET name=EXCLUDED.name, terms_status=EXCLUDED.terms_status`,
    [str(fd, "name") || url, url, status]);
  await audit(user.id, "uudisvoog.salvestatud", "uudisvoog", url, { status });
  ok("/haldus/allikad", "Uudisvoog salvestatud.");
}

export async function newsStateAction(fd: FormData) {
  const user = await requireUser("toimetaja", "/haldus/allikad");
  const state = str(fd, "state");
  if (!["automaatne", "esile_tostetud", "peidetud"].includes(state)) fail("/haldus/allikad", "Tundmatu olek.");
  await q(`UPDATE news_items SET state=$2 WHERE id=$1`, [str(fd, "id"), state]);
  await audit(user.id, `uudis.${state}`, "uudis", str(fd, "id"));
  ok("/haldus/allikad", "Uudise olek muudetud.");
}

// ---------- Kategooriad ----------
export async function categoryAction(fd: FormData) {
  const user = await requireUser("toimetaja", "/haldus/kategooriad");
  const name = str(fd, "name");
  if (name.length < 2) fail("/haldus/kategooriad", "Nimi on liiga lühike.");
  const slug = str(fd, "slug") || slugify(name);
  await q(
    `INSERT INTO categories (slug, name, description, sort_order) VALUES ($1,$2,$3,$4)
     ON CONFLICT (slug) DO UPDATE SET name=EXCLUDED.name, description=EXCLUDED.description, sort_order=EXCLUDED.sort_order`,
    [slug, name, str(fd, "description"), Number(str(fd, "sort_order")) || 0]);
  await audit(user.id, "kategooria.salvestatud", "kategooria", slug);
  ok("/haldus/kategooriad", "Kategooria salvestatud.");
}

export async function deleteCategoryAction(fd: FormData) {
  const user = await requireUser("admin", "/haldus/kategooriad");
  const slug = str(fd, "slug");
  await q(`DELETE FROM categories WHERE slug=$1`, [slug]);
  await audit(user.id, "kategooria.kustutatud", "kategooria", slug);
  ok("/haldus/kategooriad", "Kategooria kustutatud.");
}

// ---------- Kasutajad ----------
export async function userAction(fd: FormData) {
  const admin = await requireUser("admin", "/haldus/kasutajad");
  const id = str(fd, "id");
  if (id === admin.id) fail("/haldus/kasutajad", "Enda rolli ega olekut siit muuta ei saa.");
  const role = str(fd, "role");
  const status = str(fd, "status");
  if (!["kasutaja", "toimetaja", "admin"].includes(role) || !["aktiivne", "blokeeritud", "kustutatud"].includes(status)) fail("/haldus/kasutajad", "Tundmatu väärtus.");
  await tx(async (db) => {
    if (status === "kustutatud") {
      // Kustutamine = anonüümimine: versioonide ajalugu jääb alles, isikuandmed eemaldatakse
      await db.query(`UPDATE users SET email = 'kustutatud-' || id || '@estic.invalid', display_name = 'Kustutatud kasutaja ' || id,
                      password_hash='!', role='kasutaja', status='kustutatud' WHERE id=$1`, [id]);
    } else {
      await db.query(`UPDATE users SET role=$2, status=$3 WHERE id=$1`, [id, role, status]);
    }
    if (status !== "aktiivne") await db.query(`DELETE FROM sessions WHERE user_id=$1`, [id]);
    await audit(admin.id, "kasutaja.muudetud", "kasutaja", id, { role, status }, db);
  });
  ok("/haldus/kasutajad", "Kasutaja uuendatud.");
}

export async function companyVisibilityAction(fd: FormData) {
  const user = await requireUser("toimetaja", "/haldus/allikad");
  const code = str(fd, "code");
  const status = str(fd, "status");
  if (!["indexed", "hidden", "removed"].includes(status)) fail("/haldus/allikad", "Tundmatu olek.");
  const c = await one(`UPDATE companies SET index_status=$2 WHERE registry_code=$1 RETURNING id`, [code, status]);
  if (!c) fail("/haldus/allikad", "Ettevõtet ei leitud.");
  await audit(user.id, `ettevote.${status}`, "ettevote", code);
  ok("/haldus/allikad", "Ettevõtte nähtavus muudetud.");
}
