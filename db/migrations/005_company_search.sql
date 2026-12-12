-- Firmade otsing ka aadressi järgi (estfirm.ee) ja kiire prefiksotsing nimele
ALTER TABLE companies DROP COLUMN search_vector;
ALTER TABLE companies ADD COLUMN search_vector tsvector GENERATED ALWAYS AS (
  setweight(to_tsvector('simple', coalesce(name, '')), 'A') ||
  setweight(to_tsvector('simple', coalesce(registry_code, '')), 'A') ||
  setweight(to_tsvector('simple', coalesce(address, '')), 'B') ||
  setweight(to_tsvector('simple', coalesce(activity, '')), 'C')
) STORED;
CREATE INDEX companies_search ON companies USING GIN (search_vector);
CREATE INDEX companies_name_lower ON companies (lower(name) text_pattern_ops);
CREATE INDEX companies_code_prefix ON companies (registry_code text_pattern_ops);
