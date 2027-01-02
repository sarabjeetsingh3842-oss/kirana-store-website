// दुकान की वेबसाइट का हिस्सा: प्रोफ़ाइल, छोटा नाम, पेमेंट की सेटिंग, ऑर्डर, सूचना और WhatsApp। पूरा समझौता CONTRACT.md में है।
import { rides } from './ride.mjs'
import { look, near, read, GOOD, SAME } from './vis.mjs'
import { permsOf } from './roles.mjs'
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import webpush from 'web-push'

export const SITE = (process.env.SITE_URL ?? '').replace(/\/$/, '')
/** लोगों को भेजे जाने वाले लिंक: ये पते सोए सर्वर को जगाकर फिर असली पेज खोलते हैं */
import { dues } from './due.mjs'
export const LINK = (process.env.LINK_SITE || SITE).replace(/\/$/, ''), LINK_APP = (process.env.LINK_APP ?? '').replace(/\/$/, '')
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
  for (let i = 0; i < t.length; i++) { const c = t[i]; if (c === '्') continue; const r = ROM[c]; if (r === undefined) { o += /[a-z0-9]/.test(c) ? c : ' '; continue } o += r; if (c >= 'क' && c <= 'ह' && t[i + 1] && /[क-ह ंँ]/.test(t[i + 1])) o += /[ंँ]/.test(t[i + 1]) ? 'a' : t[i + 1] === ' ' ? '' : 'a'; if (t[i - 1] === '्' && /[यरवतन]/.test(c) && (!t[i + 1] || t[i + 1] === ' ')) o += 'a' }
  return o.trim().replace(/\bstor\b/g, 'store').replace(/\bjanaral\b/g, 'general').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40).replace(/-$/, '')
}
/** वेबसाइट के डिज़ाइन और रंग। नाम CONTRACT.md में भी हैं। नई दुकान को बारी-बारी से अगला मिलता है। */
export const DESIGNS = { bazaar: ['बाज़ार', 'd8202a'], haveli: ['हवेली', '9c1f2e'], bagh: ['बाग़', '1e7a3c'], neel: ['नील', '2446c8'], kesar: ['केसर', 'e06a00'], gulab: ['गुलाब', 'c2256b'], sona: ['सोना', 'c9973a'], chandni: ['चाँदनी', '0b6e8f'] }
const BUYER = {
  accepted: ['ऑर्डर {no} स्वीकार हो गया', 'आपका बिल {amt} का है। बिल देखने के लिए यहाँ दबाएँ।'], rejected: ['ऑर्डर {no} नहीं लिया जा सका', 'कारण देखने के लिए यहाँ दबाएँ।'], packed: ['ऑर्डर {no} पैक हो गया', 'जल्दी आपके पास पहुँचेगा।'],
  out: ['ऑर्डर {no} निकल चुका है', 'सामान आपके पास आ रहा है।'], ready: ['ऑर्डर {no} तैयार है', 'दुकान से ले जाएँ।'], rider: ['ऑर्डर {no}: {rider} सामान लाएँगे', 'नक्शे पर देखने के लिए यहाँ दबाएँ।'], near: ['{rider} आपके दरवाज़े पर हैं', 'अपना 4 अंक का कोड उन्हें बताएँ।'],
  done: ['ऑर्डर {no} पहुँच गया', 'फ़ोटो और बिल देखने के लिए यहाँ दबाएँ।'], cancelled: ['ऑर्डर {no} रद्द हुआ', 'कारण देखने के लिए यहाँ दबाएँ।'],
}
const NO = new Set(['app', 'mail', 'admin', 'api', 'd', 'o', 's', 'pay', 'login', 'www', 'main'])

