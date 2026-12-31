// डेटाबेस। DATABASE_URL हो तो असली Postgres (Neon, Render), वरना कंप्यूटर पर data/db फ़ोल्डर में।
import path from 'node:path'
import fs from 'node:fs'

const SCHEMA = `
create table if not exists settings(k text primary key, v jsonb not null);
create table if not exists products(
  id text primary key, name text not null, en text not null default '', cat text not null, unit text not null,
  price numeric(12,2) not null default 0, mrp numeric(12,2) not null default 0, buy numeric(12,2) not null default 0,
  stock numeric(12,3) not null default 0, low numeric(12,3) not null default 5, gst numeric(5,2) not null default 0,
  code text not null default '', icon text not null default 'box', color text not null default '#6a7680',
  img text, about text not null default '', loose boolean not null default false,
  active boolean not null default true, featured boolean not null default false, created timestamptz not null default now());
create table if not exists images(id text primary key, type text not null, data bytea not null);
create table if not exists customers(
  id serial primary key, name text not null, mobile text not null unique, pass text, address text not null default '', pin text not null default '',
  credit boolean not null default false, credit_limit numeric(12,2) not null default 0,
  remind_days int not null default 7, reminded timestamptz, created timestamptz not null default now());
create table if not exists orders(
  id serial primary key, token text not null unique, customer_id int references customers(id),
  name text not null, mobile text not null, address text not null default '', pin text not null default '',
  mode text not null, slot text not null default '', pay text not null, paid boolean not null default false, utr text not null default '',
  status text not null default 'new', items jsonb not null, sub numeric(12,2) not null, ship numeric(12,2) not null, total numeric(12,2) not null,
  note text not null default '', created timestamptz not null default now(), updated timestamptz not null default now());
create index if not exists orders_created on orders(created desc);
create index if not exists orders_customer on orders(customer_id);
create table if not exists ledger(
  id serial primary key, customer_id int not null references customers(id), amount numeric(12,2) not null,
  note text not null default '', order_id int references orders(id), created timestamptz not null default now());
create index if not exists ledger_customer on ledger(customer_id);
create table if not exists purchases(
  id serial primary key, supplier text not null, bill text not null default '', items jsonb not null,
  total numeric(12,2) not null, paid numeric(12,2) not null default 0, created timestamptz not null default now());
create table if not exists sessions(token text primary key, kind text not null, customer_id int references customers(id) on delete cascade, expires timestamptz not null);
`

export async function openDb({ url, dir }) {
  let q, tx, close, kind
  if (url) {
    const { default: pg } = await import('pg')
    pg.types.setTypeParser(1700, parseFloat)
    // Render के अंदर का पता (बिना डॉट) और अपना कंप्यूटर: SSL नहीं। बाहर का डेटाबेस: SSL ज़रूरी।
    const host = new URL(url).hostname, local = host === 'localhost' || host === '127.0.0.1' || !host.includes('.')
    const pool = new pg.Pool({ connectionString: url, max: 5, ssl: local || /sslmode=/.test(url) ? undefined : { rejectUnauthorized: true } })
    pool.on('error', e => console.error('db', e.message))
    q = async (s, p) => (await pool.query(s, p)).rows
    tx = async fn => {
      const c = await pool.connect()
      try {
        await c.query('begin')
        const r = await fn(async (s, p) => (await c.query(s, p)).rows)
        await c.query('commit')
        return r
      } catch (e) { await c.query('rollback').catch(() => {}); throw e } finally { c.release() }
    }
    close = () => pool.end()
    kind = 'postgres'
    await pool.query(SCHEMA)
  } else {
    const { PGlite } = await import('@electric-sql/pglite')
    if (dir) fs.mkdirSync(dir, { recursive: true })
    const db = await PGlite.create({ dataDir: dir ? path.resolve(dir) : undefined, parsers: { 1700: parseFloat } })
    q = async (s, p) => (await db.query(s, p)).rows
    tx = fn => db.transaction(t => fn(async (s, p) => (await t.query(s, p)).rows))
    close = () => db.close()
    kind = 'local'
    await db.exec(SCHEMA)
  }
  return { q, tx, close, kind }
}
