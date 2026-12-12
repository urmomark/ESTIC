/**
 * Testandmed: kategooriad ja FIKTIIVSED artiklid (väljamõeldud paigad ja ettevõtted).
 * Ära lisa siia päris inimeste andmeid.
 *   npm run db:seed            – kategooriad + näidisartiklid
 *   SEED_DEMO_USERS=true …     – lisaks demo-toimetaja ja demo-kasutaja (ainult kohalikuks arenduseks!)
 */
import { hash } from "@node-rs/argon2";
import { pool } from "../lib/db";

const categories = [
  ["paigad", "Paigad", "Linnad, külad, saared, looduskohad", 1],
  ["ajalugu", "Ajalugu", "Sündmused, ajastud ja mälestised", 2],
  ["uhiskond", "Ühiskond", "Kultuur, haridus, keel ja kogukonnad", 3],
  ["asutused", "Asutused", "Riigi- ja omavalitsusasutused, organisatsioonid", 4],
  ["ettevotlus", "Ettevõtlus", "Ettevõtted, majandusharud ja tööstus", 5],
  ["avalikud-teenused", "Avalikud teenused", "Kuidas ja kust teenuseid saada", 6],
] as const;

type Seed = { slug: string; title: string; intro: string; content: string; cats: string[]; cites: { text: string; url: string | null; accessed_on: string | null }[] };

const articles: Seed[] = [
  {
    slug: "kuusesaare-kula",
    title: "Kuusesaare küla",
    intro: "Kuusesaare küla on fiktiivne näidisküla, mida kasutatakse ESTICu testartiklina. Küla asub väljamõeldud Näidisvallas järve kaldal.",
    content: `## Asend\n\nKüla asub Kuusejärve põhjakaldal, umbes 12 km kaugusel valla keskusest[^1].\n\n## Ajalugu\n\nEsimest korda mainitakse küla väljamõeldud 1586. aasta vakuraamatus[^2]. 20. sajandil tegutses külas piimaühistu.\n\n### Koolimaja\n\nKülakool avati 1888. aastal ja suleti 1971. aastal.\n\n## Vaatamisväärsused\n\n- Kuusejärve matkarada\n- Vana tuuleveski\n- Külaplats jaanitulega`,
    cats: ["paigad", "ajalugu"],
    cites: [
      { text: "Näidisvalla arengukava 2025–2035 (fiktiivne allikas)", url: "https://example.org/naidisvald/arengukava", accessed_on: "2026-12-01" },
      { text: "Väljamõeldud Ajalooarhiivi kogumik, lk 14", url: null, accessed_on: null },
    ],
  },
  {
    slug: "pohjatahe-pagarid",
    title: "Põhjatäht Pagarid",
    intro: "Põhjatäht Pagarid OÜ on fiktiivne pagariettevõte, mis on loodud ESTICu testimiseks. Ettevõte toodab rukkileiba ja saiakesi.",
    content: `## Tegevus\n\nEttevõte toodab peamiselt rukkileiba[^1]. Toodang müüakse väljamõeldud piirkonna poodides.\n\n## Ajalugu\n\nEttevõte asutati 2015. aastal. 2020. aastal ehitati uus pagaritöökoda[^2].`,
    cats: ["ettevotlus"],
    cites: [
      { text: "Fiktiivne ettevõtte kodulehekülg", url: "https://example.com/pohjatahe", accessed_on: "2026-11-20" },
      { text: "Näidisvalla Teataja, 3. märts 2020 (fiktiivne)", url: "https://example.org/teataja/2020-03", accessed_on: "2026-11-20" },
    ],
  },
  {
    slug: "naidisvalla-raamatukogu",
    title: "Näidisvalla raamatukogu",
    intro: "Näidisvalla raamatukogu on fiktiivne avalik raamatukogu, mille kaudu testitakse avalike teenuste artikleid ESTICus.",
    content: `## Teenused\n\n- Raamatute laenutus\n- Avalik internetipunkt\n- E-teenuste kasutamise juhendamine[^1]\n\n## Lahtiolekuajad\n\nRaamatukogu on avatud tööpäeviti. Täpsed ajad leiab raamatukogu kodulehelt.`,
    cats: ["asutused", "avalikud-teenused"],
    cites: [{ text: "Näidisvalla raamatukogu kodulehekülg (fiktiivne)", url: "https://example.org/raamatukogu", accessed_on: "2026-12-05" }],
  },
  {
    slug: "kuusejarve-laulupidu",
    title: "Kuusejärve laulupidu",
    intro: "Kuusejärve laulupidu on fiktiivne kogukonnaüritus, mida peeti esimest korda 1923. aastal. Artikkel on ESTICu testandmestiku osa.",
    content: `## Ajalugu\n\nEsimene laulupidu toimus 1923. aastal Kuusesaare külaplatsil[^1].\n\n## Tänapäev\n\nPidu toimub igal teisel aastal juuli alguses.`,
    cats: ["uhiskond", "ajalugu"],
    cites: [{ text: "Kuusejärve Seltsi kroonika (fiktiivne)", url: null, accessed_on: null }],
  },
  {
    slug: "rannakivi-tarkvara",
    title: "Rannakivi Tarkvara",
    intro: "Rannakivi Tarkvara AS on fiktiivne tarkvaraettevõte, mis on loodud ESTICu testimiseks. Ettevõte arendab raamatupidamistarkvara.",
    content: `## Tooted\n\nEttevõtte põhitoode on väikeettevõtetele mõeldud raamatupidamisprogramm[^1].\n\n## Ajalugu\n\nAsutatud 2009. aastal Fiktiivlinnas.`,
    cats: ["ettevotlus"],
    cites: [{ text: "Rannakivi Tarkvara pressiteade (fiktiivne)", url: "https://example.com/rannakivi/press", accessed_on: "2026-12-02" }],
  },
  {
    slug: "e-teenuste-kasutamine",
    title: "E-teenuste kasutamine",
    intro: "See fiktiivne juhendartikkel kirjeldab üldiselt, kuidas avalikke e-teenuseid kasutada. Artikkel on ESTICu testandmestiku osa.",
    content: `## Sisselogimine\n\nAvalikesse e-teenustesse saab tavaliselt siseneda turvalise isikutuvastusega[^1].\n\n## Abi\n\nAbi saab kohalikust raamatukogust või teenusepakkuja klienditoest.`,
    cats: ["avalikud-teenused"],
    cites: [{ text: "Näidisjuhend (fiktiivne)", url: "https://example.org/juhend", accessed_on: "2026-12-01" }],
  },
];

