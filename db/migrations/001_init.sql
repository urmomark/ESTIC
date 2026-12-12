-- ESTIC.EE algne skeem
-- NB! Skeem ei sisalda isikukoodi ega muid kõrge riskiga isikuandmeid.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TYPE user_role AS ENUM ('kasutaja', 'toimetaja', 'admin');
CREATE TYPE user_status AS ENUM ('aktiivne', 'blokeeritud', 'kustutatud');
CREATE TYPE article_status AS ENUM ('mustand', 'avaldatud', 'arhiveeritud');
-- indexed: nähtav ja otsitav; hidden: eemaldatud otsingust/sitemapist kontrolli ajaks;
-- removed: eemaldatud avalikust vaatest (sisu säilib auditiks kuni lõpliku kustutamiseni)
CREATE TYPE index_status AS ENUM ('indexed', 'hidden', 'removed');
CREATE TYPE revision_status AS ENUM ('ootel', 'avaldatud', 'tagasi_lykatud', 'asendatud');
CREATE TYPE proposal_status AS ENUM ('ootel', 'kinnitatud', 'tagasi_lykatud', 'vajab_tapsustust', 'tagasi_voetud');
CREATE TYPE report_reason AS ENUM ('vandalism', 'autoriõigus', 'ebatäpsus', 'privaatsus', 'muu');
CREATE TYPE report_status AS ENUM ('uus', 'menetluses', 'lahendatud', 'tagasi_lykatud');
CREATE TYPE source_policy_status AS ENUM ('lubatud', 'keelatud', 'kontrollimisel');

