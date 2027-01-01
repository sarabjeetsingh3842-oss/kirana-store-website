// एडमिन: दुकान जोड़ो, WhatsApp पर भेजो। बस।
const $ = s => document.querySelector(s), root = $('#root')
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const WA = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1.3-4A8 8 0 1 1 8 18.8zM9 9c0 3 3 6 6 6l1-1.5-2-1-1 .8c-1-.4-1.8-1.2-2.2-2.2l.8-1-1-2z"/></svg>'
let shops = [], q = ''
async function api(p, b = {}) {
  let r; try { r = await fetch('/api/admin/' + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }) } catch { throw new Error('इंटरनेट नहीं है। नेट देखकर फिर कोशिश करें।') }
  const j = await r.json().catch(() => ({ err: 'सर्वर चालू हो रहा है। एक मिनट में फिर कोशिश करें।' })); if (!r.ok) { if (r.status === 401) login(); throw Object.assign(new Error(j.err), j) } return j
}
const MON = ['जन', 'फ़र', 'मार्च', 'अप्रै', 'मई', 'जून', 'जुल', 'अग', 'सितं', 'अक्टू', 'नवं', 'दिसं'], when = t => { const d = new Date(t); return d.toDateString() === new Date().toDateString() ? 'आज ' + d.toTimeString().slice(0, 5) : d.getDate() + ' ' + MON[d.getMonth()] }
const phOf = s => { let d = s.replace(/[०-९]/g, c => c.charCodeAt(0) - 0x966).replace(/\D/g, ''); if (d.length === 12 && d.startsWith('91')) d = d.slice(2); return d.length === 11 && d[0] === '0' ? d.slice(1) : d }
const waSt = v => { const p = phOf(v); return !p ? ['', 'नंबर डालें'] : /^[6-9]\d{9}$/.test(p) ? ['ok', WA + 'नंबर सही लिखा है'] : !/^[6-9]/.test(p) || p.length > 10 ? ['no', 'नंबर सही नहीं है'] : ['', 10 - p.length + ' अंक बाकी'] }
const link = s => location.origin + '/s/' + s.link
const msg = s => `नमस्ते जी,\n${s.n} का किराना ऐप तैयार है।\n\nयह लिंक दबाएँ और अपना 4 अंक का PIN बनाएँ:\n${link(s)}\n\nमोबाइल और लैपटॉप, दोनों पर यही लिंक चलेगा।\nयह लिंक सिर्फ़ आपकी दुकान का है, किसी और को न भेजें।`
const waUrl = s => `https://wa.me/91${s.ph}?text=${encodeURIComponent(msg(s))}`
/** फॉर्म भेजना: बटन एक ही बार दबे, गलती वहीं दिखे */
const run = (f, go) => f.addEventListener('submit', async e => { e.preventDefault(); const b = f.querySelector('[type=submit]'), er = f.querySelector('.er'); if (b.disabled) return; b.disabled = true; er.textContent = ''; const t = setTimeout(() => { er.textContent = 'सर्वर जाग रहा है, एक मिनट तक लग सकता है...' }, 5000); try { await go(Object.fromEntries(new FormData(f)), f) } catch (x) { clearTimeout(t); er.textContent = x.message } clearTimeout(t); b.disabled = false })
const FIELDS = (s = {}) => `<label>दुकान का नाम<input name="n" required maxlength="80" value="${esc(s.n)}" autocomplete="off"></label>
<label>WhatsApp नंबर<input name="ph" required inputmode="numeric" maxlength="16" value="${esc(s.ph)}" autocomplete="off"><span class="st"></span></label>
<label><span>GST नंबर <small>(हो तो)</small></span><input name="gs" maxlength="15" autocapitalize="characters" value="${esc(s.gs)}" autocomplete="off"></label>
<label><span>पता <small>(हो तो)</small></span><input name="ad" maxlength="200" value="${esc(s.ad)}" autocomplete="off"></label>`
const wire = f => { const i = f.ph, u = () => { const [c, t] = waSt(i.value), e = f.querySelector('.st'); e.className = 'st ' + c; e.innerHTML = t }; i.addEventListener('input', u); u() }
function one(h, p, f, b, go) { root.innerHTML = `<div class="one"><section><form><h2>${h}</h2><p class="mu">${p}</p>${f}<p class="er" role="alert"></p><button class="pri xl" type="submit">${b}</button></form></section></div>`; run($('form'), go); $('input')?.focus() }
const PW = (n, l, a) => `<label>${l}<input name="${n}" type="password" required autocomplete="${a}"></label>`
const login = () => { $('dialog')?.remove(); one('किराना एडमिन', 'अपना एडमिन पासवर्ड डालें।', PW('pw', 'पासवर्ड', 'current-password'), 'खोलें', async v => { await api('login', v); await main() }) }
const setup = code => one('अपना एडमिन पासवर्ड बनाएँ', 'कम से कम 8 अक्षर, जिनमें एक अंक हो। आगे से एडमिन इसी से खुलेगा।', PW('pw', 'नया पासवर्ड', 'new-password') + PW('p2', 'फिर से लिखें', 'new-password'), 'सेव करके खोलें', async v => { if (v.pw !== v.p2) throw new Error('दोनों पासवर्ड एक जैसे नहीं हैं।'); await api('setup', { code, pw: v.pw }); history.replaceState(null, '', '/admin'); await main() })
const put = s => { const i = shops.findIndex(x => x.id === s.id); if (i < 0) shops.unshift(s); else shops[i] = s; list(); return s }
const chip = s => !s.active ? ['c3', 'बंद है'] : s.open ? ['c2', s.seen ? 'चालू, ' + when(s.seen) : 'चालू'] : s.sent ? ['c1', 'भेजा, अभी खोला नहीं'] : ['c0', 'भेजना बाकी']
function list() {
  const w = q.trim().toLowerCase(), a = shops.filter(s => [s.n, s.ph, s.ad].join(' ').toLowerCase().includes(w)); $('#cnt').textContent = `मेरी दुकानें (${shops.length})`
  $('#list').innerHTML = a.map(s => { const c = chip(s); return `<div class="li"><button type="button" data-o="${s.id}"><b>${esc(s.n)}</b><small>${esc(s.ph)}${s.ad ? ', ' + esc(s.ad) : ''}</small></button><span class="chip ${c[0]}">${c[1]}</span><button type="button" class="sm ${s.open || s.sent ? '' : 'wag'}" data-s="${s.id}">${WA}${s.sent ? 'फिर भेजें' : 'भेजें'}</button></div>` }).join('') || `<p class="mu">${shops.length ? 'इस नाम की दुकान नहीं मिली।' : 'अभी कोई दुकान नहीं है। पहली दुकान जोड़ें।'}</p>`
}
function sheet(h) { $('dialog')?.remove(); const d = document.createElement('dialog'); d.innerHTML = h; document.body.append(d); d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-x]')) d.close() }); d.addEventListener('close', () => d.remove()); d.showModal(); return d }
function share(s, fresh) {
  const d = sheet(`<div class="col"><h2>${esc(s.n)}${fresh ? ' का अकाउंट बन गया' : ' को भेजें'}</h2><a class="btn wag xl" target="_blank" rel="noopener" href="${esc(waUrl(s))}">${WA}WhatsApp पर भेजें</a><div class="two"><button type="button" id="cp">लिंक कॉपी करें</button><button type="button" data-x>बंद करें</button></div><p class="mu">${esc(s.ph)} पर यह संदेश जाएगा:</p><p class="msg">${esc(msg(s))}</p></div>`)
  const mark = () => api('sent', { id: s.id }).then(r => put(r.shop)).catch(() => {}); d.querySelector('a').addEventListener('click', () => { mark(); setTimeout(() => d.close(), 400) })
  d.querySelector('#cp').addEventListener('click', async e => { await navigator.clipboard.writeText(link(s)); e.target.textContent = 'कॉपी हो गया'; mark() })
}
function detail(s) {
  const c = chip(s), d = sheet(`<form><h2>${esc(s.n)}</h2><p><span class="chip ${c[0]}">${c[1]}</span>${s.dev ? `<span class="mu"> ${s.dev} डिवाइस पर</span>` : ''}</p>${FIELDS(s)}<p class="er" role="alert"></p><div class="two"><button class="pri" type="submit">सेव करें</button><button type="button" data-x>वापस</button></div></form><hr><div class="col"><button type="button" id="rl">PIN भूल गए या फ़ोन खो गया? नया लिंक बनाएँ</button><button type="button" id="ac" class="${s.active ? 'red' : 'wag'}">${s.active ? 'यह दुकान बंद करें' : 'यह दुकान फिर चालू करें'}</button><p class="mu">बंद करने पर नया बिल नहीं बनेगा। पुराना हिसाब मिटेगा नहीं। दुकान के फ़ोन में नेट आते ही यह लागू होता है।</p></div>`)
  const f = d.querySelector('form'); wire(f); run(f, async v => { put((await api('edit', { ...v, id: s.id })).shop); d.close() })
  const sure = (b, t, go) => b.addEventListener('click', async () => { if (!b.dataset.y) { b.dataset.y = 1; b.textContent = t; return } b.disabled = true; try { await go() } catch (x) { f.querySelector('.er').textContent = x.message; b.disabled = false } })
  sure(d.querySelector('#rl'), 'पक्का? पुराना लिंक और PIN बंद हो जाएगा। फिर दबाएँ', async () => share(put((await api('relink', { id: s.id })).shop)))
  sure(d.querySelector('#ac'), s.active ? 'पक्का? बंद करने के लिए फिर दबाएँ' : 'चालू करने के लिए फिर दबाएँ', async () => { put((await api('active', { id: s.id, on: !s.active })).shop); d.close() })
}
async function main() {
  shops = (await api('list')).shops
  root.innerHTML = `<header><h1>किराना एडमिन</h1><button type="button" class="sm" id="out">लॉगआउट</button></header><main><section><form id="add"><h2>नई दुकान जोड़ें</h2>${FIELDS()}<p class="er" role="alert"></p><button class="pri xl" type="submit">अकाउंट बनाएँ</button></form></section><section><div class="hd"><h2 id="cnt"></h2><input type="search" id="q" placeholder="नाम या नंबर से खोजें" aria-label="दुकान खोजें"></div><div id="list"></div></section></main>`
  const f = $('#add'); wire(f); let same = ''
  run(f, async v => { try { const { shop } = await api('add', { ...v, ok: same === v.ph }); same = ''; f.reset(); f.ph.dispatchEvent(new Event('input')); put(shop); share(shop, true) } catch (x) { if (x.dup) { same = v.ph; throw new Error(x.message + ' इसी नंबर पर दूसरी दुकान बनानी है तो फिर से दबाएँ।') } throw x } })
  $('#q').addEventListener('input', e => { q = e.target.value; list() }); $('#out').addEventListener('click', async () => { await api('out').catch(() => {}); login() })
  $('#list').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const s = shops.find(x => x.id === (b.dataset.o || b.dataset.s)); if (b.dataset.o) detail(s); else share(s) }); list()
}
/** पासवर्ड अभी बना ही नहीं: पासवर्ड का खाना न दिखे, वरना लोग डिफ़ॉल्ट पासवर्ड ढूँढते हैं */
const first = () => { $('dialog')?.remove(); root.innerHTML = '<div class="one"><section class="col"><h2>एडमिन पासवर्ड अभी बना नहीं है</h2><p>इसका कोई डिफ़ॉल्ट पासवर्ड नहीं है। पासवर्ड आप खुद बनाएँगे।</p><p>आपको चैट में जो एडमिन लिंक मिला है, उसे दबाएँ। उसके आखिर में <b>#setup=</b> लिखा है। वहीं नया पासवर्ड बनाने का पेज खुलेगा।</p></section></div>' }
async function start() { const code = /[#&]setup=([\w-]+)/.exec(location.hash)?.[1]; try { const s = await api('state'); if (code && !s.in) return setup(code); if (s.in) return await main(); s.ready ? login() : first() } catch (e) { root.innerHTML = `<div class="one"><section class="col"><h2>किराना एडमिन</h2><p>${esc(e.message)}</p><button type="button" class="pri" id="re">फिर कोशिश करें</button></section></div>`; $('#re').addEventListener('click', () => location.reload()) } }
addEventListener('hashchange', () => { if (/[#&]setup=/.test(location.hash)) start() })
start()
