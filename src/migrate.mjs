import { randomBytes, scryptSync } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const root=join(dirname(fileURLToPath(import.meta.url)),'..');
if(existsSync(join(root,'.env')))process.loadEnvFile(join(root,'.env'));
if(!process.env.DATABASE_URL)throw new Error('Defina DATABASE_URL para migrar o PostgreSQL.');
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:2});
const client=await pool.connect();
try{
  await client.query('BEGIN');
  await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())');
  for(const file of readdirSync(join(root,'migrations')).filter(name=>name.endsWith('.sql')).sort()){
    if((await client.query('SELECT 1 FROM schema_migrations WHERE version=$1',[file])).rowCount)continue;
    await client.query(readFileSync(join(root,'migrations',file),'utf8'));
    await client.query('INSERT INTO schema_migrations(version) VALUES ($1)',[file]);
    console.log(`Migration aplicada: ${file}`);
  }
  for(const [slug,name,icon] of [['expediente','Material de Expediente / Almoxarifado','📦'],['virtual','Material de Expediente Virtual','💻'],['limpeza','Material de Limpeza','🧹']])await client.query('INSERT INTO request_types(slug,name,icon) VALUES ($1,$2,$3) ON CONFLICT (slug) DO NOTHING',[slug,name,icon]);
  await client.query("INSERT INTO settings(key,value) VALUES ('direction_email',$1) ON CONFLICT (key) DO NOTHING",[process.env.DIRECTION_EMAIL||'']);
  if(!(await client.query('SELECT 1 FROM masters LIMIT 1')).rowCount){
    // Em produção a senha inicial vem do ambiente privado; nunca é gerada e impressa no log do servidor.
    if(process.env.NODE_ENV==='production'&&String(process.env.MASTER_INITIAL_PASSWORD||'').length<10)throw new Error('Defina MASTER_INITIAL_PASSWORD (mínimo 10 caracteres) no ambiente privado para criar a primeira conta da Direção.');
    const username=process.env.MASTER_USER||'admin',password=process.env.MASTER_INITIAL_PASSWORD||randomBytes(18).toString('base64url'),salt=randomBytes(16).toString('hex');
    await client.query('INSERT INTO masters(username,password_hash) VALUES ($1,$2)',[username,`${salt}:${scryptSync(password,salt,64).toString('hex')}`]);
    console.log(`Conta inicial da Direção criada: ${username}`);
    if(!process.env.MASTER_INITIAL_PASSWORD){console.log(`Senha inicial: ${password}`);console.log('Guarde esta senha; ela não será exibida novamente.');}
  }
  await client.query('COMMIT');console.log('PostgreSQL pronto.');
}catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();await pool.end();}
