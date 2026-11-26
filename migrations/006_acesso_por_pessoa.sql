-- Cada pessoa do setor entra com login e senha próprios: o responsável principal usa login_name/password_hash
-- e o segundo responsável usa second_login_name/second_password_hash. Assim o sistema registra quem fez cada pedido.
ALTER TABLE sectors ADD COLUMN IF NOT EXISTS second_login_name TEXT UNIQUE;
ALTER TABLE sectors ADD COLUMN IF NOT EXISTS second_password_hash TEXT;
ALTER TABLE password_tokens ADD COLUMN IF NOT EXISTS person SMALLINT NOT NULL DEFAULT 1;

-- Segundo responsável já cadastrado ganha login próprio (login do setor + primeiro nome, sem acento).
UPDATE sectors SET second_login_name=login_name||'.'||regexp_replace(lower(translate(split_part(trim(second_name),' ',1),'ÁÀÂÃÄáàâãäÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇçÑñ','AAAAAaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCcNn')),'[^a-z0-9]+','','g')
WHERE trim(second_name)<>'' AND second_login_name IS NULL;
