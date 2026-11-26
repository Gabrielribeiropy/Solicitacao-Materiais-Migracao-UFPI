-- Quantidades de material são sempre números inteiros (0, 1, 2...).
ALTER TABLE request_items ALTER COLUMN quantity TYPE INTEGER USING round(quantity)::integer;
ALTER TABLE request_items ALTER COLUMN previous_balance TYPE INTEGER USING round(previous_balance)::integer;
ALTER TABLE request_decisions ALTER COLUMN requested TYPE INTEGER USING round(requested)::integer;
ALTER TABLE request_decisions ALTER COLUMN approved TYPE INTEGER USING round(approved)::integer;
ALTER TABLE request_decisions ALTER COLUMN delivered TYPE INTEGER USING round(delivered)::integer;
ALTER TABLE competency_stock ALTER COLUMN received TYPE INTEGER USING round(received)::integer;

-- Cópias de segurança só para o desenvolvedor: nenhuma tela ou rota do sistema lê esta tabela.
-- Recebe as movimentações com mais de 90 dias antes de saírem do painel e a cópia feita antes de um reset do modo demonstração.
CREATE TABLE IF NOT EXISTS developer_backups (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
