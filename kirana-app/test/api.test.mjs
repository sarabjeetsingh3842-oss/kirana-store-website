// DATABASE_URL=... node --test test/   (खाली जाँच डेटाबेस पर ही चलाएँ)
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { after, before, test } from 'node:test'
import { createHash, createDecipheriv, pbkdf2Sync } from 'node:crypto'
import pg from 'pg'
const PORT = 4567, B = `http://127.0.0.1:${PORT}`, CODE = 'test-setup-code-123456'; let p, ck = ''
const call = async (path, b = {}, h = {}) => { const r = await fetch(B + '/api/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: ck, 'X-Forwarded-For': Math.random() + '', ...h }, body: JSON.stringify(b) }); const c = r.headers.get('set-cookie'); if (c) ck = c.split(';')[0]; return { s: r.status, ...(await r.json()) } }
const au = t => ({ Authorization: 'Bearer ' + t }), prod = (id, st) => ({ s: 'P', id, k: 'n', d: { id, n: id, st } })
before(async () => { p = spawn('node', ['server.mjs'], { env: { ...process.env, PORT, ADMIN_SETUP: createHash('sha256').update(CODE).digest('hex'), INSECURE: '1', PAY_KEY: 'jaanch', ADMIN_ME: JSON.stringify({ firm: 'नमूना फर्म', n: 'नमूना', ph: '+91 90000 00001' }), SITE_URL: 'https://site.test', LINK_APP: 'https://app.test', GRAPH: 'http://127.0.0.1:4699' }, stdio: 'inherit' }); for (let i = 0; i < 50; i++) { try { if ((await fetch(B + '/healthz')).ok) return } catch { } await new Promise(r => setTimeout(r, 100)) } throw new Error('नहीं चला') })
after(() => p.kill())
let A, Z, a, a2, z
test('एडमिन', async () => {
  assert.equal((await call('admin/list')).s, 401); assert.equal((await call('admin/add', { n: 'x', ph: '9876543210' })).s, 401); assert.equal((await call('admin/setup', { code: 'galat', pw: 'abcd12345' })).s, 403); assert.equal((await call('admin/setup', { code: CODE, pw: '1987' })).s, 400)
  assert.equal((await call('admin/setup', { code: CODE, pw: 'dukaan2027' })).s, 200); ck = ''; assert.equal((await call('admin/setup', { code: CODE, pw: 'dusra12345' })).s, 403); assert.equal((await call('admin/login', { pw: 'galat1234' })).s, 403); assert.equal((await call('admin/login', { pw: 'dukaan2027' })).s, 200)
  assert.equal((await call('admin/add', { n: 'अ', ph: '12345' })).s, 400); assert.equal((await call('admin/add', { n: 'अ', ph: '9876543210', gs: 'ABC' })).s, 400)
  A = (await call('admin/add', { n: 'ओम स्टोर', ph: '+91 98765 43210', gs: '07ABCDE1234F1Z5', ad: 'दिल्ली' })).shop; assert.equal(A.ph, '9876543210'); assert.equal((await call('admin/add', { n: 'b', ph: '9876543210' })).s, 409); Z = (await call('admin/add', { n: 'दूसरी', ph: '9876543211' })).shop
})
test('लिंक और PIN', async () => {
  assert.equal((await call('link', { link: 'x'.repeat(24) })).s, 404); const i = await call('link', { link: A.link }); assert.equal(i.n, 'ओम स्टोर'); assert.equal(i.set, false); assert.equal((await call('join', { link: A.link, pin: '111111' })).s, 400)
  a = await call('join', { link: A.link, pin: 'dukaan48' }); assert.equal(a.no, 1); assert.equal((await call('join', { link: A.link, pin: 'galat000' })).s, 403); a2 = await call('join', { link: A.link, pin: 'dukaan48' }); assert.equal(a2.no, 2); z = await call('join', { link: Z.link, pin: 'sharma73' })
})
test('एक दुकान दूसरी का डेटा न देखे, न बदले', async () => {
  await call('sync', { cur: 0, ops: [{ n: 1, ch: [prod('p1', 10), prod('p2', 5)] }] }, au(a.tok)); const r = await call('sync', { cur: 0, ops: [], shop: A.id, id: A.id }, au(z.tok)); assert.deepEqual(r.recs, [])
  await call('sync', { cur: 0, shop: A.id, ops: [{ n: 1, ch: [{ s: 'P', id: 'p1', k: 'd' }, prod('p2', 999)] }] }, au(z.tok)); const q = await call('sync', { cur: 0, ops: [] }, au(a.tok)); assert.deepEqual(q.recs.map(x => [x[1], x[2].st]), [['p1', 10], ['p2', 5]])
  assert.equal((await call('sync', { cur: 0 }, au('A'.repeat(43)))).s, 401); assert.equal((await call('sync', { cur: 0 })).s, 401); assert.equal((await call('admin/list', {}, { Cookie: 'ka=' + a.tok })).s, 401)
})
test('दोबारा भेजने पर दो बार न लगे, और दो डिवाइस का स्टॉक जुड़े', async () => {
  const o = [{ n: 2, ch: [{ s: 'P', id: 'p1', k: 'p', inc: { st: -3 } }] }]; await call('sync', { cur: 0, ops: o }, au(a.tok)); await call('sync', { cur: 0, ops: o }, au(a.tok))
  const r = await call('sync', { cur: 2, ops: [{ n: 1, ch: [{ s: 'P', id: 'p1', k: 'p', inc: { st: -2 } }] }] }, au(a2.tok)); assert.equal(r.recs.find(x => x[1] === 'p1')[2].st, 5)
  await Promise.all([...Array(10)].map((_, i) => call('sync', { cur: 0, ops: [{ n: 10 + i, ch: [{ s: 'P', id: 'p2', k: 'p', inc: { st: 1 } }] }] }, au(i % 2 ? a.tok : a2.tok)))); const e = await call('sync', { cur: 0, ops: [] }, au(a.tok)); assert.ok(e.recs.find(x => x[1] === 'p2')[2].st > 5)
})
test('खराब डेटा से अटके नहीं', async () => { const r = await call('sync', { cur: 0, ops: [{ n: 90, ch: [null, { s: 'X', id: 'a', k: 'n', d: { id: 'a' } }, { s: 'M', id: 'acc', k: 'n', d: { id: 'acc' } }, { s: 'P', id: 'p9', k: 'n', d: { id: 'p9', n: 'a\u0000b' } }] }] }, au(a.tok)); assert.equal(r.s, 200); assert.equal(r.last, 90); assert.ok(r.recs.some(x => x[1] === 'p9')); assert.ok(!r.recs.some(x => x[0] !== 'P')) })
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL }), q = (t, v) => db.query(t, v).then(r => r.rows); after(() => db.end())
test('मोबाइल और पासवर्ड से लॉगिन, पुराना PIN भी चले', async () => {
  assert.equal((await call('login', { ph: '9876543210', pw: 'dukaan48' })).link, A.link); assert.equal((await call('login', { ph: '9876543210', pw: 'galat' })).s, 403); assert.equal((await call('login', { ph: '9000000000', pw: 'x' })).s, 403)
  const o = (await call('admin/add', { n: 'पुरानी दुकान', ph: '9876543219' })).shop; const c = await import('node:crypto'), salt = c.randomBytes(16); await q('update kirana_app.shops set pin=$2, devn=1 where id=$1', [o.id, { h: c.pbkdf2Sync('4826', salt, 210000, 32, 'sha256').toString('hex'), s: salt.toString('hex') }])
  assert.equal((await call('link', { link: o.link })).pw, false); const d = await call('join', { link: o.link, pin: '4826' }); assert.equal(d.s, 200); assert.equal((await call('login', { ph: '9876543219', pw: '4826' })).s, 403); assert.equal((await call('pin', { old: '4826', pin: '123456' }, au(d.tok))).s, 400); assert.equal((await call('pin', { old: '4826', pin: 'mera-pass' }, au(d.tok))).s, 200); assert.equal((await call('login', { ph: '9876543219', pw: 'mera-pass' })).link, o.link)
})
test('प्रोफ़ाइल: एडमिन और ऐप एक ही', async () => {
  await call('sync', { cur: 0, ops: [{ n: 100, ch: [{ s: 'M', id: 'shop', k: 'n', d: { id: 'shop', n: 'ओम स्टोर', ph: '9876543210' } }, { s: 'M', id: 'shop', k: 'p', set: { n: 'नया नाम', ad: 'पता 2', ph: '12' } }] }] }, au(a.tok)); let s = (await call('admin/list')).shops.find(x => x.id === A.id); assert.equal(s.n, 'नया नाम'); assert.equal(s.ad, 'पता 2'); assert.equal(s.ph, '9876543210')
  await call('admin/edit', { id: A.id, n: 'एडमिन का नाम', ph: '9876543210' }); assert.equal((await call('sync', { cur: 0, ops: [] }, au(a.tok))).shop.n, 'एडमिन का नाम'); assert.ok(s.url.startsWith('https://site.test/d/om-store'))
  const w = { delivery: true, pickup: true, cod: true, online: true, fee: '20', pins: '110005 110006', slug: 'om-guru' }; assert.equal((await call('web', { set: w }, au(a.tok))).url, 'https://site.test/d/om-guru'); assert.equal((await call('web', { set: w }, au(z.tok))).s, 409); assert.equal((await call('web', { set: { ...w, slug: 'admin' } }, au(z.tok))).s, 400); assert.equal((await call('web', { set: { ...w, slug: '', cod: false, online: false } }, au(z.tok))).s, 400); assert.equal((await q("select count(*)::int c from kirana_app.slugs where shop=$1", [A.id]))[0].c, 2); assert.equal((await call('admin/web', { id: A.id })).fee, 20)
})
test('गेटवे की चाबी बंद रहे और वापस न आए', async () => {
  const r = await call('pay', { set: { kind: 'razorpay', id: 'rzp_test_abcdefgh12', secret: 'bahut-gupt-chabi' } }, au(a.tok)); assert.equal(r.has, true); assert.ok(!JSON.stringify(r).includes('bahut')); const [p] = await q('select * from kirana_app.pay where shop=$1', [A.id]); assert.ok(!JSON.stringify(p).includes('bahut'))
  const b = Buffer.from(p.sec, 'base64'), d = createDecipheriv('aes-256-gcm', createHash('sha256').update('jaanch').digest(), b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); assert.equal(JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()])).key_secret, 'bahut-gupt-chabi')
  assert.equal((await call('pay', { set: { kind: 'razorpay', id: 'rzp_test_abcdefgh12' } }, au(a.tok))).has, true); assert.equal((await call('pay', { set: { kind: 'razorpay', id: 'rzp_live_doosri123' } }, au(a.tok))).s, 400); assert.equal((await call('pay', {}, au(z.tok))).kind, ''); assert.equal((await call('admin/pay', { set: { kind: 'upi', vpa: 'admin@bank' } })).s, 404); assert.equal((await call('admin/pay', { id: Z.id, set: { kind: 'upi', vpa: 'zstore@bank' } })).kind, 'upi'); assert.equal((await call('pay', {}, au(z.tok))).cfg.vpa, 'zstore@bank'); assert.equal((await call('pay', {}, au(a.tok))).kind, 'razorpay'); assert.equal((await call('pay', { set: { kind: 'upi', vpa: 'galat' } }, au(z.tok))).s, 400)
})
test('ऑर्डर: सिर्फ़ उसी दुकान को, सही क्रम में', async () => {
  const mk = (id, pay, no) => q(`insert into kirana_app.orders(id,shop,no,name,ph,mode,pay,items,sub,ship,total) values($1,$2,$3,'राम','9811111111','delivery',$4,$5,50,20,70)`, [id, A.id, no, pay, JSON.stringify([{ id: 'p1', n: 'p1', u: 'नग', q: 2, r: 10, amt: 20 }, { id: 'p2', n: 'p2', u: 'नग', q: 3, r: 10, amt: 30 }])]); await mk('order-token-1', 'cod', 1); await mk('order-token-2', 'online', 2)
  assert.equal((await call('ring', { id: 'order-token-1' })).s, 200); assert.equal((await q("select rung from kirana_app.orders where id='order-token-1'"))[0].rung, 1); await call('ring', { id: 'order-token-1' }); assert.equal((await q("select rung from kirana_app.orders where id='order-token-1'"))[0].rung, 1)
  const l = await call('orders', {}, au(a.tok)); assert.equal(l.orders.length, 2); assert.equal((await call('orders', {}, au(z.tok))).orders.length, 0); assert.equal((await call('orders', { rev: l.rev }, au(a.tok))).orders.length, 0); assert.equal((await call('orders', {})).s, 401)
  const o = (id, to, x = {}, t = a.tok) => call('order', { id, to, ...x }, au(t)); assert.equal((await o('order-token-1', 'accepted', {}, z.tok)).s, 404); assert.equal((await o('order-token-1', 'done')).s, 409); assert.equal((await o('order-token-1', 'accepted', { q: { p1: 5 } })).s, 400)
  const k = (await o('order-token-1', 'accepted', { q: { p1: 1, p2: 0 } })).order; assert.deepEqual([k.sub, k.total, k.items.length], [10, 30, 1]); assert.equal((await o('order-token-1', 'accepted')).s, 409); assert.equal(k.url, 'https://site.test/o/order-token-1'); const f = (await o('order-token-1', 'done')).order; assert.deepEqual([f.paid, f.how, f.dev], [true, 'नकद', 1])
  await o('order-token-2', 'accepted'); assert.equal((await o('order-token-2', 'done')).s, 400); assert.equal((await o('order-token-2', 'paid')).order.paid, true); assert.equal((await o('order-token-2', 'done')).order.how, 'दुकान'); assert.equal((await call('orders', { rev: l.rev }, au(a.tok))).orders.length, 2)
})
test('सूचना और फ़ोटो', async () => {
  assert.ok((await call('push', {}, au(a.tok))).key.length > 80); assert.equal((await call('push', { sub: { endpoint: 'https://andar.local/x', keys: { p256dh: 'A'.repeat(87), auth: 'A'.repeat(22) } } }, au(a.tok))).s, 400)
  const png = Buffer.concat([Buffer.from('89504e470d0a1a0a0000000d', 'hex'), Buffer.alloc(200)]).toString('base64'); assert.ok((await call('photo', { p: 'p1', data: png }, au(a.tok))).v); assert.equal((await fetch(`${B}/photo/${A.id}/p1`)).headers.get('content-type'), 'image/png'); assert.equal((await call('photo', { p: 'p1', data: Buffer.from('<svg>').toString('base64') }, au(a.tok))).s, 400); assert.equal((await fetch(`${B}/photo/${Z.id}/p1`)).status, 404)
})
test('हर दुकान का अलग डिज़ाइन, डोमेन और Google', async () => {
  const wa = await call('web', {}, au(a.tok)), wz = await call('web', {}, au(z.tok)); assert.ok(wa.design && wz.design); assert.notEqual(wa.design, wz.design); assert.match(wa.color, /^[0-9a-f]{6}$/)
  const n = await call('web', { set: { ...wa, design: 'sona', color: '#112233', tag: 'सस्ता और ताज़ा' } }, au(a.tok)); assert.equal(n.design, 'sona'); assert.equal(n.color, '112233'); assert.equal(n.tag, 'सस्ता और ताज़ा')
  const { design, color, tag, ...old } = n, o = await call('web', { set: { ...old, design: 'nahi' } }, au(a.tok)); assert.equal(o.design, 'sona'); assert.equal(o.tag, 'सस्ता और ताज़ा'); assert.equal((await call('web', {}, au(z.tok))).design, wz.design)
  assert.equal((await call('admin/site', { base: 'galat' })).s, 400); assert.equal((await call('admin/site', { google: 'x' })).s, 400); const g = '123-abc.apps.googleusercontent.com', x = await call('admin/site', { base: 'https://www.MeriDukan.in/', google: g }); assert.equal(x.base, 'meridukan.in'); assert.equal(x.google, g)
  assert.equal((await call('web', {}, au(a.tok))).url, `https://${n.slug}.meridukan.in`); assert.ok((await call('admin/list')).shops.every(s => s.url.endsWith('.meridukan.in'))); await call('admin/site', { base: '' }); assert.equal((await call('web', {}, au(a.tok))).url, `https://site.test/d/${n.slug}`)
})
test('पहुँचाने की फ़ोटो और पेमेंट की सूचना', async () => {
  const q = new pg.Client({ connectionString: process.env.DATABASE_URL }); await q.connect(); after(() => q.end()); const png = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex').toString('base64'), id = 'tell00000001'
  await q.query(`insert into kirana_app.orders(id,shop,no,name,ph,mode,pay,items,sub,total,status,paid,pay_how) values($2,$1,901,'क','9800000001','delivery','online','[]',5,5,'accepted',true,'razorpay')`, [A.id, id]); await call('ring', { id }); assert.equal((await q.query('select told from kirana_app.orders where id=$1', [id])).rows[0].told, 'true:')
  assert.equal((await call('proof', { id, data: png }, au(z.tok))).s, 404); assert.equal((await call('proof', { id, data: 'aGVsbG8=' }, au(a.tok))).s, 400); assert.equal((await fetch(B + '/proof/' + id)).status, 404)
  await q.query(`insert into kirana_app.buyer_push(endpoint,ord,sub) values('http://127.0.0.1:1/x',$1,'{"endpoint":"http://127.0.0.1:1/x"}')`, [id])
  const r = await call('proof', { id, data: png }, au(a.tok)); assert.ok(r.order.proof > 0); const d = await call('order', { id, to: 'done' }, au(a.tok)); assert.equal(d.order.status, 'done'); assert.equal(d.order.proof, r.order.proof); const f = await fetch(B + '/proof/' + id); assert.equal(f.headers.get('content-type'), 'image/png'); assert.equal((await f.arrayBuffer()).byteLength, 16)
})
test('बंद, चालू और नया लिंक', async () => {
  await call('admin/active', { id: A.id, on: false }); assert.equal((await call('sync', { cur: 0 }, au(a.tok))).active, false); assert.equal((await call('join', { link: A.link, pin: 'dukaan48' })).s, 403); await call('admin/active', { id: A.id, on: true })
  const n = (await call('admin/relink', { id: A.id })).shop; assert.equal((await call('sync', { cur: 0 }, au(a.tok))).s, 401); assert.equal((await call('link', { link: A.link })).s, 404); const b = await call('join', { link: n.link, pin: 'nayapass59', prev: a.tok }); assert.equal(b.no, 1); assert.ok((await call('sync', { cur: 0 }, au(b.tok))).recs.length >= 2)
  for (let i = 0; i < 5; i++) await call('join', { link: n.link, pin: 'galat001' }); assert.equal((await call('join', { link: n.link, pin: 'nayapass59' })).s, 429)
})
test('फ़ाइलें', async () => { for (const u of ['/../server.mjs', '/%2e%2e/server.mjs', '/admin/../package.json', '/admin/%2e%2e%2fserver.mjs']) assert.notEqual((await fetch(B + u)).status, 200, u); assert.equal((await fetch(B + '/s/' + Z.link)).status, 200); assert.equal((await (await fetch(B + `/s/${Z.link}/app.webmanifest`)).json()).start_url, '/s/' + Z.link) })
test('कर्मचारी: अपने लिंक और PIN से, सिर्फ़ अपने रोल का डेटा और काम', async () => {
  const S = (await call('admin/add', { n: 'रोल स्टोर', ph: '9876500001' })).shop, o = await call('join', { link: S.link, pin: 'malik4821' }); let n = 0, cur = 0
  const H = async pin => { const s = Buffer.from('00112233445566778899aabbccddeeff', 'hex'); return { h: pbkdf2Sync(pin, s, 210000, 32, 'sha256').toString('hex'), s: s.toString('hex') } }
  const own = (...ch) => call('sync', { cur: 0, ops: [{ n: ++n, ch }] }, au(o.tok)), N = (s, d) => ({ s, id: d.id, k: 'n', d }), line = { p: 'p1', n: 'चीनी', u: 'किलो', q: 2, r: 45, d: 0, gst: 0, buy: 0 }
  await own(N('M', { id: 'shop', n: 'रोल स्टोर' }), N('P', { id: 'p1', n: 'चीनी', st: 50, sell: 45, buy: 38 }), N('C', { id: 'c1', n: 'राम', L: [{ g: 100, r: 0 }] }), N('K', { id: 'k1', in: 5, out: 0 }), N('V', { id: 'v1', n: 'थोक', L: [] }), N('B', { id: 'b1', no: 1, tot: 45, back: 0, it: [{ ...line, q: 1, buy: 38 }] }),
    N('T', { id: 't1', n: 'मोहन', r: 'cash', pin: await H('4826') }), N('T', { id: 't2', n: 'सोनू', r: 'dlv', pin: await H('5937') }))
  const l1 = (await call('slink', { id: 't1' }, au(o.tok))).link, l2 = (await call('slink', { id: 't2' }, au(o.tok))).link; assert.equal((await call('slink', { id: 't1' }, au(o.tok))).link, l1); assert.equal((await call('slink', { id: 'nahi' }, au(o.tok))).s, 404)
  const i = await call('link', { link: l1 }); assert.deepEqual(i.staff, { id: 't1', n: 'मोहन' }); assert.ok(!('ph' in i)); assert.equal((await call('join', { link: l1, pin: '0000' })).s, 403); assert.equal((await call('join', { link: l1, pin: 'malik4821' })).s, 403)
  const a = await call('join', { link: l1, pin: '4826' }), d = await call('join', { link: l2, pin: '5937' }); assert.equal(a.no, 2); assert.equal(a.pin.h, (await H('4826')).h); assert.equal(a.pinv, undefined)
  const get = async (t, pv, ops = [], cur = 0) => call('sync', { cur, pv, ops }, au(t)), ids = r => r.recs.filter(x => x[2]).map(x => x[0] + ':' + x[1]).sort(), one = (r, id) => r.recs.find(x => x[1] === id)?.[2]
  let r = await get(a.tok); assert.equal(r.reset, true); assert.deepEqual(ids(r), ['B:b1', 'C:c1', 'M:shop', 'P:p1', 'T:t1']); assert.equal(one(r, 'p1').buy, 0); assert.equal(one(r, 'b1').it[0].buy, 0); assert.equal(r.pin, undefined)
  const q = await get(d.tok); assert.deepEqual(ids(q), ['M:shop', 'P:p1', 'T:t2'])
  /* कैशियर का बिल लगे, पर भाव, कर्मचारी, सेटिंग और हटाना नहीं */
  r = await get(a.tok, r.pv, [{ n: 1, ch: [N('B', { id: 'b2000001', no: 2000001, tot: 90, back: 0, by: 'मालिक', it: [line] }), { s: 'P', id: 'p1', k: 'p', inc: { st: -2 } }, { s: 'P', id: 'p1', k: 'p', set: { sell: 1 } }, { s: 'P', id: 'p1', k: 'd' }, { s: 'T', id: 't1', k: 'p', set: { r: 'mgr' } }, { s: 'M', id: 'shop', k: 'p', set: { n: 'नकली', roles: [] } }, N('K', { id: 'k9', in: 0, out: 500 * -1 }), { s: 'B', id: 'b1', k: 'd' }, { s: 'C', id: 'c1', k: 'p', set: { L: [] } }] }])
  assert.equal(r.reset, false); const z = await call('sync', { cur: 0, ops: [] }, au(o.tok)); assert.equal(one(z, 'b2000001').by, 'मोहन'); assert.equal(one(z, 'b2000001').it[0].buy, 38); assert.equal(one(z, 'p1').st, 48); assert.equal(one(z, 'p1').sell, 45); assert.equal(one(z, 't1').r, 'cash'); assert.equal(one(z, 'shop').n, 'रोल स्टोर'); assert.equal(one(z, 'shop').roles, undefined); assert.ok(!one(z, 'k9')); assert.ok(one(z, 'b1')); assert.equal(one(z, 'c1').L.length, 1); assert.equal(z.shop.n, 'रोल स्टोर')
  /* वापसी में सिर्फ़ मात्रा बदले */
  await get(a.tok, r.pv, [{ n: 2, ch: [{ s: 'B', id: 'b1', k: 'p', set: { it: [{ ...line, q: 1, r: 9999, rq: 1 }], back: 45 } }] }]); const y = one(await call('sync', { cur: 0, ops: [] }, au(o.tok)), 'b1'); assert.equal(y.it[0].r, 45); assert.equal(y.it[0].rq, 1); assert.equal(y.it[0].buy, 38); assert.equal(y.back, 45)
  /* बाकी रास्ते */
  for (const [p, b] of [['pay', {}], ['web', {}], ['slink', { id: 't2' }], ['pin', { old: '4826', pin: 'naya12345' }]]) assert.equal((await call(p, b, au(a.tok))).s, 403, p)
  assert.equal((await call('orders', {}, au(d.tok))).s, 200); assert.equal((await call('order', { id: 'x', to: 'accepted' }, au(d.tok))).s, 403); assert.equal((await call('order', { id: 'x', to: 'done' }, au(d.tok))).s, 404); assert.equal((await call('admin/list', {}, { Cookie: 'ka=' + a.tok })).s, 401)
  /* रोल बदला: नया डेटा मिले */
  await own({ s: 'M', id: 'shop', k: 'p', set: { roles: [{ id: 'cash', n: 'कैशियर', p: ['stock', 'add'] }, { id: 'dlv', n: 'डिलीवरी', p: [] }] } }); r = await get(a.tok, r.pv, [], 999); assert.equal(r.reset, true); assert.equal(one(r, 'p1').buy, 38); assert.deepEqual(ids(r), ['B:b2000001', 'M:shop', 'P:p1', 'T:t1']); assert.equal((await call('orders', {}, au(d.tok))).s, 403)
  /* नया लिंक: पुराना फ़ोन बंद। कर्मचारी हटा: तुरंत बंद */
  const l3 = (await call('slink', { id: 't1', fresh: true }, au(o.tok))).link; assert.notEqual(l3, l1); assert.equal((await get(a.tok)).s, 401); assert.equal((await call('link', { link: l1 })).s, 404)
  await own({ s: 'T', id: 't2', k: 'd' }); assert.equal((await get(d.tok)).s, 401); assert.equal((await call('link', { link: l2 })).s, 404); assert.equal((await call('login', { ph: '9876500001', pw: 'malik4821' })).s, 200)
  await call('admin/relink', { id: S.id }); assert.equal((await call('link', { link: l3 })).s, 404)
})
test('एडमिन की अपनी जानकारी सिर्फ़ एडमिन को', async () => {
  const m = await call('admin/me'); assert.equal(m.firm, 'नमूना फर्म'); assert.equal(m.ph, '9000000001'); assert.equal((await call('admin/me', {}, { Cookie: 'x=1' })).s, 401); assert.ok(!JSON.stringify(await call('admin/state', {}, { Cookie: 'x=1' })).includes('नमूना'))
  assert.equal((await call('admin/me', { set: { n: 'अ', ph: '123' } })).s, 400); await call('admin/me', { set: { ...m, firm: 'नई फर्म' } }); assert.equal((await call('admin/me')).firm, 'नई फर्म')
})

