-- Firma täisandmed (estfirm.ee). Allikad: Äriregistri avaandmed (CC BY 4.0), EMTA avaandmed.
-- Isikukoode, sünniaegu ega eraisikute aadresse ei salvestata.
CREATE TABLE company_details (
  company_id        BIGINT PRIMARY KEY REFERENCES companies(id) ON DELETE CASCADE,
  vat_number        TEXT,
  capital_amount    NUMERIC(18,2),
  capital_currency  TEXT,
  website           TEXT,
  main_activity_code TEXT,
  main_activity     TEXT,
  activities        JSONB NOT NULL DEFAULT '[]',   -- [{kood, nimi, pohitegevusala}]
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE company_annual (
  company_id       BIGINT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  year             INT NOT NULL,
  revenue          NUMERIC(18,2),
  operating_profit NUMERIC(18,2),
  net_profit       NUMERIC(18,2),
  assets           NUMERIC(18,2),
  equity           NUMERIC(18,2),
  employees        NUMERIC(10,1),
  PRIMARY KEY (company_id, year)
);

CREATE TABLE company_tax_quarters (
  company_id    BIGINT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  year          INT NOT NULL,
  quarter       INT NOT NULL CHECK (quarter BETWEEN 1 AND 4),
  state_taxes   NUMERIC(18,2),
  labour_taxes  NUMERIC(18,2),
  turnover      NUMERIC(18,2),
  employees     INT,
  PRIMARY KEY (company_id, year, quarter)
);

CREATE TABLE company_tax_debts (
  company_id   BIGINT PRIMARY KEY REFERENCES companies(id) ON DELETE CASCADE,
  debt_eur     NUMERIC(18,2) NOT NULL,
  disputed_eur NUMERIC(18,2),
  scheduled_eur NUMERIC(18,2),          -- ajatatud (maksegraafikuga) osa
  as_of        DATE NOT NULL,
  source       TEXT NOT NULL
);

CREATE TABLE company_pledges (
  id           BIGSERIAL PRIMARY KEY,
  company_id   BIGINT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  pledge_no    TEXT,
  amount       NUMERIC(18,2),
  status       TEXT,
  entry_date   DATE,
  pledgee      TEXT
);
CREATE INDEX company_pledges_company ON company_pledges(company_id);

-- Osanikud: nimi ja osalus (ilma isikukoodita). Imporditakse ainult IMPORT_COMPANY_ROLES=jah korral.
CREATE TABLE company_shareholders (
  id           BIGSERIAL PRIMARY KEY,
  company_id   BIGINT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  share_pct    NUMERIC(7,4),
  contribution NUMERIC(18,2),
  currency     TEXT,
  is_legal_person BOOLEAN NOT NULL DEFAULT false,
  hidden       BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX company_shareholders_company ON company_shareholders(company_id);

ALTER TABLE company_roles ADD COLUMN end_date DATE;
