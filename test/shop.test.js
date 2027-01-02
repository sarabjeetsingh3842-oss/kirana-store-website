import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import crypto from 'node:crypto'
process.env.PAY_KEY = 'test-key'
const { openDb } = await import('../server/db.js'), { createApp } = await import('../server/app.js'), { seed } = await import('../server/seed.js'), { seal } = await import('../server/pay.js'), csv = await import('../server/csv.js')

const url = process.env.TEST_DATABASE_URL
if (url) { const d = await openDb({ url }); await d.q('drop schema public cascade'); await d.q('drop schema kirana_app cascade'); await d.q('create schema public'); await d.close() }
const D = await openDb({ url, dir: '' }), q = D.q
await seed(D)
// नकली गेटवे और सॉफ्टवेयर
const sent = []; let paid = false
const fake = async (u, o = {}) => {
  sent.push([String(u), o]); const ok = j => new Response(JSON.stringify(j), { status: 200 })
  if (/razorpay\.com\/v1\/payment_links$/.test(u)) return ok({ id: 'plink_1' + sent.length, short_url: 'https://rzp.io/i/x', status: 'created' })
  if (/razorpay/.test(u)) return ok({ id: 'plink_1', status: paid ? 'paid' : 'created', amount_paid: paid ? 1e7 : 0, payments: paid ? [{ payment_id: 'pay_9' }] : null })
  if (/cashfree\.com\/pg\/links$/.test(u)) return ok({ link_id: JSON.parse(o.body).link_id, link_url: 'https://payments.cashfree.com/links/x' })
  if (/cashfree/.test(u)) return ok({ link_id: 'x', cf_link_id: 77, link_status: paid ? 'PAID' : 'ACTIVE', link_amount_paid: paid ? '100000' : '0' })
  return ok({})
}
const srv = createApp({ db: D, appUrl: 'https://app.test', fetch: fake }).listen(0); await new Promise(r => srv.on('listening', r))
const base = `http://127.0.0.1:${srv.address().port}`
test.after(async () => { srv.closeAllConnections(); srv.close(); await D.close() })
const client = (at = '', root = base) => { const jar = {}; return async (p, b, o = {}) => { const r = await fetch(root + at + p, { method: b ? 'POST' : 'GET', redirect: 'manual', ...o, headers: { ...(b ? { 'Content-Type': 'application/json' } : {}), cookie: Object.entries(jar).map(x => x.join('=')).join('; '), ...o.headers }, body: b && JSON.stringify(b) }); for (const s of r.headers.getSetCookie()) { const [k, v] = s.split(';')[0].split('='); jar[k] = v } const t = await r.text(); let j; try { j = JSON.parse(t) } catch { j = t } return { s: r.status, b: j, h: r.headers, jar } } }

// दूसरी दुकान, जैसे सॉफ्टवेयर का एडमिन जोड़ता है
await q("insert into kirana_app.shops(id,n,ph,ad,link,slug,web) values('s2','शर्मा किराना','9811100022','सदर बाज़ार','link2','sharma','{\"minOrder\":50,\"fee\":20}')")
await q("insert into kirana_app.slugs values('sharma','s2'),('purana','s2')")
const item = (id, n, u, sell, st, x = {}) => q("insert into kirana_app.recs values('s2','P',$1,$2,1)", [id, JSON.stringify({ id, n, al: 'maggi noodles', u, cat: 'नाश्ता', sell, mrp: sell + 2, buy: 1, st, ic: 'pack', co: '#f2c200', ...x })])
await item('m', 'मैगी नूडल्स', 'पैकेट', 14, 5); await item('dal', 'अरहर दाल', 'किलो', 160, 3); await item('bina', 'बिना भाव', 'नग', 0, 9); await item('chhupa', 'छुपा हुआ', 'नग', 10, 9, { hide: true })
const A = client(), B = client('/d/sharma'), form = { name: 'सीता', mobile: '+91 98765 43210', mode: 'delivery', pay: 'cod', address: 'मकान 12, गली 3, करोल बाग', pin: '110005' }
const left = async (c, id) => (await c('/api/shop')).b.products.find(p => p.id === id)?.left
const pay = (kind, cfg, sec) => q("insert into kirana_app.pay values('s2',$1,$2,$3) on conflict(shop) do update set kind=$1,cfg=$2,sec=$3", [kind, JSON.stringify(cfg), sec ? seal(sec) : ''])