test('WhatsApp फ्री ट्रायल: चुनी दुकान को ऑर्डर, दूसरी और ग्राहक को नहीं', async () => {
  const { createServer } = await import('node:http'); const got = []; const g = createServer((r, w) => { let b = ''; r.on('data', x => b += x).on('end', () => { const t = r.headers.authorization, j = b && JSON.parse(b); got.push([r.url, j]); const e = !t.includes('T'.repeat(60)) ? 190 : j?.to === '919000000009' ? 131030 : 0; w.writeHead(e ? 400 : 200, { 'Content-Type': 'application/json' }).end(JSON.stringify(e ? { error: { code: e, message: 'x' } } : r.method === 'GET' ? { display_phone_number: '+1 555-010-2030', id: '1' } : { messages: [{ id: 'm' }] })) }) }).listen(4699)
  try {
    await call('admin/login', { pw: 'dukaan2027' }); const A = (await call('admin/add', { n: 'ट्रायल', ph: '9876543230' })).shop, Z = (await call('admin/add', { n: 'बिना ट्रायल', ph: '9876543231' })).shop, a = await call('join', { link: A.link, pin: 'dukaan48' }), z = await call('join', { link: Z.link, pin: 'dukaan48' }); await call('sync', { cur: 0, ops: [{ n: 1, ch: [prod('p2', 5)] }] }, au(a.tok)); const K = 'T'.repeat(60), set = x => call('admin/wa', { set: { id: '123456789012', token: K, trial: true, shops: [A.id], ...x } })
    assert.equal((await set({ shops: [] })).s, 400); assert.equal((await set({ shops: ['a', 'b', 'c', 'd', 'e', 'f'] })).s, 400); assert.match((await set({ token: 'x'.repeat(60) })).err ?? '', /Token/)
    const v = await set({}); assert.equal(v.num, '15550102030'); assert.ok(!JSON.stringify(v).includes('TTTT')); assert.ok(!JSON.stringify(await q("select v from kirana_app.conf where k='wa'")).includes('TTTT'))
    assert.equal((await call('wahi', {}, au(z.tok))).on, false); assert.equal((await call('wahi', {})).s, 401); assert.equal((await call('wahi', {}, au(a.tok))).hi, 0); assert.ok((await call('wahi', { hi: true }, au(a.tok))).hi > 0); assert.ok((await call('admin/wa')).hi[A.id] > 0)
    const mk = (id, shop, no) => q(`insert into kirana_app.orders(id,shop,no,name,ph,mode,pay,items,sub,ship,total) values($1,$2,$3,'राम','9811111111','delivery','cod','[{"id":"p2","n":"p2","u":"नग","q":1,"r":10,"amt":10}]',10,0,10)`, [id, shop, no]); got.length = 0
    await mk('order-trial-1', A.id, 71); await mk('order-trial-2', Z.id, 72); await call('ring', { id: 'order-trial-1' }); await call('ring', { id: 'order-trial-2' }); for (let i = 0; i < 30 && !got.length; i++) await new Promise(r => setTimeout(r, 50)); await new Promise(r => setTimeout(r, 150))
    assert.equal(got.length, 1); assert.equal(got[0][1].type, 'text'); assert.equal(got[0][1].to, '919876543230'); assert.match(got[0][1].text.body, /71[\s\S]*राम[\s\S]*https:\/\/app\.test\/s\/.*o=order-trial-1/)
    const n = got.length; const r = await call('order', { id: 'order-trial-1', to: 'accepted' }, au(a.tok)); assert.equal(r.s, 200); assert.equal(r.sent, false); assert.equal(got.length, n)
    assert.equal((await call('admin/wa', { test: '9811111111' })).s, 200); assert.equal(got.at(-1)[1].template.name, 'hello_world'); assert.match((await call('admin/wa', { test: '9000000009' })).err ?? '', /To सूची/)
    assert.equal((await call('admin/wa', { off: true })).on, false); assert.equal((await call('wahi', {}, au(a.tok))).on, false)
  } finally { g.close() }
})
