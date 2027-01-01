// ग्राहक का उधार पेज: /u/<गुप्त लिंक>। बाकी रकम, पैसे देने का तरीका, "दे दिए" और "अभी नहीं दे सकते"।
// हर जवाब दुकान के 'R' रिकॉर्ड में जाता है, इसलिए हिस्ट्री हर डिवाइस पर और बिना नेट भी दिखती है।
import { randomBytes } from 'node:crypto'
import QR from 'qrcode'
import webpush from 'web-push'
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100, rid = k => k + randomBytes(9).toString('base64url')
export const balOf = c => r2((Array.isArray(c?.L) ? c.L : []).reduce((a, x) => a + (Number(x.g) || 0) - (Number(x.r) || 0), 0))
/** बाकी चुकाने की तय तारीख (ऐप के logic.ts byOf जैसा) */
export const byOf = c => { if (!c?.by || balOf(c) <= 0) return ''; let b = 0; for (const e of [...c.L].sort((x, y) => x.at - y.at)) { b = r2(b + (+e.g || 0) - (+e.r || 0)); if (b <= 0 && e.at > (c.bt ?? 0)) return '' } return c.by }
const ist = (n = 0) => new Date(Date.now() + 198e5 + n * 864e5).toISOString().slice(0, 10), dmy = s => new Date(s + 'T00:00:00Z').toLocaleDateString('hi-IN-u-nu-latn', { day: 'numeric', month: 'short', timeZone: 'UTC' })
export const NAMES = { upi: 'UPI', razorpay: 'Razorpay', cashfree: 'Cashfree', link: 'ऑनलाइन लिंक' }
const HOW = new Set(['UPI', 'नकद', 'बैंक', 'ऑनलाइन लिंक']), DAY = 864e5

