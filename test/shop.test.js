import test from 'node:test'
import assert from 'node:assert/strict'
import { openDb } from '../server/db.js'
import { createApp, seed } from '../server/app.js'
import * as csv from '../server/csv.js'

const db = await openDb({ url: process.env.TEST_DATABASE_URL || '', dir: '' })
if (process.env.TEST_DATABASE_URL) await db.q('drop schema public cascade; create schema public').then(async () => { await db.close() })
const D = process.env.TEST_DATABASE_URL ? await openDb({ url: process.env.TEST_DATABASE_URL }) : db
await seed(D)
const srv = createApp({ db: D, adminPassword: 'owner-pass-1' }).listen(0)
await new Promise(r => srv.on('listening', r))
const base = `http://127.0.0.1:${srv.address().port}`
test.after(async () => { srv.closeAllConnections(); srv.close(); await D.close() })
const client = () => { let ck = ''; return async (p, b, o = {}) => { const r = await fetch(base + p, { method: b ? 'POST' : 'GET', ...o, headers: { 'Content-Type': 'application/json', cookie: ck, ...o.headers }, body: o.raw ?? (b && (typeof b === 'string' ? b : JSON.stringify(b))) }); const s = r.headers.get('set-cookie'); if (s) ck = s.split(';')[0]; const t = await r.text(); let j; try { j = JSON.parse(t) } catch { j = t } return { s: r.status, b: j } } }
const admin = client(), guest = client(), user = client()
const form = { name: 'सीता', mobile: '+91 98765 43210', mode: 'delivery', pay: 'cod', address: 'मकान 12, गली 3, करोल बाग', pin: '110005' }
const stock = async id => (await D.q('select stock from products where id=$1', [id]))[0].stock

