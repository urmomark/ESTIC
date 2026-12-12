-- ===================== POSITIIVSED UUDISED =====================
-- Kuvatakse ainult pealkiri, lühikokkuvõte voost ja link algallikale (mitte artikli täisteksti).
CREATE TABLE news_feeds (
  id            BIGSERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  url           TEXT NOT NULL UNIQUE,
  terms_status  terms_status NOT NULL DEFAULT 'kontrollimata',
  last_fetch_at TIMESTAMPTZ
);
CREATE TYPE news_state AS ENUM ('automaatne', 'esile_tostetud', 'peidetud');
CREATE TABLE news_items (
  id           BIGSERIAL PRIMARY KEY,
  feed_id      BIGINT NOT NULL REFERENCES news_feeds(id) ON DELETE CASCADE,
  url          TEXT NOT NULL UNIQUE,
  title        TEXT NOT NULL,
  summary      TEXT,
  published_at TIMESTAMPTZ,
  score        NUMERIC(5,2) NOT NULL DEFAULT 0,   -- positiivsuse hinnang (märksõnapõhine)
  state        news_state NOT NULL DEFAULT 'automaatne',
  fetched_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX news_items_pub ON news_items(published_at DESC);
