// वेबसाइट का सर्वर: हर दुकान की अपनी दुकान /d/<नाम> पर। भाव, स्टॉक, फ़ोटो और ऑर्डर की मंज़ूरी सॉफ्टवेयर में होती है।
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import QR from 'qrcode'
import * as csv from './csv.js'
import { gateways, upiLink } from './pay.js'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), PUB = path.join(ROOT, 'public')
export const CATS = ['अनाज', 'चाय-चीनी', 'तेल-मसाला', 'साबुन', 'नाश्ता', 'और सामान']
// जाने-पहचाने सामान के सही अंग्रेज़ी नाम
const KNOWN = csv.parse(fs.readFileSync(path.join(ROOT, 'data/products.csv'), 'utf8')), EN = new Map(KNOWN.map(r => [r.name, r.en])), DAILY = new Set(KNOWN.filter(r => r.featured === '1').map(r => r.name))
const title = s => String(s || '').replace(/(^|\s)([a-z])/g, (m, a, b) => a + b.toUpperCase())

/** गलती का कोड (msg) हर भाषा में public/lang से दिखता है; x में उसके बीच के शब्द। */
class Bad extends Error { constructor(msg, code = 400, x) { super(msg); this.code = code; this.x = x } }
const need = (ok, msg, code, x) => { if (!ok) throw new Bad(msg, code, x) }
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100
const str = (v, max = 200) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max)
const num = v => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0 }
export const mobile = v => { const d = String(v ?? '').replace(/[०-९]/g, c => c.charCodeAt(0) - 0x966).replace(/\D/g, '').replace(/^(0|91)(?=\d{10}$)/, ''); need(/^[6-9]\d{9}$/.test(d), 'e_mobile'); return d }
const sha = s => crypto.createHash('sha256').update(s).digest('hex')
const same = (a, b) => crypto.timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)))
const token = (n = 24) => crypto.randomBytes(n).toString('base64url')
const scrypt = (p, salt) => new Promise((ok, no) => crypto.scrypt(p, salt, 32, (e, k) => e ? no(e) : ok(k.toString('hex'))))
const hash = async p => { const s = token(12); return s + ':' + await scrypt(p, s) }
const verify = async (p, h) => { const [s, k] = (h || 'x:x').split(':'); return same(await scrypt(p, s), k) }
const pass = p => { p = String(p ?? ''); need(p.length >= 6 && p.length <= 100, 'e_pass'); return p }
// एक ही जगह से बार-बार कोशिश रोकना
function limiter(max, ms) {
  const m = new Map()
  setInterval(() => { const t = Date.now(); for (const [k, v] of m) if (v.t < t) m.delete(k) }, 60e3).unref()
  return key => { const t = Date.now(); let v = m.get(key); if (!v || v.t < t) m.set(key, v = { n: 0, t: t + ms }); need(++v.n <= max, 'e_slow', 429) }
}

