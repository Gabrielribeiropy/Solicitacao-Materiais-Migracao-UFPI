-- Até duas pessoas responsáveis por setor, com o vínculo de cada uma (chefe, servidor efetivo ou terceirizado).
ALTER TABLE sectors ADD COLUMN IF NOT EXISTS responsible_role TEXT NOT NULL DEFAULT '';
ALTER TABLE sectors ADD COLUMN IF NOT EXISTS second_name TEXT NOT NULL DEFAULT '';
ALTER TABLE sectors ADD COLUMN IF NOT EXISTS second_role TEXT NOT NULL DEFAULT '';
ALTER TABLE sectors ADD COLUMN IF NOT EXISTS second_email TEXT NOT NULL DEFAULT '';
ALTER TABLE sectors ADD COLUMN IF NOT EXISTS second_phone TEXT NOT NULL DEFAULT '';

-- Prazo reaberto pela Direção para um setor específico depois do prazo geral.
CREATE TABLE IF NOT EXISTS request_extensions (
  competency_id BIGINT NOT NULL REFERENCES competencies(id),
  sector_id BIGINT NOT NULL REFERENCES sectors(id),
  closes_at TIMESTAMPTZ NOT NULL,
  created_by BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (competency_id, sector_id)
);

-- Quantidade recebida no setor administrativo, base da divisão entre os setores.
CREATE TABLE IF NOT EXISTS competency_stock (
  competency_id BIGINT NOT NULL REFERENCES competencies(id),
  product_code TEXT NOT NULL,
  received NUMERIC(12,2) NOT NULL CHECK (received >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (competency_id, product_code)
);
