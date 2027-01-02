// दुकान और उसका सारा डेटा हमेशा के लिए मिटाना। एडमिन का पासवर्ड, उसकी जानकारी और सेटिंग कभी नहीं मिटती।
const A = '($1::text[] is null or shop = any($1))'
/** क्या-क्या मिटेगा, गिनकर */
export const tally = async (q, ids) => (await q(`select (select count(*)::int from kirana_app.shops where $1::text[] is null or id = any($1)) shops, (select count(*)::int from kirana_app.recs where ${A} and s='P' and d is not null) items, (select count(*)::int from kirana_app.recs where ${A} and s='B' and d is not null) bills, (select count(*)::int from kirana_app.recs where ${A} and s='C' and d is not null) khata, (select count(*)::int from kirana_app.orders where ${A}) orders`, [ids]))[0]
/** ids = null मतलब सारी दुकानें। हमेशा एक ही लेन-देन (tx) के अंदर चलाएँ। */
export async function wipe(q, ids) {
  await q('select 1 from kirana_app.shops where $1::text[] is null or id = any($1) for update', [ids]); const n = await tally(q, ids), V = [ids], has = async t => !!(await q('select to_regclass($1) r', ['public.' + t]))[0].r, O = `(select id from kirana_app.orders where ${A})`
  /* मिटी हुई दुकान के डिवाइस पहचाने जाएँ, ताकि वे पुराना डेटा न भेजें और दुकानदार को सही बात दिखे */
  await q(`insert into kirana_app.gone(tok) select tok from kirana_app.devices where ${A} on conflict do nothing`, V)
  if (await has('paylinks')) await q(`delete from public.paylinks where ord in ${O}`, V)
  if (await has('buyer_orders')) await q(`delete from public.buyer_orders where id in ${O}`, V)
  /* पहली वेबसाइट की पुरानी टेबल में सिर्फ़ पहली दुकान (main) का डेटा है */
  if (!ids || ids.includes('main')) for (const t of ['ledger', 'purchases', 'orders', 'products', 'images', 'settings']) if (await has(t)) await q('delete from public.' + t)
  for (const t of ['customers', 'tickets']) if (await has(t)) await q(`delete from public.${t} where ${A}`, V)
  await q(`delete from kirana_app.proofs where ord in ${O}`, V); await q(`delete from kirana_app.buyer_push where ord in ${O}`, V)
  await q(`delete from kirana_app.track where ord in ${O}`, V)
  for (const t of ['track_keys', 'due_push', 'due_pay', 'push', 'pay', 'photos', 'staff_links', 'lics', 'orders', 'devices', 'slugs', 'recs']) await q(`delete from kirana_app.${t} where ${A}`, V)
  await q('delete from kirana_app.shops where $1::text[] is null or id = any($1)', V)
  await q(`delete from kirana_app.conf where k like 'wa_hi:%' and ($1::text[] is null or substr(k, 7) = any($1))`, V)
  await q(`update kirana_app.conf set v = jsonb_set(v, '{shops}', coalesce((select jsonb_agg(x) from jsonb_array_elements_text(v->'shops') x where $1::text[] is not null and x <> all($1)), '[]')) where k = 'wa' and v ? 'shops'`, V)
  /* नमूने वाली पहली दुकान वेबसाइट चालू होते ही दोबारा न बने */
  if (!ids || ids.includes('main')) await q(`insert into kirana_app.conf(k,v) values('cleared', to_jsonb(now())) on conflict(k) do update set v=excluded.v`)
  return n
}
/** एडमिन के लिए कॉपी: दुकानें, उनका हिसाब, ऑर्डर और फ़ोटो। पासवर्ड, डिवाइस और गेटवे की चाबी इसमें नहीं जाती। */
export async function copy(q, ids) {
  const g = (t, w = A, c = '*') => q(`select ${c} from kirana_app.${t} where ${w}`, [ids])
  return { kirana: 1, at: new Date().toISOString(), shops: await g('shops', '$1::text[] is null or id = any($1)', 'id, n, ph, ad, gs, slug, web, active, at'), recs: (await g('recs', A + ' and d is not null', "shop, s, id, d - 'pin' d")), orders: await g('orders'), pay: await g('pay', A, 'shop, kind, cfg'), photos: await g('photos', A, "shop, p, type, encode(data,'base64') data"), proofs: await g('proofs', `ord in (select id from kirana_app.orders where ${A})`, "ord, type, encode(data,'base64') data, at") }
}
