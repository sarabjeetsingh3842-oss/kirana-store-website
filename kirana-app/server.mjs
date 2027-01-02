// किराना ऐप का सर्वर: एडमिन, दुकानों के लिंक, और हर दुकान का अलग हिसाब।
// नियम: हर दुकान का डेटा सिर्फ़ उसी दुकान के डिवाइस की चाबी से खुलता है। दुकान की ID हमेशा चाबी से निकलती है, कभी अनुरोध से नहीं।
import { copy, tally, wipe } from './wipe.mjs'
import http from 'node:http'
import { createHash, pbkdf2, randomBytes, timingSafeEqual } from 'node:crypto'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, sep } from 'node:path'
import { promisify } from 'node:util'
import { brotliCompress, constants } from 'node:zlib'
import pg from 'pg'
import { patch, synced } from './sync.mjs'
import { online, SITE, LINK_APP } from './online.mjs'
import { licence } from './lic.mjs'
import { okOp, permsOf, tidy, view as seen, seesCost } from './roles.mjs'

const URL_ = process.env.DATABASE_URL, SETUP = process.env.ADMIN_SETUP ?? '', PORT = +(process.env.PORT ?? 3000), PUB = join(import.meta.dirname, 'public'), ADM = join(import.meta.dirname, 'admin'), DUE = join(import.meta.dirname, 'due'), APK = join(import.meta.dirname, 'apk')
if (!URL_) { console.error('DATABASE_URL नहीं है'); process.exit(1) }
const pool = new pg.Pool({ connectionString: URL_, max: 4, idleTimeoutMillis: 60000, connectionTimeoutMillis: 15000, ssl: /\.render\.com/.test(URL_) ? true : undefined })
pool.on('error', e => console.error('db', e.message))
const Q = (t, v) => pool.query(t, v).then(r => r.rows)
const SCHEMA = await readFile(join(import.meta.dirname, 'schema.sql'), 'utf8')

class Err extends Error { constructor(code, msg, x = {}) { super(msg); this.code = code; this.x = x } }
const sha = t => createHash('sha256').update(String(t)).digest('hex'), rnd = n => randomBytes(n).toString('base64url')
const newLink = () => randomBytes(12).toString('hex')
const kdf = promisify(pbkdf2)
/** ऐप वाला ही तरीका, ताकि वही PIN बिना नेट के भी खुले */
const mkPin = async (pin, salt = randomBytes(16)) => ({ h: (await kdf(pin.normalize('NFC'), salt, 210000, 32, 'sha256')).toString('hex'), s: salt.toString('hex') })
const samePin = async (pin, x) => timingSafeEqual(Buffer.from((await mkPin(pin, Buffer.from(x.s, 'hex'))).h), Buffer.from(x.h))
const passOK = p => { if (p.length < 6 || p.length > 60) throw new Err(400, 'पासवर्ड कम से कम 6 अक्षर या अंक का रखें।'); if (/^(.)\1+$/.test(p) || '01234567890123456789'.includes(p) || '98765432109876543210'.includes(p)) throw new Err(400, 'यह पासवर्ड बहुत आसान है, दूसरा चुनें।') }
/** नई दुकान पासवर्ड बनाती है। पहले वाली दुकानों का 4 अंक का PIN चलता रहता है, जब तक वे पासवर्ड न बना लें। */
const mkPass = async p => { passOK(p); return { ...await mkPin(p), pw: true } }
const wait = f => f < 5 ? null : new Date(Date.now() + Math.min(60, 5 * 2 ** (f - 5)) * 60000)
const locked = r => { if (r.until && r.until > new Date()) throw new Err(429, `बहुत बार गलत डाला। ${Math.ceil((r.until - Date.now()) / 60000)} मिनट बाद कोशिश करें।`) }
const txt = (x, max) => String(x ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max)
async function tx(f) { const c = await pool.connect(); try { await c.query('begin'); const r = await f((t, v) => c.query(t, v).then(r => r.rows)); await c.query('commit'); return r } catch (e) { await c.query('rollback').catch(() => {}); throw e } finally { c.release() } }

/* बार-बार अनुमान लगाने वालों को रोकना */
const hits = new Map(); setInterval(() => hits.clear(), 60000).unref()
const limit = (req, key, max) => { const k = key + (String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress).split(',')[0].trim()), n = (hits.get(k) ?? 0) + 1; hits.set(k, n); if (n > max) throw new Err(429, 'थोड़ा रुककर कोशिश करें।') }

