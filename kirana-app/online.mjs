// दुकान की वेबसाइट का हिस्सा: प्रोफ़ाइल, छोटा नाम, पेमेंट की सेटिंग, ऑर्डर, सूचना और WhatsApp। पूरा समझौता CONTRACT.md में है।
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomInt, scryptSync } from 'node:crypto'
import webpush from 'web-push'

export const SITE = (process.env.SITE_URL ?? '').replace(/\/$/, '')
const KEY = process.env.PAY_KEY ? createHash('sha256').update(process.env.PAY_KEY).digest() : null
export const seal = o => { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', KEY, iv), b = Buffer.concat([c.update(JSON.stringify(o)), c.final()]); return Buffer.concat([iv, c.getAuthTag(), b]).toString('base64') }
export const unseal = t => { const b = Buffer.from(t, 'base64'), d = createDecipheriv('aes-256-gcm', KEY, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()])) }
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100
const money = n => '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })
export const LANGS = new Set(['hi', 'en', 'as', 'bn', 'brx', 'doi', 'gom', 'gu', 'kn', 'ks', 'mai', 'ml', 'mni', 'mr', 'ne', 'or', 'pa', 'sa', 'sat', 'sd', 'ta', 'te', 'ur'])

/** नाम से छोटा अंग्रेज़ी पता: "गुप्ता किराना" से gupta-kirana */
const ROM = { अ: 'a', आ: 'aa', इ: 'i', ई: 'i', उ: 'u', ऊ: 'u', ऋ: 'ri', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au', क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'n', च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'n', ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n', त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n', प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'v', श: 'sh', ष: 'sh', स: 's', ह: 'h', ळ: 'l', 'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ं': 'n', 'ँ': 'n', 'ः': '', 'ॉ': 'o', 'ऑ': 'o' }
export function slugOf(name) {
  let o = ''; const t = [...name.normalize('NFD').replace(/\u093c/g, '').toLowerCase()]
  for (let i = 0; i < t.length; i++) { const c = t[i]; if (c === '्') continue; const r = ROM[c]; if (r === undefined) { o += /[a-z0-9]/.test(c) ? c : ' '; continue } o += r; if (c >= 'क' && c <= 'ह' && t[i + 1] && /[क-ह ंँ]/.test(t[i + 1])) o += /[ंँ]/.test(t[i + 1]) ? 'a' : t[i + 1] === ' ' ? '' : 'a' }
  return o.trim().replace(/\bstor\b/g, 'store').replace(/\bjanaral\b/g, 'general').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40).replace(/-$/, '')
}
const NO = new Set(['admin', 'api', 'd', 'o', 's', 'pay', 'login', 'www', 'main'])

