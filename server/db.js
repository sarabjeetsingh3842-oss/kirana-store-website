// डेटाबेस। DATABASE_URL हो तो असली Postgres (Render), वरना कंप्यूटर पर data/local/db फ़ोल्डर में।
// दुकानें, सामान और ऑर्डर kirana_app में हैं, जिसे सॉफ्टवेयर भी चलाता है। यहाँ की टेबल सिर्फ़ वेबसाइट की हैं।
import path from 'node:path'
import fs from 'node:fs'

const SHARED = fs.readFileSync(new URL('../kirana-app/schema.sql', import.meta.url), 'utf8')
const OWN = `
create table if not exists customers(
  id serial primary key, name text not null, mobile text not null, pass text, address text not null default '', pin text not null default '',
  created timestamptz not null default now());
alter table customers add column if not exists shop text not null default 'main';
alter table customers drop constraint if exists customers_mobile_key;
-- ग्राहक Gmail से आता है। मोबाइल नंबर पहले ऑर्डर पर भरता है।
alter table customers add column if not exists sub text;
alter table customers add column if not exists email text not null default '';
alter table customers alter column mobile set default '';
drop index if exists customers_shop_mobile;
create unique index if not exists customers_shop_sub on customers(shop, sub);
create table if not exists tickets(t text primary key, shop text not null, who jsonb not null, nonce text not null, next text not null, expires timestamptz not null);
create table if not exists sessions(token text primary key, kind text not null, customer_id int references customers(id) on delete cascade, expires timestamptz not null);
create table if not exists buyer_orders(id text primary key, customer_id int not null references customers(id) on delete cascade);
create index if not exists buyer_orders_c on buyer_orders(customer_id);
create table if not exists paylinks(link text primary key, ord text not null, kind text not null, url text not null, amount numeric(12,2) not null, over boolean not null default false, at timestamptz not null default now());
create index if not exists paylinks_ord on paylinks(ord);
`
const SCHEMA = `begin;\n${SHARED}\n${OWN}\ncommit;`

export async function openDb({ url, dir }) {
  let q, tx, close
  if (url) {
    const { default: pg } = await import('pg')
    pg.types.setTypeParser(1700, parseFloat); pg.types.setTypeParser(20, Number)
    // Render के अंदर का पता (बिना डॉट) और अपना कंप्यूटर: SSL नहीं। बाहर का डेटाबेस: SSL ज़रूरी।
    const host = new URL(url).hostname, local = host === 'localhost' || host === '127.0.0.1' || !host.includes('.')
    const pool = new pg.Pool({ connectionString: url, max: 5, connectionTimeoutMillis: 15000, ssl: local || /sslmode=/.test(url) ? undefined : { rejectUnauthorized: true } })
    pool.on('error', e => console.error('db', e.message))
    q = async (s, p) => (await pool.query(s, p)).rows
    tx = async fn => {
      const c = await pool.connect()
      try { await c.query('begin'); const r = await fn(async (s, p) => (await c.query(s, p)).rows); await c.query('commit'); return r }
      catch (e) { await c.query('rollback').catch(() => {}); throw e } finally { c.release() }
    }
    close = () => pool.end()
    const c = await pool.connect(); try { await c.query(SCHEMA) } catch (e) { await c.query('rollback').catch(() => {}); throw e } finally { c.release() }
  } else {
    const { PGlite } = await import('@electric-sql/pglite')
    if (dir) fs.mkdirSync(dir, { recursive: true })
    const db = await PGlite.create({ dataDir: dir ? path.resolve(dir) : undefined, parsers: { 1700: parseFloat, 20: Number } })
    q = async (s, p) => (await db.query(s, p)).rows
    tx = fn => db.transaction(t => fn(async (s, p) => (await t.query(s, p)).rows))
    close = () => db.close()
    await db.exec(SCHEMA)
  }
  return { q, tx, close }
}