test('दुकान बंद हो तो ऑर्डर नहीं', async () => {
  const d = (await guest('/api/shop')).b
  assert.ok(d.products.length > 100); assert.ok(!('buy' in d.products[0])); assert.ok(!Object.keys(d.shop).some(k => k[0] === '_'))
  assert.equal((await guest('/api/orders', { ...form, items: [{ id: 'an01', q: 1 }] })).s, 403)
})
test('एडमिन बिना पासवर्ड नहीं खुलता', async () => {
  for (const p of ['home', 'orders', 'products', 'customers', 'purchases', 'products.csv', 'backup.json']) assert.equal((await guest('/api/admin/' + p)).s, 401, p)
  assert.equal((await guest('/api/admin/settings', { open: true })).s, 401)
  assert.equal((await guest('/api/admin/login', { password: 'galat' })).s, 401)
  assert.equal((await admin('/api/admin/login', { password: 'owner-pass-1' })).s, 200)
})
test('दुकान WhatsApp नंबर के बिना चालू नहीं होती', async () => {
  assert.equal((await admin('/api/admin/settings', { open: true })).s, 400)
  assert.equal((await admin('/api/admin/settings', { open: true, whatsapp: '9811122233', upi: 'shop@okaxis' })).b.shop.open, true)
})
test('ऑर्डर: भाव सर्वर का, स्टॉक घटता है, रद्द पर लौटता है', async () => {
  const before = await stock('an01'), r = await guest('/api/orders', { ...form, items: [{ id: 'an01', q: 2, price: 1 }, { id: 'an16', q: .75 }] })
  assert.equal(r.s, 201); assert.equal(r.b.order.sub, 265 * 2 + 39); assert.equal(r.b.order.ship, 0); assert.equal(r.b.order.mobile, '9876543210')
  assert.ok(!JSON.stringify(r.b).includes('"buy"')); assert.equal(await stock('an01'), before - 2)
  assert.equal((await guest('/api/orders/' + r.b.order.token)).b.order.id, r.b.order.id)
  assert.equal((await guest('/api/orders/' + r.b.order.id)).s, 404)
  assert.equal((await guest(`/api/orders/${r.b.order.token}/cancel`, {})).b.order.status, 'cancelled')
  assert.equal(await stock('an01'), before)
  assert.equal((await guest(`/api/orders/${r.b.order.token}/cancel`, {})).s, 409); assert.equal(await stock('an01'), before)
})
test('गलत ऑर्डर रुकते हैं और स्टॉक नहीं बिगड़ता', async () => {
  const before = await stock('an01'), bad = async (x, s = 400) => assert.equal((await guest('/api/orders', { ...form, items: [{ id: 'an01', q: 1 }], ...x })).s, s, JSON.stringify(x))
  await bad({ items: [{ id: 'an01', q: 1.5 }] }); await bad({ items: [{ id: 'an01', q: -1 }] }); await bad({ items: [{ id: 'an01', q: 1 }, { id: 'an01', q: 1 }] })
  await bad({ items: [{ id: 'an01', q: 51 }] }, 409); await bad({ items: [{ id: 'an01', q: 1 }, { id: 'nahi', q: 1 }] }, 409)
  await bad({ items: [] }); await bad({ mobile: '12345' }); await bad({ address: '' }); await bad({ pin: '12' }); await bad({ total: 5 }, 409); await bad({ pay: 'khata' }, 403); await bad({ pay: 'free' })
  await bad({ items: [{ id: 'na01', q: 1 }] })
  assert.equal(await stock('an01'), before)
  await admin('/api/admin/settings', { pins: '110001' }); await bad({}); await admin('/api/admin/settings', { pins: '' })
})
test('आखिरी सामान दो लोगों को नहीं बिकता', async () => {
  await admin('/api/admin/products/quick', { rows: [{ id: 'an02', stock: 1 }] })
  const r = await Promise.all([1, 2, 3].map(() => guest('/api/orders', { ...form, items: [{ id: 'an02', q: 1 }] })))
  assert.deepEqual(r.map(x => x.s).sort(), [201, 409, 409]); assert.equal(await stock('an02'), 0)
})
test('डिलीवरी के पैसे और UPI', async () => {
  const { order: o } = (await guest('/api/orders', { ...form, pay: 'upi', items: [{ id: 'an04', q: 1 }] })).b
  assert.equal(o.total, 149 + 30)
  const svg = await fetch(`${base}/api/orders/${o.token}/upi.svg`); assert.match(await svg.text(), /<svg/)
  assert.equal((await guest(`/api/orders/${o.token}/utr`, { utr: '412345678901' })).b.order.utr, '412345678901')
  assert.equal((await admin(`/api/admin/orders/${o.id}/paid`, { paid: true })).b.order.paid, true)
  assert.equal((await admin(`/api/admin/orders/${o.id}/status`, { to: 'done' })).s, 409)
  for (const to of ['packed', 'out', 'done']) assert.equal((await admin(`/api/admin/orders/${o.id}/status`, { to })).b.order.status, to)
})
test('ग्राहक खाता और उधार', async () => {
  assert.equal((await user('/api/join', { name: 'राम', mobile: '9000000001', password: 'abc' })).s, 400)
  assert.equal((await user('/api/join', { name: 'राम', mobile: '9000000001', password: 'ram-123' })).s, 200)
  assert.equal((await guest('/api/join', { name: 'चोर', mobile: '9000000001', password: 'chor-123' })).s, 409)
  assert.equal((await guest('/api/login', { mobile: '9000000001', password: 'galat' })).s, 401)
  const c = (await admin('/api/admin/customers')).b.customers.find(x => x.mobile === '9000000001')
  await admin('/api/admin/customers', { ...c, credit: true, credit_limit: 500 })
  const o = { ...form, mode: 'pickup', pay: 'khata', items: [{ id: 'an01', q: 1 }] }
  const a = await user('/api/orders', o); assert.equal(a.s, 201)
  assert.equal((await user('/api/orders', o)).s, 409)
  assert.equal((await user('/api/me')).b.me.due, 265)
  await admin(`/api/admin/customers/${c.id}/ledger`, { amount: 100, kind: 'got' }); assert.equal((await user('/api/me')).b.me.due, 165)
  await admin(`/api/admin/orders/${a.b.order.id}/status`, { to: 'cancelled' }); assert.equal((await user('/api/me')).b.me.due, -100)
  const { password } = (await admin(`/api/admin/customers/${c.id}/password`, {})).b
  assert.equal((await user('/api/me')).s, 401); assert.equal((await user('/api/login', { mobile: '9000000001', password })).s, 200)
})
test('खरीद से स्टॉक बढ़ता है', async () => {
  const before = await stock('na01'), r = await admin('/api/admin/purchases', { supplier: 'थोक वाला', items: [{ id: 'na01', q: 24, rate: 12.25 }], paid: 100 })
  assert.equal(r.b.purchase.total, 294); assert.equal(await stock('na01'), before + 24)
  assert.equal((await admin(`/api/admin/purchases/${r.b.purchase.id}/pay`, { amount: 200 })).s, 400); assert.equal((await admin(`/api/admin/purchases/${r.b.purchase.id}/pay`, { amount: 194 })).s, 200)
})
test('CSV निकालना और चढ़ाना, गलत लाइन पर कुछ नहीं बदलता', async () => {
  const t = (await admin('/api/admin/products.csv')).b, H = { headers: { 'Content-Type': 'text/csv' } }
  assert.equal((await admin('/api/admin/products.csv', t, H)).b.count, 126)
  assert.equal((await admin('/api/admin/products.csv', 'id;name;cat;price;mrp\nan01;आटा;अनाज;100;120\nan03;दाल;गलत;5;5', H)).s, 400)
  assert.equal((await D.q("select price from products where id='an01'"))[0].price, 265)
  assert.equal((await admin('/api/admin/products.csv', 'id,price,name\nan01,250,आटा', H)).b.count, 1)
  const [p] = await D.q("select * from products where id='an01'"); assert.equal(p.price, 250); assert.equal(p.mrp, 285)
  assert.deepEqual(csv.parse(csv.make(['a'], [{ a: '=1+1' }, { a: 'x,"y"\nz' }])).map(r => r.a), ["'=1+1", 'x,"y"\nz'])
})
test('फोटो, होम, बैकअप, पेज', async () => {
  const png = Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), Buffer.alloc(200)])
  const put = (id, b, t) => admin(`/api/admin/products/${id}/image`, null, { method: 'PUT', headers: { 'Content-Type': t }, raw: b })
  assert.equal((await put('an03', Buffer.from('<svg onload=x>'.repeat(20)), 'image/png')).s, 400)
  const { img } = (await put('an03', png, 'image/png')).b, i = await fetch(`${base}/img/${img}`); assert.equal(i.headers.get('content-type'), 'image/png'); assert.equal((await i.arrayBuffer()).byteLength, png.length)
  assert.equal((await admin('/api/admin/products/an03/image', null, { method: 'DELETE' })).s, 200); assert.equal((await fetch(`${base}/img/${img}`)).status, 404)
  const home = await admin('/api/admin/home'); assert.equal(home.s, 200); assert.ok(home.b.today.orders >= 2); assert.ok(home.b.gain > 0)
  const bk = (await admin('/api/admin/backup.json')).b; assert.ok(bk.customers.length && !('pass' in bk.customers[0]))
  let r = await fetch(base + '/p/an01'); assert.equal(r.status, 200); assert.match(await r.text(), /application\/ld\+json/)
  assert.equal((await fetch(base + '/kuch-bhi')).status, 404); assert.match(await (await fetch(base + '/sitemap.xml')).text(), /\/p\/an01</)
  await admin('/api/admin/settings', { name: '<script>x</script>' }); assert.ok(!(await (await fetch(base + '/')).text()).includes('<script>x')); await admin('/api/admin/settings', { name: 'दुकान' })
})
test('मालिक अपना पासवर्ड बनाए तो शुरू वाला बंद, और बिना खाते के ऑर्डर खाते में जुड़ते हैं', async () => {
  const x = client(); assert.equal((await admin('/api/admin/password', { password: 'chhota' })).s, 400)
  assert.equal((await admin('/api/admin/password', { password: 'mera-naya-pass' })).s, 200); assert.equal((await admin('/api/admin/home')).b.ownPassword, true)
  assert.equal((await x('/api/admin/login', { password: 'owner-pass-1' })).s, 401); assert.equal((await x('/api/admin/login', { password: 'mera-naya-pass' })).s, 200)
  assert.ok(!JSON.stringify((await admin('/api/admin/backup.json')).b).includes('_admin'))
  const o = (await guest('/api/orders', { ...form, mobile: '9000000002', items: [{ id: 'an04', q: 1 }] })).b.order
  await x('/api/join', { name: 'अ', mobile: '9000000003', password: 'abc-123', orders: [o.token] }); assert.equal((await x('/api/me')).b.orders.length, 0)
  await x('/api/join', { name: 'ब', mobile: '9000000002', password: 'abc-123', orders: [o.token] }); assert.equal((await x('/api/me')).b.orders.length, 1)
})
test('दूसरी साइट से भेजा अनुरोध और बार-बार का लॉगिन रुकता है', async () => {
  assert.equal((await admin('/api/admin/settings', { open: false }, { headers: { origin: 'https://evil.example' } })).s, 403)
  assert.equal((await admin('/api/admin/settings', 'open=0', { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } })).s, 415)
  let last; for (let i = 0; i < 12; i++) last = await guest('/api/admin/login', { password: 'x' + i }); assert.equal(last.s, 429)
})

test('एडमिन के फ़ॉर्म: id नाम वाले खाने से फ़ॉर्म की पहचान न बिगड़े', async () => {
  const { readFile } = await import('node:fs/promises')
  const src = await readFile(new URL('../public/admin.js', import.meta.url), 'utf8')
  assert.doesNotMatch(src, /\bf\.id ===/)
})
