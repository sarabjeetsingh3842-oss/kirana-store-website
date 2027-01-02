// वेबसाइट का सर्वर: हर दुकान की अपनी दुकान /d/<नाम> पर। भाव, स्टॉक, फ़ोटो और ऑर्डर की मंज़ूरी सॉफ्टवेयर में होती है।
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import QR from 'qrcode'
import * as csv from './csv.js'
import { gateways, upiLink } from './pay.js'
import { google } from './google.js'
import { look } from '../public/designs.js'
import { picOf } from './pics.js'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), PUB = path.join(ROOT, 'public')
export const CATS = ['अनाज', 'चाय-चीनी', 'तेल-मसाला', 'साबुन', 'नाश्ता', 'और सामान']
// जाने-पहचाने सामान के सही अंग्रेज़ी नाम
const KNOWN = csv.parse(fs.readFileSync(path.join(ROOT, 'data/products.csv'), 'utf8')), EN = new Map(KNOWN.map(r => [r.name, r.en])), DAILY = new Set(KNOWN.filter(r => r.featured === '1').map(r => r.name))
// al में दुकान के दूसरे शब्द रहते हैं। अंग्रेज़ी नाम तभी मानें जब नाम हिंदी में हो, वरना वे सिर्फ़ खोज के काम के हैं।
const latin = p => EN.get(p.name) || (/[\u0900-\u097f]/.test(p.name) && /[a-z]/i.test(p.al) ? title(p.al) : '')
const title = s => String(s || '').replace(/(^|\s)([a-z])/g, (m, a, b) => a + b.toUpperCase())

/** गलती का कोड (msg) हर भाषा में public/lang से दिखता है; x में उसके बीच के शब्द। */
class Bad extends Error { constructor(msg, code = 400, x) { super(msg); this.code = code; this.x = x } }
const need = (ok, msg, code, x) => { if (!ok) throw new Bad(msg, code, x) }
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100
const str = (v, max = 200) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max)
const num = v => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0 }
export const mobile = v => { const d = String(v ?? '').replace(/[०-९]/g, c => c.charCodeAt(0) - 0x966).replace(/\D/g, '').replace(/^(0|91)(?=\d{10}$)/, ''); need(/^[6-9]\d{9}$/.test(d), 'e_mobile'); return d }
const BUILD = (process.env.RENDER_GIT_COMMIT || '').slice(0, 7)
const sha = s => crypto.createHash('sha256').update(s).digest('hex')
const token = (n = 24) => crypto.randomBytes(n).toString('base64url')
// एक ही जगह से बार-बार कोशिश रोकना
function limiter(max, ms) {
  const m = new Map()
  setInterval(() => { const t = Date.now(); for (const [k, v] of m) if (v.t < t) m.delete(k) }, 60e3).unref()
  return key => { const t = Date.now(); let v = m.get(key); if (!v || v.t < t) m.set(key, v = { n: 0, t: t + ms }); need(++v.n <= max, 'e_slow', 429) }
}

// नक्शे की टाइलें। मुफ़्त सर्वर की शर्तें: नाम दिखाना, थोक में न लेना। बदलना हो तो TILE_URL।
const TILE = process.env.TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const spot = (a, b) => { const x = Number(a), y = Number(b); return a != null && b != null && x > 5 && x < 38 && y > 67 && y < 98.500 ? [Math.round(x * 1e6) / 1e6, Math.round(y * 1e6) / 1e6] : null }