/* एडमिन */
const cookie = req => /(?:^|;\s*)ka=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1] ?? ''
const isAdmin = async req => { const t = cookie(req); return !!t && (await Q(`select 1 from kirana_app.sessions where tok=$1 and at > now() - interval '30 days'`, [sha(t)])).length > 0 }
const login = async res => { const t = rnd(32); await Q('insert into kirana_app.sessions(tok) values($1)', [sha(t)]); await Q(`delete from kirana_app.sessions where at < now() - interval '30 days'`); res.setHeader('Set-Cookie', `ka=${t}; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000${process.env.INSECURE ? '' : '; Secure'}`) }
const pwOK = p => { if (String(p).length < 8 || !/\d/.test(p) || !/\D/.test(p)) throw new Err(400, 'पासवर्ड कम से कम 8 अक्षर का हो, जिसमें एक अंक और एक अक्षर हो।') }
const view = (s, b) => ({ id: s.id, n: s.n, ph: s.ph, ad: s.ad, gs: s.gs, link: s.link, slug: s.slug, url: siteOf(s.slug, b), design: s.web?.design ?? '', kind: s.kind ?? '', active: s.active, open: !!s.pin, pw: !!s.pin?.pw, orders: +(s.ord ?? 0), fresh: +(s.fresh ?? 0), sent: s.sent, seen: s.seen, lic: s.lic ? +s.lic : 0, otp: s.otp ?? null, dev: +(s.dev ?? 0), at: s.at })
function form(b) {
  const n = txt(b.n, 80), ad = txt(b.ad, 200), gs = txt(b.gs, 20).toUpperCase().replace(/\s/g, ''); let ph = String(b.ph ?? '').replace(/[०-९]/g, c => c.charCodeAt(0) - 0x966).replace(/\D/g, ''); if (ph.length === 12 && ph.startsWith('91')) ph = ph.slice(2); if (ph.length === 11 && ph[0] === '0') ph = ph.slice(1)
  if (!n) throw new Err(400, 'दुकान का नाम लिखें।'); if (!/^[6-9]\d{9}$/.test(ph)) throw new Err(400, 'WhatsApp का 10 अंक का सही नंबर लिखें।'); if (gs && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(gs)) throw new Err(400, 'GST नंबर 15 अक्षर का होता है। गलत हो तो खाली छोड़ दें।')
  return { n, ad, gs, ph }
}
const LIST = `select s.*, (select jsonb_build_object('code', l.code, 'm', l.m, 'end', round(extract(epoch from l.at + interval '7 days') * 1000)) from kirana_app.lics l where l.shop = s.id and l.how = 'otp' and l.used is null and l.at > now() - interval '7 days') otp, (select p.kind from kirana_app.pay p where p.shop = s.id) kind, (select count(*) from kirana_app.devices d where d.shop = s.id and not d.off) dev, (select count(*) from kirana_app.orders o where o.shop = s.id) ord, (select count(*) from kirana_app.orders o where o.shop = s.id and o.status = 'new') fresh from kirana_app.shops s`
const one = async id => { const [s] = await Q(LIST + ' where s.id=$1', [String(id)]); if (!s) throw new Err(404, 'यह दुकान नहीं मिली'); return view(s, await base()) }
const ADMIN = {
  async state(b, req) { const [a] = await Q('select setup from kirana_app.admin'); return { ready: !!a, in: !!a && await isAdmin(req) } },
  /** एक बार वाला लिंक। वही कोड दोबारा नहीं चलता; Render में नया कोड डालने पर पासवर्ड फिर से बन सकता है। */
  async setup(b, req, res) {
    limit(req, 'setup', 10); if (!/^[0-9a-f]{64}$/.test(SETUP) || sha(b.code) !== SETUP) throw new Err(403, 'यह लिंक सही नहीं है।'); pwOK(b.pw); const [a] = await Q('select setup from kirana_app.admin'); if (a?.setup === SETUP) throw new Err(403, 'यह लिंक इस्तेमाल हो चुका है। अपने पासवर्ड से खोलें।')
    const p = await mkPin(b.pw); await tx(async q => { await q('delete from kirana_app.sessions'); await q('insert into kirana_app.admin(id,salt,pw,setup) values(1,$1,$2,$3) on conflict(id) do update set salt=$1,pw=$2,setup=$3,fails=0,until=null', [p.s, p.h, SETUP]) }); await login(res); return {}
  },
  async login(b, req, res) {
    limit(req, 'login', 10); const [a] = await Q('select * from kirana_app.admin'); if (!a) throw new Err(403, 'पहले एडमिन का लिंक खोलकर पासवर्ड बनाएँ।'); locked(a)
    if (!await samePin(String(b.pw ?? ''), { h: a.pw, s: a.salt })) { await Q('update kirana_app.admin set fails=fails+1, until=$1', [wait(a.fails + 1)]); throw new Err(403, 'पासवर्ड गलत है।') }
    await Q('update kirana_app.admin set fails=0, until=null'); await login(res); return {}
  },
}
/** एडमिन की जानकारी: सेव की हुई, वरना Render वाली ADMIN_ME */
const meOf = async (q = Q) => { const [c] = await q(`select v from kirana_app.conf where k='me'`); let e = {}; try { e = JSON.parse(process.env.ADMIN_ME || '{}') } catch { console.error('ADMIN_ME सही JSON नहीं है') } const v = c?.v ?? e; return { firm: txt(v.firm, 80), n: txt(v.n, 60), ph: String(v.ph ?? '').replace(/\D/g, '').slice(-10), em: txt(v.em, 100), ad: txt(v.ad, 300), gs: txt(v.gs, 20) } }
const ADMIN_IN = {
  async out(b, req, res) { await Q('delete from kirana_app.sessions where tok=$1', [sha(cookie(req))]); res.setHeader('Set-Cookie', 'ka=; Path=/; Max-Age=0'); return {} },
  /** एडमिन की अपनी जानकारी। पहली बार Render में रखी ADMIN_ME से भरी आती है; सेव करने पर वही चलती है। */
  async me(b) {
    if (b.set) { const x = b.set, v = { firm: txt(x.firm, 80), n: txt(x.n, 60), ph: String(x.ph ?? '').replace(/\D/g, '').slice(-10), em: txt(x.em, 100), ad: txt(x.ad, 300), gs: txt(x.gs, 20).toUpperCase().replace(/\s/g, '') }; if (!v.n && !v.firm) throw new Err(400, 'अपना नाम या फर्म का नाम लिखें।'); if (v.ph && !/^[6-9]\d{9}$/.test(v.ph)) throw new Err(400, 'WhatsApp का 10 अंक का सही नंबर लिखें।'); if (v.em && !/^\S+@\S+\.\S+$/.test(v.em)) throw new Err(400, 'ईमेल सही लिखें।'); if (v.gs && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(v.gs)) throw new Err(400, 'GST नंबर 15 अक्षर का होता है। गलत हो तो खाली छोड़ दें।'); await Q(`insert into kirana_app.conf(k,v) values('me',$1) on conflict(k) do update set v=excluded.v`, [v]) }
    return meOf()
  },
  async list() { const b = await base(); return { app: LINK_APP, shops: (await Q(LIST + ' order by s.at desc')).map(s => view(s, b)) } },
  async add(b) { const f = form(b), m = b.m ? L.month(b.m) : 0; if (!b.ok) { const [d] = await Q('select n from kirana_app.shops where ph=$1 limit 1', [f.ph]); if (d) throw new Err(409, `यह नंबर पहले से "${d.n}" का है।`, { dup: true }) } const id = 's' + rnd(9); await tx(async q => { await q('insert into kirana_app.shops(id,n,ph,ad,gs,link) values($1,$2,$3,$4,$5,$6)', [id, f.n, f.ph, f.ad, f.gs, newLink()]); if (m) { const [s] = await L.grant(q, id, m); await q(`insert into kirana_app.lics(shop,m,how,till) values($1,$2,'now',$3)`, [id, m, s.lic]) } await giveSlug(q, id, f.n) }); await fixDesign(); return { shop: await one(id) } },
  async edit(b) { const f = form(b); await Q('update kirana_app.shops set n=$2,ph=$3,ad=$4,gs=$5 where id=$1', [String(b.id), f.n, f.ph, f.ad, f.gs]); return { shop: await one(b.id) } },
  async sent(b) { await Q('update kirana_app.shops set sent=now() where id=$1', [String(b.id)]); return { shop: await one(b.id) } },
  async active(b) { await Q('update kirana_app.shops set active=$2 where id=$1', [String(b.id), b.on === true]); return { shop: await one(b.id) } },
  /** PIN भूले या फ़ोन खोया: पुराना लिंक, PIN और सारे डिवाइस बंद। हिसाब वही रहता है। */
  async relink(b) { await tx(async q => { await q('update kirana_app.shops set link=$2,pin=null,pinv=pinv+1,fails=0,until=null,sent=null where id=$1', [String(b.id), newLink()]); await q('update kirana_app.devices set off=true where shop=$1', [String(b.id)]); await q('delete from kirana_app.staff_links where shop=$1', [String(b.id)]) }); return { shop: await one(b.id) } },
  async copy(b) { const ids = b.all === true ? null : [String(b.id)]; if (ids) await one(ids[0]); return copy(Q, ids) },
  async tally(b) { const ids = b.all === true ? null : [String(b.id)]; if (ids) await one(ids[0]); return tally(Q, ids) },
  /** हमेशा के लिए मिटाना। एडमिन का पासवर्ड दोबारा लगता है, ताकि खुले फ़ोन से कोई और न मिटा दे। */
  async wipe(b, req) {
    limit(req, 'login', 10); const ids = b.all === true ? null : [String(b.id ?? '')]; if (ids) await one(ids[0]); const [a] = await Q('select * from kirana_app.admin'); locked(a)
    if (!await samePin(String(b.pw ?? ''), { h: a.pw, s: a.salt })) { await Q('update kirana_app.admin set fails=fails+1, until=$1', [wait(a.fails + 1)]); throw new Err(403, 'पासवर्ड गलत है। कुछ नहीं मिटा।') }
    await Q('update kirana_app.admin set fails=0, until=null'); return tx(q => wipe(q, ids))
  },
}