export function online({ Q, tx, Err, txt, device, limit }) {
  const need = (ok, m, c = 400) => { if (!ok) throw new Err(c, m) }
  const num = (v, max, what) => { const n = Number(String(v ?? '').replace(/[,\s₹]/g, '') || 0); need(Number.isFinite(n) && n >= 0 && n <= max, what + ' सही लिखें'); return r2(n) }
  /** नई या पुरानी दुकान को छोटा नाम देना, जो किसी और का न हो */
  async function giveSlug(q, id, name) { const base = slugOf(name) || 'dukan'; for (let i = 0; ; i++) { const s = i === 0 && base.length > 2 && !NO.has(base) ? base : `${base}-${i < 20 ? i + 1 : randomBytes(3).toString('hex')}`; const [x] = await q('insert into kirana_app.slugs(slug,shop) values($1,$2) on conflict do nothing returning slug', [s, id]); if (x) { await q('update kirana_app.shops set slug=$2 where id=$1', [id, s]); return s } } }
  /** दुकान का पता: अपना डोमेन जुड़ा हो तो naam.domain, वरना SITE/d/naam */
  let dom = { v: '', t: 0 }; const base = async () => { if (Date.now() - dom.t > 30000) dom = { v: (await Q(`select v from kirana_app.conf where k='domain'`))[0]?.v?.base ?? '', t: Date.now() }; return dom.v }
  const siteOf = (slug, b) => slug ? b ? `https://${slug}.${b}` : LINK ? `${LINK}/d/${slug}` : '' : ''
  /** जिन दुकानों का डिज़ाइन तय नहीं, उन्हें बारी-बारी से देना, ताकि सबकी वेबसाइट अलग दिखे */
  async function fixDesign() { await tx(async q => { await q('select pg_advisory_xact_lock(820270102)'); const K = Object.keys(DESIGNS), l = await q(`select id from kirana_app.shops where not web ? 'design' order by at, id`); let [{ c }] = await q(`select count(*)::int c from kirana_app.shops where web ? 'design'`); for (const s of l) { const k = s.id === 'main' ? K[0] : K[c++ % K.length]; await q('update kirana_app.shops set web = web || $2 where id=$1', [s.id, { design: k, color: DESIGNS[k][1] }]) } }) }
  async function fixSlugs() { for (const s of await Q('select id, n from kirana_app.shops where slug is null')) await tx(q => giveSlug(q, s.id, s.n)) }

  function webForm(b) {
    const T = k => b[k] === true, pins = String(b.pins ?? '').match(/\d{6}/g) ?? []
    return { off: T('off'), delivery: T('delivery'), pickup: T('pickup'), cod: T('cod'), online: T('online'), needStock: b.needStock === true, otp: b.otp !== false, about: txt(b.about, 300), hours: txt(b.hours, 80), fssai: String(b.fssai ?? '').replace(/\D/g, '').slice(0, 14), slots: txt(b.slots, 200), pins: pins.slice(0, 200).join(', '), fee: num(b.fee, 1000, 'डिलीवरी का पैसा'), freeAbove: num(b.freeAbove, 1e5, 'मुफ़्त डिलीवरी की रकम'), minOrder: num(b.minOrder, 1e5, 'सबसे छोटे ऑर्डर की रकम'), design: Object.hasOwn(DESIGNS, b.design) ? b.design : undefined, color: /^#?[0-9a-f]{6}$/i.test(b.color ?? '') ? b.color.toLowerCase().replace('#', '') : undefined, tag: b.tag === undefined ? undefined : txt(b.tag, 80), lang: LANGS.has(b.lang) ? b.lang : 'hi' }
  }
  const webOut = s => ({ delivery: true, pickup: true, cod: true, online: true, off: false, needStock: false, otp: true, about: '', hours: '', fssai: '', slots: '', pins: '', fee: 0, freeAbove: 0, minOrder: 0, lang: 'hi', tag: '', ...s.web, slug: s.slug, url: siteOf(s.slug, dom.v), designs: DESIGNS })
  async function webGet(id) { await base(); const [s] = await Q(`select slug, web, n, coalesce((select jsonb_object_agg(p, v) from kirana_app.photos f where f.shop = s.id and f.p in ('_logo','_cover')), '{}') as img from kirana_app.shops s where id=$1`, [id]); need(s, 'यह दुकान नहीं मिली', 404); return { ...webOut(s), img: s.img } }
  async function saveWeb(id, b) {
    const w = webForm(b), sl = String(b.slug ?? '').trim().toLowerCase(); need(w.delivery || w.pickup, 'घर पहुँचाना या दुकान से लेना, कम से कम एक चालू रखें'); need(w.cod || w.online, 'पैसे लेने का कम से कम एक तरीका चालू रखें')
    await tx(async q => {
      const [s] = await q('select slug from kirana_app.shops where id=$1 for update', [id]); need(s, 'यह दुकान नहीं मिली', 404)
      if (sl && sl !== s.slug) { need(/^[a-z0-9]([a-z0-9-]{1,38}[a-z0-9])$/.test(sl) && !NO.has(sl), 'लिंक का नाम छोटे अंग्रेज़ी अक्षर, अंक और - से बने, 3 से 40 अक्षर का'); const [o] = await q('insert into kirana_app.slugs(slug,shop) values($1,$2) on conflict(slug) do update set shop=excluded.shop where slugs.shop=excluded.shop returning slug', [sl, id]); need(o, 'यह लिंक नाम किसी और दुकान का है, दूसरा चुनें', 409); await q('update kirana_app.shops set slug=$2 where id=$1', [id, sl]) }
      await q('update kirana_app.shops set web = web || $2 where id=$1', [id, w])
    })
    return webGet(id)
  }

  /* पेमेंट गेटवे। गुप्त चाबी बंद करके रखी जाती है और वापस कभी नहीं भेजी जाती। */
  const SEC = { razorpay: 'key_secret', cashfree: 'secret' }
  async function getPay(shop) { const [p] = await Q('select kind, cfg, sec from kirana_app.pay where shop=$1', [shop]); return { kind: p?.kind ?? '', cfg: p?.cfg ?? {}, has: !!p?.sec } }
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
  async function push(shop, m, perm = 'ordok', only) {
    const k = await keys(), all = await Q(`select p.endpoint, p.sub, d.staff, l.tok link, t.d->>'r' r, t.d is not null ok, m.d shop from kirana_app.push p join kirana_app.devices d on d.tok = p.tok and not d.off left join kirana_app.staff_links l on l.shop = p.shop and l.staff = d.staff left join kirana_app.recs t on t.shop = p.shop and t.s = 'T' and t.id = d.staff left join kirana_app.recs m on m.shop = p.shop and m.s = 'M' and m.id = 'shop' where p.shop=$1`, [shop])
    const l = all.filter(x => only ? x.staff === only && x.ok && x.link : !x.staff || x.ok && x.link && permsOf(x.shop, x.r).has(perm))
    await Promise.all(l.map(x => webpush.sendNotification(x.sub, JSON.stringify(x.staff ? { ...m, url: m.url.replace(/^\/s\/[\w-]+/, '/s/' + x.link) } : m), { TTL: 3600, urgency: 'high', timeout: 15000, vapidDetails: { subject: SITE || 'https://localhost', publicKey: k.publicKey, privateKey: k.privateKey } }).catch(async e => { if (e.statusCode === 404 || e.statusCode === 410) await Q('delete from kirana_app.push where endpoint=$1', [x.endpoint]); else console.error('push', e.statusCode ?? e.message) })))
  }

  /* WhatsApp Business: एडमिन ने जोड़ा हो तभी संदेश अपने आप जाता है, वरना दुकानदार एक बार दबाकर भेजता है */
  const waConf = async () => (await Q(`select v from kirana_app.conf where k='wa'`))[0]?.v
  const GRAPH = process.env.GRAPH ?? 'https://graph.facebook.com/v24.0'
  const WAE = { 190: 'Token गलत है या उसका समय खत्म हो गया। Meta से नया token लेकर डालें।', 100: 'Phone number ID या token गलत है। दोनों Meta के API Setup पेज से दोबारा कॉपी करें।', 10: 'इस token को WhatsApp की इजाज़त नहीं है। token बनाते समय दोनों WhatsApp वाली permission चुनें।', 200: 'इस token को WhatsApp की इजाज़त नहीं है। token बनाते समय दोनों WhatsApp वाली permission चुनें।', 131030: 'यह नंबर Meta की To सूची में नहीं जुड़ा है। API Setup पेज पर इसे जोड़कर OTP से पक्का करें।' }
  async function graph(path, token, body) {
    const r = await fetch(`${GRAPH}/${path}`, { method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(20000), headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) }).catch(() => { throw new Error('WhatsApp से जवाब नहीं आया। थोड़ी देर बाद फिर करें।') })
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(WAE[j.error?.code] ?? j.error?.message ?? 'WhatsApp ' + r.status); return j
  }
  /* फ्री ट्रायल: Meta का टेस्ट नंबर, चुनी हुई 5 तक दुकानें। दुकानदार "Hi" भेजे तो 24 घंटे सादा संदेश फ्री जाता है। ग्राहक को इससे नहीं जाता। */
  async function waTrial(o) {
    const c = await waConf(); if (!c?.trial || !KEY || !c.shops.includes(o.shop)) return false
    try { await graph(c.id + '/messages', unseal(c.sec).token, { messaging_product: 'whatsapp', recipient_type: 'individual', to: '91' + o.ph, type: 'text', text: { body: `नया ऑनलाइन ऑर्डर ${o.no}\nग्राहक: ${o.name}\nसामान: ${o.c}\nरकम: ${money(o.total)}\n\nखोलकर स्वीकार करें:\n${LINK_APP}/s/${o.link}?o=${o.id}` } }); await Q(`delete from kirana_app.conf where k='wa_err'`); return true }
    catch (e) { await Q(`insert into kirana_app.conf(k,v) values('wa_err',$1) on conflict(k) do update set v=excluded.v`, [{ at: Date.now(), ph: o.ph, m: e.message }]); throw e }
  }
  async function waSend(ph, name, vals) {
    const c = await waConf(); if (!c || c.trial || !KEY) return false
    const r = await fetch(`${GRAPH}/${c.id}/messages`, { method: 'POST', signal: AbortSignal.timeout(20000), headers: { Authorization: 'Bearer ' + unseal(c.sec).token, 'Content-Type': 'application/json' }, body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to: '91' + ph, type: 'template', template: { name, language: { code: 'hi' }, components: [{ type: 'body', parameters: vals.map(v => ({ type: 'text', text: String(v).replace(/\s+/g, ' ').slice(0, 300) || '-' })) }] } }) })
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error?.message ?? 'WhatsApp ' + r.status) } return true
  }
  /** फ्री ट्रायल: दुकानदार ने पिछले 24 घंटे में Hi भेजा हो तो उधार का हाल भी उसके WhatsApp पर */
  async function waShop(shop, ph, body) {
    const c = await waConf(); if (!c?.trial || !KEY || !c.shops.includes(shop)) return false; const [h] = await Q('select v from kirana_app.conf where k=$1', ['wa_hi:' + shop]); if (!h || Date.now() - h.v.at > 864e5) return false
    return quiet(graph(c.id + '/messages', unseal(c.sec).token, { messaging_product: 'whatsapp', recipient_type: 'individual', to: '91' + ph, type: 'text', text: { body } }).then(() => true))
  }
  const waReal = async () => { const c = await waConf(); return !!c && !c.trial && !!KEY }
  const quiet = p => p.catch(e => { console.error('whatsapp', e.message); return false })

  /** नया ऑर्डर: एक बार तुरंत, फिर 3 और 10 मिनट पर याद, जब तक दुकानदार जवाब न दे */
  async function ring(only) {
    const l = await Q(`update kirana_app.orders o set rung=rung+1, rung_at=now() from kirana_app.shops s where s.id=o.shop and s.active and o.status='new' and o.at > now() - interval '1 day' and (o.rung=0 or (o.rung=1 and o.rung_at < now() - interval '3 minutes') or (o.rung=2 and o.rung_at < now() - interval '7 minutes')) and ($1::text is null or o.id=$1) returning o.id, o.shop, o.no, o.name, o.total, o.rung, jsonb_array_length(o.items) c, s.link, s.ph`, [only ?? null])
    await Promise.all(l.flatMap(o => [push(o.shop, { title: `नया ऑर्डर ${money(o.total)}`, body: `${o.name}, ${o.c} सामान। दबाकर स्वीकार करें।`, url: `/s/${o.link}?o=${o.id}`, tag: 'o' + o.id }).catch(e => console.error('push', e.message)), ...(o.rung === 1 ? [quiet(waSend(o.ph, 'kirana_new_order', [o.no, o.name, money(o.total)])), quiet(waTrial(o))] : [])]))
  }
  /** पेमेंट या पेमेंट का नंबर आया: हर बदलाव पर एक बार सूचना */
  async function payNote(id) {
    const [o] = await Q(`update kirana_app.orders o set told=(o.paid::text || ':' || o.pay_ref) from kirana_app.shops s where s.id=o.shop and o.id=$1 and o.status in ('accepted','packed','out') and (o.paid or o.pay_ref <> '') and o.pay_how <> 'दुकान' and o.told <> (o.paid::text || ':' || o.pay_ref) returning o.shop, o.no, o.paid, o.total, s.link`, [id])
    if (o) await push(o.shop, { title: o.paid ? `ऑर्डर ${o.no}: ${money(o.total)} मिल गए` : `ऑर्डर ${o.no}: ग्राहक ने पेमेंट का नंबर भेजा`, body: o.paid ? 'पेमेंट आ गया है।' : 'खाते में देखकर "पैसा मिल गया" दबाएँ।', url: `/s/${o.link}?o=${id}`, tag: 'p' + id })
  }
  /** ग्राहक ने वेबसाइट पर सूचना चालू की हो तो उसके डिवाइस पर, उसी की भाषा में, अपने आप */
  const words = new Map(), word = async (l, t) => { if (!words.has(l)) words.set(l, await readFile(new URL(`./public/i18n/${LANGS.has(l) ? l : 'hi'}.json`, import.meta.url), 'utf8').then(JSON.parse).catch(() => ({}))); return words.get(l)[t] ?? t }
  async function tellBuyer(o, ev) {
    const m = BUYER[ev ?? (o.status === 'out' && o.mode === 'pickup' ? 'ready' : o.status)]; if (!m) return; const l = await Q('select endpoint, sub, lang from kirana_app.buyer_push where ord=$1 limit 20', [o.id]); if (!l.length) return
    const [s] = await Q('select n from kirana_app.shops where id=$1', [o.shop]), k = await keys()
    await Promise.all(l.map(async x => {
      if (!URL.canParse(x.endpoint) || new URL(x.endpoint).protocol !== 'https:' || !HOSTS.test(new URL(x.endpoint).hostname) || x.sub?.endpoint !== x.endpoint) return
      const f = t => t.replace('{no}', o.no).replace('{amt}', money(o.total)).replace('{why}', o.why).replace('{rider}', o.rider_n).trim(), b = ev === 'near' && !o.otp ? 'सामान लेने के लिए तैयार रहें।' : m[1]
      await webpush.sendNotification(x.sub, JSON.stringify({ t: `${s.n}: ${f(await word(x.lang, m[0]))}`, b: o.why && o.status === 'rejected' ? o.why : f(await word(x.lang, b)), u: `${LINK}/o/${o.id}` }), { TTL: 86400, urgency: 'high', timeout: 15000, vapidDetails: { subject: SITE || 'https://localhost', publicKey: k.publicKey, privateKey: k.privateKey } }).catch(async e => { if (e.statusCode === 404 || e.statusCode === 410) await Q('delete from kirana_app.buyer_push where endpoint=$1', [x.endpoint]); else console.error('buyer push', e.statusCode ?? e.message) })
    }))
  }
  let on = false; const startRing = () => { if (on) return; on = true; keys().catch(e => console.error('vapid', e.message)); const go = () => { ring().catch(e => console.error('ring', e.message)); due.sweep().catch(e => console.error('sweep', e.message)); ride.sweep().catch(e => console.error('ride', e.message)) }; go(); setInterval(go, 60000).unref() }

  const out = o => ({ id: o.id, no: o.no, rev: +o.rev, at: +o.at, name: o.name, ph: o.ph, ad: o.ad, pin: o.pin, mode: o.mode, slot: o.slot, pay: o.pay, items: o.items, sub: +o.sub, ship: +o.ship, total: +o.total, note: o.note, lang: o.lang, status: o.status, why: o.why, paid: o.paid, how: o.pay_how, pat: o.paid_at ? +o.paid_at : 0, ref: o.pay_ref, dev: o.dev, proof: +o.proof, pv: +(o.pv ?? 0), pchk: o.pchk ?? '', pwhy: o.pwhy ?? '', rider: o.rider ?? null, rn: o.rider_n ?? '', rph: o.rider_ph ?? '', rat: o.rider_at ? +o.rider_at : 0, rok: !!o.rider_ok, near: o.near_at ? +o.near_at : 0, code: !!o.otp, cok: o.otp_ok ?? null, lat: o.lat ?? null, lng: o.lng ?? null, url: LINK ? `${LINK}/o/${o.id}` : '' })
  const NEXT = { new: ['accepted', 'rejected'], accepted: ['packed', 'out', 'done', 'cancelled'], packed: ['out', 'done', 'cancelled'], out: ['done', 'cancelled'] }
  const pic = b => { const x = Buffer.from(String(b.data ?? ''), 'base64'), h = x.subarray(0, 12).toString('latin1'), type = h.startsWith('\xff\xd8') ? 'image/jpeg' : h.startsWith('RIFF') && h.endsWith('WEBP') ? 'image/webp' : h.startsWith('\x89PNG') ? 'image/png' : ''; need(type && x.length < 4e5, 'फ़ोटो सही नहीं है'); return { x, type } }
  /** कर्मचारी के फ़ोन पर वही चले जो उसके रोल में है। d.p न हो तो मालिक का डिवाइस है। */
  const may = async (req, ...k) => { const d = await device(req); need(!d.p || k.some(x => d.p.has(x)), 'यह काम आपके रोल में नहीं है', 403); return d }
  const due = dues({ Q, tx, Err, txt, limit, may, push, money, unseal, LINK_APP, keys, HOSTS, SITE, waSend: (...a) => quiet(waSend(...a)), waShop })
  const ride = rides({ Q, tx, Err, txt, limit, may, push, tell: tellBuyer, out, permsOf, LINK_APP })
  const SHOP = {
    ...due.SHOP, ...ride.SHOP,
    async web(b, req) { const d = await may(req, 'web'); return b.set ? saveWeb(d.shop, b.set) : webGet(d.shop) },
    async pay(b, req) { const d = await may(req); return b.set ? setPay(d.shop, b.set) : getPay(d.shop) },
    /** rev के बाद बदले ऑर्डर। पहली बार: सारे खुले और पिछले 30 दिन के। */
    async orders(b, req) {
      const d = await may(req, 'ord'), rev = Number.isSafeInteger(b.rev) ? Math.max(0, b.rev) : 0
      const l = rev ? await Q('select * from kirana_app.orders where shop=$1 and rev > $2 order by rev limit 300', [d.shop, rev]) : await Q(`select * from (select * from kirana_app.orders where shop=$1 and (status in ('new','accepted','packed','out') or at > now() - interval '30 days') order by (status in ('new','accepted','packed','out')) desc, at desc limit 500) x order by rev`, [d.shop])
      return { orders: l.filter(o => !d.p || d.p.has('ordok') || !['new', 'rejected'].includes(o.status)).map(out), rev: l.length ? +l.at(-1).rev : rev, no: d.no, seq: +(await Q('select seq from kirana_app.shops where id=$1', [d.shop]))[0].seq }
    },
    async order(b, req) {
      const to = String(b.to ?? ''), d = await may(req, ['packed', 'out', 'done'].includes(to) ? 'ord' : 'ordok')
      const o = await tx(async q => {
        const [o] = await q('select * from kirana_app.orders where id=$1 and shop=$2 for update', [String(b.id), d.shop]); need(o, 'यह ऑर्डर नहीं मिला', 404)
        if (to === 'paid' || to === 'unpaid') { need(!['new', 'rejected', 'cancelled', 'done'].includes(o.status), 'इस ऑर्डर में यह नहीं बदल सकता'); need(to === 'paid' || !['razorpay', 'cashfree'].includes(o.pay_how), 'यह पैसा गेटवे से आया है, इसे नहीं हटा सकते'); return (await q(`update kirana_app.orders set paid=$2, paid_at=case when $2 then now() end, pay_how=case when $2 then $3 else $4 end, told=case when $2 then 'true:' || pay_ref else told end where id=$1 returning *`, [o.id, to === 'paid', o.pay_how || ((await q('select kind from kirana_app.pay where shop=$1', [d.shop]))[0]?.kind === 'upi' ? 'upi' : 'दुकान'), '']))[0] }
        need(NEXT[o.status]?.includes(to), o.status === 'cancelled' ? 'ग्राहक ने यह ऑर्डर रद्द कर दिया है' : 'यह ऑर्डर पहले ही बदल चुका है', 409); let { items, sub, total } = o
        if (to === 'accepted' && b.q && typeof b.q === 'object') {
          items = items.map(i => { const n = Object.hasOwn(b.q, i.id) ? Number(b.q[i.id]) : i.q; need(Number.isFinite(n) && n >= 0 && n <= i.q, 'मात्रा सिर्फ़ घटा सकते हैं'); return { ...i, q: Math.round(n * 1000) / 1000, amt: r2(n * i.r) } }).filter(i => i.q > 0); need(items.length, 'कुछ भी नहीं दे सकते तो "मना करें" दबाएँ'); sub = r2(items.reduce((a, i) => a + i.amt, 0)); total = r2(sub + Number(o.ship))
        }
        need(!['out', 'done'].includes(to) || !d.p || d.p.has('ordok') || o.rider === null || o.rider === d.staff, 'यह ऑर्डर किसी और के पास है', 403)
        let cok = null; if (to === 'done' && o.otp) { const c = String(b.otp ?? '').trim(); cok = c === o.otp; if (!cok) { need(!c, 'कोड गलत है। ग्राहक के ऑर्डर पेज पर लिखा 4 अंक का कोड डालें।', 422); need(b.nocode === true, 'ग्राहक से 4 अंक का कोड लेकर डालें', 422) } }
        if (to === 'done') need(o.pay === 'cod' || o.paid || b.cash === true, 'पहले "पैसा मिल गया" दबाएँ, या ग्राहक के पेमेंट का इंतज़ार करें')
        const cash = to === 'done' && !o.paid, np = to === 'done' && o.mode === 'delivery' && !+o.proof && o.pchk !== 'ask'; need(!np || b.np === true, 'पहले पहुँचाए हुए सामान की फ़ोटो लें'); if (np) await q("update kirana_app.orders set pchk='none' where id=$1", [o.id])
        return (await q('update kirana_app.orders set status=$2, why=$3, items=$4, sub=$5, total=$6, dev=case when $2=$7 then $8::int else dev end, paid=paid or $9, paid_at=case when $9 then now() else paid_at end, pay_how=case when $9 then $10 else pay_how end, otp_ok=case when $2=$7 then $11::boolean else otp_ok end where id=$1 returning *', [o.id, to, txt(b.why, 200), JSON.stringify(items), sub, total, 'done', d.no, cash, 'नकद', cok]))[0]
      })
      if (!['paid', 'unpaid'].includes(to)) tellBuyer(o).catch(e => console.error('buyer push', e.message))
      if (to === 'done') { const [s] = await Q('select n from kirana_app.shops where id=$1', [d.shop]); return { order: out(o), sent: await quiet(waSend(o.ph, 'kirana_order_delivered', [s.n, o.no, `${LINK}/o/${o.id}`])) } }
      let sent = false; if (to === 'accepted') { const [s] = await Q('select n from kirana_app.shops where id=$1', [d.shop]); sent = await quiet(waSend(o.ph, 'kirana_order_accepted', [s.n, o.no, money(o.total), `${LINK}/o/${o.id}`])) }
      return { order: out(o), sent }
    },
    /** WhatsApp फ्री ट्रायल: यह दुकान चुनी है या नहीं, और "Hi" आखिरी बार कब भेजा */
    async wahi(b, req) {
      const d = await device(req), c = await waConf(); if (!c?.trial || !c.shops.includes(d.shop) || d.staff) return { on: false }
      if (b.hi) await Q(`insert into kirana_app.conf(k,v) values($1,$2) on conflict(k) do update set v=excluded.v`, ['wa_hi:' + d.shop, { at: Date.now() }])
      return { on: true, num: c.num, hi: (await Q('select v from kirana_app.conf where k=$1', ['wa_hi:' + d.shop]))[0]?.v.at ?? 0 }
    },
    async push(b, req) {
      const d = await may(req, 'ord'); if (!b.sub) return { key: (await keys()).publicKey }
      const e = String(b.sub.endpoint ?? ''), k = b.sub.keys ?? {}; need(e.length < 1000 && URL.canParse(e) && new URL(e).protocol === 'https:' && HOSTS.test(new URL(e).hostname) && /^[\w-]{80,100}={0,2}$/.test(k.p256dh) && /^[\w-]{20,30}={0,2}$/.test(k.auth), 'सूचना चालू नहीं हुई')
      await Q('insert into kirana_app.push(endpoint,shop,tok,sub) values($1,$2,$3,$4) on conflict(endpoint) do update set shop=$2,tok=$3,sub=$4,at=now()', [e, d.shop, d.tok, { endpoint: e, keys: { p256dh: k.p256dh, auth: k.auth } }]); return {}
    },
    /** सामान पहुँचाने की फ़ोटो। पहुँचने के बाद भी लगा या बदल सकते हैं। */
    async proof(b, req) {
      const d = await may(req, 'ord'), { x, type } = pic(b), id = String(b.id), get = (q, l = '') => q('select * from kirana_app.orders where id=$1 and shop=$2' + l, [id, d.shop]).then(([o]) => { need(o, 'यह ऑर्डर नहीं मिला', 404); need(['accepted', 'packed', 'out', 'done'].includes(o.status), 'इस ऑर्डर में फ़ोटो नहीं लग सकती', 409); return o })
      const o0 = await get(Q), names = o0.items.filter(i => i.q > 0).map(i => i.n), r = await look(x, names); let bad = '', like = ''
      if (r) {
        const old = await Q("select p.ord, p.h from kirana_app.proofs p join kirana_app.orders o on o.id=p.ord where o.shop=$1 and p.ord<>$2 and p.h is not null order by p.at desc limit 300", [d.shop, id])
        if (old.some(p => near(p.h, r.h) <= 2)) bad = 'dup'; else if (r.good < GOOD) { bad = 'thing'; like = r.like } else if (r.bag > .5) bad = 'bag'
        else if (r.same !== null && r.same < SAME) { const codes = (Array.isArray(b.codes) ? b.codes : []).slice(0, 20).map(String); if (!read(b.txt, names) && !(codes.length && (await Q("select 1 from kirana_app.recs where shop=$1 and s='P' and id=any($2) and d->>'code'=any($3) limit 1", [d.shop, o0.items.map(i => i.id), codes]))[0])) bad = 'item' }
      }
      return tx(async q => {
        const o = await get(q, ' for update'), n = o.ptry + (bad && !b.again ? 1 : 0), can = n >= 2 && bad !== 'dup', force = b.force === true && can
        if (bad && !force) return { order: out((await q('update kirana_app.orders set ptry=$2 where id=$1 returning *', [id, n]))[0]), bad, like, can }
        const v = Date.now(), ok = !bad && !!r; await q('insert into kirana_app.proofs(ord,type,data,h,v) values($1,$2,$3,$4,$5) on conflict(ord) do update set type=$2, data=$3, h=$4, v=$5, at=now()', [id, type, x, r?.h ?? null, v])
        return { order: out((await q('update kirana_app.orders set proof=$2, pchk=$3, pwhy=$4, ptry=$5, pv=$6 where id=$1 returning *', [id, ok ? v : 0, ok ? 'ok' : 'ask', bad ? bad + '|' + like : '', n, v]))[0]) }
      })
    },
    /** मालिक ने फ़ोटो देखी: सही है तो ग्राहक को दिखे, गलत है तो हट जाए */
    async proofok(b, req) {
      const d = await may(req, 'ordok'); return tx(async q => { const [o] = await q("select * from kirana_app.orders where id=$1 and shop=$2 and pchk='ask' for update", [String(b.id), d.shop]); need(o, 'इस फ़ोटो का फ़ैसला हो चुका है', 409)
        const [p] = b.ok === true ? await q('update kirana_app.proofs set v=$2 where ord=$1 returning v', [o.id, Date.now()]) : (await q('delete from kirana_app.proofs where ord=$1', [o.id]), []); return { order: out((await q("update kirana_app.orders set proof=$2, pchk=$3, pwhy='' where id=$1 returning *", [o.id, p ? +p.v : 0, p ? 'ok' : 'none']))[0]) } })
    },
    /** ऐप में सामान की फ़ोटो: वेबसाइट का पता और दुकान की अपनी फ़ोटो */
    async pics(b, req) { const d = await device(req); return { site: SITE, own: Object.fromEntries((await Q("select p, v from kirana_app.photos where shop=$1 and p not like '\\_%'", [d.shop])).map(x => [x.p, +x.v])) } },
    async photo(b, req) {
      const p = String(b.p ?? '').slice(0, 64), d = await may(req, 'web', ...(p.startsWith('_') ? [] : ['add'])); if (b.del) { await Q('delete from kirana_app.photos where shop=$1 and p=$2', [d.shop, p]); return {} }
      const { x, type } = pic(b)
      const [n] = await Q('select count(*)::int c from kirana_app.photos where shop=$1 and p<>$2', [d.shop, p]); need(n.c < 1000, 'एक दुकान में 1000 से ज़्यादा फ़ोटो नहीं रख सकते')
      const v = Date.now(); await Q('insert into kirana_app.photos(shop,p,type,data,v) values($1,$2,$3,$4,$5) on conflict(shop,p) do update set type=$3,data=$4,v=$5', [d.shop, p, type, x, v]); const r = p.startsWith('_') ? null : await look(x); return { v, ...(r && r.good < .5 ? { odd: r.like || '?' } : {}) }
    },
    async ring(b, req) { limit(req, 'ring', 120); const id = String(b.id ?? ''); if (id.length > 8 && id.length < 80) { await ring(id); await payNote(id) } return {} },
  }
  const ADMIN = {
    async web(b) { const id = String(b.id); return b.set ? saveWeb(id, b.set) : webGet(id) },
    pay: async b => { const id = String(b.id ?? ''); need(id && (await Q('select 1 from kirana_app.shops where id=$1', [id])).length, 'यह दुकान नहीं मिली', 404); return b.set ? setPay(id, b.set) : getPay(id) },
    /** एक बार की सेटिंग: अपना डोमेन और ग्राहक का Google लॉगिन */
    async site(b) {
      const put = (k, v) => v ? Q('insert into kirana_app.conf(k,v) values($1,$2) on conflict(k) do update set v=excluded.v', [k, v]) : Q('delete from kirana_app.conf where k=$1', [k])
      if (b.base !== undefined) { const v = txt(b.base, 100).toLowerCase().replace(/^https?:\/\//, '').replace(/^(www|\*)\./, '').replace(/[/.]+$/, ''); need(!v || /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,20}$/.test(v) && !v.endsWith('onrender.com'), 'डोमेन सही लिखें, जैसे meridukan.in'); await put('domain', v && { base: v }); dom.t = 0 }
      if (b.google !== undefined) { const v = txt(b.google, 200); need(!v || /^[\w-]+\.apps\.googleusercontent\.com$/.test(v), 'Client ID .apps.googleusercontent.com पर खत्म होता है'); await put('google', v && { client_id: v }) }
      const c = Object.fromEntries((await Q(`select k, v from kirana_app.conf where k in ('domain','google')`)).map(x => [x.k, x.v])); return { base: c.domain?.base ?? '', google: c.google?.client_id ?? '', site: SITE }
    },
    async wa(b) {
      if (b.off) { await Q(`delete from kirana_app.conf where k in ('wa','wa_err')`); return { on: false } } const c = await waConf()
      const view = async v => { const r = await Q(`select k, v from kirana_app.conf where k='wa_err' or k like 'wa_hi:%'`); return { on: !!v, id: v?.id ?? '', trial: !!v?.trial, num: v?.num ?? '', shops: v?.shops ?? [], err: r.find(x => x.k === 'wa_err')?.v ?? null, hi: Object.fromEntries(r.filter(x => x.k !== 'wa_err').map(x => [x.k.slice(6), x.v.at])) } }
      if (b.test) { const p = String(b.test).replace(/\D/g, '').slice(-10); need(/^[6-9]\d{9}$/.test(p), '10 अंक का नंबर लिखें'); need(c, 'पहले सेव करें'); try { if (c.trial) await graph(c.id + '/messages', unseal(c.sec).token, { messaging_product: 'whatsapp', to: '91' + p, type: 'template', template: { name: 'hello_world', language: { code: 'en_US' } } }); else await waSend(p, 'kirana_new_order', [1, 'जाँच', '₹1']) } catch (e) { throw new Err(400, 'WhatsApp ने मना किया: ' + e.message) } return { on: true } }
      if (b.set) { need(KEY, 'सर्वर में PAY_KEY नहीं है', 503); const id = String(b.set.id ?? '').replace(/\D/g, ''), t = String(b.set.token ?? '').trim(); need(id.length >= 8, 'Phone number ID सिर्फ़ अंकों में होता है'); need(t.length > 50 || !t && c, 'Access token पूरा डालें')
        const trial = b.set.trial === true, pick = [...new Set((Array.isArray(b.set.shops) ? b.set.shops : []).map(String))]; if (trial) { need(pick.length, 'कम से कम एक दुकान चुनें'); need(pick.length <= 5, 'फ्री ट्रायल में 5 तक दुकानें चुन सकते हैं'); need((await Q('select 1 from kirana_app.shops where id = any($1)', [pick])).length === pick.length, 'यह दुकान नहीं मिली', 404) }
        let num = ''; try { num = String((await graph(id + '?fields=display_phone_number', t || unseal(c.sec).token)).display_phone_number ?? '').replace(/\D/g, '') } catch (e) { throw new Err(400, e.message) } need(!trial || num, 'इस ID का नंबर नहीं मिला')
        const v = { id, sec: t ? seal({ token: t }) : c.sec, num, ...(trial ? { trial, shops: pick } : {}) }; await Q(`delete from kirana_app.conf where k='wa_err'`); await Q(`insert into kirana_app.conf(k,v) values('wa',$1) on conflict(k) do update set v=excluded.v`, [v]); return view(v) }
      return view(c)
    },
  }
  const photo = async (shop, p) => (await Q('select type, data, v from kirana_app.photos where shop=$1 and p=$2', [shop, p]))[0]
  /** जाँच बाकी हो तो फ़ोटो सिर्फ़ दुकान के ऐप को मिले: v उसी को पता है */
  const proof = async (id, v) => (await Q('select p.type, p.data from kirana_app.proofs p join kirana_app.orders o on o.id=p.ord where p.ord=$1 and (o.proof>0 or p.v=$2)', [id, /^\d{13}$/.test(v) ? v : -1]))[0]
  /** पुरानी फ़ोटो की भी एक बार जाँच: साफ़ गलत हो तो ग्राहक से हटे और मालिक को दिखे */
  async function recheck() { for (;;) { const [o] = await Q('select o.id, o.items, p.data, p.v from kirana_app.orders o join kirana_app.proofs p on p.ord=o.id where o.proof>0 and o.pchk is null order by o.at desc limit 1'); if (!o) return; const r = await look(o.data); if (!r) return; const bad = r.good < .5, v = Date.now(); await tx(async q => { await q('update kirana_app.proofs set h=$2, v=$3 where ord=$1', [o.id, r.h, v]); await q('update kirana_app.orders set pchk=$2, pwhy=$3, proof=case when $4 then 0 else proof end, pv=$5 where id=$1 and pchk is null', [o.id, bad ? 'ask' : 'ok', bad ? 'thing|' + r.like : '', bad, v]) }) } }
  return { due, waReal, SHOP, ADMIN, giveSlug, fixSlugs, fixDesign, startRing, recheck, photo, proof, base, siteOf }
}
