import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import QR from 'qrcode'
import * as csv from './csv.js'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const PUB = path.join(ROOT, 'public')
export const CATS = ['अनाज', 'चाय-चीनी', 'तेल-मसाला', 'साबुन', 'नाश्ता', 'और सामान']
const ICONS = ['bag', 'sack', 'bottle', 'box', 'jar', 'pack', 'pouch', 'soap', 'tube']
const FLOW = { new: ['packed', 'cancelled'], packed: ['out', 'done', 'cancelled'], out: ['done', 'cancelled'], done: [], cancelled: [] }

export const DEFAULTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/shop.json'), 'utf8'))
const PUBLIC_KEYS = Object.keys(DEFAULTS)

class Bad extends Error { constructor(msg, code = 400) { super(msg); this.code = code } }
const need = (ok, msg, code) => { if (!ok) throw new Bad(msg, code) }
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100
const str = (v, max = 200) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max)
const num = (v, what, max = 1e7) => { const n = Number(v === '' || v == null ? 0 : v); need(Number.isFinite(n) && n >= 0 && n <= max, `${what} सही नहीं है`); return n }
export const mobile = v => { const d = String(v ?? '').replace(/\D/g, '').replace(/^(0|91)(?=\d{10}$)/, ''); need(/^[6-9]\d{9}$/.test(d), 'मोबाइल नंबर 10 अंक का सही नंबर लिखें'); return d }
const sha = s => crypto.createHash('sha256').update(s).digest('hex')
const same = (a, b) => crypto.timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)))
const token = (n = 24) => crypto.randomBytes(n).toString('base64url')
const scrypt = (p, salt) => new Promise((ok, no) => crypto.scrypt(p, salt, 32, (e, k) => e ? no(e) : ok(k.toString('hex'))))
const hash = async p => { const s = token(12); return s + ':' + await scrypt(p, s) }
const verify = async (p, h) => { const [s, k] = (h || 'x:x').split(':'); return same(await scrypt(p, s), k) }
const pass = p => { p = String(p ?? ''); need(p.length >= 6 && p.length <= 100, 'पासवर्ड कम से कम 6 अक्षर का रखें'); return p }

// एक ही जगह से बार-बार कोशिश रोकना
function limiter(max, ms) {
  const m = new Map()
  setInterval(() => { const t = Date.now(); for (const [k, v] of m) if (v.t < t) m.delete(k) }, 60e3).unref()
  return key => { const t = Date.now(); let v = m.get(key); if (!v || v.t < t) m.set(key, v = { n: 0, t: t + ms }); need(++v.n <= max, 'बहुत बार कोशिश हुई। 15 मिनट बाद फिर करें।', 429) }
}

const pub = p => ({ id: p.id, name: p.name, en: p.en, cat: p.cat, unit: p.unit, price: p.price, mrp: p.mrp, left: Math.max(0, p.stock), icon: p.icon, color: p.color, img: p.img, about: p.about, loose: p.loose, featured: p.featured })
const pubOrder = o => ({ id: o.id, token: o.token, name: o.name, mobile: o.mobile, address: o.address, pin: o.pin, mode: o.mode, slot: o.slot, pay: o.pay, paid: o.paid, utr: o.utr, status: o.status, items: o.items.map(({ buy, ...i }) => i), sub: o.sub, ship: o.ship, total: o.total, note: o.note, created: o.created })

function product(b, id) {
  const p = {
    id, name: str(b.name, 120), en: str(b.en, 160), cat: str(b.cat), unit: str(b.unit, 20) || 'पैकेट',
    price: r2(num(b.price, 'भाव')), mrp: r2(num(b.mrp, 'MRP')), buy: r2(num(b.buy, 'खरीद भाव')), stock: num(b.stock, 'स्टॉक'), low: num(b.low, 'कम स्टॉक'),
    gst: num(b.gst, 'GST', 100), code: str(b.code, 40), icon: ICONS.includes(b.icon) ? b.icon : 'box', color: /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : '#3a4650',
    about: str(b.about, 1000), loose: [true, 1, '1', 'true'].includes(b.loose), active: ![false, 0, '0', 'false'].includes(b.active), featured: [true, 1, '1', 'true'].includes(b.featured)
  }
  need(p.name, 'सामान का नाम लिखें'); need(CATS.includes(p.cat), `किस्म इनमें से हो: ${CATS.join(', ')}`)
  if (!p.mrp) p.mrp = p.price
  need(p.price <= p.mrp, `${p.name}: भाव MRP से ज़्यादा नहीं हो सकता`)
  return p
}
const COLS = ['id', 'name', 'en', 'cat', 'unit', 'price', 'mrp', 'buy', 'stock', 'low', 'gst', 'code', 'icon', 'color', 'about', 'loose', 'active', 'featured']
const upsert = `insert into products(${COLS.join()}) values(${COLS.map((_, i) => '$' + (i + 1)).join()}) on conflict(id) do update set ${COLS.slice(1).map(c => `${c}=excluded.${c}`).join()}`
const vals = p => COLS.map(c => p[c])