export function createApp({ db, origin = '', appUrl = '', fetch: fetch_ = fetch }) {
  const { q, tx } = db, GATE = gateways(fetch_), app = express()
  app.set('trust proxy', 1); app.disable('x-powered-by')
  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
    })
    if (req.secure) res.set('Strict-Transport-Security', 'max-age=31536000')
    next()
  })
  app.get('/health', async (req, res) => { await q('select 1'); res.json({ ok: true }) })
  // दुकान और एडमिन का लॉगिन सिर्फ़ सॉफ्टवेयर में है
  app.get('/admin', (req, res) => appUrl ? res.redirect(302, appUrl + '/admin') : res.status(404).type('text').send('एडमिन सॉफ्टवेयर में है'))
  app.use(express.static(PUB, { index: false, setHeaders: (res, f) => res.set('Cache-Control', /fonts/.test(f) ? 'public,max-age=31536000,immutable' : /\.webp$|og\.jpg$/.test(f) ? 'public,max-age=604800' : 'no-cache') }))
  const site = req => origin || `${req.protocol}://${req.get('host')}`
  const joinLimit = limiter(20, 60 * 60e3), loginLimit = limiter(10, 15 * 60e3), orderLimit = limiter(30, 60 * 60e3)

  // ---------- दुकान पहचानना ----------
  const payRow = async (s, run = q) => { const [p] = await run("select * from kirana_app.pay where shop in ($1,'') order by shop desc limit 1", [s.id]); return p && p.kind !== 'off' && (p.kind !== 'upi' || p.cfg.vpa) && (p.kind !== 'link' || /^https:\/\//.test(p.cfg.url)) ? p : null }
  const view = (s, p) => {
    const w = s.web || {}, yes = k => w[k] !== false, online = !!p && yes('online'), cod = yes('cod') || !online, delivery = yes('delivery')
    return { name: s.n, whatsapp: /^[6-9]\d{9}$/.test(s.ph) ? s.ph : '', address: s.ad, gstin: s.gs, open: s.active && !w.off && /^[6-9]\d{9}$/.test(s.ph), tagline: str(w.about, 600), hours: str(w.hours), delivery, pickup: yes('pickup') || !delivery, cod, online, upi: online && p.kind === 'upi', deliveryFee: num(w.fee), freeAbove: num(w.freeAbove), minOrder: num(w.minOrder), pins: str(w.pins, 1500), slots: str(w.slots, 1500), fssai: str(w.fssai, 40), lang: str(w.lang, 5) || 'hi', notice: str(w.notice, 200), email: str(w.email), owner: str(w.owner), returns: str(w.returns, 1500) }
  }
  const load = async req => view(req.shop, await payRow(req.shop))
  const goods = s => q('select id,name,al,cat,unit,loose,price,mrp,gst,about,ic,co,photo_v,left_q from kirana_app.web_products where shop=$1 order by id', [s.id])
  const pub = p => ({ id: p.id, name: p.name, en: EN.get(p.name) || title(p.al), cat: CATS.includes(p.cat) ? p.cat : 'और सामान', unit: p.unit, price: r2(p.price), mrp: r2(p.mrp), left: p.left_q, icon: p.ic, color: p.co, img: p.photo_v == null ? null : `${encodeURIComponent(p.id)}?v=${p.photo_v}`, about: p.about, loose: p.loose, featured: DAILY.has(p.name) })
  const pubOrder = (o, p) => ({ id: o.id, no: o.no, name: o.name, mobile: o.ph, address: o.ad, pin: o.pin, mode: o.mode, slot: o.slot, pay: o.pay, paid: o.paid, ref: o.pay_ref, status: o.status, why: o.why, items: o.items.map(i => ({ id: i.id, name: i.n, unit: i.u, q: i.q, price: i.r, amt: i.amt })), sub: o.sub, ship: o.ship, total: o.total, note: o.note, created: o.at, due: owes(o) && p ? p.kind === 'upi' ? { kind: 'upi', url: upiLink(p.cfg, o) } : { kind: p.kind } : null })
  const owes = o => o.pay === 'online' && !o.paid && ['accepted', 'packed', 'out'].includes(o.status)

  // ---------- ग्राहक का लॉगिन: हर दुकान का अलग ----------
  const ck = s => 'kc' + sha(s.id).slice(0, 8)
  const cookie = (req, k) => (req.headers.cookie || '').split(/;\s*/).map(c => c.split('=')).find(c => c[0] === k)?.[1]
  const start = async (req, res, cid) => {
    const t = token(32); await q('delete from sessions where expires<now()')
    await q("insert into sessions(token,kind,customer_id,expires) values($1,'customer',$2,now()+interval '60 days')", [sha(t), cid])
    res.cookie(ck(req.shop), t, { httpOnly: true, sameSite: 'lax', secure: req.secure, maxAge: 60 * 864e5, path: '/' })
  }
  const who = async req => { const t = cookie(req, ck(req.shop)); if (!t) return null; const [c] = await q("select c.* from sessions s join customers c on c.id=s.customer_id where s.token=$1 and s.expires>now() and c.shop=$2", [sha(t), req.shop.id]); return c || null }
  const mine = async req => { const c = await who(req); need(c, 'e_login', 401); return c }
  const me = c => c && { name: c.name, mobile: c.mobile, address: c.address, pin: c.pin }
  // बिना खाते के इसी फ़ोन से किए पुराने ऑर्डर खाते में जोड़ना
  const claim = (c, L) => Array.isArray(L) && L.length && q('insert into buyer_orders(id,customer_id) select id,$1 from kirana_app.orders where shop=$2 and ph=$3 and id=any($4::text[]) on conflict do nothing', [c.id, c.shop, c.mobile, L.slice(0, 20).map(String)])

  const api = express.Router()
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store')
    // दूसरी वेबसाइट से आया फ़ॉर्म न माना जाए
    if (req.method !== 'GET') { need(req.is('json'), 'e_bad', 415); const o = req.headers.origin; if (o) need(URL.canParse(o) && new URL(o).host === req.get('host'), 'e_bad', 403) }
    next()
  })
  api.use(express.json({ limit: '100kb' }))
  api.get('/shop', async (req, res) => { const [s, ps, c] = await Promise.all([load(req), goods(req.shop), who(req)]); res.json({ shop: s, cats: CATS, products: ps.map(pub), me: me(c) }) })
  api.post('/join', async (req, res) => {
    joinLimit(req.ip)
    const m = mobile(req.body.mobile), name = str(req.body.name, 80); need(name, 'e_name'); const h = await hash(pass(req.body.password))
    const [c] = await q('insert into customers(shop,name,mobile,pass,address,pin) values($1,$2,$3,$4,$5,$6) on conflict(shop,mobile) do nothing returning *', [req.shop.id, name, m, h, str(req.body.address, 300), str(req.body.pin, 6)])
    need(c, 'e_exists', 409); await claim(c, req.body.orders); await start(req, res, c.id); res.json({ me: me(c) })
  })
  api.post('/login', async (req, res) => {
    const m = mobile(req.body.mobile); loginLimit(req.ip); loginLimit(req.shop.id + m)
    const [c] = await q('select * from customers where shop=$1 and mobile=$2', [req.shop.id, m]), ok = await verify(String(req.body.password ?? '').slice(0, 100), c?.pass)
    need(c?.pass && ok, 'e_wrong', 401); await claim(c, req.body.orders); await start(req, res, c.id); res.json({ me: me(c) })
  })
  api.post('/logout', async (req, res) => { const t = cookie(req, ck(req.shop)); if (t) await q('delete from sessions where token=$1', [sha(t)]); res.clearCookie(ck(req.shop), { path: '/' }); res.json({ ok: true }) })
  api.get('/me', async (req, res) => { const c = await mine(req); res.json({ me: me(c), orders: (await q('select o.* from kirana_app.orders o join buyer_orders b on b.id=o.id where b.customer_id=$1 and o.shop=$2 order by o.at desc limit 50', [c.id, req.shop.id])).map(o => pubOrder(o)) }) })
  api.post('/me', async (req, res) => {
    const c = await mine(req), name = str(req.body.name, 80); need(name, 'e_name'); let h = c.pass
    if (req.body.password) { need(await verify(String(req.body.old ?? ''), c.pass), 'e_old', 400); h = await hash(pass(req.body.password)); await q('delete from sessions where customer_id=$1 and token<>$2', [c.id, sha(cookie(req, ck(req.shop)))]) }
    const [n] = await q('update customers set name=$2,address=$3,pin=$4,pass=$5 where id=$1 returning *', [c.id, name, str(req.body.address, 300), str(req.body.pin, 6), h]); res.json({ me: me(n) })
  })

  // ---------- ऑर्डर ----------
  const ring = id => { if (appUrl) fetch_(appUrl + '/api/ring', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }), signal: AbortSignal.timeout(90000) }).catch(e => console.error('ring', e.message)) }
  api.post('/orders', async (req, res) => {
    orderLimit(req.ip)
    const b = req.body, c = await who(req), name = str(b.name, 80), m = mobile(b.mobile), mode = b.mode, pay = b.pay
    need(name, 'e_name'); need(Array.isArray(b.items) && b.items.length && b.items.length <= 100, 'e_empty')
    const want = new Map()
    for (const i of b.items) { const n = Number(i?.q); need(Number.isFinite(n) && n > 0 && n <= 100 && !want.has(String(i.id)), 'e_qty', 400, { name: '' }); want.set(String(i.id), n) }
    const o = await tx(async q => {
      // ताला: आखिरी सामान दो लोगों को न बिके और ऑर्डर नंबर दोहराया न जाए
      const [row] = await q('select * from kirana_app.shops where id=$1 for update', [req.shop.id]), s = view(row, await payRow(row, q))
      need(s.open, 'e_closed', 403); need(mode === 'delivery' ? s.delivery : mode === 'pickup' && s.pickup, 'e_mode'); need(pay === 'cod' ? s.cod : pay === 'online' && s.online, 'e_pay')
      const address = mode === 'delivery' ? str(b.address, 300) : '', pin = mode === 'delivery' ? str(b.pin, 6) : ''
      if (mode === 'delivery') { need(address.length >= 8, 'e_address'); need(/^[1-9]\d{5}$/.test(pin), 'e_pin'); const pins = s.pins.match(/\d{6}/g) || []; need(!pins.length || pins.includes(pin), 'e_area', 400, { pin }) }
      const ps = new Map((await q('select * from kirana_app.web_products where shop=$1 and id=any($2::text[])', [row.id, [...want.keys()]])).map(p => [p.id, p])), items = []; let sub = 0
      for (const [id, n] of want) {
        const p = ps.get(id); need(p && p.left_q > 0, 'e_gone', 409, { name: p?.name || '' }); need(p.left_q >= n, 'e_left', 409, { name: p.name, n: p.left_q, unit: p.unit })
        need(p.loose ? Math.abs(n * 20 - Math.round(n * 20)) < 1e-9 : Number.isInteger(n), 'e_qty', 400, { name: p.name })
        const amt = r2(p.price * n); sub = r2(sub + amt); items.push({ id, n: p.name, u: p.unit, q: n, r: p.price, mrp: p.mrp, gst: p.gst, amt })
      }
      need(mode === 'pickup' || sub >= s.minOrder, 'e_min', 400, { n: s.minOrder })
      const ship = mode === 'delivery' && !(s.freeAbove > 0 && sub >= s.freeAbove) ? r2(s.deliveryFee) : 0, total = r2(sub + ship)
      if (b.total != null) need(r2(Number(b.total)) === total, 'e_price', 409)
      const [{ no }] = await q('select coalesce(max(no),0)+1 as no from kirana_app.orders where shop=$1', [row.id])
      const [o] = await q('insert into kirana_app.orders(id,shop,no,name,ph,ad,pin,mode,slot,pay,items,sub,ship,total,note,lang) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) returning *', [token(16), row.id, no, name, m, address, pin, mode, str(b.slot, 60), pay, JSON.stringify(items), sub, ship, total, str(b.note, 300), /^[a-z]{2,3}$/.test(b.lang) ? (b.lang === 'kok' ? 'gom' : b.lang) : 'hi'])
      if (c) await q('insert into buyer_orders values($1,$2)', [o.id, c.id])
      return o
    })
    ring(o.id); res.status(201).json({ order: pubOrder(o) })
  })
  const order = async req => { const [o] = await q('select * from kirana_app.orders where id=$1 and shop=$2', [String(req.params.id), req.shop.id]); need(o, 'e_noorder', 404); return o }
  // गेटवे से पूछना: पैसा आया या नहीं। ग्राहक के कहने पर नहीं, गेटवे के कहने पर ही "पैसे मिल गए" लिखा जाता है।
  const asked = new Map()
  async function settle(o, p) {
    if (!owes(o) || !p || !GATE[p.kind] || Date.now() - (asked.get(o.id) || 0) < 4000) return o
    asked.set(o.id, Date.now()); if (asked.size > 5000) asked.clear()
    for (const L of await q('select * from paylinks where ord=$1 and kind=$2 and not over order by at desc', [o.id, p.kind])) try {
      const r = await GATE[p.kind].check(p, L)
      if (r.paid && L.amount >= o.total) { const [n] = await q('update kirana_app.orders set paid=true,paid_at=now(),pay_how=$2,pay_ref=$3 where id=$1 and not paid returning *', [o.id, p.kind, r.ref]); await q('update paylinks set over=true where ord=$1', [o.id]); if (n) { ring(o.id); return n } }
      else if (r.over) await q('update paylinks set over=true where link=$1', [L.link])
    } catch (e) { console.error('check', e.message) }
    return o
  }
  api.get('/orders/:id', async (req, res) => { const p = await payRow(req.shop); res.json({ order: pubOrder(await settle(await order(req), p), p) }) })
  api.get('/orders/:id/upi.svg', async (req, res) => { const o = await order(req), p = await payRow(req.shop); need(owes(o) && p?.kind === 'upi', 'e_bad', 404); res.type('svg').send(await QR.toString(upiLink(p.cfg, o), { type: 'svg', margin: 1 })) })
  api.post('/orders/:id/pay', async (req, res) => {
    const o = await order(req), p = await payRow(req.shop); need(owes(o) && p, 'e_nopay', 409)
    if (p.kind === 'link') return res.json({ url: p.cfg.url.replaceAll('{amount}', o.total.toFixed(2)).replaceAll('{order}', encodeURIComponent(o.no)) })
    need(GATE[p.kind], 'e_nopay', 409)
    const L = await q('select * from paylinks where ord=$1 and kind=$2 and not over order by at desc', [o.id, p.kind]), good = L.find(x => x.amount === o.total); if (good) return res.json({ url: good.url })
    for (const x of L) { await GATE[p.kind].cancel(p, x).catch(() => {}); await q('update paylinks set over=true where link=$1', [x.link]) }
    let r; try { r = await GATE[p.kind].make(p, o, req.shop.n, `${site(req)}/o/${o.id}`) } catch (e) { console.error('pay', req.shop.id, e.message); throw new Bad('e_gateway', 502) }
    need(/^https:\/\//.test(r.url), 'e_gateway', 502); await q('insert into paylinks(link,ord,kind,url,amount) values($1,$2,$3,$4,$5)', [r.link, o.id, p.kind, r.url, o.total]); res.json({ url: r.url })
  })
  // UPI या दुकान के अपने लिंक से पैसे देकर ग्राहक नंबर भेजता है, दुकान मिलाकर पक्का करती है
  api.post('/orders/:id/ref', async (req, res) => {
    const u = str(req.body.ref, 40).replace(/\s/g, ''), o = await order(req), p = await payRow(req.shop); need(/^[\w-]{6,40}$/.test(u), 'e_ref'); need(owes(o) && ['upi', 'link'].includes(p?.kind), 'e_nopay', 409)
    const [n] = await q('update kirana_app.orders set pay_how=$2,pay_ref=$3 where id=$1 and not paid returning *', [o.id, p.kind, u]); ring(o.id); res.json({ order: pubOrder(n || o, p) })
  })
  api.post('/orders/:id/cancel', async (req, res) => { const o = await order(req), [n] = await q("update kirana_app.orders set status='cancelled' where id=$1 and status='new' returning *", [o.id]); need(n, 'e_late', 409); res.json({ order: pubOrder(n) }) })
  // ग्राहक पैसे देकर पेज बंद कर दे तब भी पता चले
  const sweep = async () => { for (const o of await q("select distinct on (o.id) o.*, s.n from kirana_app.orders o join paylinks l on l.ord=o.id and not l.over join kirana_app.shops s on s.id=o.shop where not o.paid and l.at > now()-interval '2 days' limit 20")) await settle(o, await payRow({ id: o.shop })) }
  if (appUrl) setInterval(() => sweep().catch(e => console.error('sweep', e.message)), 60e3).unref()
  api.use(() => { throw new Bad('e_bad', 404) })

  // ---------- पेज ----------
  const h = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), shell = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8')
  const S = express.Router()
  S.use('/api', api)
  S.get('/img/:p', async (req, res) => { const [i] = await q('select type,data from kirana_app.photos where shop=$1 and p=$2', [req.shop.id, req.params.p]); if (!i || !/^image\/(webp|jpeg|png)$/.test(i.type)) return res.status(404).end(); res.set('Cache-Control', 'public,max-age=31536000,immutable').type(i.type).send(Buffer.from(i.data)) })
  S.get('/manifest.webmanifest', (req, res) => res.type('application/manifest+json').send({ id: req.base + '/', name: req.shop.n, short_name: req.shop.n.slice(0, 20), start_url: req.base + '/', scope: req.base + '/', display: 'standalone', background_color: '#04151a', theme_color: '#04151a', icons: [{ src: '/icon.png', sizes: '512x512', type: 'image/png' }] }))
  S.get('/order/:t', (req, res) => res.redirect(301, `${req.base}/o/${encodeURIComponent(req.params.t)}`))
  S.get('/{*any}', async (req, res) => {
    const s = await load(req), m = /^\/p\/([^/]+)$/.exec(req.path), here = site(req) + req.base
    let t = s.name, desc = s.tagline || 'आटा, दाल, तेल, मसाले और रोज़ का सारा सामान, सीधे आपके घर।', extra = '', code = 200
    if (m) {
      const [x] = await q('select * from kirana_app.web_products where shop=$1 and id=$2', [req.shop.id, decodeURIComponent(m[1])])
      if (x) {
        const p = pub(x); t = `${p.name} ₹${p.price} | ${s.name}`; desc = `${p.name} ${p.en ? `(${p.en}) ` : ''}₹${p.price}/${p.unit}। ${desc}`
        const ld = { '@context': 'https://schema.org', '@type': 'Product', name: p.name, alternateName: p.en, category: p.cat, ...(p.img && { image: `${here}/img/${p.img}` }), offers: { '@type': 'Offer', price: p.price, priceCurrency: 'INR', availability: `https://schema.org/${p.left > 0 && s.open ? 'InStock' : 'OutOfStock'}` } }
        extra = `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` + (p.img ? `<meta property="og:image" content="${h(here)}/img/${h(p.img)}">` : '')
      } else code = 404
    } else if (!/^\/(|cart|checkout|account|about|delivery|returns|privacy|terms|search|o\/[\w-]+|c\/[^/]+)$/.test(req.path)) code = 404
    if (req.path.startsWith('/o/')) extra += '<meta name="robots" content="noindex">'
    const html = shell.replace('<!--head-->', () => `<title>${h(t)}</title><meta name="description" content="${h(desc)}"><meta property="og:title" content="${h(t)}"><meta property="og:description" content="${h(desc)}"><meta property="og:type" content="website"><meta property="og:site_name" content="${h(s.name)}"><meta name="twitter:card" content="summary_large_image">${/og:image/.test(extra) ? '' : `<meta property="og:image" content="${h(site(req))}/og.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">`}${extra}`).replace('"/manifest.webmanifest"', `"${h(req.base)}/manifest.webmanifest"`)
    res.status(code).set('Cache-Control', 'no-cache').type('html').send(html)
  })

  app.get('/robots.txt', (req, res) => res.type('text').send(`User-agent: *\nDisallow: /o/\nDisallow: /*/o/\nDisallow: /api/\nDisallow: /*/api/\nSitemap: ${site(req)}/sitemap.xml\n`))
  app.get('/sitemap.xml', async (req, res) => {
    const u = ['/', ...CATS.map(c => '/c/' + encodeURIComponent(c)), ...(await q("select id from kirana_app.web_products where shop='main'")).map(p => '/p/' + encodeURIComponent(p.id)), ...(await q("select slug from kirana_app.shops where active and slug is not null and id<>'main' and coalesce(web->>'off','')<>'true'")).map(s => `/d/${s.slug}/`)]
    res.type('xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${u.map(x => `<url><loc>${h(site(req) + x)}</loc></url>`).join('')}</urlset>`)
  })
  // ऑर्डर का छोटा लिंक: अपनी दुकान के पेज पर ले जाता है
  app.get('/o/:id', async (req, res, next) => { const [s] = await q('select s.id,s.slug from kirana_app.orders o join kirana_app.shops s on s.id=o.shop where o.id=$1', [req.params.id]); if (!s || s.id === 'main') return next(); res.redirect(302, `/d/${s.slug}/o/${req.params.id}`) })
  app.use('/d/:slug', async (req, res, next) => {
    const slug = String(req.params.slug).toLowerCase(), [s] = await q('select s.* from kirana_app.slugs g join kirana_app.shops s on s.id=g.shop where g.slug=$1', [slug])
    if (!s) { if (req.url.startsWith('/api/')) throw new Bad('e_noshop', 404); return res.status(404).type('html').send('<!doctype html><html lang="hi"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>दुकान नहीं मिली</title><body style="font:20px/1.6 sans-serif;padding:15vh 24px;max-width:34em;margin:auto"><h1>यह दुकान नहीं मिली</h1><p>लिंक अधूरा हो सकता है। जिस दुकान ने लिंक भेजा है, उससे लिंक फिर से माँगें।</p>') }
    if (req.method === 'GET' && s.slug && s.slug !== req.params.slug && !req.url.startsWith('/api/')) return res.redirect(302, `/d/${s.slug}${req.url}`)
    req.shop = s; req.base = '/d/' + req.params.slug; next()
  }, S)
  app.use(async (req, res, next) => { const [s] = await q("select * from kirana_app.shops where id='main'"); if (!s) return res.status(404).end(); req.shop = s; req.base = ''; next() }, S)

  app.use((e, req, res, next) => {
    const code = e instanceof Bad ? e.code : e.status >= 400 && e.status < 500 ? e.status : 500
    if (code === 500) console.error(e)
    if (res.headersSent) return next(e)
    res.status(code).json({ error: e instanceof Bad ? e.message : code === 500 ? 'e_server' : 'e_bad', x: e.x })
  })
  return app
}
