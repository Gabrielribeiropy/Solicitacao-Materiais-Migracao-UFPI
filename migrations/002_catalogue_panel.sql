ALTER TABLE products DROP CONSTRAINT IF EXISTS products_competency_version_id_code_key;
CREATE UNIQUE INDEX IF NOT EXISTS products_version_row_unique ON products(competency_version_id,row_number);
CREATE TABLE IF NOT EXISTS sector_notifications (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sector_id BIGINT NOT NULL REFERENCES sectors(id),
  competency_id BIGINT REFERENCES competencies(id),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sector_notifications_sector_idx ON sector_notifications(sector_id,read_at,created_at DESC);
