// डिलीवरी वाला: ऑर्डर देना, "ले जाऊँगा", पहुँच गया, और सामान पहुँचने तक लाइव लोकेशन।
import { createHash, randomBytes, randomInt } from 'node:crypto'
const sha = t => createHash('sha256').update(t).digest('hex'), LIVE = "('accepted','packed','out')"
/** दो जगह के बीच मीटर */
export const dist = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742000 * Math.asin(Math.sqrt(x)) }
export function rides({ Q, tx, Err, txt, limit, may, push, tell, out, permsOf, LINK_APP }) {
  const need = (ok, m, c = 400) => { if (!ok) throw new Err(c, m) }
  const ord = async (q, d, id) => { const [o] = await q('select * from kirana_app.orders where id=$1 and shop=$2 for update', [String(id), d.shop]); need(o, 'यह ऑर्डर नहीं मिला', 404); need(['accepted', 'packed', 'out'].includes(o.status), 'यह ऑर्डर पहले ही बदल चुका है', 409); return o }
  const me = d => d.staff ?? '', bad = e => console.error('ride', e.message)
  const SHOP = {
    /** rider: कर्मचारी की id, '' = मालिक खुद, null = हटाओ। जिसके पास ordok नहीं, वह सिर्फ़ खुद को चुन सकता है। */
    async assign(b, req) {
      const d = await may(req, 'ord'), to = b.rider === null ? null : String(b.rider ?? ''), self = to === me(d), boss = !d.p || d.p.has('ordok'); let was = null
      need(boss || self, 'यह काम आपके रोल में नहीं है', 403)
      const o = await tx(async q => {
        const o = await ord(q, d, b.id); was = o.rider; need(o.mode === 'delivery', 'यह ऑर्डर ग्राहक खुद ले जाएँगे'); need(boss || o.rider === null || self && o.rider === to, 'यह ऑर्डर किसी और के पास है', 409); if (o.rider === to) return o
        const [s] = await q("select s.n, s.ph, s.web, m.d from kirana_app.shops s left join kirana_app.recs m on m.shop=s.id and m.s='M' and m.id='shop' where s.id=$1", [d.shop]); let n = '', ph = s.ph
        if (to) { const [t] = await q("select d from kirana_app.recs where shop=$1 and s='T' and id=$2 and d is not null", [d.shop, to]); need(t, 'यह कर्मचारी नहीं मिला', 404); need(permsOf(s.d, t.d.r).has('ord'), 'इनके रोल में डिलीवरी नहीं है। पहले रोल बदलें।'); n = txt(t.d.n, 60); if (/^\d{10}$/.test(t.d.ph ?? '')) ph = t.d.ph } else if (to === '') n = s.n
        return (await q(`update kirana_app.orders set rider=$2, rider_n=$3, rider_ph=$4, rider_at=case when $2::text is null then null else now() end, rider_ok=case when $5 then now() end, near_at=null, otp=case when $2::text is null or $6 then null else coalesce(otp, $7) end where id=$1 returning *`, [o.id, to, n, to === null ? '' : ph, self, s.web?.otp === false, String(randomInt(1000, 10000))]))[0]
      })
      if (to !== null && o.rider !== was) { if (!self && to) push(d.shop, { title: `डिलीवरी: ऑर्डर ${o.no}`, body: `${o.name}, ${[o.ad, o.pin].filter(Boolean).join(', ')}`.slice(0, 160), url: `/s/x?o=${o.id}`, tag: 'r' + o.id }, 'ord', to).catch(bad); tell(o, 'rider').catch(bad) }
      return { order: out(o) }
    },
    async take(b, req) {
      const d = await may(req, 'ord'), yes = b.ok === true; let who = ''
      const o = await tx(async q => { const o = await ord(q, d, b.id); need(o.rider === me(d), 'यह ऑर्डर अब आपके पास नहीं है', 409); who = o.rider_n; need(yes || o.status !== 'out', 'सामान उठाने के बाद दुकान से बात करें', 409); return (await q(yes ? 'update kirana_app.orders set rider_ok=coalesce(rider_ok, now()) where id=$1 returning *' : "update kirana_app.orders set rider=null, rider_n='', rider_ph='', rider_at=null, rider_ok=null, otp=null where id=$1 returning *", [o.id]))[0] })
      if (!yes) { const [s] = await Q('select link from kirana_app.shops where id=$1', [d.shop]); push(d.shop, { title: `ऑर्डर ${o.no}: ${who} नहीं ले जा सकते`, body: 'किसी और डिलीवरी वाले को चुनें।', url: `/s/${s.link}?o=${o.id}`, tag: 'n' + o.id }).catch(bad) }
      return { order: out(o) }
    },
    async near(b, req) {
      const d = await may(req, 'ord'); let first = false
      const o = await tx(async q => { const o = await ord(q, d, b.id); need(o.rider === me(d), 'यह ऑर्डर अब आपके पास नहीं है', 409); need(o.status === 'out', 'पहले "सामान उठा लिया" दबाएँ', 409); first = !o.near_at; return (await q('update kirana_app.orders set near_at=coalesce(near_at, now()) where id=$1 returning *', [o.id]))[0] })
      if (first) tell(o, 'near').catch(bad); return { order: out(o) }
    },
    /** फ़ोन से हर कुछ सेकंड में। on = कितने ऑर्डर चल रहे हैं; 0 मतलब अब भेजना बंद करो। */
    async track(b, req) {
      limit(req, 'track', 600); const key = typeof b.key === 'string' && b.key.length === 43 ? b.key : ''; let shop, staff
      if (key) { const [k] = await Q("update kirana_app.track_keys set used=now() where tok=$1 and at > now() - interval '18 hours' returning shop, staff", [sha(key)]); need(k, 'लोकेशन की चाबी पुरानी हो गई', 401); ({ shop, staff } = k) } else { const d = await may(req, 'ord'); shop = d.shop; staff = me(d) }
      const N = k => { const v = b[k]; return typeof v === 'number' && Number.isFinite(v) ? v : null }, lat = N('lat'), lng = N('lng'), has = lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180, at = Math.min(Date.now(), Math.max(Date.now() - 3e5, N('at') ?? Date.now()))
      const l = await Q(`select id, no, status from kirana_app.orders where shop=$1 and rider=$2 and rider_ok is not null and status in ${LIVE}`, [shop, staff])
      if (has && !(N('acc') > 2000)) for (const o of l) await tx(async q => {
        const [t] = await q('select * from kirana_app.track where ord=$1 for update', [o.id]); if (t && +t.at > at) return
        let tr = o.status === 'out' ? t?.trail ?? [] : []; if (o.status === 'out' && !(N('acc') > 100)) { const e = tr.at(-1); if (!e || dist(e[0], e[1], lat, lng) > 15) tr = [...tr, [+lat.toFixed(5), +lng.toFixed(5), Math.round(at / 1000)]]; if (tr.length > 120) tr = tr.filter((_, i) => i % 2 === 0 || i > 110) }
        await q(`insert into kirana_app.track(ord,lat,lng,acc,spd,hdg,at,trail) select $1,$2,$3,$4,$5,$6,to_timestamp($7::double precision/1000),$8 from kirana_app.orders where id=$1 and rider=$9 and status in ${LIVE} on conflict(ord) do update set lat=$2,lng=$3,acc=$4,spd=$5,hdg=$6,at=excluded.at,trail=$8`, [o.id, lat, lng, N('acc'), N('spd'), N('hdg'), at, JSON.stringify(tr), staff])
      })
      return { on: l.length, no: l.map(o => o.no) }
    },
    /** Android की सेवा के लिए चाबी। यह सिर्फ़ लोकेशन भेज सकती है। */
    async tkey(b, req) { const d = await may(req, 'ord'), key = randomBytes(32).toString('base64url'); await Q("delete from kirana_app.track_keys where at < now() - interval '18 hours' or (shop=$1 and staff=$2 and coalesce(used, at) < now() - interval '10 minutes')", [d.shop, me(d)]); await Q('insert into kirana_app.track_keys(tok,shop,staff) values($1,$2,$3)', [sha(key), d.shop, me(d)]); return { key } },
    /** दुकान के नक्शे के लिए: कौन कहाँ है। डिलीवरी वाले को सिर्फ़ अपनी। bg = Android की सेवा कितने मिली-सेकंड पहले बोली */
    async where(b, req) {
      const d = await may(req, 'ord'), all = !d.p || d.p.has('ordok'), l = await Q(`select o.id, o.rider, t.lat, t.lng, t.acc, t.at, t.trail from kirana_app.orders o join kirana_app.track t on t.ord=o.id where o.shop=$1 and o.status in ${LIVE} and ($2 or o.rider=$3)`, [d.shop, all, me(d)]), [k] = await Q('select max(used) u from kirana_app.track_keys where shop=$1 and staff=$2', [d.shop, me(d)]), [s] = await Q("select web->'lat' lat, web->'lng' lng from kirana_app.shops where id=$1", [d.shop])
      return { now: Date.now(), at: Object.fromEntries(l.map(t => [t.id, { lat: t.lat, lng: t.lng, acc: t.acc, at: +t.at, trail: t.trail }])), bg: k.u ? Date.now() - +k.u : -1, shop: s.lat && s.lng ? { lat: +s.lat, lng: +s.lng } : null }
    },
    /** दुकान की जगह, नक्शे के लिए */
    async spot(b, req) { const d = await may(req, 'web'), ok = [b.lat, b.lng].every(Number.isFinite) && Math.abs(b.lat) <= 90 && Math.abs(b.lng) <= 180; need(ok, 'जगह सही नहीं है'); const v = { lat: +b.lat.toFixed(6), lng: +b.lng.toFixed(6) }; await Q('update kirana_app.shops set web = web || $2 where id=$1', [d.shop, v]); return v },
  }
  const sweep = () => Q("delete from kirana_app.track where at < now() - interval '6 hours'")
  return { SHOP, sweep }
}
