// पहली दुकान। पुरानी वेबसाइट के भाव, स्टॉक, फ़ोटो, सेटिंग और ऑर्डर हों तो वही आते हैं, नहीं तो data/ वाला नमूना।
// पुरानी टेबल मिटाई नहीं जातीं।
import crypto from 'node:crypto'
import fs from 'node:fs'
import * as csv from './csv.js'
const data = f => fs.readFileSync(new URL('../data/' + f, import.meta.url), 'utf8')
export const DEFAULTS = JSON.parse(data('shop.json'))
const on = v => [true, 1, '1', 'true'].includes(v)

export const seed = db => db.tx(async q => {
  await q('select pg_advisory_xact_lock(820270102)')
  // एडमिन ने पहली दुकान मिटा दी हो ('cleared') तो वह दोबारा नहीं बनती
  if ((await q("select 1 from kirana_app.shops where id='main' union all select 1 from kirana_app.conf where k='cleared'")).length) return null
  const has = async t => !!(await q('select to_regclass($1) as r', ['public.' + t]))[0].r
  const old = await has('settings') && await has('products')
  const s = { ...DEFAULTS, ...(old ? Object.fromEntries((await q("select k,v from settings where left(k,1)<>'_'")).map(r => [r.k, r.v])) : {}) }
  let P = old ? await q('select * from products order by created,id') : []
  if (!P.length) P = csv.parse(data('products.csv'))
  const web = { off: !s.open, about: s.tagline, hours: s.hours, delivery: s.delivery, pickup: s.pickup, cod: s.cod, fee: s.deliveryFee, freeAbove: s.freeAbove, minOrder: s.minOrder, pins: s.pins, slots: s.slots, fssai: s.fssai, ...Object.fromEntries(['notice', 'email', 'owner', 'returns'].filter(k => s[k]).map(k => [k, s[k]])) }
  let slug = 'om-guru'; if ((await q('select 1 from kirana_app.slugs where slug=$1', [slug])).length) slug = 'main-' + crypto.randomBytes(3).toString('hex')
  await q("insert into kirana_app.shops(id,n,ph,ad,gs,link,slug,web,seq) values('main',$1,$2,$3,$4,$5,$6,$7,$8)", [s.name, s.whatsapp || '', s.address || '', s.gstin || '', crypto.randomBytes(12).toString('hex'), slug, JSON.stringify(web), P.length])
  await q("insert into kirana_app.slugs(slug,shop) values($1,'main')", [slug])
  const recs = P.map(p => ({ id: p.id, n: p.name, al: String(p.en || '').toLowerCase(), code: p.code || '', u: p.unit, cat: p.cat, buy: +p.buy || 0, sell: +p.price || 0, mrp: +p.mrp || +p.price || 0, gst: +p.gst || 0, st: +p.stock || 0, min: +p.low || 5, exp: '', ic: p.icon || 'box', co: p.color || '#6d7fa8', ...(p.about ? { about: p.about } : {}), ...(p.active === undefined || on(p.active) ? {} : { hide: true }) }))
  await q("insert into kirana_app.recs(shop,s,id,d,seq) select 'main','P',* from unnest($1::text[],$2::jsonb[],$3::bigint[])", [recs.map(r => r.id), recs.map(r => JSON.stringify(r)), recs.map((_, i) => i + 1)])
  let photos = 0, orders = 0
  if (old) {
    photos = (await q("insert into kirana_app.photos(shop,p,type,data,v) select 'main',p.id,i.type,i.data,1 from products p join images i on i.id=p.img returning 1")).length
    if (s.upi) await q("insert into kirana_app.pay(shop,kind,cfg) values('main','upi',$1) on conflict do nothing", [JSON.stringify({ vpa: s.upi, name: s.name })])
    for (const o of await q('select * from orders order by id')) {
      const it = o.items.map(i => ({ id: i.id, n: i.name, u: i.unit, q: i.q, r: i.price, mrp: i.mrp, gst: i.gst, amt: i.amt }))
      await q("insert into kirana_app.orders(id,shop,no,at,name,ph,ad,pin,mode,slot,pay,items,sub,ship,total,note,status,paid,pay_ref) values($1,'main',$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)", [o.token, o.id, o.created, o.name, o.mobile, o.address, o.pin, o.mode, o.slot, o.pay === 'upi' ? 'online' : 'cod', JSON.stringify(it), o.sub, o.ship, o.total, o.note, o.status, o.paid, o.utr])
      if (o.customer_id) await q('insert into buyer_orders values($1,$2)', [o.token, o.customer_id]); orders++
    }
  }
  return { old, items: P.length, photos, orders, closed: !s.open, ledger: old ? +(await q('select count(*)::int as n from ledger'))[0].n : 0 }
})
