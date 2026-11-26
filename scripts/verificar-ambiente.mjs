// Confere o ambiente privado da VM antes de iniciar o serviço ou aplicar migrações.
// Mostra só o nome das variáveis com problema; nunca imprime valores.
const env = process.env;
const problems = [];
const need = (ok, message) => { if (!ok) problems.push(message); };

need(/^postgres(ql)?:\/\//.test(env.DATABASE_URL || ''), 'DATABASE_URL ausente ou fora do formato postgresql://');
need(/^https:\/\/[^/]+$/.test(env.PUBLIC_URL || ''), 'PUBLIC_URL deve ser a origem HTTPS real, sem barra no fim (ex.: https://materiais.ccn.ufpi.br)');
need(String(env.SESSION_SECRET || '').length >= 32, 'SESSION_SECRET precisa de pelo menos 32 caracteres (use openssl rand -hex 32)');
need(env.HOST === '127.0.0.1', 'HOST deve ser 127.0.0.1 (o Node só atende o nginx local)');
need(Number.isInteger(Number(env.PORT)) && Number(env.PORT) > 1023, 'PORT deve ser uma porta local acima de 1023 (ex.: 3001)');
need(env.TRUST_PROXY === 'loopback', 'TRUST_PROXY deve ser loopback (nginx na mesma VM)');
need(env.NODE_ENV === 'production', 'NODE_ENV deve ser production (definido no arquivo .service)');
need(!env.DEMO_MODE && !env.DEMO_ADMIN_PASSWORD, 'DEMO_MODE e DEMO_ADMIN_PASSWORD são só do ambiente de teste; remova do arquivo privado');
if (env.MAIL_CONFIG_KEY) need(Buffer.from(env.MAIL_CONFIG_KEY, 'base64').length === 32, 'MAIL_CONFIG_KEY deve ter 32 bytes em base64 (use openssl rand -base64 32)');

if (problems.length) {
  console.error('Ambiente incompleto:');
  for (const item of problems) console.error(' - ' + item);
  process.exit(1);
}
console.log('Ambiente conferido.' + (env.MAIL_CONFIG_KEY ? '' : ' E-mails automáticos ficam desligados até definir MAIL_CONFIG_KEY.'));