export async function seed(db) {
  await db.tx(async q => {
    for (const [k, v] of Object.entries(DEFAULTS)) await q('insert into settings(k,v) values($1,$2) on conflict do nothing', [k, JSON.stringify(v)])
    const [done] = await q("select 1 from settings where k='_seeded'")
    if (done) return
    for (const r of csv.parse(fs.readFileSync(path.join(ROOT, 'data/products.csv'), 'utf8'))) await q(upsert, vals(product(r, r.id)))
    await q("insert into settings(k,v) values('_seeded','true')")
  })
}

export function createApp({ db, adminPassword, temp = false, origin = '' }) {
  const { q, tx } = db
  const app = express()
  app.set('trust proxy', 1)
  app.disable('x-powered-by')
  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
    })
    if (req.secure) res.set('Strict-Transport-Security', 'max-age=31536000')
    next()
  })
  app.get('/health', async (req, res) => { await q('select 1'); res.json({ ok: true }) })

  const settings = async () => Object.fromEntries((await q("select k,v from settings where left(k,1)<>'_'")).map(r => [r.k, r.v]))
  const adminLimit = limiter(10, 15 * 60e3), loginLimit = limiter(10, 15 * 60e3), joinLimit = limiter(20, 60 * 60e3), orderLimit = limiter(30, 60 * 60e3)

  // ---------- लॉगिन ----------
  const cookie = (req, k) => (req.headers.cookie || '').split(/;\s*/).map(c => c.split('=')).find(c => c[0] === k)?.[1]
  const start = async (req, res, kind, cid) => {
    const t = token(32), days = kind === 'admin' ? 7 : 60
    await q('delete from sessions where expires<now()')
    await q(`insert into sessions(token,kind,customer_id,expires) values($1,$2,$3,now()+$4*interval '1 day')`, [sha(t), kind, cid ?? null, days])
    res.cookie(kind === 'admin' ? 'ka' : 'kc', t, { httpOnly: true, sameSite: 'lax', secure: req.secure, maxAge: days * 864e5, path: '/' })
  }
  const who = async (req, kind) => {
    const t = cookie(req, kind === 'admin' ? 'ka' : 'kc'); if (!t) return null
    const [s] = await q('select * from sessions where token=$1 and kind=$2 and expires>now()', [sha(t), kind]); if (!s) return null
    if (kind === 'admin') return s
    const [c] = await q('select * from customers where id=$1', [s.customer_id]); return c || null
  }
  const stop = async (req, res, kind) => { const k = kind === 'admin' ? 'ka' : 'kc', t = cookie(req, k); if (t) await q('delete from sessions where token=$1', [sha(t)]); res.clearCookie(k, { path: '/' }) }
  const due = async (id, run = q) => (await run('select coalesce(sum(amount),0) as d from ledger where customer_id=$1', [id]))[0].d
  const me = async c => c && ({ id: c.id, name: c.name, mobile: c.mobile, address: c.address, pin: c.pin, credit: c.credit, limit: c.credit_limit, due: await due(c.id) })

  const api = express.Router()
  // दूसरी वेबसाइट से आया फ़ॉर्म न माना जाए
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store')
    if (req.method !== 'GET') {
      need(req.method === 'DELETE' || req.is('json') || req.is('image/*') || req.is('text/csv'), 'गलत अनुरोध', 415)
      const o = req.headers.origin
      if (o) need(URL.canParse(o) && new URL(o).host === req.get('host'), 'गलत अनुरोध', 403)
    }
    next()
  })
  api.use(express.json({ limit: '200kb' }))

  // ---------- दुकान ----------
  api.get('/shop', async (req, res) => {
    const [s, ps, c] = await Promise.all([settings(), q('select * from products where active order by featured desc,id'), who(req, 'customer')])
    res.json({ shop: s, cats: CATS, products: ps.map(pub), me: await me(c) })
  })

  // बिना खाते के इसी फ़ोन से किए पुराने ऑर्डर खाते में जोड़ना
  const claim = (c, L) => Array.isArray(L) && L.length && q("update orders set customer_id=$1 where customer_id is null and mobile=$2 and token=any($3::text[])", [c.id, c.mobile, L.slice(0, 20).map(String)])

  api.post('/join', async (req, res) => {
    joinLimit(req.ip)
    const m = mobile(req.body.mobile), name = str(req.body.name, 80); need(name, 'अपना नाम लिखें')
    const h = await hash(pass(req.body.password))
    const [c] = await q('insert into customers(name,mobile,pass,address,pin) values($1,$2,$3,$4,$5) on conflict(mobile) do nothing returning *', [name, m, h, str(req.body.address, 300), str(req.body.pin, 6)])
    need(c, 'इस नंबर का खाता पहले से है। लॉगिन करें, या नए पासवर्ड के लिए दुकान को WhatsApp करें।', 409)
    await claim(c, req.body.orders); await start(req, res, 'customer', c.id); res.json({ me: await me(c) })
  })
  api.post('/login', async (req, res) => {
    const m = mobile(req.body.mobile); loginLimit(req.ip); loginLimit('m' + m)
    const [c] = await q('select * from customers where mobile=$1', [m])
    const ok = await verify(String(req.body.password ?? '').slice(0, 100), c?.pass)
    need(c?.pass && ok, 'मोबाइल नंबर या पासवर्ड गलत है', 401)
    await claim(c, req.body.orders); await start(req, res, 'customer', c.id); res.json({ me: await me(c) })
  })
  api.post('/logout', async (req, res) => { await stop(req, res, 'customer'); res.json({ ok: true }) })
  const mine = async req => { const c = await who(req, 'customer'); need(c, 'पहले लॉगिन करें', 401); return c }
  api.get('/me', async (req, res) => {
    const c = await mine(req)
    const [os, l] = await Promise.all([q('select * from orders where customer_id=$1 order by id desc limit 50', [c.id]), q('select id,amount,note,created from ledger where customer_id=$1 order by id desc limit 100', [c.id])])
    res.json({ me: await me(c), orders: os.map(pubOrder), ledger: l })
  })
  api.post('/me', async (req, res) => {
    const c = await mine(req), name = str(req.body.name, 80); need(name, 'अपना नाम लिखें')
    let h = c.pass
    if (req.body.password) { need(await verify(String(req.body.old ?? ''), c.pass), 'पुराना पासवर्ड गलत है', 401); h = await hash(pass(req.body.password)); await q('delete from sessions where customer_id=$1 and token<>$2', [c.id, sha(cookie(req, 'kc'))]) }
    const [n] = await q('update customers set name=$2,address=$3,pin=$4,pass=$5 where id=$1 returning *', [c.id, name, str(req.body.address, 300), str(req.body.pin, 6), h])
    res.json({ me: await me(n) })
  })

  api.post('/orders', async (req, res) => {
    orderLimit(req.ip)
    const b = req.body, s = await settings(), c = await who(req, 'customer')
    need(s.open, 'दुकान अभी ऑर्डर नहीं ले रही है', 403)
    const name = str(b.name, 80), m = mobile(b.mobile), mode = b.mode, pay = b.pay
    need(name, 'अपना नाम लिखें')
    need(mode === 'delivery' ? s.delivery : mode === 'pickup' && s.pickup, 'डिलीवरी या दुकान से लेना, एक चुनें')
    need(pay === 'cod' ? s.cod : pay === 'upi' ? s.upi : pay === 'khata', 'पैसे देने का तरीका चुनें')
    const address = mode === 'delivery' ? str(b.address, 300) : '', pin = mode === 'delivery' ? str(b.pin, 6) : ''
    if (mode === 'delivery') {
      need(address.length >= 8, 'घर का पूरा पता लिखें'); need(/^[1-9]\d{5}$/.test(pin), 'पिन कोड 6 अंक का लिखें')
      const pins = String(s.pins).match(/\d{6}/g) || []; need(!pins.length || pins.includes(pin), `अभी ${pin} में डिलीवरी नहीं है`)
    }
    if (pay === 'khata') need(c?.credit, 'उधार खाता चालू नहीं है', 403)
    need(Array.isArray(b.items) && b.items.length && b.items.length <= 100, 'झोला खाली है')
    const want = new Map()
    for (const i of b.items) { const n = Number(i.q); need(Number.isFinite(n) && n > 0 && n <= 100, 'मात्रा सही नहीं है'); need(!want.has(i.id), 'एक सामान दो बार आ गया'); want.set(String(i.id), n) }
    const o = await tx(async q => {
      const items = []; let sub = 0
      for (const id of [...want.keys()].sort()) {
        const n = want.get(id), [p] = await q('update products set stock=stock-$2 where id=$1 and active and price>0 and stock>=$2 returning *', [id, n])
        if (!p) { const [x] = await q('select name,stock,unit,active from products where id=$1', [id]); throw new Bad(x?.active && x.stock > 0 ? `${x.name}: सिर्फ़ ${x.stock} ${x.unit} बचा है` : `${x?.name || 'एक सामान'} अभी नहीं है`, 409) }
        need(p.loose ? Math.abs(n * 20 - Math.round(n * 20)) < 1e-9 : Number.isInteger(n), `${p.name}: मात्रा सही नहीं है`)
        const amt = r2(p.price * n); sub = r2(sub + amt)
        items.push({ id, name: p.name, unit: p.unit, q: n, price: p.price, mrp: p.mrp, buy: p.buy, gst: p.gst, amt, icon: p.icon, color: p.color, img: p.img })
      }
      need(sub >= s.minOrder || mode === 'pickup', `कम से कम ₹${s.minOrder} का ऑर्डर करें`)
      const ship = mode === 'delivery' && !(s.freeAbove > 0 && sub >= s.freeAbove) ? r2(s.deliveryFee) : 0, total = r2(sub + ship)
      if (b.total != null) need(r2(Number(b.total)) === total, 'भाव बदल गए हैं। झोला फिर से देखें।', 409)
      if (pay === 'khata') { await q('select id from customers where id=$1 for update', [c.id]); const d = await due(c.id, q); need(d + total <= c.credit_limit, `उधार सीमा ₹${c.credit_limit} है, अभी ₹${d} बाकी है`, 409) }
      const [o] = await q(`insert into orders(token,customer_id,name,mobile,address,pin,mode,slot,pay,items,sub,ship,total,note) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) returning *`,
        [token(16), c?.id ?? null, name, m, address, pin, mode, str(b.slot, 60), pay, JSON.stringify(items), sub, ship, total, str(b.note, 300)])
      if (pay === 'khata') await q('insert into ledger(customer_id,amount,note,order_id) values($1,$2,$3,$4)', [c.id, total, `ऑर्डर ${o.id}`, o.id])
      return o
    })
    res.status(201).json({ order: pubOrder(o) })
  })
  const byToken = async t => { const [o] = await q('select * from orders where token=$1', [String(t)]); need(o, 'यह ऑर्डर नहीं मिला', 404); return o }
  api.get('/orders/:t', async (req, res) => res.json({ order: pubOrder(await byToken(req.params.t)) }))
  api.get('/orders/:t/upi.svg', async (req, res) => {
    const o = await byToken(req.params.t), s = await settings(); need(s.upi, 'UPI चालू नहीं है', 404)
    res.type('svg').send(await QR.toString(upiLink(s, o), { type: 'svg', margin: 1 }))
  })
  api.post('/orders/:t/utr', async (req, res) => {
    const u = str(req.body.utr, 30).replace(/\s/g, ''); need(/^\w{6,30}$/.test(u), 'UPI का ट्रांज़ैक्शन नंबर लिखें')
    const o = await byToken(req.params.t); need(o.pay === 'upi' && !o.paid && o.status !== 'cancelled', 'इस ऑर्डर में इसकी ज़रूरत नहीं')
    await q('update orders set utr=$2,updated=now() where id=$1', [o.id, u]); res.json({ order: pubOrder({ ...o, utr: u }) })
  })
  api.post('/orders/:t/cancel', async (req, res) => { const o = await byToken(req.params.t); const n = await move(o.id, 'cancelled', ['new']); res.json({ order: pubOrder(n) }) })

  // हालत बदलना। रद्द होने पर स्टॉक और उधार वापस।
  const move = (id, to, only) => tx(async q => {
    const [o] = await q('select * from orders where id=$1 for update', [id]); need(o, 'यह ऑर्डर नहीं मिला', 404)
    need((!only || only.includes(o.status)) && FLOW[o.status].includes(to), only ? 'ऑर्डर तैयार हो चुका है। रद्द करने के लिए दुकान को फ़ोन करें।' : 'यह बदलाव अब नहीं हो सकता', 409)
    if (to === 'cancelled') {
      for (const i of [...o.items].sort((a, b) => a.id < b.id ? -1 : 1)) await q('update products set stock=stock+$2 where id=$1', [i.id, i.q])
      if (o.pay === 'khata') await q('insert into ledger(customer_id,amount,note,order_id) values($1,$2,$3,$4)', [o.customer_id, -o.total, `ऑर्डर ${o.id} रद्द`, o.id])
    }
    const paid = o.paid || (to === 'done' && o.pay === 'cod')
    return (await q('update orders set status=$2,paid=$3,updated=now() where id=$1 returning *', [id, to, paid]))[0]
  })

  // ---------- मालिक ----------
  const A = express.Router()
  // मालिक अपना पासवर्ड बना ले तो शुरू वाला बंद। भूल जाए तो ADMIN_PASSWORD बदलने पर नया वाला चलेगा।
  const ownPass = async () => { const [r] = await q("select v from settings where k='_admin'"); return r && r.v.env === sha(adminPassword || '') ? r.v.hash : null }
  A.post('/login', async (req, res) => {
    adminLimit(req.ip)
    const own = await ownPass(), p = String(req.body.password ?? '').slice(0, 100)
    need(own || (adminPassword && adminPassword.length >= 8), 'पहले Render में ADMIN_PASSWORD कम से कम 8 अक्षर का रखें', 403)
    need(own ? await verify(p, own) : same(p, adminPassword), 'पासवर्ड गलत है', 401)
    await start(req, res, 'admin'); res.json({ ok: true })
  })
  A.post('/logout', async (req, res) => { await stop(req, res, 'admin'); res.json({ ok: true }) })
  A.use(async (req, res, next) => { need(await who(req, 'admin'), 'पहले लॉगिन करें', 401); next() })

  A.post('/password', async (req, res) => {
    const p = String(req.body.password ?? ''); need(p.length >= 8 && p.length <= 100, 'पासवर्ड कम से कम 8 अक्षर का रखें'); need(!same(p, adminPassword || ''), 'शुरू वाले से अलग पासवर्ड रखें')
    await q("insert into settings(k,v) values('_admin',$1) on conflict(k) do update set v=excluded.v", [JSON.stringify({ hash: await hash(p), env: sha(adminPassword || '') })])
    await q("delete from sessions where kind='admin' and token<>$1", [sha(cookie(req, 'ka'))]); res.json({ ok: true })
  })
  A.get('/home', async (req, res) => {
    const IST = "(created at time zone 'Asia/Kolkata')::date", TODAY = "(now() at time zone 'Asia/Kolkata')::date"
    const [[t], days, [n], low, [d], top, [p]] = await Promise.all([
      q(`select count(*)::int as orders, coalesce(sum(total),0) as sale from orders where status<>'cancelled' and ${IST}=${TODAY}`),
      q(`select to_char(${IST},'YYYY-MM-DD') as day, count(*)::int as orders, sum(total) as sale from orders where status<>'cancelled' and ${IST}>${TODAY}-30 group by 1 order by 1`),
      q("select count(*)::int as n, coalesce(max(id),0)::int as last from orders where status='new'"),
      q('select id,name,unit,stock,low from products where active and stock<=low order by stock/greatest(low,1),name limit 100'),
      q('select coalesce(sum(amount),0) as due from ledger'),
      q(`select i->>'name' as name, i->>'unit' as unit, sum((i->>'q')::numeric) as q, sum((i->>'amt')::numeric) as amt, sum(((i->>'price')::numeric-(i->>'buy')::numeric)*(i->>'q')::numeric) as gain from orders, jsonb_array_elements(items) i where status<>'cancelled' and ${IST}>${TODAY}-30 group by 1,2 order by amt desc`),
      q(`select coalesce(sum(total),0) as buy from purchases where ${IST}>${TODAY}-30`)])
    res.json({ today: t, days, fresh: n, low, ownPassword: !!await ownPass(), due: d.due, top: top.slice(0, 10), gain: r2(top.reduce((s, x) => s + x.gain, 0)), bought: p.buy, temp, cats: CATS, icons: ICONS, shop: await settings() })
  })
  A.get('/orders', async (req, res) => {
    const st = FLOW[req.query.status] ? req.query.status : null, s = str(req.query.q, 60), before = Number(req.query.before) || 2147483647
    res.json({ orders: await q(`select o.* from orders o where ($1::text is null or status=$1) and ($2='' or mobile like '%'||$2||'%' or name ilike '%'||$2||'%' or id::text=$2) and id<$3 order by id desc limit 50`, [st, s, before]) })
  })
  A.post('/orders/:id/status', async (req, res) => res.json({ order: await move(Number(req.params.id) || 0, String(req.body.to)) }))
  A.post('/orders/:id/paid', async (req, res) => { const [o] = await q("update orders set paid=$2,updated=now() where id=$1 and pay<>'khata' returning *", [Number(req.params.id) || 0, !!req.body.paid]); need(o, 'यह ऑर्डर नहीं मिला', 404); res.json({ order: o }) })

  A.get('/products', async (req, res) => res.json({ products: await q('select * from products order by cat,id') }))
  A.post('/products', async (req, res) => {
    const id = str(req.body.id, 40), p = product(req.body, id || 'p' + token(6))
    if (id) { const [x] = await q('select id from products where id=$1', [id]); need(x, 'यह सामान नहीं मिला', 404) }
    await q(upsert, vals(p)); res.json({ product: (await q('select * from products where id=$1', [p.id]))[0] })
  })
  A.post('/products/quick', async (req, res) => {
    const L = req.body.rows; need(Array.isArray(L) && L.length && L.length <= 1000, 'कुछ बदला नहीं')
    await tx(async q => { for (const r of L) {
      const [x] = await q('select * from products where id=$1 for update', [String(r.id)]); need(x, 'यह सामान नहीं मिला', 404)
      const p = product({ ...x, ...Object.fromEntries(['price', 'mrp', 'stock', 'active'].filter(k => k in r).map(k => [k, r[k]])) }, x.id)
      await q('update products set price=$2,mrp=$3,stock=$4,active=$5 where id=$1', [p.id, p.price, p.mrp, p.stock, p.active])
    } })
    res.json({ ok: true })
  })
  A.put('/products/:id/image', express.raw({ type: ['image/webp', 'image/jpeg', 'image/png'], limit: '600kb' }), async (req, res) => {
    const b = req.body; need(Buffer.isBuffer(b) && b.length > 100, 'फोटो सही नहीं है')
    const h = b.subarray(0, 12).toString('latin1'), type = h.startsWith('\x89PNG') ? 'image/png' : h.startsWith('\xff\xd8') ? 'image/jpeg' : h.startsWith('RIFF') && h.endsWith('WEBP') ? 'image/webp' : null
    need(type, 'सिर्फ़ JPG, PNG या WebP फोटो चलेगी')
    const id = token(9)
    await tx(async q => {
      const [p] = await q('select img from products where id=$1 for update', [req.params.id]); need(p, 'यह सामान नहीं मिला', 404)
      await q('insert into images(id,type,data) values($1,$2,$3)', [id, type, b]); await q('update products set img=$2 where id=$1', [req.params.id, id]); if (p.img) await q('delete from images where id=$1', [p.img])
    })
    res.json({ img: id })
  })
  A.delete('/products/:id/image', async (req, res) => { await tx(async q => { const [p] = await q('select img from products where id=$1 for update', [req.params.id]); if (p?.img) { await q('update products set img=null where id=$1', [req.params.id]); await q('delete from images where id=$1', [p.img]) } }); res.json({ ok: true }) })
  const KEYS = ['id', 'name', 'en', 'cat', 'unit', 'mrp', 'price', 'buy', 'stock', 'low', 'gst', 'code', 'icon', 'color', 'loose', 'featured', 'active', 'about']
  A.get('/products.csv', async (req, res) => {
    const ps = (await q('select * from products order by cat,id')).map(p => ({ ...p, loose: +p.loose, featured: +p.featured, active: +p.active }))
    res.attachment('kirana-products.csv').type('text/csv').send(csv.make(KEYS, ps))
  })
  A.post('/products.csv', express.text({ type: 'text/csv', limit: '3mb' }), async (req, res) => {
    const rows = csv.parse(req.body); need(rows.length && rows.length <= 5000 && 'name' in rows[0] && 'price' in rows[0], 'फ़ाइल में name और price वाले कॉलम चाहिए। पहले "Excel में निकालें" से फ़ाइल लें।')
    let n = 0
    await tx(async q => { for (const [i, r] of rows.entries()) {
      try {
        const id = str(r.id, 40) || 'p' + token(6), [old] = await q('select * from products where id=$1', [id])
        for (const k in r) if (/^'[=+\-@]/.test(r[k])) r[k] = r[k].slice(1)
        await q(upsert, vals(product({ ...old, ...r }, id))); n++
      } catch (e) { if (e instanceof Bad) throw new Bad(`लाइन ${i + 2}: ${e.message}`); throw e }
    } })
    res.json({ count: n })
  })

  A.get('/purchases', async (req, res) => res.json({ purchases: await q('select * from purchases order by id desc limit 200') }))
  A.post('/purchases', async (req, res) => {
    const supplier = str(req.body.supplier, 100); need(supplier, 'सप्लायर का नाम लिखें')
    need(Array.isArray(req.body.items) && req.body.items.length && req.body.items.length <= 300, 'कम से कम एक सामान जोड़ें')
    const r = await tx(async q => {
      const items = []; let total = 0
      for (const i of req.body.items) {
        const n = num(i.q, 'मात्रा'), rate = r2(num(i.rate, 'खरीद भाव')); need(n > 0, 'मात्रा लिखें')
        const [p] = await q('update products set stock=stock+$2, buy=$3 where id=$1 returning name,unit', [String(i.id), n, rate]); need(p, 'यह सामान नहीं मिला', 404)
        const amt = r2(n * rate); total = r2(total + amt); items.push({ id: i.id, name: p.name, unit: p.unit, q: n, rate, amt })
      }
      const paid = r2(num(req.body.paid, 'दिया हुआ पैसा')); need(paid <= total, 'दिया हुआ पैसा बिल से ज़्यादा है')
      return (await q('insert into purchases(supplier,bill,items,total,paid) values($1,$2,$3,$4,$5) returning *', [supplier, str(req.body.bill, 40), JSON.stringify(items), total, paid]))[0]
    })
    res.json({ purchase: r })
  })
  A.post('/purchases/:id/pay', async (req, res) => { const a = r2(num(req.body.amount, 'रकम')); need(a > 0, 'रकम लिखें'); const [p] = await q('update purchases set paid=paid+$2 where id=$1 and paid+$2<=total returning *', [Number(req.params.id) || 0, a]); need(p, 'रकम बाकी से ज़्यादा है'); res.json({ purchase: p }) })

  A.get('/customers', async (req, res) => res.json({ customers: await q(`select c.id,c.name,c.mobile,c.address,c.pin,c.credit,c.credit_limit,c.remind_days,c.reminded,c.created,(c.pass is not null) as online,
    coalesce((select sum(amount) from ledger where customer_id=c.id),0) as due,
    (select min(created) from ledger where customer_id=c.id and amount>0) as since,
    (select count(*)::int from orders where customer_id=c.id and status<>'cancelled') as orders from customers c order by due desc,c.id desc limit 2000`) }))
  A.get('/customers/:id', async (req, res) => { const id = Number(req.params.id) || 0; res.json({ ledger: await q('select * from ledger where customer_id=$1 order by id desc limit 200', [id]) }) })
  A.post('/customers', async (req, res) => {
    const b = req.body, id = Number(b.id) || 0, name = str(b.name, 80), m = mobile(b.mobile); need(name, 'ग्राहक का नाम लिखें')
    const v = [name, m, str(b.address, 300), str(b.pin, 6), !!b.credit, r2(num(b.credit_limit, 'उधार सीमा')), Math.min(90, Math.max(1, Math.round(num(b.remind_days || 7, 'दिन'))))]
    try {
      const [c] = id ? await q('update customers set name=$1,mobile=$2,address=$3,pin=$4,credit=$5,credit_limit=$6,remind_days=$7 where id=$8 returning id', [...v, id]) : await q('insert into customers(name,mobile,address,pin,credit,credit_limit,remind_days) values($1,$2,$3,$4,$5,$6,$7) returning id', v)
      need(c, 'यह ग्राहक नहीं मिला', 404); res.json({ id: c.id })
    } catch (e) { if (e.code === '23505') throw new Bad('इस नंबर का ग्राहक पहले से है', 409); throw e }
  })
  A.post('/customers/:id/ledger', async (req, res) => {
    const a = r2(num(req.body.amount, 'रकम')), got = req.body.kind === 'got'; need(a > 0, 'रकम लिखें'); need(got || req.body.kind === 'gave', 'जमा या उधार चुनें')
    const id = Number(req.params.id) || 0, [c] = await q('select id from customers where id=$1', [id]); need(c, 'यह ग्राहक नहीं मिला', 404)
    await q('insert into ledger(customer_id,amount,note) values($1,$2,$3)', [id, got ? -a : a, str(req.body.note, 200) || (got ? 'पैसा जमा' : 'उधार')]); res.json({ due: await due(id) })
  })
  A.post('/customers/:id/reminded', async (req, res) => { await q('update customers set reminded=now() where id=$1', [Number(req.params.id) || 0]); res.json({ ok: true }) })
  A.post('/customers/:id/password', async (req, res) => {
    const id = Number(req.params.id) || 0, p = String(crypto.randomInt(10000000, 99999999))
    const [c] = await q('update customers set pass=$2 where id=$1 returning id', [id, await hash(p)]); need(c, 'यह ग्राहक नहीं मिला', 404)
    await q('delete from sessions where customer_id=$1', [id]); res.json({ password: p })
  })

  A.post('/settings', async (req, res) => {
    const b = req.body, out = {}
    for (const k of PUBLIC_KEYS) if (k in b) out[k] = typeof DEFAULTS[k] === 'number' ? num(b[k], 'रकम') : typeof DEFAULTS[k] === 'boolean' ? !!b[k] : str(b[k], 1500)
    if ('name' in out) need(out.name, 'दुकान का नाम लिखें')
    if (out.whatsapp) out.whatsapp = mobile(out.whatsapp)
    if (out.upi) need(/^[\w.\-]{2,}@[a-z][a-z0-9]+$/i.test(out.upi), 'UPI ID ऐसी होती है: naam@bank')
    const now = { ...await settings(), ...out }
    if (now.open) { need(now.whatsapp, 'ऑर्डर चालू करने से पहले दुकान का WhatsApp नंबर भरें'); need(now.cod || now.upi, 'पैसे लेने का एक तरीका चालू रखें'); need(now.delivery || now.pickup, 'डिलीवरी या दुकान से लेना, एक चालू रखें') }
    await tx(async q => { for (const [k, v] of Object.entries(out)) await q('insert into settings(k,v) values($1,$2) on conflict(k) do update set v=excluded.v', [k, JSON.stringify(v)]) })
    res.json({ shop: await settings() })
  })
  A.get('/backup.json', async (req, res) => {
    const o = { made: new Date().toISOString() }
    for (const t of ['settings', 'products', 'customers', 'orders', 'ledger', 'purchases']) o[t] = await q(`select * from ${t}${t === 'settings' ? " where left(k,1)<>'_'" : ''}`)
    o.customers.forEach(c => delete c.pass)
    res.attachment(`kirana-backup-${o.made.slice(0, 10)}.json`).json(o)
  })
  api.use('/admin', A)
  api.use(() => { throw new Bad('यह पता नहीं मिला', 404) })
  app.use('/api', api)

  // ---------- पेज ----------
  app.get('/img/:id', async (req, res) => { const [i] = await q('select type,data from images where id=$1', [req.params.id]); if (!i) return res.status(404).end(); res.set('Cache-Control', 'public,max-age=31536000,immutable').type(i.type).send(Buffer.from(i.data)) })
  app.use(express.static(PUB, { index: false, setHeaders: (res, f) => res.set('Cache-Control', /fonts/.test(f) ? 'public,max-age=31536000,immutable' : /\.webp$|og\.jpg$/.test(f) ? 'public,max-age=604800' : 'no-cache') }))
  const site = req => origin || `${req.protocol}://${req.get('host')}`
  const h = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
  const shell = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8')
  app.get('/robots.txt', (req, res) => res.type('text').send(`User-agent: *\nDisallow: /admin\nDisallow: /order/\nDisallow: /api/\nSitemap: ${site(req)}/sitemap.xml\n`))
  app.get('/sitemap.xml', async (req, res) => {
    const ps = await q('select id from products where active'), u = ['/', ...CATS.map(c => '/c/' + encodeURIComponent(c)), ...ps.map(p => '/p/' + p.id), '/about', '/delivery', '/returns', '/privacy', '/terms']
    res.type('xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${u.map(x => `<url><loc>${h(site(req) + x)}</loc></url>`).join('')}</urlset>`)
  })
  app.get('/manifest.webmanifest', async (req, res) => { const s = await settings(); res.type('application/manifest+json').send({ name: s.name, short_name: s.name.slice(0, 20), start_url: '/', display: 'standalone', background_color: '#04151a', theme_color: '#04151a', icons: [{ src: '/icon.png', sizes: '512x512', type: 'image/png' }] }) })
  app.get('/admin', (req, res) => res.set({ 'Cache-Control': 'no-cache', 'X-Robots-Tag': 'noindex' }).sendFile(path.join(PUB, 'admin.html')))
  app.get('/{*any}', async (req, res) => {
    const s = await settings(), m = /^\/p\/([\w-]+)$/.exec(req.path)
    let title = `${s.name} | घर बैठे किराना मँगाएँ`, desc = s.tagline, extra = '', code = 200
    if (m) {
      const [p] = await q('select * from products where id=$1 and active', [m[1]])
      if (p) {
        title = `${p.name} ₹${p.price} | ${s.name}`; desc = `${p.name} (${p.en}) ₹${p.price}/${p.unit}। ${s.tagline}`
        const ld = { '@context': 'https://schema.org', '@type': 'Product', name: p.name, alternateName: p.en, category: p.cat, ...(p.img && { image: `${site(req)}/img/${p.img}` }), offers: { '@type': 'Offer', price: p.price, priceCurrency: 'INR', availability: `https://schema.org/${p.stock > 0 && s.open ? 'InStock' : 'OutOfStock'}` } }
        extra = `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` + (p.img ? `<meta property="og:image" content="${h(site(req))}/img/${h(p.img)}">` : '')
      } else code = 404
    } else if (!/^\/(|cart|checkout|account|about|delivery|returns|privacy|terms|search|order\/[\w-]+|c\/[^/]+)$/.test(req.path)) code = 404
    if (req.path.startsWith('/order/')) extra += '<meta name="robots" content="noindex">'
    const html = shell.replace('<!--head-->', () => `<title>${h(title)}</title><meta name="description" content="${h(desc)}"><meta property="og:title" content="${h(title)}"><meta property="og:description" content="${h(desc)}"><meta property="og:type" content="website"><meta property="og:site_name" content="${h(s.name)}"><meta name="twitter:card" content="summary_large_image">${/og:image/.test(extra) ? '' : `<meta property="og:image" content="${h(site(req))}/og.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">`}${extra}`)
    res.status(code).set('Cache-Control', 'no-cache').type('html').send(html)
  })

  app.use((e, req, res, next) => {
    const code = e instanceof Bad ? e.code : e.status >= 400 && e.status < 500 ? e.status : 500
    if (code === 500) console.error(e)
    if (res.headersSent) return next(e)
    res.status(code).json({ error: e instanceof Bad ? e.message : code === 413 ? 'फ़ाइल बहुत बड़ी है' : code === 500 ? 'कुछ गड़बड़ हुई। थोड़ी देर में फिर कोशिश करें।' : 'गलत अनुरोध' })
  })
  return app
}
export const upiLink = (s, o) => `upi://pay?pa=${encodeURIComponent(s.upi)}&pn=${encodeURIComponent(s.name)}&am=${o.total.toFixed(2)}&cu=INR&tn=${encodeURIComponent('Order ' + o.id)}`