CREATE TABLE users (
  id            BIGSERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,          -- ainult sisselogimiseks, mitte avalik
  display_name  TEXT NOT NULL,                 -- avalik kasutajanimi/pseudonüüm
  password_hash TEXT NOT NULL,
  role          user_role NOT NULL DEFAULT 'kasutaja',
  status        user_status NOT NULL DEFAULT 'aktiivne',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX users_display_name_lower ON users (lower(display_name));

CREATE TABLE sessions (
  id          BIGSERIAL PRIMARY KEY,
  token_hash  TEXT NOT NULL UNIQUE,            -- SHA-256 küpsise tokenist; tokenit ennast ei salvestata
  user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at  TIMESTAMPTZ NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);

CREATE TABLE categories (
  id          BIGSERIAL PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort_order  INT NOT NULL DEFAULT 0
);

CREATE TABLE articles (
  id                  BIGSERIAL PRIMARY KEY,
  slug                TEXT NOT NULL UNIQUE,
  title               TEXT NOT NULL,
  intro               TEXT NOT NULL DEFAULT '',
  content             TEXT NOT NULL DEFAULT '',  -- piiratud Markdown; renderdatakse puhastatud HTML-iks
  status              article_status NOT NULL DEFAULT 'mustand',
  index_status        index_status NOT NULL DEFAULT 'indexed',
  index_note          TEXT,                       -- sisemine märkus, miks peidetud/eemaldatud
  current_version     INT,                        -- viimane avaldatud versioon
  published_at        TIMESTAMPTZ,                -- viimase kinnitatud muudatuse aeg
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  search_vector       tsvector GENERATED ALWAYS AS (
                        setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
                        setweight(to_tsvector('simple', coalesce(intro, '')), 'B') ||
                        setweight(to_tsvector('simple', coalesce(content, '')), 'C')
                      ) STORED
);
CREATE INDEX articles_search ON articles USING GIN (search_vector);
CREATE INDEX articles_title_trgm ON articles USING GIN (lower(title) gin_trgm_ops);

CREATE TABLE article_categories (
  article_id  BIGINT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  category_id BIGINT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  PRIMARY KEY (article_id, category_id)
);

-- Kehtivad (avaldatud) allikaviited eraldi kirjetena
CREATE TABLE source_citations (
  id          BIGSERIAL PRIMARY KEY,
  article_id  BIGINT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  position    INT NOT NULL,                     -- viite number tekstis [^n]
  text        TEXT NOT NULL,
  url         TEXT,
  accessed_on DATE,
  UNIQUE (article_id, position)
);

-- Iga versioon on täielik hetktõmmis (sh viidete ja kategooriate koopia),
-- nii saab võrrelda ja taastada ilma diffide ahelata.
CREATE TABLE article_revisions (
  id                    BIGSERIAL PRIMARY KEY,
  article_id            BIGINT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  version               INT,                    -- antakse avaldamisel; ootel versioonil NULL
  title                 TEXT NOT NULL,
  intro                 TEXT NOT NULL,
  content               TEXT NOT NULL,
  citations             JSONB NOT NULL DEFAULT '[]',
  category_ids          BIGINT[] NOT NULL DEFAULT '{}',
  summary               TEXT NOT NULL,          -- muudatuse kokkuvõte
  author_id             BIGINT REFERENCES users(id),
  reviewer_id           BIGINT REFERENCES users(id),
  status                revision_status NOT NULL DEFAULT 'ootel',
  restored_from_version INT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  published_at          TIMESTAMPTZ,
  UNIQUE (article_id, version)
);
CREATE INDEX revisions_article ON article_revisions(article_id);

CREATE TABLE edit_proposals (
  id            BIGSERIAL PRIMARY KEY,
  article_id    BIGINT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  revision_id   BIGINT NOT NULL REFERENCES article_revisions(id) ON DELETE CASCADE,
  base_version  INT,                            -- mis versiooni pealt ettepanek tehti
  is_new_article BOOLEAN NOT NULL DEFAULT false,
  reason        TEXT NOT NULL,                  -- põhjendus
  status        proposal_status NOT NULL DEFAULT 'ootel',
  author_id     BIGINT NOT NULL REFERENCES users(id),
  reviewer_id   BIGINT REFERENCES users(id),
  reviewer_note TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at   TIMESTAMPTZ
);
CREATE INDEX proposals_status ON edit_proposals(status);

CREATE TABLE reports (
  id            BIGSERIAL PRIMARY KEY,
  article_id    BIGINT REFERENCES articles(id) ON DELETE SET NULL,
  page_url      TEXT,
  reason        report_reason NOT NULL,
  details       TEXT NOT NULL,
  contact_email TEXT,                           -- PRIVAATNE: näevad ainult haldurid; kustutatakse lahendamisel
  status        report_status NOT NULL DEFAULT 'uus',
  handled_by    BIGINT REFERENCES users(id),
  handler_note  TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at   TIMESTAMPTZ
);

-- Andmeallikate poliitika: kasutatakse viidete kontrollis ja importimisel
CREATE TABLE source_policies (
  id                BIGSERIAL PRIMARY KEY,
  domain            TEXT NOT NULL UNIQUE,
  status            source_policy_status NOT NULL DEFAULT 'kontrollimisel',
  terms_url         TEXT,
  legal_basis_note  TEXT,                       -- omaniku kinnitatud avaldamise alus
  confirmed_by      BIGINT REFERENCES users(id),
  confirmed_at      TIMESTAMPTZ,
  import_allowed    BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE audit_events (
  id          BIGSERIAL PRIMARY KEY,
  actor_id    BIGINT REFERENCES users(id),
  action      TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id   TEXT,
  details     JSONB NOT NULL DEFAULT '{}',      -- ära kirjuta siia paroole, kontaktandmeid ega IP-aadresse
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX audit_created ON audit_events(created_at DESC);

-- ===================== VEEBIOTSING =====================
CREATE TYPE domain_status AS ENUM ('lubatud', 'ootel', 'blokeeritud');
CREATE TYPE page_status AS ENUM ('jarjekorras', 'loetud', 'viga', 'valistatud', 'eemaldatud');

CREATE TABLE web_domains (
  id                BIGSERIAL PRIMARY KEY,
  host              TEXT NOT NULL UNIQUE,
  status            domain_status NOT NULL DEFAULT 'lubatud',
  trust             SMALLINT NOT NULL DEFAULT 1,   -- 0 madal … 3 ametlik allikas; mõjutab järjestust
  robots_txt        TEXT,
  robots_fetched_at TIMESTAMPTZ,
  crawl_delay_ms    INT NOT NULL DEFAULT 5000,
  last_fetch_at     TIMESTAMPTZ,
  note              TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE web_pages (
  id            BIGSERIAL PRIMARY KEY,
  url           TEXT NOT NULL UNIQUE,
  domain_id     BIGINT NOT NULL REFERENCES web_domains(id) ON DELETE CASCADE,
  status        page_status NOT NULL DEFAULT 'jarjekorras',
  depth         INT NOT NULL DEFAULT 0,
  http_status   INT,
  title         TEXT,
  description   TEXT,
  body_text     TEXT,
  lang          TEXT,
  content_hash  TEXT,
  error         TEXT,
  removal_note  TEXT,
  discovered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  fetched_at    TIMESTAMPTZ,
  next_fetch_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  search_vector tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(description, '')), 'B') ||
    setweight(to_tsvector('simple', left(coalesce(body_text, ''), 200000)), 'C')
  ) STORED
);
CREATE INDEX web_pages_search ON web_pages USING GIN (search_vector);
CREATE INDEX web_pages_queue ON web_pages (status, next_fetch_at);
CREATE INDEX web_pages_domain ON web_pages (domain_id);
CREATE INDEX web_pages_hash ON web_pages (content_hash);

-- ===================== ETTEVÕTTED (avaandmed) =====================
CREATE TABLE companies (
  id             BIGSERIAL PRIMARY KEY,
  registry_code  TEXT NOT NULL UNIQUE,
  name           TEXT NOT NULL,
  legal_form     TEXT,
  status         TEXT,
  address        TEXT,            -- ettevõtte registrijärgne aadress (mitte eraisiku kodune aadress)
  founded_on     DATE,
  activity       TEXT,
  source         TEXT NOT NULL,
  source_updated_on DATE,
  index_status   index_status NOT NULL DEFAULT 'indexed',
  imported_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  search_vector  tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('simple', coalesce(name, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(registry_code, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(activity, '')), 'C')
  ) STORED
);
CREATE INDEX companies_search ON companies USING GIN (search_vector);
CREATE INDEX companies_name_trgm ON companies USING GIN (lower(name) gin_trgm_ops);

-- Juhatuse liikmed jm esindajad. Imporditakse AINULT pärast omaniku õigusliku kontrollpunkti kinnitust.
-- Ei salvestata isikukoodi, sünniaega ega kodust aadressi.
CREATE TABLE company_roles (
  id          BIGSERIAL PRIMARY KEY,
  company_id  BIGINT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  person_name TEXT NOT NULL,
  role        TEXT NOT NULL,
  start_date  DATE,
  hidden      BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX company_roles_company ON company_roles(company_id);

ALTER TABLE reports ADD COLUMN target_type TEXT NOT NULL DEFAULT 'artikkel';  -- artikkel | veebileht | ettevote | muu