export function online({ Q, tx, Err, txt, device, limit }) {
  const need = (ok, m, c = 400) => { if (!ok) throw new Err(c, m) }
  const num = (v, max, what) => { const n = Number(String(v ?? '').replace(/[,\s₹]/g, '') || 0); need(Number.isFinite(n) && n >= 0 && n <= max, what + ' सही लिखें'); return r2(n) }
  /** नई या पुरानी दुकान को छोटा नाम देना, जो किसी और का न हो */
  async function giveSlug(q, id, name) { const base = slugOf(name) || 'dukan'; for (let i = 0; ; i++) { const s = i === 0 && base.length > 2 && !NO.has(base) ? base : `${base}-${i < 20 ? i + 1 : randomBytes(3).toString('hex')}`; const [x] = await q('insert into kirana_app.slugs(slug,shop) values($1,$2) on conflict do nothing returning slug', [s, id]); if (x) { await q('update kirana_app.shops set slug=$2 where id=$1', [id, s]); return s } } }
  async function fixSlugs() { for (const s of await Q('select id, n from kirana_app.shops where slug is null')) await tx(q => giveSlug(q, s.id, s.n)) }

  function webForm(b) {
    const T = k => b[k] === true, pins = String(b.pins ?? '').match(/\d{6}/g) ?? []
    return { off: T('off'), delivery: T('delivery'), pickup: T('pickup'), cod: T('cod'), online: T('online'), about: txt(b.about, 300), hours: txt(b.hours, 80), fssai: String(b.fssai ?? '').replace(/\D/g, '').slice(0, 14), slots: txt(b.slots, 200), pins: pins.slice(0, 200).join(', '), fee: num(b.fee, 1000, 'डिलीवरी का पैसा'), freeAbove: num(b.freeAbove, 1e5, 'मुफ़्त डिलीवरी की रकम'), minOrder: num(b.minOrder, 1e5, 'सबसे छोटे ऑर्डर की रकम'), lang: LANGS.has(b.lang) ? b.lang : 'hi' }
  }
  const webOut = s => ({ delivery: true, pickup: true, cod: true, online: true, off: false, about: '', hours: '', fssai: '', slots: '', pins: '', fee: 0, freeAbove: 0, minOrder: 0, lang: 'hi', ...s.web, slug: s.slug, url: SITE && s.slug ? `${SITE}/d/${s.slug}` : '' })
  async function saveWeb(id, b) {
    const w = webForm(b), sl = String(b.slug ?? '').trim().toLowerCase(); need(w.delivery || w.pickup, 'घर पहुँचाना या दुकान से लेना, कम से कम एक चालू रखें'); need(w.cod || w.online, 'पैसे लेने का कम से कम एक तरीका चालू रखें')
    await tx(async q => {
      const [s] = await q('select slug from kirana_app.shops where id=$1 for update', [id]); need(s, 'यह दुकान नहीं मिली', 404)
      if (sl && sl !== s.slug) { need(/^[a-z0-9]([a-z0-9-]{1,38}[a-z0-9])$/.test(sl) && !NO.has(sl), 'लिंक का नाम छोटे अंग्रेज़ी अक्षर, अंक और - से बने, 3 से 40 अक्षर का'); const [o] = await q('insert into kirana_app.slugs(slug,shop) values($1,$2) on conflict(slug) do update set shop=excluded.shop where slugs.shop=excluded.shop returning slug', [sl, id]); need(o, 'यह लिंक नाम किसी और दुकान का है, दूसरा चुनें', 409); await q('update kirana_app.shops set slug=$2 where id=$1', [id, sl]) }
      await q('update kirana_app.shops set web=$2 where id=$1', [id, w])
    })
    const [s] = await Q('select slug, web from kirana_app.shops where id=$1', [id]); return webOut(s)
  }

  /* पेमेंट गेटवे। गुप्त चाबी बंद करके रखी जाती है और वापस कभी नहीं भेजी जाती। */
  const SEC = { razorpay: 'key_secret', cashfree: 'secret' }
  async function getPay(shop) { const [p] = await Q('select kind, cfg, sec from kirana_app.pay where shop=$1', [shop]), [d] = shop ? await Q(`select kind from kirana_app.pay where shop=''`) : []; return { kind: p?.kind ?? '', cfg: p?.cfg ?? {}, has: !!p?.sec, def: d?.kind ?? '' } }
  async function setPay(shop, b) {
    const k = String(b.kind ?? ''), [old] = await Q('select kind, cfg, sec from kirana_app.pay where shop=$1', [shop]); if (!k) { await Q('delete from kirana_app.pay where shop=$1', [shop]); return getPay(shop) }
    let cfg = {}, sec = ''; const t = (x, n) => txt(x, n).replace(/\s/g, '')
    if (k === 'upi') { cfg = { vpa: t(b.vpa, 80), name: txt(b.name, 60) }; need(/^[\w.-]{2,}@[a-zA-Z][\w.-]{1,}$/.test(cfg.vpa), 'UPI ID सही लिखें, जैसे naam@bank') }
    else if (k === 'link') { cfg = { url: t(b.url, 500) }; need(URL.canParse(cfg.url) && new URL(cfg.url).protocol === 'https:', 'पेमेंट का लिंक https:// से शुरू होना चाहिए') }
    else if (SEC[k]) {
      need(KEY, 'सर्वर में PAY_KEY नहीं है', 503); const id = t(b.id, 80), s = t(b.secret, 200)
      if (k === 'razorpay') { need(/^rzp_(test|live)_\w{8,}$/.test(id), 'Razorpay का Key ID rzp_live_ या rzp_test_ से शुरू होता है'); cfg = { key_id: id } } else { need(id.length >= 6, 'Cashfree का App ID लिखें'); cfg = { app_id: id, test: b.test === true } }
      const sameId = old?.kind === k && (old.cfg.key_id ?? old.cfg.app_id) === id; need(s || sameId && old.sec, 'गुप्त चाबी (Secret) भी डालें'); sec = s ? seal({ [SEC[k]]: s }) : old.sec
    } else need(k === 'off' && shop, 'तरीका चुनें')
    await Q('insert into kirana_app.pay(shop,kind,cfg,sec) values($1,$2,$3,$4) on conflict(shop) do update set kind=$2,cfg=$3,sec=$4,upd=now()', [shop, k, cfg, sec]); return getPay(shop)
  }

  /* सूचना: फ़ोन और डेस्कटॉप पर, ऐप बंद हो तब भी */
  let vapid = null
  async function keys() { if (vapid) return vapid; const k = webpush.generateVAPIDKeys(); await Q(`insert into kirana_app.conf(k,v) values('vapid',$1) on conflict do nothing`, [k]); return vapid = (await Q(`select v from kirana_app.conf where k='vapid'`))[0].v }
  const HOSTS = /(^|\.)(googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)$/
  async function push(shop, m) {
    const k = await keys(), l = await Q('select p.endpoint, p.sub from kirana_app.push p join kirana_app.devices d on d.tok = p.tok and not d.off where p.shop=$1', [shop])
    await Promise.all(l.map(x => webpush.sendNotification(x.sub, JSON.stringify(m), { TTL: 3600, urgency: 'high', timeout: 15000, vapidDetails: { subject: SITE || 'https://localhost', publicKey: k.publicKey, privateKey: k.privateKey } }).catch(async e => { if (e.statusCode === 404 || e.statusCode === 410) await Q('delete from kirana_app.push where endpoint=$1', [x.endpoint]); else console.error('push', e.statusCode ?? e.message) })))
  }

  /* WhatsApp Business: एडमिन ने जोड़ा हो तभी संदेश अपने आप जाता है, वरना दुकानदार एक बार दबाकर भेजता है */
  const waConf = async () => (await Q(`select v from kirana_app.conf where k='wa'`))[0]?.v
  async function waSend(ph, name, vals) {
    const c = await waConf(); if (!c || !KEY) return false
    const r = await fetch(`https://graph.facebook.com/v23.0/${c.id}/messages`, { method: 'POST', signal: AbortSignal.timeout(20000), headers: { Authorization: 'Bearer ' + unseal(c.sec).token, 'Content-Type': 'application/json' }, body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to: '91' + ph, type: 'template', template: { name, language: { code: 'hi' }, components: [{ type: 'body', parameters: vals.map(v => ({ type: 'text', text: String(v).replace(/\s+/g, ' ').slice(0, 300) || '-' })) }] } }) })
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error?.message ?? 'WhatsApp ' + r.status) } return true
  }
  const quiet = p => p.catch(e => { console.error('whatsapp', e.message); return false })

  /** नया ऑर्डर: एक बार तुरंत, फिर 3 और 10 मिनट पर याद, जब तक दुकानदार जवाब न दे */
  async function ring(only) {
    const l = await Q(`update kirana_app.orders o set rung=rung+1, rung_at=now() from kirana_app.shops s where s.id=o.shop and s.active and o.status='new' and o.at > now() - interval '1 day' and (o.rung=0 or (o.rung=1 and o.rung_at < now() - interval '3 minutes') or (o.rung=2 and o.rung_at < now() - interval '7 minutes')) and ($1::text is null or o.id=$1) returning o.id, o.shop, o.no, o.name, o.total, o.rung, jsonb_array_length(o.items) c, s.link, s.ph`, [only ?? null])
    await Promise.all(l.flatMap(o => [push(o.shop, { title: `नया ऑर्डर ${money(o.total)}`, body: `${o.name}, ${o.c} सामान। दबाकर स्वीकार करें।`, url: `/s/${o.link}?o=${o.id}`, tag: 'o' + o.id }).catch(e => console.error('push', e.message)), ...(o.rung === 1 ? [quiet(waSend(o.ph, 'kirana_new_order', [o.no, o.name, money(o.total)]))] : [])]))
  }
  /** पेमेंट या पेमेंट का नंबर आया: हर बदलाव पर एक बार सूचना */
  async function payNote(id) {
    const [o] = await Q(`update kirana_app.orders o set told=(o.paid::text || ':' || o.pay_ref) from kirana_app.shops s where s.id=o.shop and o.id=$1 and o.status in ('accepted','packed','out') and (o.paid or o.pay_ref <> '') and o.pay_how <> 'दुकान' and o.told <> (o.paid::text || ':' || o.pay_ref) returning o.shop, o.no, o.paid, o.total, s.link`, [id])
    if (o) await push(o.shop, { title: o.paid ? `ऑर्डर ${o.no}: ${money(o.total)} मिल गए` : `ऑर्डर ${o.no}: ग्राहक ने पेमेंट का नंबर भेजा`, body: o.paid ? 'पेमेंट आ गया है।' : 'खाते में देखकर "पैसा मिल गया" दबाएँ।', url: `/s/${o.link}?o=${id}`, tag: 'p' + id })
  }
  let on = false; const startRing = () => { if (on) return; on = true; const go = () => ring().catch(e => console.error('ring', e.message)); go(); setInterval(go, 60000).unref() }

  const out = o => ({ id: o.id, no: o.no, rev: +o.rev, at: +o.at, name: o.name, ph: o.ph, ad: o.ad, pin: o.pin, mode: o.mode, slot: o.slot, pay: o.pay, items: o.items, sub: +o.sub, ship: +o.ship, total: +o.total, note: o.note, lang: o.lang, status: o.status, why: o.why, paid: o.paid, how: o.pay_how, ref: o.pay_ref, dev: o.dev, url: SITE ? `${SITE}/o/${o.id}` : '' })
  const NEXT = { new: ['accepted', 'rejected'], accepted: ['packed', 'out', 'done', 'cancelled'], packed: ['out', 'done', 'cancelled'], out: ['done', 'cancelled'] }
  const SHOP = {
    async web(b, req) { const d = await device(req); if (b.set) return saveWeb(d.shop, b.set); const [s] = await Q('select slug, web from kirana_app.shops where id=$1', [d.shop]); return webOut(s) },
    async pay(b, req) { const d = await device(req); return b.set ? setPay(d.shop, b.set) : getPay(d.shop) },
    /** rev के बाद बदले ऑर्डर। पहली बार: सारे खुले और पिछले 30 दिन के। */
    async orders(b, req) {
      const d = await device(req), rev = Number.isSafeInteger(b.rev) ? Math.max(0, b.rev) : 0
      const l = rev ? await Q('select * from kirana_app.orders where shop=$1 and rev > $2 order by rev limit 300', [d.shop, rev]) : await Q(`select * from (select * from kirana_app.orders where shop=$1 and (status in ('new','accepted','packed','out') or at > now() - interval '30 days') order by (status in ('new','accepted','packed','out')) desc, at desc limit 500) x order by rev`, [d.shop])
      return { orders: l.map(out), rev: l.length ? +l.at(-1).rev : rev, no: d.no }
    },
    async order(b, req) {
      const d = await device(req), to = String(b.to ?? '')
      const o = await tx(async q => {
        const [o] = await q('select * from kirana_app.orders where id=$1 and shop=$2 for update', [String(b.id), d.shop]); need(o, 'यह ऑर्डर नहीं मिला', 404)
        if (to === 'paid' || to === 'unpaid') { need(!['new', 'rejected', 'cancelled', 'done'].includes(o.status), 'इस ऑर्डर में यह नहीं बदल सकता'); need(to === 'paid' || !['razorpay', 'cashfree'].includes(o.pay_how), 'यह पैसा गेटवे से आया है, इसे नहीं हटा सकते'); return (await q('update kirana_app.orders set paid=$2, paid_at=case when $2 then now() end, pay_how=case when $2 then $3 else $4 end where id=$1 returning *', [o.id, to === 'paid', 'दुकान', '']))[0] }
        need(NEXT[o.status]?.includes(to), o.status === 'cancelled' ? 'ग्राहक ने यह ऑर्डर रद्द कर दिया है' : 'यह ऑर्डर पहले ही बदल चुका है', 409); let { items, sub, total } = o
        if (to === 'accepted' && b.q && typeof b.q === 'object') {
          items = items.map(i => { const n = Object.hasOwn(b.q, i.id) ? Number(b.q[i.id]) : i.q; need(Number.isFinite(n) && n >= 0 && n <= i.q, 'मात्रा सिर्फ़ घटा सकते हैं'); return { ...i, q: Math.round(n * 1000) / 1000, amt: r2(n * i.r) } }).filter(i => i.q > 0); need(items.length, 'कुछ भी नहीं दे सकते तो "मना करें" दबाएँ'); sub = r2(items.reduce((a, i) => a + i.amt, 0)); total = r2(sub + Number(o.ship))
        }
        if (to === 'done') need(o.pay === 'cod' || o.paid, 'पहले "पैसा मिल गया" दबाएँ, या ग्राहक के पेमेंट का इंतज़ार करें')
        const cash = to === 'done' && !o.paid
        return (await q('update kirana_app.orders set status=$2, why=$3, items=$4, sub=$5, total=$6, dev=case when $2=$7 then $8::int else dev end, paid=paid or $9, paid_at=case when $9 then now() else paid_at end, pay_how=case when $9 then $10 else pay_how end where id=$1 returning *', [o.id, to, txt(b.why, 200), JSON.stringify(items), sub, total, 'done', d.no, cash, 'नकद']))[0]
      })
      let sent = false; if (to === 'accepted') { const [s] = await Q('select n from kirana_app.shops where id=$1', [d.shop]); sent = await quiet(waSend(o.ph, 'kirana_order_accepted', [s.n, o.no, money(o.total), `${SITE}/o/${o.id}`])) }
      return { order: out(o), sent }
    },
    async push(b, req) {
      const d = await device(req); if (!b.sub) return { key: (await keys()).publicKey }
      const e = String(b.sub.endpoint ?? ''), k = b.sub.keys ?? {}; need(e.length < 1000 && URL.canParse(e) && new URL(e).protocol === 'https:' && HOSTS.test(new URL(e).hostname) && /^[\w-]{80,100}={0,2}$/.test(k.p256dh) && /^[\w-]{20,30}={0,2}$/.test(k.auth), 'सूचना चालू नहीं हुई')
      await Q('insert into kirana_app.push(endpoint,shop,tok,sub) values($1,$2,$3,$4) on conflict(endpoint) do update set shop=$2,tok=$3,sub=$4,at=now()', [e, d.shop, d.tok, { endpoint: e, keys: { p256dh: k.p256dh, auth: k.auth } }]); return {}
    },
    async photo(b, req) {
      const d = await device(req), p = String(b.p ?? '').slice(0, 64); if (b.del) { await Q('delete from kirana_app.photos where shop=$1 and p=$2', [d.shop, p]); return {} }
      const x = Buffer.from(String(b.data ?? ''), 'base64'), h = x.subarray(0, 12).toString('latin1'), type = h.startsWith('\xff\xd8') ? 'image/jpeg' : h.startsWith('RIFF') && h.endsWith('WEBP') ? 'image/webp' : h.startsWith('\x89PNG') ? 'image/png' : ''; need(type && x.length < 4e5, 'फ़ोटो सही नहीं है')
      const [n] = await Q('select count(*)::int c from kirana_app.photos where shop=$1 and p<>$2', [d.shop, p]); need(n.c < 1000, 'एक दुकान में 1000 से ज़्यादा फ़ोटो नहीं रख सकते')
      const v = Date.now(); await Q('insert into kirana_app.photos(shop,p,type,data,v) values($1,$2,$3,$4,$5) on conflict(shop,p) do update set type=$3,data=$4,v=$5', [d.shop, p, type, x, v]); return { v }
    },
    /** ग्राहक वेबसाइट का पासवर्ड भूल गया: दुकानदार नया बनाकर देता है। पुराने लॉगिन बंद हो जाते हैं। */
    async cpass(b, req) {
      const d = await device(req), ph = String(b.ph ?? '').replace(/\D/g, '').slice(-10); need(/^[6-9]\d{9}$/.test(ph), '10 अंक का नंबर लिखें'); limit(req, 'cpass', 20)
      const pw = String(randomInt(1e7, 1e8)), salt = randomBytes(16).toString('hex'), h = scryptSync(pw, salt, 32).toString('hex')
      const [c] = await Q('update public.customers set pass=$3 where shop=$1 and mobile=$2 returning id', [d.shop, ph, `${salt}:${h}`]); need(c, 'इस नंबर से वेबसाइट पर कोई खाता नहीं है', 404)
      await Q(`delete from public.sessions where customer_id=$1`, [c.id]).catch(() => {}); return { pw, ph }
    },
    async ring(b, req) { limit(req, 'ring', 120); const id = String(b.id ?? ''); if (id.length > 8 && id.length < 80) { await ring(id); await payNote(id) } return {} },
  }
  const ADMIN = {
    async web(b) { const id = String(b.id); if (b.set) return saveWeb(id, b.set); const [s] = await Q('select slug, web from kirana_app.shops where id=$1', [id]); need(s, 'यह दुकान नहीं मिली', 404); return webOut(s) },
    pay: async b => { const id = String(b.id ?? ''); if (id) need((await Q('select 1 from kirana_app.shops where id=$1', [id])).length, 'यह दुकान नहीं मिली', 404); return b.set ? setPay(id, b.set) : getPay(id) },
    async wa(b) {
      if (b.off) { await Q(`delete from kirana_app.conf where k='wa'`); return { on: false } } const c = await waConf()
      if (b.test) { const p = String(b.test).replace(/\D/g, '').slice(-10); need(/^[6-9]\d{9}$/.test(p), '10 अंक का नंबर लिखें'); need(c, 'पहले सेव करें'); try { await waSend(p, 'kirana_new_order', [1, 'जाँच', '₹1']) } catch (e) { throw new Err(400, 'WhatsApp ने मना किया: ' + e.message) } return { on: true } }
      if (b.set) { need(KEY, 'सर्वर में PAY_KEY नहीं है', 503); const id = String(b.set.id ?? '').replace(/\D/g, ''), t = String(b.set.token ?? '').trim(); need(id.length >= 8, 'Phone number ID सिर्फ़ अंकों में होता है'); need(t.length > 50 || c, 'Access token पूरा डालें'); await Q(`insert into kirana_app.conf(k,v) values('wa',$1) on conflict(k) do update set v=excluded.v`, [{ id, sec: t ? seal({ token: t }) : c.sec }]); return { on: true, id } }
      return { on: !!c, id: c?.id ?? '' }
    },
  }
  const photo = async (shop, p) => (await Q('select type, data, v from kirana_app.photos where shop=$1 and p=$2', [shop, p]))[0]
  return { SHOP, ADMIN, giveSlug, fixSlugs, startRing, photo }
}