async function main() {
  for (const [slug, name, description, sort] of categories) {
    await pool.query(
      `INSERT INTO categories (slug, name, description, sort_order) VALUES ($1,$2,$3,$4) ON CONFLICT (slug) DO NOTHING`,
      [slug, name, description, sort],
    );
  }
  let system = await pool.query(`SELECT id FROM users WHERE email='susteem@estic.invalid'`);
  if (!system.rows[0]) {
    system = await pool.query(
      `INSERT INTO users (email, display_name, password_hash, role, status) VALUES ('susteem@estic.invalid','ESTIC testandmed','!','toimetaja','blokeeritud') RETURNING id`,
    );
  }
  const sysId = system.rows[0].id;

  for (const a of articles) {
    if ((await pool.query(`SELECT 1 FROM articles WHERE slug=$1`, [a.slug])).rowCount) continue;
    const catIds = (await pool.query(`SELECT id FROM categories WHERE slug = ANY($1)`, [a.cats])).rows.map((r) => r.id);
    const art = await pool.query(
      `INSERT INTO articles (slug, title, intro, content, status, current_version, published_at) VALUES ($1,$2,$3,$4,'avaldatud',1,now()) RETURNING id`,
      [a.slug, a.title, a.intro, a.content],
    );
    const id = art.rows[0].id;
    await pool.query(
      `INSERT INTO article_revisions (article_id, version, title, intro, content, citations, category_ids, summary, author_id, reviewer_id, status, published_at)
       VALUES ($1,1,$2,$3,$4,$5,$6,'Testartikli loomine',$7,$7,'avaldatud',now())`,
      [id, a.title, a.intro, a.content, JSON.stringify(a.cites), catIds, sysId],
    );
    for (const c of catIds) await pool.query(`INSERT INTO article_categories VALUES ($1,$2)`, [id, c]);
    for (const [i, c] of a.cites.entries())
      await pool.query(`INSERT INTO source_citations (article_id, position, text, url, accessed_on) VALUES ($1,$2,$3,$4,$5)`, [id, i + 1, c.text, c.url, c.accessed_on]);
    console.log(`+ ${a.title}`);
  }

  await pool.query(
    `INSERT INTO source_policies (domain, status, legal_basis_note) VALUES
       ('example.org','lubatud','Testdomeen (RFC 2606)'), ('example.com','lubatud','Testdomeen (RFC 2606)'),
       ('fiktiivsed-avaandmed.invalid','lubatud','Fiktiivsete näidisandmete allikas testimiseks')
     ON CONFLICT (domain) DO NOTHING`,
  );
  await pool.query(`UPDATE source_policies SET import_allowed = true WHERE domain = 'fiktiivsed-avaandmed.invalid'`);

  // Fiktiivsed poed ja uudisvoog näidisandmetega testimiseks (vt db/samples)
  await pool.query(
    `INSERT INTO stores (slug, name, feed_type, terms_status, terms_note) VALUES
       ('naidispood-a','Näidispood A (fiktiivne)','csv','lubatud','Fiktiivne testpood'),
       ('naidispood-b','Näidispood B (fiktiivne)','csv','lubatud','Fiktiivne testpood')
     ON CONFLICT (slug) DO NOTHING`,
  );
  await pool.query(
    `INSERT INTO news_feeds (name, url, terms_status) VALUES ('Näidisvalla Teataja (fiktiivne)','https://example.org/rss','lubatud')
     ON CONFLICT (url) DO NOTHING`,
  );

  if (process.env.SEED_DEMO_USERS === "true") {
    const pw = await hash("demo-parool-1234");
    await pool.query(
      `INSERT INTO users (email, display_name, password_hash, role) VALUES
        ('toimetaja@demo.invalid','Demo toimetaja',$1,'toimetaja'), ('kasutaja@demo.invalid','Demo kasutaja',$1,'kasutaja')
       ON CONFLICT (email) DO NOTHING`,
      [pw],
    );
    console.log("Demo kasutajad: toimetaja@demo.invalid / kasutaja@demo.invalid, parool demo-parool-1234 (ainult arenduseks!)");
  }
  console.log("Testandmed lisatud.");
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