/* दुकान */
const byLink = async (t, q = Q, lock = '') => { const [s] = /^[\w-]{24}$/.test(t ?? '') ? await q('select * from kirana_app.shops where link=$1' + lock, [t]) : []; if (!s) throw new Err(404, 'यह लिंक अब नहीं चलता। एडमिन से नया लिंक माँगें।'); return s }
/** कर्मचारी का अपना लिंक। उसके साथ उसका अपना PIN लगता है, मालिक का पासवर्ड कभी नहीं जाता। */
const byStaff = async (t, q = Q, lock = '') => {
  const [l] = /^[\w-]{24}$/.test(t ?? '') ? await q('select * from kirana_app.staff_links where tok=$1' + lock, [t]) : []; if (!l) return null
  const [s] = await q('select * from kirana_app.shops where id=$1' + lock, [l.shop]), [m] = await q(`select d from kirana_app.recs where shop=$1 and s='T' and id=$2 and d is not null`, [l.shop, l.staff]); if (!m) throw new Err(404, 'यह लिंक अब नहीं चलता। दुकान के मालिक से बात करें।'); return { l, s, m: m.d }
}
/** कर्मचारी का रोल हर बार ताज़ा पढ़ा जाता है। p = null मतलब मालिक का डिवाइस। */
async function roleOf(d, q = Q) {
  if (!d.staff) return { p: null }; const r = await q(`select s, d from kirana_app.recs where shop=$1 and ((s='T' and id=$2) or (s='M' and id='shop')) and d is not null`, [d.shop, d.staff]), m = r.find(x => x.s === 'T')?.d
  if (!m) throw new Err(401, 'मालिक ने यह खाता बंद कर दिया है।'); return { p: permsOf(r.find(x => x.s === 'M')?.d, m.r), me: m }
}
/** Android ऐप और यह साइट एक ही के हैं, इसका सबूत। अंगूठे का निशान ऐप की सार्वजनिक चाबी का है। */
const LINKS = JSON.stringify([{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: 'in.kirana.online', sha256_cert_fingerprints: ['3B:B2:A6:11:6D:DB:78:90:A8:8D:CA:07:D7:B4:E8:A5:09:94:4E:88:27:C2:89:2F:54:63:44:0C:56:B3:CA:B5'] } }])
const info = s => ({ id: s.id, n: s.n, ph: s.ph, ad: s.ad, gs: s.gs, lang: s.web?.lang ?? '' })
const { SHOP: ON, ADMIN: ONA, giveSlug, fixSlugs, fixDesign, startRing, recheck, photo, proof, base, siteOf, due, waReal } = online({ Q, tx, Err, txt, limit, device: req => device(req).then(async d => { const [s] = await Q('select id, active, lic from kirana_app.shops where id=$1', [d.shop]); if (!s.active) throw new Err(403, 'यह दुकान अभी बंद है। एडमिन से बात करें।'); await L.gate(s); return d }) })
Object.assign(ADMIN_IN, ONA)
const L = licence({ Q, tx, Err, limit, me: meOf, wait, locked, byLink, byStaff, one }); Object.assign(ADMIN_IN, L.admin)
const bearer = req => /^Bearer ([\w-]{43})$/.exec(req.headers.authorization ?? '')?.[1]
async function device(req, q = Q) { const t = bearer(req), [d] = t ? await q('select * from kirana_app.devices where tok=$1', [sha(t)]) : []; if (!d && t && (await q('select 1 from kirana_app.gone where tok=$1', [sha(t)])).length) throw new Err(401, 'एडमिन ने यह दुकान मिटा दी है।', { gone: true }); if (!d || d.off) throw new Err(401, 'इस डिवाइस का लिंक बदल गया है। एडमिन का नया लिंक खोलें।'); return Object.assign(d, await roleOf(d, q)) }
/** नए डिवाइस की चाबी और नंबर। वही डिवाइस दोबारा जुड़े तो उसका नंबर वही रहता है। */
async function seat(q, s, b, staff) {
  const tok = rnd(32), [old] = b.prev ? await q('select * from kirana_app.devices where tok=$1 and shop=$2 and staff is not distinct from $3', [sha(b.prev), s.id, staff]) : []; let no = old?.no
  if (old) await q('update kirana_app.devices set tok=$2, off=false, seen=now() where tok=$1', [old.tok, sha(tok)])
  else { no = s.devn + 1; await q('insert into kirana_app.devices(tok,shop,no,name,seen,staff) values($1,$2,$3,$4,now(),$5)', [sha(tok), s.id, no, txt(b.name, 40), staff]) }
  await q('update kirana_app.shops set seen=now(), devn=greatest(devn,$2) where id=$1', [s.id, no]); return { tok, no }
}
const STORES = new Set(['P', 'C', 'V', 'B', 'U', 'K', 'R', 'T', 'M']), PAGE = 1500
const goodOp = o => o && STORES.has(o.s) && typeof o.id === 'string' && o.id.length > 0 && o.id.length <= 64 && synced(o.s, o.id) && (o.k === 'd' || (o.k === 'n' && o.d && typeof o.d === 'object' && o.d.id === o.id) || (o.k === 'p' && (o.add === undefined || Array.isArray(o.add))))
const SHOP = {
  async link(b, req) { limit(req, 'link', 40); const f = await byStaff(b.link); if (f) return { id: f.s.id, n: f.s.n, lang: f.s.web?.lang ?? '', staff: { id: f.m.id, n: f.m.n }, set: true, pw: false, active: f.s.active, lic: await L.state(f.s) }; const s = await byLink(b.link); return { ...info(s), set: !!s.pin, pw: !s.pin || !!s.pin.pw, active: s.active, lic: await L.state(s) } },
  /** मोबाइल नंबर और अपने पासवर्ड से। 4 अंक के PIN वाली दुकान अपने लिंक से ही खुलती है। */
  async login(b, req) {
    limit(req, 'login', 10); const ph = String(b.ph ?? '').replace(/\D/g, '').slice(-10), pw = String(b.pw ?? ''), l = await Q('select id, link, pin, fails, until, active from kirana_app.shops where ph=$1 and pin is not null order by at limit 5', [ph]), c = l.filter(s => s.pin.pw); c.forEach(locked)
    for (const s of c) if (await samePin(pw, s.pin)) { if (!s.active) throw new Err(403, 'यह दुकान अभी बंद है। एडमिन से बात करें।'); return { link: s.link } }
    if (!c.length) await mkPin(pw); for (const s of c) await Q('update kirana_app.shops set fails=fails+1, until=$2 where id=$1', [s.id, wait(s.fails + 1)])
    throw new Err(403, l.length && !c.length ? 'इस दुकान का पासवर्ड अभी नहीं बना है। WhatsApp पर मिला लिंक खोलें, फिर सेटिंग में पासवर्ड बनाएँ।' : 'मोबाइल नंबर या पासवर्ड गलत है।')
  },
  async join(b, req) {
    limit(req, 'join', 20); const pin = String(b.pin ?? ''); let bad = null
    const r = await tx(async q => {
      const f = await byStaff(b.link, q, ' for update')
      if (f) {
        const { l, s, m } = f; if (!s.active) throw new Err(403, 'यह दुकान अभी बंद है। मालिक से बात करें।'); await L.gate(s, q); locked(l)
        if (!m.pin?.h || !await samePin(pin, m.pin)) { await q('update kirana_app.staff_links set fails=fails+1, until=$2 where tok=$1', [l.tok, wait(l.fails + 1)]); bad = new Err(403, 'PIN गलत है।'); return }
        const no = await seat(q, s, b, m.id); await q('update kirana_app.staff_links set fails=0, until=null where tok=$1', [l.tok]); return { ...no, first: false, pin: m.pin, staff: { id: m.id, n: m.n }, shop: { id: s.id, n: s.n } }
      }
      const s = await byLink(b.link, q, ' for update'); if (!s.active) throw new Err(403, 'यह दुकान अभी बंद है। एडमिन से बात करें।'); await L.gate(s, q); locked(s); let first = false, hash = s.pin
      if (!s.pin) { hash = await mkPass(pin); first = s.devn === 0; await q('update kirana_app.shops set pin=$2, pinv=pinv+1 where id=$1', [s.id, hash]) }
      else if (!await samePin(pin, s.pin)) { await q('update kirana_app.shops set fails=fails+1, until=$2 where id=$1', [s.id, wait(s.fails + 1)]); bad = new Err(403, s.pin.pw ? 'पासवर्ड गलत है।' : 'PIN गलत है।'); return }
      const { tok, no } = await seat(q, s, b, null), [v] = await q('update kirana_app.shops set fails=0, until=null where id=$1 returning pinv', [s.id])
      return { tok, no, first, pin: hash, pinv: v.pinv, shop: info(s) }
    })
    if (bad) throw bad; return r
  },
  async pin(b, req) {
    const d = await device(req); if (d.p) throw new Err(403, 'यह काम मालिक का है।'); let bad = null; const p = String(b.pin ?? ''); passOK(p)
    const r = await tx(async q => { const [s] = await q('select * from kirana_app.shops where id=$1 for update', [d.shop]); locked(s); if (!s.pin || !await samePin(String(b.old ?? ''), s.pin)) { await q('update kirana_app.shops set fails=fails+1, until=$2 where id=$1', [s.id, wait(s.fails + 1)]); bad = new Err(403, s.pin?.pw ? 'अभी का पासवर्ड गलत है' : 'अभी का PIN गलत है'); return } const h = await mkPass(p), [v] = await q('update kirana_app.shops set pin=$2, pinv=pinv+1, fails=0 where id=$1 returning pinv', [s.id, h]); return { pin: h, pinv: v.pinv } })
    if (bad) throw bad; return r
  },
  /** कर्मचारी का लिंक: पहले से हो तो वही, या fresh से नया (पुराना लिंक और उसके फ़ोन बंद) */
  async slink(b, req) {
    const d = await device(req), id = String(b.id ?? ''); if (d.p) throw new Err(403, 'यह काम मालिक का है।')
    return tx(async q => {
      await q('select 1 from kirana_app.shops where id=$1 for update', [d.shop]); const [m] = await q(`select 1 from kirana_app.recs where shop=$1 and s='T' and id=$2 and d is not null`, [d.shop, id]); if (!m) throw new Err(404, 'यह कर्मचारी अभी ऑनलाइन सेव नहीं हुआ। इंटरनेट देखकर फिर कोशिश करें।')
      if (b.fresh) { await q('delete from kirana_app.staff_links where shop=$1 and staff=$2', [d.shop, id]); await q('update kirana_app.devices set off=true where shop=$1 and staff=$2', [d.shop, id]) }
      let [l] = await q('select tok from kirana_app.staff_links where shop=$1 and staff=$2', [d.shop, id]); if (!l) [l] = await q('insert into kirana_app.staff_links(tok,shop,staff) values($1,$2,$3) returning tok', [newLink(), d.shop, id]); return { link: l.tok, app: LINK_APP }
    })
  },
  /** पहले इस डिवाइस के काम लगाओ, फिर जो इसने अभी नहीं देखा वह लौटाओ */
  async sync(b, req) {
    const news = new Map(); const r = await tx(async q => {
      const d0 = await device(req, q), [s] = await q('select * from kirana_app.shops where id=$1 for update', [d0.shop]), [d] = await q('select * from kirana_app.devices where tok=$1 for update', [d0.tok]); if (!d || d.off) throw new Err(401, 'इस डिवाइस का लिंक बदल गया है। एडमिन का नया लिंक खोलें।')
      await L.gate(s, q); const { p: P, me } = d0, pv = P ? me.id + ':' + [...P].sort() : undefined; let seq = BigInt(s.seq), last = +d.last; const list = (Array.isArray(b.ops) ? b.ops : []).filter(o => Number.isSafeInteger(o?.n) && Array.isArray(o.ch)).sort((x, y) => x.n - y.n).filter(o => o.n > last), ch = list.flatMap(o => o.ch).filter(goodOp)
      if (ch.length) {
        const key = o => o.s + '\n' + o.id, ks = [...new Map(ch.map(o => [key(o), o])).values()], cur = new Map((await q('select r.s, r.id, r.d from kirana_app.recs r join unnest($2::text[], $3::text[]) k(s, id) on r.s = k.s and r.id = k.id where r.shop=$1', [s.id, ks.map(o => o.s), ks.map(o => o.id)])).map(r => [key(r), r.d]))
        const buy = new Map(); if (P && !seesCost(P)) { const l = [...new Set(ch.filter(o => o.s === 'B' && o.k === 'n' && Array.isArray(o.d.it)).flatMap(o => o.d.it.map(i => String(i?.p))))]; if (l.length) for (const x of await q(`select id, d->>'buy' b from kirana_app.recs where shop=$1 and s='P' and id=any($2)`, [s.id, l])) buy.set(x.id, +x.b || 0) }
        const touched = new Map(); for (let o of ch) { const k = key(o), had = cur.get(k); if (P) { if (!okOp(P, o, had)) continue; o = seesCost(P) ? o.s === 'B' && o.k === 'n' ? { ...o, d: { ...o.d, by: o.id.startsWith('w') ? 'वेबसाइट' : me.n } } : o.k === 'p' ? tidy(o, had, me.n, () => 0) : o : tidy(o, had, me.n, id => buy.get(id) ?? 0) } const d = patch(had, o); if (!d && !had) continue; if (o.s === 'C' && o.k === 'p' && d && o.add?.length) news.set(o.id, { shop: s.id, d, add: [...(news.get(o.id)?.add ?? []), ...o.add] }); cur.set(k, d); touched.delete(k); touched.set(k, [o.s, o.id, d]) }
        const rows = [...touched.values()].map(r => [...r, String(++seq)])
        if (rows.length) await q('insert into kirana_app.recs(shop,s,id,d,seq) select $1, * from unnest($2::text[],$3::text[],$4::jsonb[],$5::bigint[]) on conflict (shop,s,id) do update set d=excluded.d, seq=excluded.seq', [s.id, rows.map(r => r[0]), rows.map(r => r[1]), rows.map(r => r[2] ? JSON.stringify(r[2]).replaceAll('\\u0000', '') : null), rows.map(r => r[3])])
      }
      if (list.length) last = list.at(-1).n
      const mine = P ? [] : ch.filter(o => o.s === 'M' && o.id === 'shop' && o.k === 'p' && o.set); if (mine.length) { const x = Object.assign({}, ...mine.map(o => o.set)), ok = { n: v => typeof v === 'string' && v.trim(), ph: v => /^[6-9]\d{9}$/.test(v), ad: v => typeof v === 'string', gs: v => typeof v === 'string' }; for (const k of Object.keys(ok)) if (Object.hasOwn(x, k) && ok[k](x[k])) s[k] = txt(x[k], { n: 80, ph: 10, ad: 200, gs: 15 }[k]); await q('update kirana_app.shops set n=$2, ph=$3, ad=$4, gs=$5 where id=$1', [s.id, s.n, s.ph, s.ad, s.gs]); /* UPI ID एक बार डाली तो वेबसाइट और याद में भी वही। दूसरा गेटवे जुड़ा हो तो उसे नहीं छेड़ते। */ const u = typeof x.upi === 'string' ? x.upi.trim() : ''; if (/^[\w.-]{2,80}@[a-zA-Z][\w.-]{1,40}$/.test(u)) await q(`insert into kirana_app.pay(shop,kind,cfg,sec) values($1,'upi',$2,'') on conflict(shop) do update set cfg = kirana_app.pay.cfg || jsonb_build_object('vpa', $3::text), upd=now() where kirana_app.pay.kind='upi'`, [s.id, { vpa: u, name: s.n }, u]) }
      await q('update kirana_app.devices set last=$2, seen=now() where tok=$1', [d.tok, last]); await q('update kirana_app.shops set seq=$2, seen=now() where id=$1', [s.id, String(seq)])
      const reset = !!P && b.pv !== pv, from = !reset && Number.isSafeInteger(b.cur) && b.cur >= 0 ? b.cur : 0, recs = await q('select s, id, d, seq from kirana_app.recs where shop=$1 and seq > $2 order by seq limit $3', [s.id, from, PAGE])
      return { last, cur: recs.length ? +recs.at(-1).seq : Math.max(from, Number(seq)), more: recs.length === PAGE, shop: info(s), ...(([p]) => ({ pk: p?.kind ?? '', vpa: p?.kind === 'upi' ? p.cfg.vpa : '' }))(await q('select kind, cfg from kirana_app.pay where shop=$1', [s.id])), prof: !!(s.web?.hours || s.web?.about || s.web?.tag), site: SITE, app: LINK_APP, slug: s.slug, url: siteOf(s.slug, await base()), recs: P ? recs.flatMap(r => { if (!r.d) return [[r.s, r.id, null]]; const d = seen(P, r.s, r.d, me.id, d0.no); return d ? [[r.s, r.id, d]] : [] }) : recs.map(r => [r.s, r.id, r.d]), active: s.active, lic: await L.state(s, q), ...(P ? { pv, reset, prof: true } : {}), ...(!P && b.pinv !== s.pinv ? { pin: s.pin, pinv: s.pinv } : {}) }
    })
    for (const x of news.values()) due.tell(x.shop, x.d, x.add); return { ...r, wa: await waReal() }
  },
}
Object.assign(SHOP, L.shop)