test('हर दुकान का अपना नाम, सामान और लिंक', async () => {
  const a = (await A('/api/shop')).b, b = (await B('/api/shop')).b
  assert.equal(a.products.length > 100, true); assert.equal(b.shop.name, 'शर्मा किराना'); assert.equal(b.shop.whatsapp, '9811100022')
  assert.deepEqual(b.products.map(p => p.id), ['dal', 'm']); assert.ok(!JSON.stringify(b).includes('"buy"')); assert.equal(b.products[1].en, 'Maggi Noodles')
  const r = await client('/d/purana')('/cart'); assert.equal(r.s, 302); assert.equal(r.h.get('location'), '/d/sharma/cart')
  assert.equal((await client('/d/nahi')('/')).s, 404); assert.equal((await client('/d/nahi')('/api/shop')).s, 404)
  const html = (await B('/')).b; assert.ok(html.includes('शर्मा किराना')); assert.ok(html.includes('/d/sharma/manifest.webmanifest'))
})
test('एडमिन सिर्फ़ सॉफ्टवेयर में, वेबसाइट पर मालिक का कोई दरवाज़ा नहीं', async () => {
  const r = await A('/admin'); assert.equal(r.s, 302); assert.equal(r.h.get('location'), 'https://app.test/admin')
  for (const p of ['home', 'orders', 'products']) assert.equal((await A('/api/admin/' + p)).s, 404)
})
test('बंद दुकान ऑर्डर नहीं लेती', async () => {
  assert.equal((await A('/api/orders', { ...form, items: [{ id: 'an01', q: 1 }] })).b.error, 'e_closed')
  await q("update kirana_app.shops set active=false where id='s2'"); assert.equal((await B('/api/orders', { ...form, items: [{ id: 'm', q: 4 }] })).s, 403); await q("update kirana_app.shops set active=true where id='s2'")
})
test('ऑर्डर उसी दुकान का, भाव सर्वर का, सॉफ्टवेयर को खबर, रद्द पर सामान वापस', async () => {
  sent.length = 0; const r = await B('/api/orders', { ...form, lang: 'ta', items: [{ id: 'm', q: 4, price: 1 }] }), o = r.b.order
  assert.equal(r.s, 201); assert.equal(o.no, 1); assert.equal(o.sub, 56); assert.equal(o.ship, 20); assert.equal(o.total, 76); assert.equal(o.status, 'new')
  const [row] = await q('select * from kirana_app.orders where id=$1', [o.id]); assert.equal(row.shop, 's2'); assert.equal(row.ph, '9876543210'); assert.equal(row.lang, 'ta'); assert.deepEqual(row.items[0], { id: 'm', n: 'मैगी नूडल्स', u: 'पैकेट', q: 4, r: 14, mrp: 16, gst: 0, amt: 56 })
  assert.equal(sent[0][0], 'https://app.test/api/ring'); assert.equal(JSON.parse(sent[0][1].body).id, o.id)
  assert.equal(await left(B, 'm'), 1); assert.equal((await B('/api/orders', { ...form, items: [{ id: 'm', q: 4 }] })).b.error, 'e_left')
  assert.equal((await A('/api/orders/' + o.id)).s, 404, 'दूसरी दुकान के पते से नहीं दिखता'); assert.equal((await A('/o/' + o.id)).h.get('location'), '/d/sharma/o/' + o.id)
  assert.equal((await B(`/api/orders/${o.id}/cancel`, {})).b.order.status, 'cancelled'); assert.equal(await left(B, 'm'), 5); assert.equal((await B(`/api/orders/${o.id}/cancel`, {})).s, 409)
})
test('गलत ऑर्डर रुकते हैं', async () => {
  const bad = async (x, e) => assert.equal((await B('/api/orders', { ...form, items: [{ id: 'm', q: 4 }], ...x })).b.error, e)
  await bad({ items: [{ id: 'm', q: 1.5 }] }, 'e_qty'); await bad({ items: [{ id: 'm', q: -1 }] }, 'e_qty'); await bad({ items: [{ id: 'm', q: 1 }, { id: 'm', q: 1 }] }, 'e_qty'); await bad({ items: [] }, 'e_empty'); await bad({ items: [{ id: 'an01', q: 1 }] }, 'e_gone'); await bad({ items: [{ id: 'chhupa', q: 5 }] }, 'e_gone'); await bad({ items: [{ id: 'bina', q: 1 }] }, 'e_gone')
  await bad({ mobile: '12345' }, 'e_mobile'); await bad({ address: '' }, 'e_address'); await bad({ pin: '12' }, 'e_pin'); await bad({ total: 5 }, 'e_price'); await bad({ pay: 'online' }, 'e_pay'); await bad({ items: [{ id: 'm', q: 1 }] }, 'e_min')
  assert.equal((await B('/api/orders', form, { headers: { origin: 'https://evil.test' } })).s, 403); assert.equal(await left(B, 'm'), 5)
})
test('आखिरी सामान दो लोगों को नहीं बिकता', async () => {
  const r = await Promise.all([1, 2, 3].map(() => B('/api/orders', { ...form, items: [{ id: 'm', q: 5 }] }))); assert.deepEqual(r.map(x => x.s).sort(), [201, 409, 409])
  await q("update kirana_app.orders set status='rejected', why='बंद है' where status='new'"); const o = (await B('/api/orders/' + r.find(x => x.s === 201).b.order.id)).b.order; assert.equal(o.status, 'rejected'); assert.equal(o.why, 'बंद है'); assert.equal(await left(B, 'm'), 5)
})
const place = async items => (await B('/api/orders', { ...form, pay: 'online', items: items || [{ id: 'dal', q: .5 }] })).b.order
const accept = id => q("update kirana_app.orders set status='accepted' where id=$1", [id])
for (const [kind, cfg, sec] of [['razorpay', { key_id: 'rzp_1' }, { key_secret: 'gupt-1' }], ['cashfree', { app_id: 'cf_1', test: true }, { secret: 'gupt-1' }]]) test(`${kind}: मंज़ूरी के बाद ही पेमेंट, पैसा गेटवे के कहने पर ही पक्का`, async () => {
  paid = false; await pay(kind, cfg, sec); const o = await place(); assert.equal(o.due, null); assert.equal((await B(`/api/orders/${o.id}/pay`, {})).s, 409)
  await accept(o.id); const g = (await B('/api/orders/' + o.id)).b.order; assert.deepEqual(g.due, { kind })
  const r = await B(`/api/orders/${o.id}/pay`, {}); assert.match(r.b.url, /^https:/); const n = sent.length; await B(`/api/orders/${o.id}/pay`, {}); assert.equal(sent.length, n, 'दूसरी बार वही लिंक')
  const mk = sent.findLast(x => /links$/.test(x[0])); if (kind === 'razorpay') { assert.equal(JSON.parse(mk[1].body).amount, 10000); assert.equal(mk[1].headers.Authorization, 'Basic ' + Buffer.from('rzp_1:gupt-1').toString('base64')) } else { assert.match(mk[0], /sandbox/); assert.equal(JSON.parse(mk[1].body).link_amount, 100) }
  assert.equal((await B('/api/orders/' + o.id)).b.order.paid, false); await new Promise(r => setTimeout(r, 4100)); paid = true
  const f = await B('/api/orders/' + o.id); assert.equal(f.b.order.paid, true); assert.equal(f.b.order.due, null); assert.ok(!JSON.stringify([g, r.b, f.b]).includes('gupt'))
  const [row] = await q('select paid,pay_how,pay_ref,paid_at from kirana_app.orders where id=$1', [o.id]); assert.equal(row.pay_how, kind); assert.ok(row.pay_ref && row.paid_at)
})
test('बिल में हर सामान का GST जाता है', async () => {
  const o = await place(); assert.ok(o.items.every(i => typeof i.gst === 'number' && i.price > 0 && i.amt > 0)); await q("update kirana_app.orders set status='cancelled' where id=$1", [o.id])
})
test('UPI और अपना लिंक: दुकान हाथ से पक्का करती है', async () => {
  await pay('upi', { vpa: 'dukan@okaxis', name: 'शर्मा' }); const o = await place(); await accept(o.id); const g = (await B('/api/orders/' + o.id)).b.order; assert.match(g.due.url, /^upi:\/\/pay\?pa=dukan%40okaxis.*am=100\.00/); assert.match((await B(`/api/orders/${o.id}/upi.svg`)).b, /<svg/)
  assert.equal((await B(`/api/orders/${o.id}/ref`, { ref: '12' })).s, 400); const r = (await B(`/api/orders/${o.id}/ref`, { ref: '4321 5678 9012' })).b.order; assert.equal(r.ref, '432156789012'); assert.equal(r.paid, false)
  await pay('link', { url: 'https://pages.test/pay?a={amount}&o={order}' }); assert.match((await B(`/api/orders/${o.id}/pay`, {})).b.url, /a=100\.00&o=\d+$/); await pay('link', { url: 'javascript:alert(1)' }); assert.equal((await B('/api/shop')).b.shop.online, false)
  await q("delete from kirana_app.pay where shop='s2'"); await q("insert into kirana_app.pay values('','upi','{\"vpa\":\"admin@ybl\"}')"); assert.equal((await B('/api/shop')).b.shop.online, false, 'दुकान का पैसा किसी और के खाते में नहीं'); await q("delete from kirana_app.pay")
})
test('हर दुकान का डिज़ाइन और रंग सॉफ्टवेयर से', async () => {
  const g = async c => (await c('/')).b.match(/<html[^>]*>/)[0]; assert.match(await g(A), /data-d="bazaar"/)
  await q("update kirana_app.shops set web=web||'{\"design\":\"sona\",\"color\":\"1e7a3c\",\"tag\":\"घर जैसा भरोसा\"}' where id='s2'"); assert.match(await g(B), /data-d="sona".*1e7a3c/i); assert.equal((await B('/api/shop')).b.shop.tag, 'घर जैसा भरोसा')
  assert.match((await B('/?design=neel')).b, /data-d="neel"/); assert.match(await g(B), /data-d="sona"/)
  await q("update kirana_app.shops set web=web||'{\"design\":\"x\\\"><b>\",\"color\":\"red;}\"}' where id='s2'"); assert.match(await g(B), /data-d="bazaar"/); assert.ok(!(await g(B)).includes('red;}'))
})
test('पहुँचाने की फ़ोटो और सूचना सिर्फ़ उसी ऑर्डर की', async () => {
  const o = (await B('/api/orders', { ...form, items: [{ id: 'm', q: 4 }] })).b.order; assert.equal((await B(`/api/orders/${o.id}/photo`)).s, 404)
  await q("insert into kirana_app.proofs(ord,type,data) values($1,'image/jpeg',$2)", [o.id, Buffer.from('ffd8', 'hex')]); await q("update kirana_app.orders set proof=5,status='done' where id=$1", [o.id])
  assert.ok((await B('/api/orders/' + o.id)).b.order.photo); assert.equal((await B(`/api/orders/${o.id}/photo`)).h.get('content-type'), 'image/jpeg'); assert.equal((await A(`/api/orders/${o.id}/photo`)).s, 404)
  const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } }; assert.equal((await B(`/api/orders/${o.id}/push`, { sub })).s, 200)
  for (const e of ['http://localhost:5432/', 'https://evil.test/fcm.googleapis.com/', 'https://fcm.googleapis.com.evil.test/']) assert.equal((await B(`/api/orders/${o.id}/push`, { sub: { ...sub, endpoint: e } })).s, 400, e)
  const r = await q('select ord from kirana_app.buyer_push'); assert.deepEqual(r, [{ ord: o.id }]); await q("update kirana_app.orders set status='cancelled' where id=$1", [o.id])
})
test('लॉगिन सिर्फ़ Gmail से, हर दुकान का खाता अलग', async () => {
  for (const p of ['join', 'login']) assert.equal((await B('/api/' + p, { mobile: '9876543210', password: 'kuch-bhi' })).s, 404)
  const old = (await B('/api/orders', { ...form, items: [{ id: 'm', q: 4 }] })).b.order
  await q("insert into kirana_app.conf values('google','{\"client_id\":\"meri-id.apps.googleusercontent.com\"}') on conflict(k) do update set v=excluded.v")
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }), jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256' }, e = o => Buffer.from(JSON.stringify(o)).toString('base64url')
  const token = (x = {}, key = privateKey, hd = {}) => { const t = e({ alg: 'RS256', kid: 'k1', ...hd }) + '.' + e({ iss: 'https://accounts.google.com', aud: 'meri-id.apps.googleusercontent.com', sub: '111', email: 'sita@gmail.com', email_verified: true, name: 'सीता', exp: Date.now() / 1000 + 600, ...x }); return t + '.' + crypto.sign('RSA-SHA256', Buffer.from(t), key).toString('base64url') }
  const s2 = createApp({ db: D, fetch: async u => new Response(JSON.stringify(/certs/.test(u) ? { keys: [jwk] } : {})) }).listen(0); await new Promise(r => s2.on('listening', r)); const b2 = `http://127.0.0.1:${s2.address().port}`
  try {
    const cl = at => { const c = client(at, b2); return c }, g = cl('/d/sharma')
    assert.equal((await g('/api/shop')).b.shop.google, true); assert.equal((await g('/api/orders', { ...form, items: [{ id: 'm', q: 4 }] })).b.error, 'e_login')
    const begin = async (c, n) => new URL((await c('/auth/google?next=' + n)).h.get('location')).searchParams
    const back = async (p, tok) => { const r = await fetch(b2 + '/auth/google', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ id_token: tok, state: p.get('state') }) }); return r.headers.get('location') }
    const p = await begin(g, '/checkout'); assert.equal(p.get('redirect_uri'), b2 + '/auth/google'); const ok = { nonce: p.get('nonce') }
    const evil = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey
    for (const t of [token(ok, evil), token({ ...ok, aud: 'doosra' }), token({ ...ok, exp: 1 }), token({ nonce: 'x' }), token({ ...ok, email_verified: false }), token({ ...ok, iss: 'https://evil.test' }), token(ok, privateKey, { alg: 'none' }), 'kachra']) assert.match(await back(p, t), /account\?e=1$/)
    const u = await back(p, token(ok)); assert.match(u, /\/d\/sharma\/auth\/done\?t=/)
    const path = u.slice((b2 + '/d/sharma').length); assert.match((await cl('/d/sharma')(path)).h.get('location'), /e=1$/, 'दूसरे ब्राउज़र में वही लिंक नहीं चलता')
    const p2 = await begin(g, '/checkout'), u2 = (await back(p2, token({ nonce: p2.get('nonce') }))).slice((b2 + '/d/sharma').length); assert.equal((await g(u2)).h.get('location'), '/d/sharma/checkout'); const m = (await g('/api/me')).b.me; assert.equal(m.email, 'sita@gmail.com'); assert.equal(m.name, 'सीता')
    assert.match((await g(u2)).h.get('location'), /e=1$/, 'पर्ची एक ही बार')
    assert.equal((await g('/api/claim', { orders: [old.id] })).s, 200); const jar = (await g('/api/me')); assert.deepEqual(jar.b.orders.map(x => x.id), [old.id])
    const ck = Object.entries(jar.jar).map(x => x.join('=')).join('; '); assert.equal((await fetch(b2 + '/api/me', { headers: { cookie: ck } })).status, 401, 'एक दुकान का लॉगिन दूसरी में नहीं चलता')
    await q("update kirana_app.orders set status='rejected' where id=$1", [old.id]); const n = await g('/api/orders', { ...form, items: [{ id: 'm', q: 4 }] }); assert.equal(n.s, 201); assert.equal((await g('/api/me')).b.orders.length, 2); await q("update kirana_app.orders set status='rejected' where id=$1", [n.b.order.id])
    assert.equal((await g('/auth/google?next=https://evil.test')).s, 303); assert.equal((await g('/api/logout', {})).s, 200); assert.equal((await g('/api/me')).s, 401)
  } finally { s2.closeAllConnections(); s2.close(); await q("delete from kirana_app.conf where k='google'") }
})
test('फोटो, नक्शा और पुराने लिंक', async () => {
  await q("insert into kirana_app.photos values('s2','m','image/png',$1,3)", [Buffer.from('89504e47', 'hex')]); const p = (await B('/api/shop')).b.products.find(x => x.id === 'm'); assert.equal(p.img, 'm?v=3'); assert.equal((await B('/img/m?v=3')).h.get('content-type'), 'image/png'); assert.equal((await A('/img/m')).s, 404)
  const x = (await A('/sitemap.xml')).b; assert.ok(x.includes('/p/an01') && x.includes('/d/sharma/')); assert.match((await B('/p/m')).b, /"price":14/); assert.equal((await B('/order/abc')).h.get('location'), '/d/sharma/o/abc'); assert.equal((await A('/kuch-bhi')).s, 404)
})
test('पुरानी वेबसाइट का हिसाब नई में आता है', async () => {
  const d = await openDb({ dir: '' })
  await d.q('create table settings(k text primary key, v jsonb)'); await d.q("insert into settings values('name','\"मेरी दुकान\"'),('whatsapp','\"9811122233\"'),('open','true'),('upi','\"me@ybl\"'),('_admin','{}')")
  await d.q('create table products(id text, name text, en text, cat text, unit text, price numeric, mrp numeric, buy numeric, stock numeric, low numeric, gst numeric, code text, icon text, color text, img text, about text, loose boolean, active boolean, featured boolean, created timestamptz default now())')
  await d.q("insert into products values('a','आटा','Atta','अनाज','पैकेट',251,285,200,7,5,0,'','bag','#d77b22','i1','',false,true,true),('b','बंद','Band','अनाज','नग',5,5,1,7,5,0,'','bag','#d77b22',null,'',false,false,false)")
  await d.q('create table images(id text, type text, data bytea)'); await d.q("insert into images values('i1','image/jpeg','\\xffd8')"); await d.q('create table ledger(id int)')
  await d.q('create table orders(id int, token text, customer_id int, name text, mobile text, address text, pin text, mode text, slot text, pay text, paid boolean, utr text, status text, items jsonb, sub numeric, ship numeric, total numeric, note text, created timestamptz default now())')
  await d.q("insert into orders values(7,'tok','1','क','9876543210','','','pickup','','upi',false,'U1','packed','[{\"id\":\"a\",\"name\":\"आटा\",\"unit\":\"पैकेट\",\"q\":2,\"price\":251,\"mrp\":285,\"gst\":0,\"amt\":502}]',502,0,502,'')"); await d.q("insert into customers(id,name,mobile) values(1,'क','9876543210')")
  assert.deepEqual(await seed(d), { old: true, items: 2, photos: 1, orders: 1, closed: false, ledger: 0 }); assert.equal(await seed(d), null)
  const [s] = await d.q("select * from kirana_app.shops where id='main'"); assert.equal(s.n, 'मेरी दुकान'); assert.equal(s.web.off, false); assert.match(s.link, /^[0-9a-f]{24}$/)
  const ps = await d.q("select * from kirana_app.web_products where shop='main'"); assert.equal(ps.length, 1); assert.equal(ps[0].price, 251); assert.equal(ps[0].left_q, 5); assert.equal(ps[0].photo_v, 1); assert.equal((await d.q("select cfg->>'vpa' v from kirana_app.pay where shop='main'"))[0].v, 'me@ybl'); await d.close()
})
test('हर भाषा की फ़ाइल पूरी है', () => {
  const dir = new URL('../public/lang/', import.meta.url), R = f => JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8')), hi = R('hi.json'), src = fs.readFileSync(new URL('../public/i18n.js', import.meta.url), 'utf8'), codes = [...src.match(/LANGS = \{(.*?)\}/)[1].matchAll(/(\w+): '/g)].map(m => m[1]); assert.equal(codes.length, 23)
  const vars = s => (s.match(/\{\w+\}/g) || []).sort().join()
  for (const c of codes) { const L = R(c + '.json'); assert.deepEqual(Object.keys(L).sort(), Object.keys(hi).sort(), c); for (const k in hi) { assert.equal(vars(L[k]), vars(hi[k]), `${c} ${k}`); assert.ok(L[k].trim() && !/[<>"]/.test(L[k]), `${c} ${k}`) } }
  const used = ['shop.js', 'art.js'].map(f => fs.readFileSync(new URL('../public/' + f, import.meta.url), 'utf8')).join(''); for (const m of used.matchAll(/\bt\('(\w+)'[,)]/g)) assert.ok(m[1] in hi, m[1])
  for (const m of fs.readFileSync(new URL('../server/app.js', import.meta.url), 'utf8').matchAll(/'(e_\w+)'/g)) assert.ok(m[1] in hi, m[1])
})
test('सारी दुकानें मिटने के बाद: साफ़ पेज, और पहली दुकान वापस नहीं बनती', async () => {
  const d = await openDb({ dir: '' }); await seed(d); await d.q("insert into kirana_app.conf(k,v) values('cleared','true')"); await d.q("delete from kirana_app.slugs where shop='main'"); await d.q("delete from kirana_app.recs where shop='main'"); await d.q("delete from kirana_app.shops where id='main'")
  assert.equal(await seed(d), null); assert.equal((await d.q('select 1 from kirana_app.shops')).length, 0)
  const s = createApp({ db: d, fetch: fake }).listen(0); await new Promise(r => s.on('listening', r)); const u = `http://127.0.0.1:${s.address().port}`
  for (const [p, code, want] of [['/', 200, 'अपनी दुकान का लिंक'], ['/health', 200, 'ok'], ['/d/om-guru', 404, 'दुकान अभी बंद'], ['/d/om-guru/o/x', 404, 'दुकान अभी बंद'], ['/o/x', 404, 'दुकान अभी बंद'], ['/cart', 404, 'दुकान अभी बंद'], ['/api/shop', 404, 'e_noshop'], ['/d/om-guru/api/shop', 404, 'e_noshop'], ['/sitemap.xml', 200, '<loc>']]) { const r = await fetch(u + p), x = await r.text(); assert.equal(r.status, code, p); assert.ok(x.includes(want), p) }
  // नई दुकानें जुड़ते ही मुख्य पता काम का हो जाता है, और हर बदलाव की खबर मिलती है
  const add = async (i, n) => { await d.q("insert into kirana_app.shops(id,n,ph,link,slug) values($1,$2,'9811100033',$1,$1)", [i, n]); await d.q('insert into kirana_app.slugs values($1,$1)', [i]) }
  await add('kavya', 'काव्य <स्टोर>'); let r = await fetch(u + '/', { redirect: 'manual' }); assert.equal(r.status, 302); assert.equal(r.headers.get('location'), '/d/kavya/')
  const ver = async () => (await (await fetch(u + '/d/kavya/api/ver')).json()).v, v1 = await ver(); assert.equal(await ver(), v1); await d.q("update kirana_app.shops set seq=seq+1 where id='kavya'"); assert.notEqual(await ver(), v1)
  await add('amit', 'अमित'); r = await (await fetch(u + '/')).text(); assert.ok(r.includes('/d/kavya/') && r.includes('/d/amit/') && !r.includes('<स्टोर>')); assert.ok(!(await (await fetch(u + '/d/nahi')).text()).includes('/d/amit/'))
  s.closeAllConnections(); s.close(); await d.close()
})
test('भाव है पर स्टॉक कभी नहीं गिना: ऑर्डर हो सकता है, दुकान चाहे तो बंद करे', async () => {
  const c = client('/d/sharma'); await item('u1', 'बिना गिनती', 'नग', 60, 0, { po: true }); await item('u2', 'गिना, खत्म', 'नग', 60, 0)
  const L = id => left(c, id), o = id => c('/api/orders', { name: 'ग', mobile: '9876543210', address: 'मकान 12, सदर बाज़ार', pin: '110006', mode: 'delivery', pay: 'cod', items: [{ id, q: 2 }] })
  assert.equal(await L('u1'), 100); assert.equal(await L('u2'), 0); assert.ok((await o('u1')).b.order); assert.equal(await L('u1'), 100); assert.equal((await o('u2')).s, 409)
  await q("update kirana_app.shops set web=web||'{\"needStock\":true}' where id='s2'"); assert.equal(await L('u1'), 0); assert.equal((await o('u1')).s, 409); await q("update kirana_app.shops set web=web-'needStock' where id='s2'")
})
test('लाइसेंस खत्म: दुकान दिखती है, नया ऑर्डर नहीं जाता, तारीख बढ़ते ही फिर चालू', async () => {
  const c = client('/d/sharma'), o = () => c('/api/orders', { name: 'ग', mobile: '9876543210', address: 'मकान 12, सदर बाज़ार', pin: '110006', mode: 'delivery', pay: 'cod', items: [{ id: 'u1', q: 2 }] })
  await q("update kirana_app.shops set lic=now()-interval '1 minute' where id='s2'"); let s = (await c('/api/shop')).b; assert.equal(s.shop.open, false); assert.equal(s.shop.locked, true); assert.ok(s.products.length); let r = await o(); assert.equal(r.s, 403); assert.equal(r.b.error, 'e_closed')
  await q("update kirana_app.shops set lic=now()+interval '30 days' where id='s2'"); assert.equal((await c('/api/shop')).b.shop.open, true); await q("update kirana_app.shops set lic=null where id='s2'")
})
test('खोज: किसी भी लिपि में, छोटी गलती के साथ भी', async () => {
  const { dress, find, kinds } = await import('../public/look.js'), L = ['Aashirvaad Shudh Chakki Atta 5kg', 'Tata Salt 1kg', 'Lux Rose Soap 100g', 'Maggi Masala Noodles 70g', 'Colgate Strong Teeth Toothpaste 500g', 'Amul Butter 100g'].map((name, i) => dress({ id: i, name, en: '', cat: 'नाश्ता', icon: 'box', color: '', left: 5 }))
  for (const [x, i] of [['आटा', 0], ['aata', 0], ['ਆਟਾ', 0], ['नमक', 1], ['साबुन', 2], ['मैगी', 3], ['magi', 3], ['कोलगेट', 4], ['makkhan', 5]]) assert.equal(find(L, x)[0]?.id, i, x)
  assert.equal(find([...L, dress({ id: 9, name: 'Bhindi (Lady Finger)', en: '', al: 'भिंडी okra', cat: 'अनाज', icon: 'box', color: '', left: 5 })], 'okra')[0]?.id, 9)
  assert.equal(find(L, 'xyzq').length, 0); assert.equal(kinds(L, 'hi').length, 0)
})
test('डिलीवरी वाले की लोकेशन: सिर्फ़ उसी ऑर्डर पर, रास्ते की लकीर और कोड सामान उठाने के बाद, खत्म होते ही बंद', async () => {
  await q("update kirana_app.shops set web=web||'{\"lat\":28.65,\"lng\":77.19}' where id='s2'"); assert.deepEqual((await B('/api/shop')).b.shop.spot, [28.65, 77.19])
  await item('naksha', 'नक्शे वाला', 'नग', 60, 50); const go = x => B('/api/orders', { ...form, items: [{ id: 'naksha', q: 1 }], ...x }, { headers: { 'X-Forwarded-For': '10.9.9.9' } })
  const first = await go({ spot: [28.6512345678, 77.2] }); assert.equal(first.s, 201, JSON.stringify(first.b))
  const o = first.b.order, get = async () => (await B('/api/orders/' + o.id)).b.order, tr = async () => (await B(`/api/orders/${o.id}/track`)).b
  let [r] = await q('select lat,lng from kirana_app.orders where id=$1', [o.id]); assert.deepEqual([r.lat, r.lng], [28.651235, 77.2])
  for (const spot of [['x', 1], [0, 0], [99, 77], null, 'a']) { const z = (await go({ spot })).b.order; [r] = await q('select lat from kirana_app.orders where id=$1', [z.id]); assert.equal(r.lat, null); await B(`/api/orders/${z.id}/cancel`, {}) }
  assert.equal((await get()).rider, undefined); assert.equal((await tr()).lat, undefined)
  await q("update kirana_app.orders set status='accepted',rider='r1',rider_n='राजू',rider_ph='9811112222',rider_at=now(),otp='4821' where id=$1", [o.id])
  await q("insert into kirana_app.track(ord,lat,lng,at,trail) values($1,28.66,77.18,now(),'[[28.66,77.18,1]]')", [o.id])
  let g = await get(), k = await tr(); assert.deepEqual(g.rider, { name: 'राजू', phone: '9811112222' }); assert.equal(g.otp, ''); assert.deepEqual(g.spot, [28.651235, 77.2]); assert.equal(k.lat, 28.66); assert.deepEqual(k.trail, [])
  assert.equal((await A(`/api/orders/${o.id}/track`)).s, 404)
  await q("update kirana_app.orders set status='out',near_at=now() where id=$1", [o.id]); g = await get(); k = await tr(); assert.equal(g.otp, '4821'); assert.equal(g.near, true); assert.equal(k.trail.length, 1)
  await q("update kirana_app.orders set status='done' where id=$1", [o.id]); g = await get(); k = await tr(); assert.equal(g.rider, undefined); assert.equal(k.lat, undefined); assert.equal((await q('select 1 from kirana_app.track where ord=$1', [o.id])).length, 0)
})
test('CSV पढ़ना', () => assert.deepEqual(csv.parse('\uFEFFname;price\r\n"आटा; 5 किलो";265\r\n'), [{ name: 'आटा; 5 किलो', price: '265' }]))

test('हर सामान पर असली फ़ोटो', async () => {
  const fs = await import('node:fs'), { picOf } = await import('../server/pics.js'), pub = new URL('../public/', import.meta.url)
  const all = JSON.parse(fs.readFileSync(new URL('pics.json', pub), 'utf8'))
  for (const v of new Set(Object.values(all))) { assert.match(v, /^pics\/[pk]\/[\w-]+\.webp$/); assert.ok(fs.existsSync(new URL(v, pub)), v) }
  assert.match(picOf('Tata Salt 1kg', '', 'तेल-मसाला'), /^pics\/p\//)
  assert.equal(picOf('Tata Salt 500g', '', 'तेल-मसाला'), picOf('Tata Salt 1kg', '', 'तेल-मसाला'))
  for (const n of ['Kuch Naya Cheez 5kg', 'नया सामान', 'XYZ Soap 90g']) assert.ok(fs.existsSync(new URL(picOf(n, '', 'साबुन'), pub)), n)
  for (const [n, k] of [['मैगी नूडल 70 ग्राम', 'noodles|p/'], ['सेवई 200 ग्राम', 'sevai'], ['देसी घी', 'ghee'], ['नहाने का साबुन', 'soap']]) assert.match(picOf(n, '', 'और सामान'), new RegExp(k), n)
  for (const n of ['सरसों का तेल 1 लीटर', 'लाल मिर्च पाउडर']) assert.match(picOf(n, '', 'तेल-मसाला'), /^pics\/k\//, n) // बिना ब्रांड के नाम पर किसी ब्रांड का पैकेट नहीं
  assert.ok(picOf('XYZ Soap 90g', '', 'और सामान').includes('/k/soap'))
})