export function createApp({ db, origin = '', appUrl = '', fetch: fetch_ = fetch }) {
  const { q, tx } = db, GATE = gateways(fetch_), G = google(fetch_), app = express()
  app.set('trust proxy', 1); app.disable('x-powered-by')
  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'DENY',
      'Content-Security-Policy': `default-src 'self'; img-src 'self' data: blob: ${new URL(TILE.replace(/[{}]/g, '')).origin}; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`
    })
    if (req.secure) res.set('Strict-Transport-Security', 'max-age=31536000')
    next()
  })
  app.get('/health', async (req, res) => { await q('select 1'); res.json({ ok: true }) })
  // दुकान और एडमिन का लॉगिन सिर्फ़ सॉफ्टवेयर में है
  app.get('/admin', (req, res) => appUrl ? res.redirect(302, appUrl + '/admin') : res.status(404).type('text').send('एडमिन सॉफ्टवेयर में है'))
  app.use(express.static(PUB, { index: false, setHeaders: (res, f) => { if (/[\\/]pics([\\/]|\.json$)/.test(f)) res.set({ 'Access-Control-Allow-Origin': '*', 'Cross-Origin-Resource-Policy': 'cross-origin' }); res.set('Cache-Control', /fonts/.test(f) ? 'public,max-age=31536000,immutable' : /\.webp$|og\.jpg$/.test(f) ? 'public,max-age=604800' : 'no-cache') } }))
  const self = req => `${req.protocol}://${req.get('host')}`, site = req => req.own ? self(req) : origin || self(req)
  const loginLimit = limiter(40, 15 * 60e3), orderLimit = limiter(30, 60 * 60e3)
  // एडमिन की सेटिंग: डोमेन, Google की Client ID, सूचना की चाबी
  let conf = {}, confAt = 0
  const settings = async () => { if (Date.now() - confAt > 30e3 || !appUrl) { conf = Object.fromEntries((await q("select k,v from kirana_app.conf where k in ('domain','google','vapid')")).map(r => [r.k, r.v])); confAt = Date.now() } return { base: String(conf.domain?.base || '').toLowerCase(), gid: String(conf.google?.client_id || ''), vapid: String(conf.vapid?.publicKey || '') } }

  // ---------- दुकान पहचानना ----------
  const payRow = async (s, run = q) => { const [p] = await run("select * from kirana_app.pay where shop=$1", [s.id]); return p && p.kind !== 'off' && (p.kind !== 'upi' || p.cfg.vpa) && (p.kind !== 'link' || /^https:\/\//.test(p.cfg.url)) ? p : null }
  const view = (s, p) => {
    const w = s.web || {}, yes = k => w[k] !== false, online = !!p && yes('online'), cod = yes('cod') || !online, delivery = yes('delivery')
    const lk = look(w.design, w.color)
    return { design: lk.k, color: lk.c, tag: str(w.tag, 120), name: s.n, whatsapp: /^[6-9]\d{9}$/.test(s.ph) ? s.ph : '', address: s.ad, gstin: s.gs, locked: !!s.lic && new Date(s.lic) <= new Date(), open: !(s.lic && new Date(s.lic) <= new Date()) && s.active && !w.off && /^[6-9]\d{9}$/.test(s.ph), tagline: str(w.about, 600), hours: str(w.hours), delivery, pickup: yes('pickup') || !delivery, cod, online, upi: online && p.kind === 'upi', deliveryFee: num(w.fee), freeAbove: num(w.freeAbove), minOrder: num(w.minOrder), pins: str(w.pins, 1500), slots: str(w.slots, 1500), fssai: str(w.fssai, 40), lang: str(w.lang, 5) || 'hi', notice: str(w.notice, 200), email: str(w.email), owner: str(w.owner), returns: str(w.returns, 1500) }
  }
  const load = async req => {
    const [p, F, c] = await Promise.all([payRow(req.shop), q("select p,v from kirana_app.photos where shop=$1 and p in ('_logo','_cover')", [req.shop.id]), settings()]), img = k => { const f = F.find(x => x.p === k); return f ? `${k}?v=${f.v}` : '' }
    const s = { ...view(req.shop, p), logo: img('_logo'), cover: img('_cover'), google: !!c.gid, push: c.vapid, tile: TILE, spot: spot(req.shop.web?.lat, req.shop.web?.lng) }
    if (req.query.design) { const l = look(String(req.query.design), String(req.query.color || '')); s.design = l.k; s.color = l.c } // सॉफ्टवेयर में डिज़ाइन की झलक
    return s
  }
  // दुकान ने भाव भरा पर स्टॉक कभी नहीं गिना (po): ऑर्डर हो सकता है, दुकान स्वीकार करते समय पक्का करती है। web.needStock हो तो नहीं।
  const WP = "select w.*, (r.d->>'po'='true' and kirana_app.n(r.d->>'st')<=0) as free_q from kirana_app.web_products w join kirana_app.recs r on r.shop=w.shop and r.s='P' and r.id=w.id where w.shop=$1", FREE = 100
  const stock = (s, L) => L.map(p => p.free_q && s.web?.needStock !== true ? { ...p, left_q: FREE } : p)
  const goods = async s => stock(s, await q(WP + ' order by w.id', [s.id]))
  const pub = p => ({ id: p.id, name: p.name, en: latin(p), al: latin(p) ? undefined : p.al || undefined, cat: CATS.includes(p.cat) ? p.cat : 'और सामान', unit: p.unit, price: r2(p.price), mrp: r2(p.mrp), left: p.left_q, icon: p.ic, color: p.co, img: p.photo_v == null ? null : `${encodeURIComponent(p.id)}?v=${p.photo_v}`, pic: p.photo_v == null ? picOf(p.name, latin(p), p.cat) : undefined, about: p.about, loose: p.loose, featured: DAILY.has(p.name) })
  const pubOrder = (o, p) => ({ id: o.id, no: o.no, name: o.name, mobile: o.ph, address: o.ad, pin: o.pin, mode: o.mode, slot: o.slot, pay: o.pay, paid: o.paid, ref: o.pay_ref, status: o.status, why: o.why, items: o.items.map(i => ({ id: i.id, name: i.n, unit: i.u, q: i.q, price: i.r, amt: i.amt, gst: Number(i.gst) || 0 })), sub: o.sub, ship: o.ship, total: o.total, note: o.note, created: o.at, photo: Number(o.proof) || 0, due: owes(o) && p ? p.kind === 'upi' ? { kind: 'upi', url: upiLink(p.cfg, o) } : { kind: p.kind } : null })
  const going = o => o.mode === 'delivery' && o.rider != null && ['accepted', 'packed', 'out'].includes(o.status)
  const withRider = (o, s) => going(o) ? { rider: { name: o.rider_n || '', phone: /^[6-9]\d{9}$/.test(o.rider_ph) ? o.rider_ph : s.ph }, near: o.status === 'out' && !!o.near_at, otp: o.status === 'out' ? o.otp || '' : '', spot: spot(o.lat, o.lng) } : {}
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
  const me = c => c && { name: c.name, email: c.email, mobile: c.mobile, address: c.address, pin: c.pin }
  // बिना खाते के इसी फ़ोन से किए पुराने ऑर्डर खाते में जोड़ना
  const claim = (c, L) => Array.isArray(L) && L.length && q('insert into buyer_orders(id,customer_id) select id,$1 from kirana_app.orders where shop=$2 and id=any($3::text[]) on conflict do nothing', [c.id, c.shop, L.slice(0, 20).map(String)])

  const api = express.Router()
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store')
    // दूसरी वेबसाइट से आया फ़ॉर्म न माना जाए
    if (req.method !== 'GET') { need(req.is('json'), 'e_bad', 415); const o = req.headers.origin; if (o) need(URL.canParse(o) && new URL(o).host === req.get('host'), 'e_bad', 403) }
    next()
  })
  api.use(express.json({ limit: '100kb' }))
  // खुली हुई वेबसाइट इसी से जानती है कि सॉफ्टवेयर में कुछ बदला: छोटा जवाब, पूरी सूची नहीं
  api.get('/ver', async (req, res) => {
    const s = req.shop, [[o], [f], [p]] = await Promise.all([q('select max(rev) as r from kirana_app.orders where shop=$1', [s.id]), q('select count(*) as n, sum(v) as v from kirana_app.photos where shop=$1', [s.id]), q('select kind,cfg from kirana_app.pay where shop=$1', [s.id])])
    res.set('Cache-Control', 'no-store').json({ v: sha(JSON.stringify([s.seq, s.n, s.ph, s.ad, s.gs, s.active, s.slug, s.web, o, f, p])).slice(0, 16), b: BUILD })
  })
  api.get('/shop', async (req, res) => { const [s, ps, c] = await Promise.all([load(req), goods(req.shop), who(req)]); res.json({ shop: s, cats: CATS, products: ps.map(pub), me: me(c) }) })
  api.post('/claim', async (req, res) => { await claim(await mine(req), req.body.orders); res.json({ ok: true }) })
  api.post('/logout', async (req, res) => { const t = cookie(req, ck(req.shop)); if (t) await q('delete from sessions where token=$1', [sha(t)]); res.clearCookie(ck(req.shop), { path: '/' }); res.json({ ok: true }) })
  api.get('/me', async (req, res) => { const c = await mine(req); res.json({ me: me(c), orders: (await q('select o.* from kirana_app.orders o join buyer_orders b on b.id=o.id where b.customer_id=$1 and o.shop=$2 order by o.at desc limit 50', [c.id, req.shop.id])).map(o => pubOrder(o)) }) })
  api.post('/me', async (req, res) => {
    const c = await mine(req), name = str(req.body.name, 80); need(name, 'e_name')
    const [n] = await q('update customers set name=$2,address=$3,pin=$4,mobile=$5 where id=$1 returning *', [c.id, name, str(req.body.address, 300), str(req.body.pin, 6), req.body.mobile ? mobile(req.body.mobile) : c.mobile]); res.json({ me: me(n) })
  })

  // ---------- ऑर्डर ----------
  const ring = id => { if (appUrl) fetch_(appUrl + '/api/ring', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }), signal: AbortSignal.timeout(90000) }).catch(e => console.error('ring', e.message)) }
  api.post('/orders', async (req, res) => {
    orderLimit(req.ip)
    const b = req.body, c = await who(req); need(c || !(await settings()).gid, 'e_login', 401)
    const name = str(b.name, 80), m = mobile(b.mobile), mode = b.mode, pay = b.pay
    need(name, 'e_name'); need(Array.isArray(b.items) && b.items.length && b.items.length <= 100, 'e_empty')
    const want = new Map()
    for (const i of b.items) { const n = Number(i?.q); need(Number.isFinite(n) && n > 0 && n <= 100 && !want.has(String(i.id)), 'e_qty', 400, { name: '' }); want.set(String(i.id), n) }
    const o = await tx(async q => {
      // ताला: आखिरी सामान दो लोगों को न बिके और ऑर्डर नंबर दोहराया न जाए
      const [row] = await q('select * from kirana_app.shops where id=$1 for update', [req.shop.id]), s = view(row, await payRow(row, q))
      need(s.open, 'e_closed', 403); need(mode === 'delivery' ? s.delivery : mode === 'pickup' && s.pickup, 'e_mode'); need(pay === 'cod' ? s.cod : pay === 'online' && s.online, 'e_pay')
      const address = mode === 'delivery' ? str(b.address, 300) : '', pin = mode === 'delivery' ? str(b.pin, 6) : ''
      if (mode === 'delivery') { need(address.length >= 8, 'e_address'); need(/^[1-9]\d{5}$/.test(pin), 'e_pin'); const pins = s.pins.match(/\d{6}/g) || []; need(!pins.length || pins.includes(pin), 'e_area', 400, { pin }) }
      const ps = new Map(stock(row, await q(WP + ' and w.id=any($2::text[])', [row.id, [...want.keys()]])).map(p => [p.id, p])), items = []; let sub = 0
      for (const [id, n] of want) {
        const p = ps.get(id); need(p && p.left_q > 0, 'e_gone', 409, { name: p?.name || '' }); need(p.left_q >= n, 'e_left', 409, { name: p.name, n: p.left_q, unit: p.unit })
        need(p.loose ? Math.abs(n * 20 - Math.round(n * 20)) < 1e-9 : Number.isInteger(n), 'e_qty', 400, { name: p.name })
        const amt = r2(p.price * n); sub = r2(sub + amt); items.push({ id, n: p.name, u: p.unit, q: n, r: p.price, mrp: p.mrp, gst: p.gst, amt })
      }
      need(mode === 'pickup' || sub >= s.minOrder, 'e_min', 400, { n: s.minOrder })
      const ship = mode === 'delivery' && !(s.freeAbove > 0 && sub >= s.freeAbove) ? r2(s.deliveryFee) : 0, total = r2(sub + ship)
      if (b.total != null) need(r2(Number(b.total)) === total, 'e_price', 409)
      const [{ no }] = await q('select coalesce(max(no),0)+1 as no from kirana_app.orders where shop=$1', [row.id])
      const [o] = await q('insert into kirana_app.orders(id,shop,no,name,ph,ad,pin,mode,slot,pay,items,sub,ship,total,note,lang,lat,lng) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) returning *', [token(16), row.id, no, name, m, address, pin, mode, str(b.slot, 60), pay, JSON.stringify(items), sub, ship, total, str(b.note, 300), /^[a-z]{2,3}$/.test(b.lang) ? (b.lang === 'kok' ? 'gom' : b.lang) : 'hi', ...(mode === 'delivery' && Array.isArray(b.spot) && spot(...b.spot) || [null, null])])
      if (c) { await q('insert into buyer_orders values($1,$2)', [o.id, c.id]); await q("update customers set mobile=$2,address=case when $3='' then address else $3 end,pin=case when $4='' then pin else $4 end where id=$1", [c.id, m, address, pin]) }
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
  api.get('/orders/:id', async (req, res) => { const p = await payRow(req.shop); const o = await settle(await order(req), p); res.json({ order: { ...pubOrder(o, p), ...withRider(o, req.shop) } }) })
  // डिलीवरी वाले की लोकेशन, सिर्फ़ चलते ऑर्डर पर। रास्ते की लकीर सामान उठाने के बाद ही।
  api.get('/orders/:id/track', async (req, res) => {
    const o = await order(req), [k] = going(o) ? await q('select * from kirana_app.track where ord=$1', [o.id]) : []
    res.json({ status: o.status, near: o.status === 'out' && !!o.near_at, now: Date.now(), ...(k ? { lat: k.lat, lng: k.lng, at: k.at, trail: o.status === 'out' ? k.trail || [] : [] } : {}) })
  })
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
  api.get('/orders/:id/photo', async (req, res) => { const o = await order(req), [f] = +o.proof > 0 ? await q('select type,data from kirana_app.proofs where ord=$1', [o.id]) : []; if (!f || !/^image\/(webp|jpeg|png)$/.test(f.type)) return res.status(404).end(); res.set('Cache-Control', 'private,max-age=86400').type(f.type).send(Buffer.from(f.data)) })
  // मोबाइल पर सूचना: सिर्फ़ ब्राउज़र बनाने वालों के अपने पते माने जाते हैं
  const PUSH = /^https:\/\/(fcm\.googleapis\.com|[\w.-]+\.push\.services\.mozilla\.com|[\w.-]+\.push\.apple\.com|[\w.-]+\.notify\.windows\.com)\//
  api.post('/orders/:id/push', async (req, res) => {
    const o = await order(req), s = req.body.sub || {}, k = s.keys || {}; need(typeof s.endpoint === 'string' && s.endpoint.length < 1000 && PUSH.test(s.endpoint) && /^[\w-]{80,100}=*$/.test(k.p256dh) && /^[\w-]{16,40}=*$/.test(k.auth), 'e_bad')
    await q('insert into kirana_app.buyer_push(endpoint,ord,sub,lang) values($1,$2,$3,$4) on conflict(endpoint) do update set ord=$2,sub=$3,lang=$4,at=now()', [s.endpoint, o.id, JSON.stringify({ endpoint: s.endpoint, keys: { p256dh: k.p256dh, auth: k.auth } }), o.lang]); res.json({ ok: true })
  })
  api.post('/orders/:id/cancel', async (req, res) => { const o = await order(req), [n] = await q("update kirana_app.orders set status='cancelled' where id=$1 and status='new' returning *", [o.id]); need(n, 'e_late', 409); res.json({ order: pubOrder(n) }) })
  // ग्राहक पैसे देकर पेज बंद कर दे तब भी पता चले
  const sweep = async () => { for (const o of await q("select distinct on (o.id) o.*, s.n from kirana_app.orders o join paylinks l on l.ord=o.id and not l.over join kirana_app.shops s on s.id=o.shop where not o.paid and l.at > now()-interval '2 days' limit 20")) await settle(o, await payRow({ id: o.shop })) }
  if (appUrl) setInterval(() => sweep().catch(e => console.error('sweep', e.message)), 60e3).unref()
  api.use(() => { throw new Bad('e_bad', 404) })

  // ---------- पेज ----------
  const bySlug = async k => (await q('select s.* from kirana_app.slugs g join kirana_app.shops s on s.id=g.shop where g.slug=$1', [k]))[0]
  // दुकान न मिले या मिट गई हो: एरर नहीं, साफ़ पेज। बंद दुकान के पेज पर दूसरी दुकानें नहीं दिखतीं।
  const lost = (req, res, code = 404, L = []) => {
    if (/^\/api(\/|$)/.test(req.url)) throw new Bad('e_noshop', 404)
    const [a, b] = L.length ? ['अपनी दुकान चुनें', 'जिस दुकान से सामान मँगाना है, उसका नाम दबाएँ।'] : code === 200 ? ['अपनी दुकान का लिंक खोलें', 'हर किराना दुकान की अपनी वेबसाइट है। दुकान ने WhatsApp पर जो लिंक भेजा है, उसे दबाएँ।'] : ['यह दुकान अभी बंद है', 'दुकान बंद हो गई है या लिंक अधूरा है। दुकानदार से नया लिंक माँगें।']
    res.status(code).set('Cache-Control', 'no-cache').type('html').send(`<!doctype html><html lang="hi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${a}</title><style>@font-face{font-family:K;src:url(/fonts/khand-devanagari-700-normal.woff2)}body{margin:0;min-height:100svh;display:flex;align-items:flex-end;background:#04151a url(/pics/h/bazaar-d.webp) 50% 0/cover;color:#fff;font:19px/1.55 Mukta,"Noto Sans Devanagari",sans-serif}main{width:100%;padding:34vh 24px 9vh;text-align:center;background:linear-gradient(#04151a00,#04151ae6 46%,#04151a)}h1{font:700 clamp(42px,9vw,84px)/1.05 K,Mukta,sans-serif;margin:0 0 12px}p{max-width:32em;margin:auto}nav{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin:22px auto 0;max-width:900px}a{background:#d3202a;color:#fff;text-decoration:none;font-weight:600;border-radius:99px;padding:10px 24px}a:hover,a:focus-visible{background:#fff;color:#04151a}</style><main><h1>${a}</h1><p>${b}</p>${L.length ? `<nav>${L.map(s => `<a href="/d/${h(s.slug)}/">${h(s.n)}</a>`).join('')}</nav>` : ''}</main></html>`)
  }
  // मुख्य पता: एक ही दुकान हो तो सीधे वहीं, कई हों तो उनके नाम
  const front = async (req, res) => {
    const L = await q("select n,slug from kirana_app.shops where active and slug is not null and coalesce(web->>'off','')<>'true' order by n limit 500")
    if (L.length === 1) return res.set('Cache-Control', 'no-store').redirect(302, `/d/${L[0].slug}/`)
    lost(req, res, 200, L)
  }
  const h = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), shell = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8')
  const S = express.Router(), FONT = { haveli: 'rozha-one-devanagari-400-normal', bagh: 'baloo-2-devanagari-700-normal', neel: 'teko-devanagari-700-normal', kesar: 'yatra-one-devanagari-400-normal', gulab: 'laila-devanagari-700-normal', sona: 'tiro-devanagari-hindi-devanagari-400-normal', chandni: 'rajdhani-devanagari-700-normal' }
  S.use('/api', api)
  // ---------- Gmail लॉगिन ----------
  const home = req => self(req) + req.base
  S.get('/auth/google', async (req, res) => {
    const { gid } = await settings(); if (!gid) return res.redirect(303, req.base + '/account'); loginLimit(req.ip)
    const raw = token(24), nonce = sha(raw), next = /^\/(checkout|account|cart)?$/.test(req.query.next) ? req.query.next : '/'
    res.cookie('kg', raw, { httpOnly: true, sameSite: 'lax', secure: req.secure, maxAge: 6e5, path: '/' })
    res.set('Cache-Control', 'no-store').redirect(303, G.url(gid, (origin || self(req)) + '/auth/google', G.sign({ s: req.shop.id, h: home(req), n: nonce, x: next, exp: Date.now() + 6e5 }), nonce))
  })
  S.get('/auth/done', async (req, res) => {
    const [k] = await q('delete from tickets where t=$1 and shop=$2 and expires>now() returning *', [sha(String(req.query.t || '')), req.shop.id]), raw = cookie(req, 'kg'); res.clearCookie('kg', { path: '/' }); res.set('Cache-Control', 'no-store')
    if (!k || !raw || sha(raw) !== k.nonce) return res.redirect(303, req.base + '/account?e=1')
    const [c] = await q('insert into customers(shop,name,sub,email) values($1,$2,$3,$4) on conflict(shop,sub) do update set email=$4 returning *', [req.shop.id, str(k.who.name, 80), k.who.sub, str(k.who.email)])
    await start(req, res, c.id); res.redirect(303, req.base + k.next)
  })
  S.get('/img/:p', async (req, res) => { const [i] = await q('select type,data from kirana_app.photos where shop=$1 and p=$2', [req.shop.id, req.params.p]); if (!i || !/^image\/(webp|jpeg|png)$/.test(i.type)) return res.status(404).end(); res.set('Cache-Control', 'public,max-age=31536000,immutable').type(i.type).send(Buffer.from(i.data)) })
  S.get('/manifest.webmanifest', (req, res) => res.type('application/manifest+json').send({ id: req.base + '/', name: req.shop.n, short_name: req.shop.n.slice(0, 20), start_url: req.base + '/', scope: req.base + '/', display: 'standalone', background_color: look(req.shop.web?.design).d.night, theme_color: look(req.shop.web?.design).d.night, icons: [{ src: '/icon.png', sizes: '512x512', type: 'image/png' }] }))
  S.get('/order/:t', (req, res) => res.redirect(301, `${req.base}/o/${encodeURIComponent(req.params.t)}`))
  S.get('/{*any}', async (req, res) => {
    const s = await load(req), lk = look(s.design, s.color), m = /^\/p\/([^/]+)$/.exec(req.path), here = site(req) + req.base
    let t = s.name, desc = s.tag || s.tagline || 'आटा, दाल, तेल, मसाले और रोज़ का सारा सामान, सीधे आपके घर।', extra = '', code = 200
    if (m) {
      const [x] = await q('select * from kirana_app.web_products where shop=$1 and id=$2', [req.shop.id, decodeURIComponent(m[1])])
      if (x) {
        const p = pub(x); t = `${p.name} ₹${p.price} | ${s.name}`; desc = `${p.name} ${p.en ? `(${p.en}) ` : ''}₹${p.price}/${p.unit}। ${desc}`
        const ld = { '@context': 'https://schema.org', '@type': 'Product', name: p.name, alternateName: p.en, category: p.cat, ...(p.img && { image: `${here}/img/${p.img}` }), offers: { '@type': 'Offer', price: p.price, priceCurrency: 'INR', availability: `https://schema.org/${p.left > 0 && s.open ? 'InStock' : 'OutOfStock'}` } }
        extra = `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` + (p.img ? `<meta property="og:image" content="${h(here)}/img/${h(p.img)}">` : '')
      } else code = 404
    } else if (!/^\/(|cart|checkout|account|about|delivery|returns|privacy|terms|search|o\/[\w-]+|c\/[^/]+)$/.test(req.path)) code = 404
    if (req.path.startsWith('/o/')) extra += '<meta name="robots" content="noindex">'
    const html = shell.replace('<!--head-->', () => `<title>${h(t)}</title><meta name="description" content="${h(desc)}"><meta property="og:title" content="${h(t)}"><meta property="og:description" content="${h(desc)}"><meta property="og:type" content="website"><meta property="og:site_name" content="${h(s.name)}"><meta name="twitter:card" content="summary_large_image">${/og:image/.test(extra) ? '' : s.cover ? `<meta property="og:image" content="${h(here)}/img/${h(s.cover)}">` : lk.k === 'bazaar' ? `<meta property="og:image" content="${h(site(req))}/pics/h/bazaar-og.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">` : `<meta property="og:image" content="${h(site(req))}/pics/h/${lk.k}-og.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">`}${extra}`).replace('<html lang="hi">', `<html lang="hi" data-d="${lk.k}" data-h="${lk.d.h}" data-k="${lk.d.k}" data-w="${lk.d.w}" style="${lk.style}">`).replace('content="#04151a"', `content="${lk.d.night}"`).replaceAll('href="/icon.png"', s.logo ? `href="${h(req.base)}/img/${h(s.logo)}"` : 'href="/icon.png"').replace('<!--font-->', FONT[lk.k] ? `<link rel="preload" href="/fonts/${FONT[lk.k]}.woff2" as="font" type="font/woff2" crossorigin>` : '').replace('"/manifest.webmanifest"', `"${h(req.base)}/manifest.webmanifest"`)
    res.status(code).set('Cache-Control', 'no-cache').type('html').send(html)
  })

  // Google हर दुकान के लिए यहीं लौटता है। एक बार चलने वाली पर्ची देकर ग्राहक को उसी दुकान पर भेजते हैं।
  app.post('/auth/google', express.urlencoded({ extended: false, limit: '20kb' }), async (req, res) => {
    const st = G.open(req.body?.state); if (!st) return res.redirect(303, '/account?e=1')
    const w = req.body.id_token && await G.verify(req.body.id_token, (await settings()).gid, st.n).catch(e => { console.error('google', e.message); return null })
    if (!w) return res.redirect(303, st.h + '/account?e=1')
    const t = token(24); await q('delete from tickets where expires<now()'); await q("insert into tickets values($1,$2,$3,$4,$5,now()+interval '2 minutes')", [sha(t), st.s, JSON.stringify(w), st.n, st.x]); res.redirect(303, `${st.h}/auth/done?t=${t}`)
  })

  // डोमेन लगा हो तो हर दुकान का अपना पता: sharma.aapkadomain.in
  app.use(async (req, res, next) => {
    const { base } = await settings(), host = req.hostname.toLowerCase(); if (!base || !host.endsWith(base)) return next()
    if (host === 'www.' + base) return res.redirect(301, `https://${base}${req.url}`)
    if (!host.endsWith('.' + base)) return next()
    const slug = host.slice(0, -base.length - 1), s = await bySlug(slug); if (!s) return lost(req, res)
    if (req.method === 'GET' && s.slug && s.slug !== slug && !req.url.startsWith('/api/')) return res.redirect(302, `${req.protocol}://${s.slug}.${base}${req.url}`)
    req.shop = s; req.base = ''; req.own = true; if (/^\/(robots\.txt|sitemap\.xml)$/.test(req.path)) return next(); S(req, res, next)
  })
  app.get('/robots.txt', (req, res) => res.type('text').send(`User-agent: *\nDisallow: /o/\nDisallow: /*/o/\nDisallow: /api/\nDisallow: /*/api/\nSitemap: ${site(req)}/sitemap.xml\n`))
  app.get('/sitemap.xml', async (req, res) => {
    const main = req.shop || (await q("select 1 from kirana_app.shops where id='main'")).length
    const u = ['/', ...(main ? CATS : []).map(c => '/c/' + encodeURIComponent(c)), ...(await q("select id from kirana_app.web_products where shop=$1", [req.shop?.id || 'main'])).map(p => '/p/' + encodeURIComponent(p.id)), ...(req.own ? [] : await q("select slug from kirana_app.shops where active and slug is not null and id<>'main' and coalesce(web->>'off','')<>'true'")).map(s => `/d/${s.slug}/`)]
    res.type('xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${u.map(x => `<url><loc>${h(site(req) + x)}</loc></url>`).join('')}</urlset>`)
  })
  // ऑर्डर का छोटा लिंक: अपनी दुकान के पेज पर ले जाता है
  app.get('/o/:id', async (req, res, next) => { const [s] = await q('select s.id,s.slug from kirana_app.orders o join kirana_app.shops s on s.id=o.shop where o.id=$1', [req.params.id]); if (!s || s.id === 'main') return next(); res.redirect(302, `/d/${s.slug}/o/${req.params.id}`) })
  app.use('/d/:slug', async (req, res, next) => {
    const s = await bySlug(String(req.params.slug).toLowerCase()); if (!s) return lost(req, res)
    if (req.method === 'GET' && s.slug && s.slug !== req.params.slug && !req.url.startsWith('/api/')) return res.redirect(302, `/d/${s.slug}${req.url}`)
    req.shop = s; req.base = '/d/' + req.params.slug; next()
  }, S)
  app.use(async (req, res, next) => { const [s] = await q("select * from kirana_app.shops where id='main'"); if (!s) return req.path === '/' && req.method === 'GET' ? front(req, res) : lost(req, res); req.shop = s; req.base = ''; next() }, S)

  app.use((e, req, res, next) => {
    const code = e instanceof Bad ? e.code : e.status >= 400 && e.status < 500 ? e.status : 500
    if (code === 500) console.error(e)
    if (res.headersSent) return next(e)
    res.status(code).json({ error: e instanceof Bad ? e.message : code === 500 ? 'e_server' : 'e_bad', x: e.x })
  })
  return app
}