/* फ़ाइलें */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.gz': 'application/gzip' }
const br = promisify(brotliCompress), cache = new Map()
async function file(root, p) {
  const f = normalize(join(root, p)); if (!f.startsWith(root + sep)) return null; if (cache.has(f)) return cache.get(f)
  try { if (!(await stat(f)).isFile()) return null } catch { return null }
  const x = extname(f), b = await readFile(f), z = /\.(html|js|mjs|css|json|webmanifest)$/.test(x) && b.length > 1024 ? await br(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }) : null, r = { b: z && b.length > 3e6 ? null : b, z, x, f, tag: '"' + createHash('sha1').update(b).digest('base64url').slice(0, 16) + '"' }
  if (b.length < 3e6) cache.set(f, r); return { ...r, b }
}
async function give(req, res, root, p, type) {
  const r = await file(root, p); if (!r) return false
  const immut = /^\/?assets\//.test(p); res.setHeader('Content-Type', type ?? MIME[r.x] ?? 'application/octet-stream'); res.setHeader('Cache-Control', immut ? 'public, max-age=31536000, immutable' : 'no-cache'); res.setHeader('ETag', r.tag); res.setHeader('Vary', 'Accept-Encoding')
  if (req.headers['if-none-match'] === r.tag) { res.writeHead(304).end(); return true }
  const z = r.z && /\bbr\b/.test(req.headers['accept-encoding'] ?? ''); if (z) res.setHeader('Content-Encoding', 'br'); const b = z ? r.z : r.b; res.setHeader('Content-Length', b.length); res.writeHead(200).end(req.method === 'HEAD' ? undefined : b); return true
}
const manifest = (start, name) => JSON.stringify({ id: start, name, short_name: name.slice(0, 24), start_url: start, scope: '/', display: 'standalone', lang: 'hi', background_color: '#f4f6f7', theme_color: '#14191e', icons: [192, 512].flatMap(s => [{ src: `/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose: 'any' }, { src: `/icon-m-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose: 'maskable' }]) })
const body = (req, max) => new Promise((ok, no) => { const c = []; let n = 0; req.on('data', x => { n += x.length; if (n > max) { no(new Err(413, 'बहुत बड़ा डेटा')); req.destroy() } else c.push(x) }); req.on('end', () => { try { ok(JSON.parse(Buffer.concat(c).toString() || '{}')) } catch { no(new Err(400, 'गलत अनुरोध')) } }); req.on('error', no) })

