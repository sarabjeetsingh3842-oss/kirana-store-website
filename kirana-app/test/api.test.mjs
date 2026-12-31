// DATABASE_URL=... node --test test/   (खाली जाँच डेटाबेस पर ही चलाएँ)
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { after, before, test } from 'node:test'
import { createHash } from 'node:crypto'
const PORT = 4567, B = `http://127.0.0.1:${PORT}`, CODE = 'test-setup-code-123456'; let p, ck = ''
const call = async (path, b = {}, h = {}) => { const r = await fetch(B + '/api/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: ck, 'X-Forwarded-For': Math.random() + '', ...h }, body: JSON.stringify(b) }); const c = r.headers.get('set-cookie'); if (c) ck = c.split(';')[0]; return { s: r.status, ...(await r.json()) } }
const au = t => ({ Authorization: 'Bearer ' + t }), prod = (id, st) => ({ s: 'P', id, k: 'n', d: { id, n: id, st } })
before(async () => { p = spawn('node', ['server.mjs'], { env: { ...process.env, PORT, ADMIN_SETUP: createHash('sha256').update(CODE).digest('hex'), INSECURE: '1' }, stdio: 'inherit' }); for (let i = 0; i < 50; i++) { try { if ((await fetch(B + '/healthz')).ok) return } catch { } await new Promise(r => setTimeout(r, 100)) } throw new Error('नहीं चला') })
after(() => p.kill())
let A, Z, a, a2, z
test('एडमिन', async () => {
  assert.equal((await call('admin/list')).s, 401); assert.equal((await call('admin/add', { n: 'x', ph: '9876543210' })).s, 401); assert.equal((await call('admin/setup', { code: 'galat', pw: 'abcd12345' })).s, 403); assert.equal((await call('admin/setup', { code: CODE, pw: '1987' })).s, 400)
  assert.equal((await call('admin/setup', { code: CODE, pw: 'dukaan2027' })).s, 200); ck = ''; assert.equal((await call('admin/setup', { code: CODE, pw: 'dusra12345' })).s, 403); assert.equal((await call('admin/login', { pw: 'galat1234' })).s, 403); assert.equal((await call('admin/login', { pw: 'dukaan2027' })).s, 200)
  assert.equal((await call('admin/add', { n: 'अ', ph: '12345' })).s, 400); assert.equal((await call('admin/add', { n: 'अ', ph: '9876543210', gs: 'ABC' })).s, 400)
  A = (await call('admin/add', { n: 'ओम स्टोर', ph: '+91 98765 43210', gs: '07ABCDE1234F1Z5', ad: 'दिल्ली' })).shop; assert.equal(A.ph, '9876543210'); assert.equal((await call('admin/add', { n: 'b', ph: '9876543210' })).s, 409); Z = (await call('admin/add', { n: 'दूसरी', ph: '9876543211' })).shop
})
test('लिंक और PIN', async () => {
  assert.equal((await call('link', { link: 'x'.repeat(24) })).s, 404); const i = await call('link', { link: A.link }); assert.equal(i.n, 'ओम स्टोर'); assert.equal(i.set, false); assert.equal((await call('join', { link: A.link, pin: '1111' })).s, 400)
  a = await call('join', { link: A.link, pin: '4826' }); assert.equal(a.no, 1); assert.equal((await call('join', { link: A.link, pin: '0000' })).s, 403); a2 = await call('join', { link: A.link, pin: '4826' }); assert.equal(a2.no, 2); z = await call('join', { link: Z.link, pin: '7391' })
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
test('बंद, चालू और नया लिंक', async () => {
  await call('admin/active', { id: A.id, on: false }); assert.equal((await call('sync', { cur: 0 }, au(a.tok))).active, false); assert.equal((await call('join', { link: A.link, pin: '4826' })).s, 403); await call('admin/active', { id: A.id, on: true })
  const n = (await call('admin/relink', { id: A.id })).shop; assert.equal((await call('sync', { cur: 0 }, au(a.tok))).s, 401); assert.equal((await call('link', { link: A.link })).s, 404); const b = await call('join', { link: n.link, pin: '5937', prev: a.tok }); assert.equal(b.no, 1); assert.ok((await call('sync', { cur: 0 }, au(b.tok))).recs.length >= 2)
  for (let i = 0; i < 5; i++) await call('join', { link: n.link, pin: '0001' }); assert.equal((await call('join', { link: n.link, pin: '5937' })).s, 429)
})
test('फ़ाइलें', async () => { for (const u of ['/../server.mjs', '/%2e%2e/server.mjs', '/admin/../package.json', '/admin/%2e%2e%2fserver.mjs']) assert.notEqual((await fetch(B + u)).status, 200, u); assert.equal((await fetch(B + '/s/' + Z.link)).status, 200); assert.equal((await (await fetch(B + `/s/${Z.link}/app.webmanifest`)).json()).start_url, '/s/' + Z.link) })
