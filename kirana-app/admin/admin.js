// एडमिन: दुकान जोड़ो, WhatsApp पर भेजो। बस।
import { langSel, startLang } from './i18n.js'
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
const msg = s => `नमस्ते जी,\n${s.n} का किराना ऐप तैयार है।\n\n${s.pw || !s.open ? 'यह लिंक दबाएँ और अपना पासवर्ड बनाएँ' : 'अपना ऐप खोलने के लिए यह लिंक दबाएँ'}:\n${link(s)}\n\nमोबाइल और लैपटॉप, दोनों पर यही लिंक चलेगा।\nयह लिंक सिर्फ़ आपकी दुकान का है, किसी और को न भेजें।${s.url ? `\n\nयह आपकी वेबसाइट है, इसे अपने ग्राहकों को भेजें:\n${s.url}` : ''}`
const waUrl = s => `https://wa.me/91${s.ph}?text=${encodeURIComponent(msg(s))}`
/** फॉर्म भेजना: बटन एक ही बार दबे, गलती वहीं दिखे */
const run = (f, go) => f.addEventListener('submit', async e => { e.preventDefault(); const b = f.querySelector('[type=submit]'), er = f.querySelector('.er'); if (b.disabled) return; b.disabled = true; er.textContent = ''; const t = setTimeout(() => { er.textContent = 'सर्वर जाग रहा है, एक मिनट तक लग सकता है...' }, 5000); try { await go(Object.fromEntries(new FormData(f)), f) } catch (x) { clearTimeout(t); er.textContent = x.message } clearTimeout(t); b.disabled = false })
const FIELDS = (s = {}) => `<label>दुकान का नाम<input name="n" required maxlength="80" value="${esc(s.n)}" autocomplete="off"></label>
<label>WhatsApp नंबर<input name="ph" required inputmode="numeric" maxlength="16" value="${esc(s.ph)}" autocomplete="off"><span class="st"></span></label>
<label><span>GST नंबर <small>(हो तो)</small></span><input name="gs" maxlength="15" autocapitalize="characters" value="${esc(s.gs)}" autocomplete="off"></label>
<label><span>पता <small>(हो तो)</small></span><input name="ad" maxlength="200" value="${esc(s.ad)}" autocomplete="off"></label>`
const wire = f => { const i = f.ph, u = () => { const [c, t] = waSt(i.value), e = f.querySelector('.st'); e.className = 'st ' + c; e.innerHTML = t }; i.addEventListener('input', u); u() }
function one(h, p, f, b, go) { root.innerHTML = `<div class="one"><div class="lgr">${langSel('lg')}</div><section><form><h2>${h}</h2><p class="mu">${p}</p>${f}<p class="er" role="alert"></p><button class="pri xl" type="submit">${b}</button></form></section></div>`; run($('form'), go); $('form input')?.focus() }
const PW = (n, l, a) => `<label>${l}<input name="${n}" type="password" required autocomplete="${a}"></label>`
const login = () => { $('dialog')?.remove(); one('किराना एडमिन', 'अपना एडमिन पासवर्ड डालें।', PW('pw', 'पासवर्ड', 'current-password'), 'खोलें', async v => { await api('login', v); await main() }) }
const setup = code => one('अपना एडमिन पासवर्ड बनाएँ', 'कम से कम 8 अक्षर, जिनमें एक अंक हो। आगे से एडमिन इसी से खुलेगा।', PW('pw', 'नया पासवर्ड', 'new-password') + PW('p2', 'फिर से लिखें', 'new-password'), 'सेव करके खोलें', async v => { if (v.pw !== v.p2) throw new Error('दोनों पासवर्ड एक जैसे नहीं हैं।'); await api('setup', { code, pw: v.pw }); history.replaceState(null, '', '/admin'); await main() })
const put = s => { const i = shops.findIndex(x => x.id === s.id); if (i < 0) shops.unshift(s); else shops[i] = s; list(); return s }
const chip = s => !s.active ? ['c3', 'बंद है'] : s.open ? ['c2', s.seen ? 'चालू, ' + when(s.seen) : 'चालू'] : s.sent ? ['c1', 'भेजा, अभी खोला नहीं'] : ['c0', 'भेजना बाकी']
function list() {
  const w = q.trim().toLowerCase(), a = shops.filter(s => [s.n, s.ph, s.ad].join(' ').toLowerCase().includes(w)); $('#cnt').textContent = `मेरी दुकानें (${shops.length})`
  $('#list').innerHTML = a.map(s => { const c = chip(s); return `<div class="li"><button type="button" data-o="${s.id}"><b>${esc(s.n)}</b><small>${esc(s.ph)}${s.ad ? ', ' + esc(s.ad) : ''}</small>${s.fresh ? `<small class="nw">${s.fresh} नए ऑर्डर</small>` : ''}</button><span class="chip ${c[0]}">${c[1]}</span><button type="button" class="sm ${s.open || s.sent ? '' : 'wag'}" data-s="${s.id}">${WA}${s.sent ? 'फिर भेजें' : 'भेजें'}</button></div>` }).join('') || `<p class="mu">${shops.length ? 'इस नाम की दुकान नहीं मिली।' : 'अभी कोई दुकान नहीं है। पहली दुकान जोड़ें।'}</p>`
}
function sheet(h) { $('dialog')?.remove(); const d = document.createElement('dialog'); d.innerHTML = h; document.body.append(d); d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-x]')) d.close() }); d.addEventListener('close', () => d.remove()); d.showModal(); return d }
function share(s, fresh) {
  const d = sheet(`<div class="col"><h2>${esc(s.n)}${fresh ? ' का अकाउंट बन गया' : ' को भेजें'}</h2><a class="btn wag xl" target="_blank" rel="noopener" href="${esc(waUrl(s))}">${WA}WhatsApp पर भेजें</a><div class="two"><button type="button" id="cp">लिंक कॉपी करें</button><button type="button" data-x>बंद करें</button></div><p class="mu">${esc(s.ph)} पर यह संदेश जाएगा:</p><p class="msg">${esc(msg(s))}</p></div>`)
  const mark = () => api('sent', { id: s.id }).then(r => put(r.shop)).catch(() => {}); d.querySelector('a').addEventListener('click', () => { mark(); setTimeout(() => d.close(), 400) })
  d.querySelector('#cp').addEventListener('click', async e => { await navigator.clipboard.writeText(link(s)); e.target.textContent = 'कॉपी हो गया'; mark() })
}
/* पेमेंट गेटवे: shop खाली हो तो सबके लिए */
const KN = { '': 'नहीं चुना', upi: 'UPI ID या QR', link: 'अपना पेमेंट लिंक', razorpay: 'Razorpay', cashfree: 'Cashfree', off: 'ऑनलाइन पेमेंट बंद' }
const inp = (n, l, v = '', x = '') => `<label><span>${l}</span><input name="${n}" value="${esc(v)}" autocomplete="off" ${x}></label>`
const PAYF = {
  '': (p, all) => `<p class="mu">${all ? 'अभी कोई तरीका नहीं जुड़ा है। जिस दुकान ने अपना तरीका नहीं जोड़ा, वहाँ ग्राहक सिर्फ़ नकद दे पाएँगे।' : p.def ? `सबके लिए जोड़ा हुआ तरीका चलेगा: ${KN[p.def]}` : 'इस दुकान में ऑनलाइन पेमेंट नहीं जुड़ा है।'}</p>`,
  upi: p => inp('vpa', 'UPI ID', p.cfg.vpa, 'placeholder="naam@bank" autocapitalize="off"') + inp('name', 'खाते पर नाम', p.cfg.name) + '<p class="mu">पैसा सीधे खाते में आता है। दुकानदार खाते में देखकर ऑर्डर पर "पैसा मिल गया" दबाते हैं।</p>',
  link: p => inp('url', 'पेमेंट का लिंक', p.cfg.url, 'placeholder="https://" inputmode="url"'),
  razorpay: p => inp('id', 'Key ID', p.cfg.key_id, 'placeholder="rzp_live_..." autocapitalize="off" spellcheck="false"') + inp('secret', 'Key Secret', '', `type="password" placeholder="${p.has ? 'पहले से डली है' : ''}"`) + '<p class="mu">Razorpay में Account & Settings, फिर API Keys में मिलता है। पेमेंट होते ही ऑर्डर पर अपने आप लिखा आता है।</p>',
  cashfree: p => inp('id', 'App ID', p.cfg.app_id, 'autocapitalize="off" spellcheck="false"') + inp('secret', 'Secret Key', '', `type="password" placeholder="${p.has ? 'पहले से डली है' : ''}"`) + `<label class="ck"><input type="checkbox" name="test" ${p.cfg.test ? 'checked' : ''}><span>जाँच वाला खाता</span></label><p class="mu">Cashfree में Developers, फिर API Keys में मिलता है।</p>`,
  off: () => '<p class="mu">ग्राहक को ऑनलाइन पेमेंट नहीं दिखेगा।</p>',
}
async function payForm(box, id) {
  let p = await api('pay', { id }); const draw = k => { box.innerHTML = `<form><label>ग्राहक ऑनलाइन पैसा कैसे दें<select name="kind">${Object.entries(KN).filter(([x]) => id || x !== 'off').map(([v, l]) => `<option value="${v}" ${v === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>${PAYF[k](p.kind === k ? p : { ...p, cfg: {}, has: false }, !id)}<p class="er" role="alert"></p><button class="pri" type="submit">पेमेंट सेव करें</button></form>`; const f = box.querySelector('form'); f.kind.addEventListener('change', () => draw(f.kind.value)); run(f, async v => { p = await api('pay', { id, set: { ...v, test: !!v.test } }); draw(p.kind); box.querySelector('.er').textContent = ''; note(box, 'सेव हो गया') }) }; draw(p.kind)
}
const note = (box, t) => { const e = document.createElement('p'); e.className = 'st ok'; e.textContent = t; box.querySelector('form').append(e); setTimeout(() => e.remove(), 3000) }
const CK = [['delivery', 'घर पहुँचाना'], ['pickup', 'दुकान से ले जाना'], ['cod', 'नकद लेना'], ['online', 'ऑनलाइन पेमेंट'], ['on', 'ऑर्डर लेना चालू']]
async function webForm(box, s) {
  const w = await api('web', { id: s.id }); w.on = !w.off
  box.innerHTML = `${w.url ? `<p class="url">${esc(w.url)}</p><div class="two"><a class="btn" target="_blank" rel="noopener" href="${esc(w.url)}">वेबसाइट खोलें</a><button type="button" id="wc">लिंक कॉपी करें</button></div>` : ''}<form>${inp('slug', 'लिंक में नाम (अंग्रेज़ी में)', w.slug, 'autocapitalize="off" spellcheck="false"')}<p class="mu">बदलने पर पुराना लिंक भी चलता रहेगा।</p><div class="two">${CK.map(([k, l]) => `<label class="ck"><input type="checkbox" name="${k}" ${w[k] ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>${inp('about', 'दुकान के बारे में', w.about)}${inp('hours', 'दुकान का समय', w.hours)}<div class="two">${inp('fee', 'डिलीवरी का पैसा ₹', w.fee || '', 'inputmode="decimal"')}${inp('freeAbove', 'इससे ऊपर मुफ़्त ₹', w.freeAbove || '', 'inputmode="decimal"')}${inp('minOrder', 'सबसे छोटा ऑर्डर ₹', w.minOrder || '', 'inputmode="decimal"')}${inp('fssai', 'FSSAI नंबर', w.fssai, 'inputmode="numeric"')}</div>${inp('pins', 'किन पिन कोड में डिलीवरी', w.pins, 'placeholder="खाली छोड़ें तो सब जगह"')}${inp('slots', 'डिलीवरी का समय', w.slots)}<p class="er" role="alert"></p><button class="pri" type="submit">वेबसाइट सेव करें</button></form>`
  box.querySelector('#wc')?.addEventListener('click', async e => { await navigator.clipboard.writeText(w.url); e.target.textContent = 'कॉपी हो गया' })
  run(box.querySelector('form'), async v => { const set = { ...w, ...v }; for (const [k] of CK) set[k] = !!v[k]; set.off = !v.on; const r = await api('web', { id: s.id, set }); put({ ...s, slug: r.slug, url: r.url }); await webForm(box, s); note(box, 'सेव हो गया') })
}
const tabs = (d, T) => { const box = d.querySelector('.tb'), b = [...d.querySelectorAll('.tabs button')], go = async i => { b.forEach((x, n) => x.setAttribute('aria-selected', n === i)); box.innerHTML = '<p class="mu">खुल रहा है...</p>'; try { await T[i](box) } catch (e) { box.innerHTML = `<p class="er">${esc(e.message)}</p>` } }; b.forEach((x, i) => x.addEventListener('click', () => go(i))); go(0) }
const tabH = l => `<div class="tabs" role="tablist">${l.map(x => `<button type="button" role="tab">${x}</button>`).join('')}</div><div class="tb col"></div>`
function detail(s) {
  const c = chip(s), d = sheet(`<div class="col"><div class="hd"><h2>${esc(s.n)}</h2><button type="button" class="sm" data-x>बंद करें</button></div><p><span class="chip ${c[0]}">${c[1]}</span>${s.dev ? `<span class="mu"> ${s.dev} डिवाइस पर</span>` : ''}${s.orders ? `<span class="mu">, ${s.orders} ऑनलाइन ऑर्डर</span>` : ''}</p>${tabH(['प्रोफ़ाइल', 'वेबसाइट', 'पेमेंट'])}</div>`)
  tabs(d, [async box => {
    box.innerHTML = `<form>${FIELDS(s)}<p class="mu">ऑनलाइन ऑर्डर इसी WhatsApp नंबर पर और दुकान के ऐप में आएँगे।</p><p class="er" role="alert"></p><button class="pri" type="submit">सेव करें</button></form><hr><button type="button" id="rl">पासवर्ड भूल गए या फ़ोन खो गया? नया लिंक बनाएँ</button><button type="button" id="ac" class="${s.active ? 'red' : 'wag'}">${s.active ? 'यह दुकान बंद करें' : 'यह दुकान फिर चालू करें'}</button><p class="mu">बंद करने पर नया बिल और नया ऑर्डर नहीं बनेगा। पुराना हिसाब मिटेगा नहीं।</p>`
    const f = box.querySelector('form'); wire(f); run(f, async v => { s = put((await api('edit', { ...v, id: s.id })).shop); d.querySelector('h2').textContent = s.n; note(box, 'सेव हो गया') })
    const sure = (b, t, go) => b.addEventListener('click', async () => { if (!b.dataset.y) { b.dataset.y = 1; b.textContent = t; return } b.disabled = true; try { await go() } catch (x) { f.querySelector('.er').textContent = x.message; b.disabled = false } })
    sure(box.querySelector('#rl'), 'पक्का? पुराना लिंक और पासवर्ड बंद हो जाएगा। फिर दबाएँ', async () => share(put((await api('relink', { id: s.id })).shop)))
    sure(box.querySelector('#ac'), s.active ? 'पक्का? बंद करने के लिए फिर दबाएँ' : 'चालू करने के लिए फिर दबाएँ', async () => { put((await api('active', { id: s.id, on: !s.active })).shop); d.close() })
  }, box => webForm(box, s), box => payForm(box, s.id)])
}
/* सेटिंग: सबके लिए पेमेंट और WhatsApp Business */
const TPLS = [['kirana_new_order', 'नया ऑनलाइन ऑर्डर {{1}}, ग्राहक {{2}}, रकम {{3}}। किराना ऐप खोलकर स्वीकार करें।'], ['kirana_order_accepted', 'नमस्ते जी, {{1}} ने आपका ऑर्डर {{2}} स्वीकार कर लिया है। रकम {{3}}। पेमेंट करने और ऑर्डर देखने के लिए यहाँ दबाएँ: {{4}} धन्यवाद।']]
function settings() {
  const d = sheet(`<div class="col"><div class="hd"><h2>सेटिंग</h2><button type="button" class="sm" data-x>बंद करें</button></div>${tabH(['पेमेंट', 'WhatsApp'])}</div>`)
  tabs(d, [async box => { box.innerHTML = '<p>जिस दुकान ने अपना गेटवे नहीं जोड़ा, उसके ऑर्डर का पैसा <b>यहाँ जुड़े खाते में</b> आएगा। हर दुकान का पैसा उसी को मिले, इसके लिए उस दुकान के "पेमेंट" में उसका अपना UPI या गेटवे जोड़ें।</p><div class="in"></div>'; await payForm(box.querySelector('.in'), '') }, async box => {
    const w = await api('wa'); const draw = () => { box.innerHTML = `<p>${w.on ? '<b class="okc">WhatsApp Business जुड़ा है।</b> संदेश अपने आप जाते हैं।' : 'बिना जोड़े भी काम चलेगा: दुकानदार को संदेश लिखा हुआ मिलता है, वे भेजने का बटन दबाते हैं। अपने आप भेजने के लिए Meta का WhatsApp Business खाता जोड़ें। उसका पैसा Meta लेता है।'}</p><form>${inp('id', 'Phone number ID', w.id, 'inputmode="numeric"')}${inp('token', 'Access token', '', `type="password" placeholder="${w.on ? 'पहले से डला है' : ''}"`)}<p class="er" role="alert"></p><button class="pri" type="submit">जोड़ें</button></form>${w.on ? `<form class="ts">${inp('test', 'जाँच के लिए किस नंबर पर भेजें', '', 'inputmode="numeric"')}<p class="er" role="alert"></p><button type="submit">जाँच संदेश भेजें</button></form><button type="button" class="red" id="wo">हटाएँ</button>` : ''}<p><b>Meta में ये दो संदेश (template) हिंदी में बनाकर मंज़ूर कराएँ:</b></p>${TPLS.map(t => `<div data-raw><b class="url">${t[0]}</b><p class="msg">${esc(t[1])}</p></div>`).join('')}`
      run(box.querySelector('form'), async v => { Object.assign(w, await api('wa', { set: v })); draw(); note(box, 'जुड़ गया') }); const t = box.querySelector('.ts'); if (t) run(t, async v => { await api('wa', { test: v.test }); t.querySelector('.er').textContent = ''; const e = document.createElement('p'); e.className = 'st ok'; e.textContent = 'संदेश भेज दिया'; t.append(e) })
      box.querySelector('#wo')?.addEventListener('click', async () => { Object.assign(w, { id: '' }, await api('wa', { off: true })); draw() }) }; draw()
  }])
}
async function main() {
  shops = (await api('list')).shops
  root.innerHTML = `<header><h1>किराना एडमिन</h1>${langSel('lg')}<button type="button" class="sm" id="st">पेमेंट और WhatsApp</button><button type="button" class="sm" id="out">लॉगआउट</button></header><main><section><form id="add"><h2>नई दुकान जोड़ें</h2>${FIELDS()}<p class="er" role="alert"></p><button class="pri xl" type="submit">अकाउंट बनाएँ</button></form></section><section><div class="hd"><h2 id="cnt"></h2><input type="search" id="q" placeholder="नाम या नंबर से खोजें" aria-label="दुकान खोजें"></div><div id="list"></div></section></main>`
  const f = $('#add'); wire(f); let same = ''
  run(f, async v => { try { const { shop } = await api('add', { ...v, ok: same === v.ph }); same = ''; f.reset(); f.ph.dispatchEvent(new Event('input')); put(shop); share(shop, true) } catch (x) { if (x.dup) { same = v.ph; throw new Error(x.message + ' इसी नंबर पर दूसरी दुकान बनानी है तो फिर से दबाएँ।') } throw x } })
  $('#q').addEventListener('input', e => { q = e.target.value; list() }); $('#st').addEventListener('click', settings); $('#out').addEventListener('click', async () => { await api('out').catch(() => {}); login() })
  $('#list').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const s = shops.find(x => x.id === (b.dataset.o || b.dataset.s)); if (b.dataset.o) detail(s); else share(s) }); list()
}
/** पासवर्ड अभी बना ही नहीं: पासवर्ड का खाना न दिखे, वरना लोग डिफ़ॉल्ट पासवर्ड ढूँढते हैं */
const first = () => { $('dialog')?.remove(); root.innerHTML = '<div class="one"><section class="col"><h2>एडमिन पासवर्ड अभी बना नहीं है</h2><p>इसका कोई डिफ़ॉल्ट पासवर्ड नहीं है। पासवर्ड आप खुद बनाएँगे।</p><p>आपको चैट में जो एडमिन लिंक मिला है, उसे दबाएँ। उसके आखिर में <b>#setup=</b> लिखा है। वहीं नया पासवर्ड बनाने का पेज खुलेगा।</p></section></div>' }
async function start() { const code = /[#&]setup=([\w-]+)/.exec(location.hash)?.[1]; try { const s = await api('state'); if (code && !s.in) return setup(code); if (s.in) return await main(); s.ready ? login() : first() } catch (e) { root.innerHTML = `<div class="one"><section class="col"><h2>किराना एडमिन</h2><p>${esc(e.message)}</p><button type="button" class="pri" id="re">फिर कोशिश करें</button></section></div>`; $('#re').addEventListener('click', () => location.reload()) } }
addEventListener('hashchange', () => { if (/[#&]setup=/.test(location.hash)) start() })
startLang(); start()