let ready = false
async function handle(req, res) {
  const u = new URL(req.url, 'http://x'), p = decodeURIComponent(u.pathname)
  for (const [k, v] of [['X-Content-Type-Options', 'nosniff'], ['Referrer-Policy', 'no-referrer'], ['X-Frame-Options', 'SAMEORIGIN'], ['X-Robots-Tag', 'noindex'], ['Permissions-Policy', 'camera=(self), microphone=(), geolocation=(self)']]) res.setHeader(k, v)
  if (!process.env.INSECURE) res.setHeader('Strict-Transport-Security', 'max-age=31536000')
  if (p === '/healthz') { res.writeHead(ready ? 200 : 503).end(ready ? 'ok' : 'starting'); return }
  const api = /^\/api\/(admin\/)?([a-z]+)$/.exec(p)
  if (api) {
    if (req.method !== 'POST' || !/^application\/json/.test(req.headers['content-type'] ?? '')) throw new Err(405, 'गलत अनुरोध'); res.setHeader('Cache-Control', 'no-store')
    if (!ready) throw new Err(503, 'सर्वर चालू हो रहा है। एक मिनट में फिर कोशिश करें।')
    const own = Object.hasOwn, adm = api[1] && own(ADMIN_IN, api[2]) ? ADMIN_IN[api[2]] : null, f = api[1] ? adm ?? (own(ADMIN, api[2]) ? ADMIN[api[2]] : null) : own(SHOP, api[2]) ? SHOP[api[2]] : own(ON, api[2]) ? ON[api[2]] : null
    if (!f) throw new Err(404, 'नहीं मिला'); if (adm && !await isAdmin(req)) throw new Err(401, 'फिर से लॉगिन करें।')
    const out = JSON.stringify(await f(await body(req, api[2] === 'sync' ? 1.6e7 : ['photo', 'proof'].includes(api[2]) ? 6e5 : 2e4), req, res)); res.setHeader('Content-Type', MIME['.json']); const big = out.length > 4096 && /\bbr\b/.test(req.headers['accept-encoding'] ?? ''); if (big) res.setHeader('Content-Encoding', 'br')
    res.writeHead(200).end(big ? await br(Buffer.from(out), { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } }) : out); return
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') throw new Err(405, 'गलत अनुरोध')
  const f = /^\/photo\/([\w-]{1,64})\/([\w-]{1,64})$/.exec(p); if (f) { const x = ready ? await photo(f[1], f[2]) : null; if (!x) { res.writeHead(404).end(); return } res.setHeader('Content-Type', x.type); res.setHeader('Cache-Control', 'public, max-age=300'); res.writeHead(200).end(x.data); return }
  const pf = /^\/proof\/([\w-]{9,80})$/.exec(p); if (pf) { const x = ready ? await proof(pf[1], u.search.slice(1)) : null; if (!x) { res.writeHead(404).end(); return } res.setHeader('Content-Type', x.type); res.setHeader('Cache-Control', 'private, max-age=86400'); res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'); res.writeHead(200).end(x.data); return }
  const ud = /^\/u\/([\w.-]{1,40})$/.exec(p); if (ud) { res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"); if (await give(req, res, DUE, /^(due\.(js|css)|sw\.js)$/.test(ud[1]) ? ud[1] : 'index.html')) return }
  const m = /^\/s\/([\w-]{24})(\/app\.webmanifest)?$/.exec(p)
  if (m?.[2]) { const [s] = ready ? await Q('select n from kirana_app.shops where link=$1 or id=(select shop from kirana_app.staff_links where tok=$1)', [m[1]]) : []; res.setHeader('Content-Type', MIME['.webmanifest']); res.writeHead(200).end(manifest('/s/' + m[1], s?.n ?? 'किराना ऐप')); return }
  if (p === '/.well-known/assetlinks.json') { res.setHeader('Content-Type', 'application/json'); res.writeHead(200).end(LINKS); return }
  if (p === '/admin/app.webmanifest') { res.setHeader('Content-Type', MIME['.webmanifest']); res.writeHead(200).end(manifest('/admin', 'किराना एडमिन')); return }
  if (p === '/kirana-online.apk') { res.setHeader('Content-Disposition', 'attachment; filename="Kirana-Online.apk"'); if (await give(req, res, APK, 'kirana-online.apk', 'application/vnd.android.package-archive')) return }
  if (p === '/admin' || p === '/admin/') { res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"); if (await give(req, res, ADM, 'index.html')) return }
  if (p.startsWith('/admin/') && await give(req, res, ADM, p.slice(7))) return
  if (p !== '/' && !m && await give(req, res, PUB, p.slice(1))) return
  if ((p === '/' || p.startsWith('/s/')) && await give(req, res, PUB, 'index.html')) return
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('यह पेज नहीं है')
}
const server = http.createServer((req, res) => handle(req, res).catch(e => {
  const c = e instanceof Err ? e.code : e instanceof URIError ? 400 : 500; if (c === 500) console.error(req.method, req.url.replace(/\/s\/[\w-]+/, '/s/***'), e.message)
  if (res.headersSent) return res.destroy(); res.setHeader('Content-Type', MIME['.json']); res.writeHead(c).end(JSON.stringify({ err: c === 500 ? 'सर्वर में दिक्कत है। थोड़ी देर में फिर कोशिश करें।' : e.message, ...e.x }))
}))
server.requestTimeout = 60000; server.listen(PORT, () => console.log('चालू', PORT))
for (let i = 0; !ready; i++) try { await tx(q => q(SCHEMA)); await fixSlugs(); await fixDesign(); ready = true; startRing(); setTimeout(() => recheck().catch(e => console.error('पुरानी फ़ोटो', e.message)), 3e4).unref(); console.log('डेटाबेस तैयार') } catch (e) { console.error('डेटाबेस:', e.message); await new Promise(r => setTimeout(r, Math.min(30000, 1000 * 2 ** i))) }
process.on('SIGTERM', () => server.close(() => pool.end().then(() => process.exit(0))))