/** गेटवे: लिंक बनाना, और गेटवे से ही पूछना कि पैसा आया या नहीं (वेबसाइट के server/pay.js जैसा) */
export function gates(unseal) {
  const RZ = process.env.RZP_API ?? 'https://api.razorpay.com/v1/payment_links', CF = t => process.env.CF_API ?? `https://${t ? 'sandbox' : 'api'}.cashfree.com/pg/links`
  const ask = async (url, o) => { const r = await fetch(url, { ...o, signal: AbortSignal.timeout(12000) }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(`gateway ${r.status} ${String(j.error?.description || j.message || '').slice(0, 200)}`); return j }
  const rz = p => ({ Authorization: 'Basic ' + Buffer.from(`${p.cfg.key_id}:${unseal(p.sec).key_secret}`).toString('base64'), 'Content-Type': 'application/json' }), cf = p => ({ 'x-client-id': p.cfg.app_id, 'x-client-secret': unseal(p.sec).secret, 'x-api-version': '2025-01-01', 'Content-Type': 'application/json' }), ref = () => 'due-' + randomBytes(9).toString('hex')
  return {
    razorpay: {
      async make(p, x) { const r = await ask(RZ, { method: 'POST', headers: rz(p), body: JSON.stringify({ amount: Math.round(x.amt * 100), currency: 'INR', reference_id: ref(), description: `${x.shop} udhaar`, customer: { name: x.n, ...(x.ph ? { contact: '+91' + x.ph } : {}) }, notify: { sms: false, email: false }, reminder_enable: false, callback_url: x.back, callback_method: 'get' }) }); return { link: r.id, url: r.short_url } },
      async check(p, L) { const r = await ask(`${RZ}/${encodeURIComponent(L.link)}`, { headers: rz(p) }); return { paid: r.status === 'paid' && r.amount_paid >= Math.round(L.amt * 100), over: ['expired', 'cancelled'].includes(r.status), ref: r.payments?.[0]?.payment_id || r.id } },
      cancel: (p, L) => ask(`${RZ}/${encodeURIComponent(L.link)}/cancel`, { method: 'POST', headers: rz(p) }),
    },
    cashfree: {
      async make(p, x) { const r = await ask(CF(p.cfg.test), { method: 'POST', headers: cf(p), body: JSON.stringify({ link_id: ref(), link_amount: x.amt, link_currency: 'INR', link_purpose: `${x.shop} udhaar`.slice(0, 500), customer_details: { customer_phone: x.ph, customer_name: x.n }, link_notify: { send_sms: false, send_email: false }, link_meta: { return_url: x.back } }) }); return { link: r.link_id, url: r.link_url } },
      async check(p, L) { const r = await ask(`${CF(p.cfg.test)}/${encodeURIComponent(L.link)}`, { headers: cf(p) }); return { paid: r.link_status === 'PAID' && +r.link_amount_paid >= L.amt, over: ['EXPIRED', 'CANCELLED'].includes(r.link_status), ref: String(r.cf_link_id || r.link_id) } },
      cancel: (p, L) => ask(`${CF(p.cfg.test)}/${encodeURIComponent(L.link)}/cancel`, { method: 'POST', headers: cf(p) }),
    },
  }
}

export function dues({ Q, tx, Err, txt, limit, may, push, money, unseal, LINK_APP, keys, HOSTS, SITE, waSend, waShop }) {
  const need = (ok, m, c = 400) => { if (!ok) throw new Err(c, m) }, GATE = gates(unseal), asked = new Map()
  async function find(t, q = Q) { const k = String(t ?? ''), [r] = /^[\w-]{22,40}$/.test(k) ? await q(`select r.shop, r.id, r.d, s.n, s.ph, s.link, s.active, m.d->>'upi' upi from kirana_app.recs r join kirana_app.shops s on s.id=r.shop left join kirana_app.recs m on m.shop=r.shop and m.s='M' and m.id='shop' where r.s='C' and r.d->>'lk'=$1`, [k]) : []; need(r, 'यह खाता नहीं मिला। दुकान से नया लिंक माँगें।', 404); return r }
  /** दुकान का जोड़ा हुआ तरीका। गेटवे न हो पर दुकान की UPI ID हो तो वही। */
  async function way(shop, upi, n) { const [p] = await Q('select kind, cfg, sec from kirana_app.pay where shop=$1', [shop]); if (p?.kind === 'off') return null; if (p && (p.kind === 'upi' ? p.cfg.vpa : p.kind === 'link' ? /^https:\/\//.test(p.cfg.url) : GATE[p.kind] && p.sec)) return p; return /^[\w.-]{2,}@[a-zA-Z][\w.-]+$/.test(upi ?? '') ? { kind: 'upi', cfg: { vpa: upi, name: n } } : null }
  const upiUrl = (c, a) => `upi://pay?pa=${encodeURIComponent(c.vpa)}&pn=${encodeURIComponent(c.name || '')}&am=${a.toFixed(2)}&cu=INR&tn=Udhaar`

  /** दुकान के रिकॉर्ड बदलना: दुकान की लाइन रोककर, ताकि sync से न टकराए। f को (q, put, get) मिलता है। */
  const edit = (shop, f) => tx(async q => {
    const [s] = await q('select seq from kirana_app.shops where id=$1 for update', [shop]); let seq = BigInt(s.seq)
    const put = (t, d) => q('insert into kirana_app.recs(shop,s,id,d,seq) values($1,$2,$3,$4,$5) on conflict(shop,s,id) do update set d=excluded.d, seq=excluded.seq', [shop, t, d.id, JSON.stringify(d).replaceAll('\\u0000', ''), String(++seq)]), get = async (t, id) => (await q('select d from kirana_app.recs where shop=$1 and s=$2 and id=$3', [shop, t, id]))[0]?.d
    const r = await f(q, put, get); await q('update kirana_app.shops set seq=$2 where id=$1', [shop, String(seq)]); return r
  })
  /** पैसा खाते में जमा और रोज़ के हिसाब में। नकद गल्ले में, बाकी बैंक में गिना जाता है। */
  async function credit(put, get, c, a, how, ref) { const o = await get('C', c); need(o, 'यह खाता नहीं मिला', 404); const at = Date.now(), e = { at, t: how + (HOW.has(how) ? ' मिला' : ' से मिला'), ref, g: 0, r: a }, d = { ...o, told: o.told ?? at - 1, L: [...o.L, e] }; await put('C', d); await put('K', { id: rid('k'), at, l: o.n + ' से मिला', in: a, out: 0, m: how === 'नकद' ? 'नकद' : 'UPI' }); return { d, e } }
  const ringShop = (r, title, body) => push(r.shop, { title, body, url: `/s/${r.link}?kh=${r.id}`, tag: 'u' + r.id }, 'khata').catch(e => console.error('push', e.message))

  /** पैसा आया या उधार चढ़ा: दुकान और ग्राहक दोनों को, कितना और अब कितना बाकी। कुछ अटके तो हिसाब नहीं रुकता। */
  const tell = (shop, d, add) => tellAll(shop, d, add).catch(e => console.error('tell', e.message))
  async function tellAll(shop, d, add) {
    const l = add.filter(e => Number(e?.at) > Date.now() - DAY && (e.g > 0 || e.r > 0)); if (!l.length) return
    const [s] = await Q('select n, ph, link from kirana_app.shops where id=$1 and active', [shop]); if (!s) return
    const b = balOf(d), got = e => / मिला$/.test(e.t), by = e => String(e.t).replace(/( से)? मिला$/, ''), left = b > 0 ? `अब ${money(b)} बाकी` : b < 0 ? `अब ${money(-b)} ज़्यादा जमा` : 'हिसाब साफ़', mine = l.map(e => e.g > 0 ? `${money(e.g)} उधार लिखा` : got(e) ? `${money(e.r)} आए, ${by(e)} से` : `${money(e.r)} कम हुए, ${e.t}`).join('. '), your = l.map(e => e.g > 0 ? `${money(e.g)} उधार लिखा गया` : got(e) ? `आपके ${money(e.r)} मिल गए` : `${money(e.r)} कम हुए`).join('. ')
    ringShop({ shop, id: d.id, link: s.link }, `${d.n}: ${left}`, mine); waShop(shop, s.ph, `${d.n}: ${mine}\n${left}\n\n${LINK_APP}/s/${s.link}?kh=${d.id}`).catch(e => console.error('whatsapp', e.message)); waSend(s.ph, 'kirana_khata_shop', [d.n, mine, left])
    const full = b === 0 && l.at(-1).r > 0 ? 'आपकी पूरी पेमेंट आ चुकी है, हिसाब साफ़। धन्यवाद' : byOf(d) ? `${left}, ${dmy(byOf(d))} तक` : left
    if (d.lk) buyer(shop, d, s.n, `${your}. ${full}।`)
    if (d.ph) { const lk = d.lk || randomBytes(18).toString('base64url'); if (await waSend(d.ph, 'kirana_khata_update', [s.n, your, full, `${LINK_APP}/u/${lk}`])) await edit(shop, async (q, put, get) => { const c = await get('C', d.id); if (c) await put('C', { ...c, lk: c.lk || lk, told: Math.max(c.told ?? 0, ...l.map(e => +e.at)) }) }) }
  }
  const safe = x => typeof x?.endpoint === 'string' && x.endpoint.length < 1000 && URL.canParse(x.endpoint) && new URL(x.endpoint).protocol === 'https:' && HOSTS.test(new URL(x.endpoint).hostname)
  async function buyer(shop, d, n, body) {
    const l = await Q('select endpoint, sub from kirana_app.due_push where shop=$1 and c=$2', [shop, d.id]); if (!l.length) return; const k = await keys()
    await Promise.all(l.filter(x => safe(x.sub)).map(x => webpush.sendNotification(x.sub, JSON.stringify({ t: n, b: body, u: '/u/' + d.lk }), { TTL: 86400, urgency: 'high', timeout: 15000, vapidDetails: { subject: SITE || 'https://localhost', publicKey: k.publicKey, privateKey: k.privateKey } }).catch(async e => { if (e.statusCode === 404 || e.statusCode === 410) await Q('delete from kirana_app.due_push where endpoint=$1', [x.endpoint]); else console.error('due push', e.statusCode ?? e.message) })))
  }

  async function check(shop, c, p) {
    if (!p || !GATE[p.kind] || Date.now() - (asked.get(shop + c) ?? 0) < 4000) return; asked.set(shop + c, Date.now()); if (asked.size > 5000) asked.clear()
    for (const L of await Q('select link, kind, amt::float8 amt from kirana_app.due_pay where shop=$1 and c=$2 and kind=$3 and not over', [shop, c, p.kind])) try {
      const r = await GATE[p.kind].check(p, L)
      if (r.paid) { const o = await edit(shop, async (q, put, get) => { const [x] = await q('update kirana_app.due_pay set over=true where link=$1 and not over returning 1 x', [L.link]); if (!x) return; const y = await credit(put, get, c, L.amt, NAMES[L.kind], r.ref); await put('R', { id: rid('r'), at: Date.now(), c, a: L.amt, k: 'pay', how: NAMES[L.kind], ref: r.ref, st: 'ok' }); return y }); if (o) tell(shop, o.d, [o.e]) }
      else if (r.over) await Q('update kirana_app.due_pay set over=true where link=$1', [L.link])
    } catch (e) { console.error('due', e.message) }
  }
  const last = (shop, c) => Q(`select d from kirana_app.recs where shop=$1 and s='R' and d->>'c'=$2 and d ? 'k' order by (d->>'at')::numeric desc limit 8`, [shop, c]).then(l => l.map(x => x.d))
  const amtOf = (v, due) => { const a = r2(Number(String(v ?? '').replace(/[,\s₹]/g, '')) || 0); need(a >= 1, 'रकम लिखें'); need(a <= due, 'रकम बाकी से ज़्यादा है'); return a }

  const SHOP = {
    /** ग्राहक अपने फ़ोन पर सूचना चालू करे। बिना sub के चाबी लौटती है। */
    async duepush(b, req) {
      limit(req, 'duepush', 10); const r = await find(b.t); if (!b.sub) return { key: (await keys()).publicKey }; const k = b.sub.keys; need(safe(b.sub) && /^[\w-]{80,100}$/.test(k?.p256dh) && /^[\w-]{16,40}$/.test(k?.auth), 'सूचना चालू नहीं हुई')
      await Q('insert into kirana_app.due_push(endpoint,shop,c,sub) values($1,$2,$3,$4) on conflict(endpoint) do update set shop=$2,c=$3,sub=$4,at=now()', [b.sub.endpoint, r.shop, r.id, { endpoint: b.sub.endpoint, keys: { p256dh: k.p256dh, auth: k.auth } }])
      await Q('delete from kirana_app.due_push where shop=$1 and c=$2 and endpoint not in (select endpoint from kirana_app.due_push where shop=$1 and c=$2 order by at desc limit 5)', [r.shop, r.id]); return {}
    },
    /** ग्राहक का पेज खुलने पर */
    async duesee(b, req) {
      limit(req, 'due', 60); let r = await find(b.t); const p = await way(r.shop, r.upi, r.n); await check(r.shop, r.id, p); r = await find(b.t); const due = Math.max(0, balOf(r.d))
      return { shop: { n: r.n, ph: r.ph }, n: r.d.n, due, by: byOf(r.d), kind: p?.kind ?? '', ...(p?.kind === 'upi' ? { vpa: p.cfg.vpa, upi: due ? upiUrl(p.cfg, due) : '' } : {}), log: (await last(r.shop, r.id)).map(x => ({ at: x.at, a: x.a, k: x.k, how: x.how, ref: x.ref, why: x.why, by: x.by, st: x.st })), L: r.d.L.slice(-10).reverse().map(x => ({ at: x.at, t: x.t, ref: x.ref, g: x.g, r: x.r })) }
    },
    async duepay(b, req) {
      limit(req, 'duepay', 15); const r = await find(b.t), p = await way(r.shop, r.upi, r.n), a = amtOf(b.a, balOf(r.d)); need(p, 'दुकान ने अभी ऑनलाइन पेमेंट चालू नहीं किया है')
      if (p.kind === 'upi') { const u = upiUrl(p.cfg, a); return { upi: u, qr: await QR.toString(u, { type: 'svg', margin: 1 }) } }
      if (p.kind === 'link') return { url: p.cfg.url.replaceAll('{amount}', a.toFixed(2)).replaceAll('{order}', 'udhaar') }
      const L = await Q('select link, url, amt::float8 amt from kirana_app.due_pay where shop=$1 and c=$2 and kind=$3 and not over', [r.shop, r.id, p.kind]), good = L.find(x => x.amt === a); if (good) return { url: good.url }
      for (const x of L) { asked.delete(r.shop + r.id); await check(r.shop, r.id, p); await GATE[p.kind].cancel(p, x).then(() => Q('update kirana_app.due_pay set over=true where link=$1', [x.link])).catch(() => {}) }
      const now = balOf((await find(b.t)).d); need(a <= now, 'पैसा अभी-अभी जमा हुआ है। पेज दोबारा खोलें।', 409)
      let m; try { m = await GATE[p.kind].make(p, { amt: a, shop: r.n, n: r.d.n, ph: r.d.ph, back: `${LINK_APP}/u/${b.t}` }); need(/^https:\/\//.test(m.url), 'x') } catch (e) { console.error('duepay', r.shop, e.message); throw new Err(502, 'पेमेंट का पेज नहीं खुला। थोड़ी देर बाद फिर करें, या दुकान से बात करें।') }
      await Q('insert into kirana_app.due_pay(link,shop,c,kind,url,amt) values($1,$2,$3,$4,$5,$6)', [m.link, r.shop, r.id, p.kind, m.url, a]); return { url: m.url }
    },
    /** "मैंने पैसे दे दिए": दुकान देखकर पक्का करेगी, तभी खाते से घटेगा */
    async dueclaim(b, req) {
      limit(req, 'dueans', 12); const r = await find(b.t), a = amtOf(b.a, balOf(r.d)), how = HOW.has(b.how) ? b.how : 'UPI', ref = txt(b.ref, 40).replace(/[^\w-]/g, '')
      await edit(r.shop, async (q, put) => { const [w] = await q(`select d from kirana_app.recs where shop=$1 and s='R' and d->>'c'=$2 and d->>'k'='claim' and d->>'st'='wait' limit 1`, [r.shop, r.id]); await put('R', { id: w?.d.id ?? rid('r'), at: Date.now(), c: r.id, a, k: 'claim', how, ref, st: 'wait' }) })
      ringShop(r, `${r.d.n}: ${money(a)} दे दिए`, `${how} से। खाते में देखकर पक्का करें।`); return SHOP.duesee(b, req)
    },
    /** "अभी नहीं दे सकते": एक दिन में एक ही लिखा जाता है, नया जवाब पुराने की जगह */
    async dueno(b, req) {
      limit(req, 'dueans', 12); const r = await find(b.t), due = balOf(r.d); need(due > 0, 'आप पर कुछ बाकी नहीं है'); const why = txt(b.why, 120), by = String(b.by ?? ''); need(!by || /^\d{4}-\d\d-\d\d$/.test(by) && by >= ist() && by <= ist(60), 'अगले 60 दिन के अंदर की तारीख चुनें')
      await edit(r.shop, async (q, put, get) => { if (by) await put('C', { ...await get('C', r.id), by, bt: Date.now(), next: by }); const [w] = await q(`select d from kirana_app.recs where shop=$1 and s='R' and d->>'c'=$2 and d->>'k'='no' and (d->>'at')::numeric > $3 limit 1`, [r.shop, r.id, Date.now() - DAY]); await put('R', { id: w?.d.id ?? rid('r'), at: Date.now(), c: r.id, a: due, k: 'no', why, ...(by ? { by } : {}) }) })
      ringShop(r, by ? `${r.d.n}: ${dmy(by)} तक देंगे` : `${r.d.n}: अभी नहीं दे सकते`, why || `${money(due)} बाकी है।`); return SHOP.duesee(b, req)
    },
    /** दुकान का जवाब: पैसा मिला या नहीं। एक ही बार लगता है, चाहे दो डिवाइस से दबे। */
    async dueok(b, req) {
      const d = await may(req, 'khata'); let y; await edit(d.shop, async (q, put, get) => {
        const x = await get('R', String(b.id ?? '')); need(x?.k === 'claim', 'यह जवाब नहीं मिला', 404); need(x.st === 'wait', 'इसका जवाब पहले ही दिया जा चुका है', 409)
        if (b.ok === true) y = await credit(put, get, x.c, x.a, x.how, x.ref); await put('R', { ...x, st: b.ok === true ? 'ok' : 'bad', done: Date.now() })
      }); if (y) tell(d.shop, y.d, [y.e]); return {}
    },
  }
  /** ग्राहक पैसे देकर पेज बंद कर दे तब भी पता चले */
  const sweep = async () => { for (const x of await Q(`select distinct shop, c from kirana_app.due_pay where not over and at > now() - interval '3 days' limit 20`)) { const [p] = await Q('select kind, cfg, sec from kirana_app.pay where shop=$1', [x.shop]); await check(x.shop, x.c, p) } }
  return { SHOP, sweep, way, tell }
}
