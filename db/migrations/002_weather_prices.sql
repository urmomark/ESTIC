-- ===================== ILM =====================
CREATE TABLE weather_locations (
  id    BIGSERIAL PRIMARY KEY,
  slug  TEXT NOT NULL UNIQUE,
  name  TEXT NOT NULL,
  lat   NUMERIC(7,4) NOT NULL,
  lon   NUMERIC(7,4) NOT NULL
);

CREATE TABLE weather_forecasts (
  id           BIGSERIAL PRIMARY KEY,
  location_id  BIGINT NOT NULL REFERENCES weather_locations(id) ON DELETE CASCADE,
  provider     TEXT NOT NULL,
  valid_from   TIMESTAMPTZ NOT NULL,
  temp_c       NUMERIC(4,1),
  temp_min_c   NUMERIC(4,1),
  temp_max_c   NUMERIC(4,1),
  wind_ms      NUMERIC(4,1),
  precip_mm    NUMERIC(5,1),
  symbol       TEXT,
  text         TEXT,
  fetched_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (location_id, provider, valid_from)
);

-- ===================== TOIDUHINNAD =====================
-- terms_status: omanik peab enne igapäevast uuendust kinnitama, et allikas lubab andmeid kasutada
CREATE TYPE terms_status AS ENUM ('kontrollimata', 'lubatud', 'keelatud');

CREATE TABLE stores (
  id            BIGSERIAL PRIMARY KEY,
  slug          TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  website       TEXT,
  feed_type     TEXT NOT NULL DEFAULT 'csv',   -- csv | json | api
  feed_url      TEXT,                          -- poe/partneri ametlik andmevoog
  terms_status  terms_status NOT NULL DEFAULT 'kontrollimata',
  terms_note    TEXT,
  confirmed_by  BIGINT REFERENCES users(id),
  confirmed_at  TIMESTAMPTZ,
  last_update_at TIMESTAMPTZ
);

CREATE TABLE products (
  id          BIGSERIAL PRIMARY KEY,
  ean         TEXT UNIQUE,
  name        TEXT NOT NULL,
  category    TEXT,
  unit        TEXT NOT NULL DEFAULT 'tk',      -- kg | l | tk
  unit_size   NUMERIC(10,3),                    -- nt 0.5 (l)
  search_vector tsvector GENERATED ALWAYS AS (to_tsvector('simple', coalesce(name,'') || ' ' || coalesce(category,''))) STORED
);
CREATE INDEX products_search ON products USING GIN (search_vector);
CREATE INDEX products_name_trgm ON products USING GIN (lower(name) gin_trgm_ops);

CREATE TABLE prices (
  id          BIGSERIAL PRIMARY KEY,
  store_id    BIGINT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  product_id  BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  price_eur   NUMERIC(10,2) NOT NULL,
  unit_price_eur NUMERIC(10,2),                -- hind kg/l/tk kohta
  is_campaign BOOLEAN NOT NULL DEFAULT false,
  price_date  DATE NOT NULL DEFAULT current_date,
  UNIQUE (store_id, product_id, price_date)
);
CREATE INDEX prices_product_date ON prices(product_id, price_date DESC);
