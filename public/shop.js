import { film, opening, FILM_H } from './film.js'
import { esc, money, qty, art, shot, ic, CC, BASE, wa, when, call, toast, waMark, waCheck, PAY } from './art.js'
const $ = s => document.querySelector(s), STATIC = !!window.KIRANA_STATIC, main = $('#main')
const u = p => BASE + p, link = (p, c, t, x = '') => `<a href="${u(p)}" class="${c}" ${x}>${t}</a>`
let S, CATS, P = [], M = new Map(), ME = null, sort = 'std'
const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)) } catch { return null } }
let cart = store('kirana-cart') || {}

const load = async () => {
  const d = STATIC ? await (await fetch(u('/shop.json'))).json() : await call('/shop')
  S = d.shop; CATS = d.cats; P = d.products; ME = d.me; M = new Map(P.map(p => [p.id, p]))
  for (const id in cart) { const p = M.get(id); if (!p || !p.price || p.left <= 0) delete cart[id]; else if (cart[id] > p.left) cart[id] = p.loose ? Math.floor(p.left * 4) / 4 : Math.floor(p.left); if (!cart[id]) delete cart[id] }
  store('kirana-cart', cart)
}
const lines = () => Object.entries(cart).map(([id, q]) => ({ p: M.get(id), q })).filter(l => l.p)
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100
const sums = (mode = 'delivery') => { const L = lines(), sub = r2(L.reduce((s, l) => s + r2(l.p.price * l.q), 0)), save = r2(L.reduce((s, l) => s + (l.p.mrp - l.p.price) * l.q, 0)), ship = mode === 'delivery' && !(S.freeAbove > 0 && sub >= S.freeAbove) ? S.deliveryFee : 0; return { n: L.length, sub, save, ship, total: r2(sub + ship) } }
const step = (p, q, d) => p.loose ? (d > 0 ? (q < 1 ? .25 : .5) : (q <= 1 ? -.25 : -.5)) : d
function setQ(id, q) {
  const p = M.get(id); q = Math.round(q * 100) / 100
  if (q > p.left) { toast(`सिर्फ़ ${qty(p.left, p.unit)} बचा है`); q = p.left }
  if (q > 100) q = 100
  if (q <= 0) delete cart[id]; else cart[id] = q
  store('kirana-cart', cart); document.querySelectorAll(`[data-q="${CSS.escape(id)}"]`).forEach(e => { e.outerHTML = stepper(p, 'big' in e.dataset) }); bar(); count()
}
const stepper = (p, big) => {
  const q = cart[p.id], a = `data-q="${esc(p.id)}" ${big ? 'data-big' : ''}`
  if (p.left <= 0 || !p.price) return `<span class="st off" ${a}>अभी नहीं है</span>`
  return q ? `<span class="st on" ${a}><button data-d="-1" aria-label="${esc(p.name)} कम करें">${ic('minus', 18)}</button><b>${qty(q, p.unit)}</b><button data-d="1" aria-label="${esc(p.name)} बढ़ाएँ">${ic('plus', 18)}</button></span>` : `<span class="st" ${a}><button data-d="1" aria-label="${esc(p.name)} झोले में डालें">${ic('plus', 18)}${big ? 'झोले में डालें' : 'डालें'}</button></span>`
}
const off = p => p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0
const card = p => `<article class="cd${p.left <= 0 ? ' no' : ''}" style="--c:${CC[p.cat]}"><a href="${u('/p/' + p.id)}"><div class="pic">${art(p)}${off(p) >= 5 ? `<em class="of">${off(p)}% कम</em>` : ''}</div><h3>${esc(p.name)}</h3></a><div class="cf"><p class="pr"><b>${money(p.price)}</b>${p.loose ? `<span>/${esc(p.unit)}</span>` : ''}${off(p) ? `<s>${money(p.mrp)}</s>` : ''}</p>${stepper(p)}</div></article>`
const mini = p => `<div class="mi"><a href="${u('/p/' + p.id)}" aria-label="${esc(p.name)}">${art(p)}</a><div><b>${esc(p.name)}</b><span>${money(p.price)}${p.loose ? '/' + esc(p.unit) : ''}</span></div>${stepper(p)}</div>`
const grid = L => `<div class="gr">${L.map(card).join('')}</div>`

// ---------- ऊपर और नीचे ----------
function frame() {
  const nt = S.notice || (S.open || STATIC ? '' : 'दुकान की तैयारी चल रही है। भाव नमूने के हैं, ऑर्डर जल्द शुरू होंगे।')
  $('#hd').innerHTML = `${nt ? `<p class="nt">${esc(nt)}</p>` : ''}<div class="top">${link('/', 'lg', `<img src="${u('/icon.png')}" alt="" width="38" height="38"><span>${esc(S.name)}<i class="dot"></i></span>`)}<form class="sr" role="search"><input name="q" type="search" placeholder="आटा, maggi, साबुन… खोजें" aria-label="सामान खोजें" autocomplete="off"><button aria-label="खोजें">${ic('search')}</button></form>${STATIC ? '' : link('/account', 'hb', `${ic('user', 22)}<span>${ME ? esc(ME.name.split(' ')[0]) : 'लॉगिन'}</span>`)}${link('/cart', 'hb ct', `${ic('cart', 22)}<span>झोला</span><b id="cn"></b>`)}</div><nav class="cn" aria-label="सामान की किस्में">${CATS.map(c => link('/c/' + encodeURIComponent(c), '', esc(c), `style="--c:${CC[c]}" data-cat="${esc(c)}"`)).join('')}</nav>`
  const tel = S.phone || S.whatsapp
  $('#ft').innerHTML = `<p class="fb">${esc(S.name)}<span class="dot"></span></p><div class="fi"><div><p>${esc(S.tagline)}</p>${S.address ? `<p>${esc(S.address).replace(/\n/g, '<br>')}</p>` : ''}<p>${esc(S.hours)}</p>${S.gstin ? `<p>GSTIN ${esc(S.gstin)}</p>` : ''}${S.fssai ? `<p>FSSAI ${esc(S.fssai)}</p>` : ''}${tel ? `<div class="bs"><a class="btn gl" href="tel:+91${esc(tel)}">${ic('phone')}फ़ोन करें</a>${S.whatsapp ? `<a class="btn g" href="${wa(S.whatsapp, `नमस्ते ${S.name}`)}" target="_blank" rel="noopener">${ic('wa')}WhatsApp करें</a>` : ''}</div>` : ''}</div><nav aria-label="सामान">${CATS.map(c => link('/c/' + encodeURIComponent(c), '', esc(c))).join('')}</nav><nav aria-label="दुकान की जानकारी">${[['about', 'दुकान के बारे में'], ['delivery', 'डिलीवरी'], ['returns', 'वापसी और पैसे वापस'], ['privacy', 'आपकी जानकारी'], ['terms', 'नियम']].map(([k, t]) => link('/' + k, '', t)).join('')}</nav></div>`
  count()
}
// सामान की फ़ोटो उड़कर झोले में जाती है
function fly(s) {
  const im = s.closest('.cd,.mi,.pd')?.querySelector('img'), c = $('.ct'); if (!im || !c || matchMedia('(prefers-reduced-motion:reduce)').matches) return
  const a = im.getBoundingClientRect(), b = c.getBoundingClientRect(), g = im.cloneNode(); g.className = 'fly'; g.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px`; document.body.append(g)
  const x = b.left + b.width / 2 - a.left - a.width / 2, y = b.top + b.height / 2 - a.top - a.height / 2
  g.animate([{ transform: 'none' }, { transform: `translate(${x * .5}px,${Math.min(y, 0) * .6 - 60}px) scale(.6) rotate(-10deg)`, offset: .5 }, { transform: `translate(${x}px,${y}px) scale(.08)`, opacity: .6 }], { duration: 620, easing: 'cubic-bezier(.4,0,.3,1)' }).onfinish = () => { g.remove(); c.animate([{ scale: 1 }, { scale: 1.18 }, { scale: 1 }], 260) }
}
const count = () => { const n = lines().length, e = $('#cn'); if (e) { e.textContent = n || ''; e.hidden = !n } }
function bar() {
  const s = sums(), show = s.n && !/\/(cart|checkout|order)/.test(location.pathname)
  $('#bar').innerHTML = show ? link('/cart', '', `<span>${s.n} सामान, <b>${money(s.sub)}</b>${!STATIC && S.freeAbove > s.sub ? `<small>${money(S.freeAbove - s.sub)} और लें, डिलीवरी मुफ़्त</small>` : ''}</span><span class="go">झोला देखें</span>`) : ''
  document.body.classList.toggle('hasbar', !!show)
}
const closed = () => S.open || STATIC ? '' : `<p class="warn">ऑर्डर अभी बंद हैं। दुकान जल्द शुरू होगी।</p>`

// ---------- पेज ----------
const V = {
  home() {
    const T = { 'अनाज': 'आटा, चावल और हर दाल। खुला भी, पैकेट में भी।', 'चाय-चीनी': 'सुबह की पहली चाय यहीं से शुरू होती है।', 'तेल-मसाला': 'सरसों का तेल, घी और रसोई के सारे मसाले।', 'नाश्ता': 'बिस्कुट, नमकीन, नूडल्स और मेवे।', 'साबुन': 'नहाने, धोने और सफ़ाई का पूरा सामान।', 'और सामान': 'माचिस से बल्ब तक, घर की छोटी ज़रूरतें।' }
    const inCat = c => { const L = P.filter(p => p.cat === c); return [L, [...L.filter(p => p.featured && p.left > 0), ...L.filter(p => p.left > 0), ...L].filter((p, i, a) => a.indexOf(p) === i)] }
    const walk = ['अनाज', 'चाय-चीनी', 'तेल-मसाला', 'नाश्ता', 'साबुन', 'और सामान'] // फ़िल्म में शेल्फ़ इसी क्रम में हैं
    const stops = walk.map(c => { const [L, f] = inCat(c); return `<div class="cap" inert><div class="ct1"><h2>${esc(c)}</h2><p>${T[c] || ''}</p>${link('/c/' + encodeURIComponent(c), 'btn gl', `पूरी शेल्फ़ देखें, ${L.length} सामान`)}</div><div class="ms">${f.slice(0, 3).map(mini).join('')}</div></div>` }).join('')
    const facts = [S.delivery && [ic('truck', 26), S.freeAbove ? `${money(S.freeAbove)} से ऊपर डिलीवरी मुफ़्त` : `डिलीवरी ${money(S.deliveryFee)}`, `कम से कम ${money(S.minOrder)} का ऑर्डर`], S.pickup && [ic('store', 26), 'दुकान से खुद भी लें', 'तैयार होते ही संदेश मिलेगा'], S.cod && [ic('ok', 26), 'सामान मिलने पर पैसे दें', S.upi ? 'या UPI से अभी दें' : 'पहले कुछ नहीं देना'], [ic('bell', 26), 'ऑर्डर कहाँ पहुँचा, सब दिखेगा', 'पैक हुआ, रास्ते में है, पहुँच गया']].filter(Boolean)
    const deal = P.filter(p => p.left > 0 && off(p) >= 10).sort((a, b) => off(b) - off(a)).slice(0, 12)
    const wall = CATS.map(c => { const [L, f] = inCat(c); return link('/c/' + encodeURIComponent(c), 'tl', `<h3>${esc(c)}</h3><span>${L.length} सामान</span><i>${f.slice(0, 3).map(p => art(p)).join('')}</i>`, `style="--c:${CC[c]}"`) }).join('')
    return `<section class="film" style="height:${FILM_H * 100}svh" aria-label="3D दुकान"><div class="scr"><canvas aria-hidden="true"></canvas><img class="still" alt=""><div class="shade"></div>
      <div class="cap c0 on"><div class="ct1"><h1>घर का सारा राशन,<br>एक ही दुकान से<span class="dot"></span></h1><p>${esc(S.tagline)}</p><div class="bs"><button class="btn rd" data-to="#shelf">सामान देखें</button><button class="btn gl" data-walk="1">दुकान के अंदर चलें</button></div></div></div>
      ${stops}
      <div class="cap c7" inert><div class="ct1"><h2>झोला भरिए,<br>घर मँगाइए<span class="dot"></span></h2><p>${S.delivery && S.freeAbove ? `${money(S.freeAbove)} से ऊपर डिलीवरी मुफ़्त।` : ''} ${S.cod ? 'पैसे सामान मिलने पर दें।' : ''}</p><div class="bs">${link('/cart', 'btn rd', 'मेरा झोला')}<button class="btn gl" data-to="#shelf">और सामान देखें</button></div></div></div>
      <nav class="walk" aria-label="दुकान के हिस्से">${['बाहर', ...walk, 'झोला'].map(t => `<button type="button"><span>${esc(t)}</span></button>`).join('')}</nav></div></section>
    <section class="bd" id="shelf"><header class="sx"><h2>रोज़ का सामान</h2><p>जो हर घर में हर हफ़्ते लगता है।</p></header>${grid(P.filter(p => p.featured))}</section>
    <section class="bd"><header class="sx"><h2>किस शेल्फ़ पर चलें?</h2></header><div class="wall">${wall}</div></section>
    ${deal.length ? `<section class="deal"><header class="sx"><h2>MRP से काफ़ी कम</h2><p>10% या उससे ज़्यादा की बचत वाला सामान।</p></header><div class="rail">${deal.map(card).join('')}</div></section>` : ''}
    <section class="bd"><header class="sx"><h2>मँगाना बहुत आसान है</h2></header><ol class="how"><li><b>1</b><h3>झोले में डालें</h3><p>शेल्फ़ से सामान चुनें। खुला सामान ${qty(.25, 'किलो')} से तौलकर मिलता है।</p></li><li><b>2</b><h3>पता और समय लिखें</h3><p>नाम, WhatsApp नंबर और कब चाहिए, बस इतना।</p></li><li><b>3</b><h3>दरवाज़े पर पाएँ</h3><p>सामान जाँचें, फिर ${S.cod ? 'नकद' : ''}${S.cod && S.upi ? ' या ' : ''}${S.upi ? 'UPI से' : ''} पैसे दें।</p></li></ol><ul class="fx">${facts.map(f => `<li>${f[0]}<div><b>${f[1]}</b><span>${f[2]}</span></div></li>`).join('')}</ul></section>`
  },
  list(L, title, c) {
    if (sort === 'low') L = [...L].sort((a, b) => a.price - b.price); if (sort === 'high') L = [...L].sort((a, b) => b.price - a.price); if (sort === 'off') L = [...L].sort((a, b) => off(b) - off(a))
    L = [...L.filter(p => p.left > 0), ...L.filter(p => p.left <= 0)]
    return `<div class="lh${c ? '' : ' pl'}" ${c ? `style="--c:${CC[c]}"` : ''}><h1>${title}</h1><span>${L.length} सामान</span>${c ? `<i aria-hidden="true">${L.filter(shot).slice(0, 4).map(p => art(p)).join('')}</i>` : ''}<label>क्रम <select id="sort"><option value="std">आम तौर पर</option><option value="low">सस्ता पहले</option><option value="high">महँगा पहले</option><option value="off">ज़्यादा छूट पहले</option></select></label></div>${L.length ? grid(L) : `<div class="em"><p>यह सामान नहीं मिला। दूसरा नाम या अंग्रेज़ी में लिखकर देखें।</p>${S.whatsapp ? `<a class="btn g" target="_blank" rel="noopener" href="${wa(S.whatsapp, 'नमस्ते, मुझे यह सामान चाहिए: ' + (new URLSearchParams(location.search).get('q') || ''))}">${ic('wa')}दुकान से पूछें</a>` : ''}</div>`}`
  },
  product(p) {
    const near = P.filter(x => x.cat === p.cat && x.id !== p.id && x.left > 0).sort((a, b) => (b.icon === p.icon) - (a.icon === p.icon)).slice(0, 6)
    return `<nav class="bc" aria-label="रास्ता">${link('/', '', 'दुकान')} / ${link('/c/' + encodeURIComponent(p.cat), '', esc(p.cat))}</nav><section class="pd" style="--c:${CC[p.cat]}"><div class="stage"><div class="tilt">${art(p, 1)}</div>${off(p) >= 5 ? `<em class="of">${off(p)}% कम</em>` : ''}</div><div class="inf"><h1>${esc(p.name)}</h1>${p.en ? `<p class="mu" lang="en">${esc(p.en)}</p>` : ''}<p class="bp"><b>${money(p.price)}</b><span>/${esc(p.unit)}</span></p>${off(p) ? `<p class="mu">MRP <s>${money(p.mrp)}</s>, आपकी बचत ${money(p.mrp - p.price)}</p>` : ''}<p class="mu">भाव में सभी कर शामिल हैं</p>${p.loose && p.left > 0 ? `<div class="qs" role="group" aria-label="वज़न चुनें">${[.25, .5, 1, 2, 5].filter(n => n <= p.left).map(n => `<button data-set="${n}" data-id="${esc(p.id)}">${qty(n, p.unit)}<small>${money(p.price * n)}</small></button>`).join('')}</div>` : ''}${stepper(p, 1)}${p.left > 0 && p.left <= 5 ? `<p class="lo">सिर्फ़ ${qty(p.left, p.unit)} बचा है</p>` : ''}<ul class="pf">${S.delivery ? `<li>${ic('truck', 22)}${S.freeAbove ? `${money(S.freeAbove)} से ऊपर डिलीवरी मुफ़्त` : `डिलीवरी ${money(S.deliveryFee)}`}</li>` : ''}${S.cod ? `<li>${ic('ok', 22)}सामान मिलने पर पैसे दें</li>` : ''}<li>${ic('back', 22)}गलत या खराब निकले तो बदल देंगे</li></ul>${p.about ? `<p class="ab">${esc(p.about).replace(/\n/g, '<br>')}</p>` : ''}</div></section>${near.length ? `<section><h2 class="sh">${esc(p.cat)} में और</h2>${grid(near)}</section>` : ''}`
  },
  cart() {
    const s = sums(), L = lines()
    if (!L.length) return `<div class="em"><h1>झोला खाली है</h1><p>सामान चुनें, यहाँ जुड़ता जाएगा।</p>${link('/', 'btn k', 'सामान देखें')}</div>`
    const short = S.minOrder - s.sub
    const pc = S.delivery && S.freeAbove > 0 && !STATIC ? `<div class="fd"><p>${s.sub >= S.freeAbove ? 'आपकी डिलीवरी मुफ़्त है' : `${money(S.freeAbove - s.sub)} का सामान और डालें, डिलीवरी मुफ़्त हो जाएगी`}</p><span><i style="width:${Math.min(100, s.sub / S.freeAbove * 100)}%"></i></span></div>` : ''
    return `<h1 class="ph">झोला</h1>${pc}<div class="two"><ul class="ln">${L.map(({ p, q }) => `<li><a href="${u('/p/' + p.id)}" class="pic" style="--c:${CC[p.cat]}" tabindex="-1" aria-hidden="true">${art(p)}</a><div><b>${esc(p.name)}</b><span class="mu">${money(p.price)}/${esc(p.unit)}</span></div>${stepper(p)}<strong>${money(p.price * q)}</strong></li>`).join('')}</ul><aside class="sm"><dl><dt>सामान</dt><dd>${money(s.sub)}</dd>${STATIC ? '' : `<dt>डिलीवरी</dt><dd>${s.ship ? money(s.ship) : 'मुफ़्त'}</dd>`}<dt class="t">कुल</dt><dd class="t">${money(STATIC ? s.sub : s.total)}</dd></dl>${s.save > 0 ? `<p class="sv">MRP से ${money(s.save)} की बचत</p>` : ''}${short > 0 && S.delivery ? `<p class="mu">घर मँगाने के लिए ${money(short)} का सामान और डालें।</p>` : ''}${link('/checkout', 'btn y', 'ऑर्डर करें')}</aside></div>`
  },
  checkout() {
    if (!lines().length) return V.cart()
    const d = store('kirana-me') || {}, me = ME || {}, mode = S.delivery && !(sums().sub < S.minOrder && S.pickup) ? 'delivery' : 'pickup', opt = (n, v, t, s, on, dis) => `<label class="op${dis ? ' dis' : ''}"><input type="radio" name="${n}" value="${v}" ${on ? 'checked' : ''} ${dis ? 'disabled' : ''} required><span><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span></label>`
    const slots = S.slots.split('\n').map(s => s.trim()).filter(Boolean), pay = S.cod ? 'cod' : S.upi ? 'upi' : ''
    return `<h1 class="ph">ऑर्डर पूरा करें</h1>${closed()}<form id="co" class="two"><div><fieldset><legend>सामान कैसे लेंगे</legend>${S.delivery ? opt('mode', 'delivery', 'घर पर मँगाएँ', sums().sub < S.minOrder ? `कम से कम ${money(S.minOrder)} का सामान चाहिए` : S.freeAbove ? `${money(S.freeAbove)} से ऊपर मुफ़्त, वरना ${money(S.deliveryFee)}` : money(S.deliveryFee), mode === 'delivery', sums().sub < S.minOrder) : ''}${S.pickup ? opt('mode', 'pickup', 'दुकान से लूँगा', esc(S.address || 'तैयार होने पर संदेश मिलेगा'), mode === 'pickup') : ''}</fieldset>
    <fieldset><legend>आपकी जानकारी</legend><label>नाम<input name="name" required maxlength="80" autocomplete="name" value="${esc(me.name || d.name)}"></label><label>WhatsApp वाला मोबाइल नंबर ${waMark}<input name="mobile" required inputmode="numeric" type="tel" autocomplete="tel-national" maxlength="14" value="${esc(me.mobile || d.mobile)}"></label><div data-home><label>घर का पूरा पता<textarea name="address" rows="3" maxlength="300" autocomplete="street-address">${esc(me.address || d.address)}</textarea></label><label>पिन कोड<input name="pin" inputmode="numeric" maxlength="6" autocomplete="postal-code" value="${esc(me.pin || d.pin)}"></label></div>${slots.length ? `<label>कब चाहिए<select name="slot"><option>जितनी जल्दी हो सके</option>${slots.map(s => `<option>${esc(s)}</option>`).join('')}</select></label>` : ''}<label>दुकान को कुछ कहना हो<input name="note" maxlength="300" placeholder="जैसे: घंटी न बजाएँ"></label></fieldset>
    ${STATIC ? '' : `<fieldset><legend>पैसे कैसे देंगे</legend>${S.cod ? opt('pay', 'cod', 'सामान मिलने पर नकद', '', 1) : ''}${S.upi ? opt('pay', 'upi', 'UPI से अभी', 'PhonePe, Google Pay, Paytm या कोई भी UPI ऐप', pay === 'upi') : ''}${me.credit ? opt('pay', 'khata', 'उधार खाते में लिखें', `सीमा ${money(me.limit)}, अभी बाकी ${money(me.due)}`, !pay) : ''}</fieldset>`}</div><aside class="sm" id="cs"></aside></form>`
  },
  account() {
    if (!ME) return `<div class="nar"><h1 class="ph">लॉगिन</h1><form id="li" class="fm"><label>मोबाइल नंबर ${waMark}<input name="mobile" type="tel" inputmode="numeric" required autocomplete="tel-national" maxlength="14"></label><label>पासवर्ड<input name="password" type="password" required autocomplete="current-password"></label><button class="btn k">लॉगिन करें</button></form>${S.whatsapp ? `<p class="mu">पासवर्ड भूल गए? <a target="_blank" rel="noopener" href="${wa(S.whatsapp, 'नमस्ते, मुझे वेबसाइट का नया पासवर्ड चाहिए')}">दुकान को WhatsApp करें</a>, नया पासवर्ड मिल जाएगा।</p>` : ''}<h2 class="sh">नया खाता बनाएँ</h2><p class="mu">खाते में पुराने ऑर्डर दिखते हैं और पता बार-बार नहीं लिखना पड़ता।</p><form id="jo" class="fm"><label>नाम<input name="name" required maxlength="80" autocomplete="name"></label><label>WhatsApp वाला मोबाइल नंबर ${waMark}<input name="mobile" type="tel" inputmode="numeric" required maxlength="14" autocomplete="tel-national"></label><label>घर का पता<textarea name="address" rows="2" maxlength="300" autocomplete="street-address"></textarea></label><label>पिन कोड<input name="pin" inputmode="numeric" maxlength="6" autocomplete="postal-code"></label><label>पासवर्ड, कम से कम 6 अक्षर<input name="password" type="password" minlength="6" required autocomplete="new-password"></label><button class="btn k">खाता बनाएँ</button></form></div>`
    return `<h1 class="ph">नमस्ते, ${esc(ME.name)}</h1><div id="ac"><p class="wait">आपके ऑर्डर आ रहे हैं…</p></div>`
  },
  text(k) {
    const n = esc(S.name), tel = S.phone || S.whatsapp, con = `${tel ? `<p>फ़ोन: <a href="tel:+91${esc(tel)}">${esc(tel)}</a></p>` : ''}${S.email ? `<p>ईमेल: <a href="mailto:${esc(S.email)}">${esc(S.email)}</a></p>` : ''}${S.address ? `<p>पता: ${esc(S.address)}</p>` : ''}`
    const T = {
      about: ['दुकान के बारे में', `<p>${esc(S.tagline)}</p><p>समय: ${esc(S.hours)}</p>${con}${S.owner ? `<p>मालिक और शिकायत अधिकारी: ${esc(S.owner)}</p>` : ''}`],
      delivery: ['डिलीवरी', `${S.delivery ? `<p>घर पर मँगाने के लिए कम से कम ${money(S.minOrder)} का सामान लें। डिलीवरी ${money(S.deliveryFee)} है${S.freeAbove ? `, और ${money(S.freeAbove)} से ऊपर मुफ़्त` : ''}।</p>${S.pins ? `<p>इन पिन कोड में डिलीवरी होती है: ${esc(S.pins)}</p>` : ''}` : '<p>अभी घर पर डिलीवरी नहीं है।</p>'}${S.pickup ? '<p>ऑर्डर करके सामान दुकान से खुद भी ले सकते हैं। तैयार होने पर संदेश मिलेगा।</p>' : ''}`],
      returns: ['वापसी और पैसे वापस', S.returns ? `<p>${esc(S.returns).replace(/\n/g, '<br>')}</p>` : `<p>सामान लेते समय जाँच लें। गलत, टूटा या एक्सपायर सामान निकले तो दुकान को बताएँ, हम बदल देंगे या पैसे लौटा देंगे।</p><p>ऑर्डर तैयार होने से पहले उसके पेज से रद्द किया जा सकता है।</p>${con}`],
      privacy: ['आपकी जानकारी', `<p>${n} आपका नाम, मोबाइल नंबर, पता और ऑर्डर सिर्फ़ सामान पहुँचाने और हिसाब रखने के लिए रखता है। इसे विज्ञापन के लिए किसी को नहीं दिया जाता।</p><p>झोला और पता आपके ब्राउज़र में भी याद रहता है, ताकि दोबारा न लिखना पड़े। लॉगिन के लिए एक कुकी लगती है।</p><p>अपनी जानकारी बदलवाने या मिटवाने के लिए दुकान से संपर्क करें।</p>${con}`],
      terms: ['नियम', `<p>ऑर्डर दुकान के मानने पर पक्का होता है। सामान खत्म हो या भाव में गलती हो तो दुकान आपसे पूछकर बदलेगी या ऑर्डर रद्द करेगी।</p><p>भाव में सभी कर शामिल हैं। तस्वीरें पहचान के लिए हैं, पैकेट अलग दिख सकता है।</p>${con}`]
    }[k]; return `<div class="nar tx"><h1 class="ph">${T[0]}</h1>${T[1]}</div>`
  },
  order(o) {
    const F = o.mode === 'pickup' ? [['new', 'ऑर्डर मिला'], ['packed', 'तैयार है'], ['done', 'ले लिया']] : [['new', 'ऑर्डर मिला'], ['packed', 'पैक हो गया'], ['out', 'रास्ते में'], ['done', 'पहुँच गया']], at = F.findIndex(f => f[0] === o.status), up = o.pay === 'upi' && !o.paid && o.status !== 'cancelled'
    const msg = `नमस्ते, मेरा ऑर्डर नंबर ${o.id}\n${o.items.map(i => `${i.name}: ${qty(i.q, i.unit)}`).join('\n')}\nकुल ${money(o.total)}\n${location.href}`
    return `<h1 class="ph">ऑर्डर नंबर ${o.id}</h1>${o.status === 'cancelled' ? '<p class="warn">यह ऑर्डर रद्द हो गया है।</p>' : `<ol class="tk">${F.map((f, i) => `<li class="${i <= at ? 'y' : ''}" ${i === at ? 'aria-current="step"' : ''}>${f[1]}</li>`).join('')}</ol>`}<div class="two"><div>${up ? `<section class="upi"><img src="/api/orders/${esc(o.token)}/upi.svg" alt="UPI QR कोड" width="200" height="200"><div><h2>UPI से ${money(o.total)} दें</h2><p>QR स्कैन करें, या फ़ोन पर हों तो नीचे का बटन दबाएँ।</p><a class="btn k ph0" href="upi://pay?pa=${encodeURIComponent(S.upi)}&pn=${encodeURIComponent(S.name)}&am=${o.total.toFixed(2)}&cu=INR&tn=${encodeURIComponent('Order ' + o.id)}">UPI ऐप खोलें</a>${o.utr ? `<p>आपका नंबर ${esc(o.utr)} मिल गया। दुकान जाँचकर पक्का करेगी।</p>` : `<form id="ut"><label>पैसे देने के बाद UPI का ट्रांज़ैक्शन नंबर<input name="utr" required minlength="6" maxlength="30"></label><button class="btn w">भेजें</button></form>`}</div></section>` : ''}<ul class="ln">${o.items.map(i => `<li><span class="pic" style="--c:${CC[M.get(i.id)?.cat] || '#45525e'}">${art(i)}</span><div><b>${esc(i.name)}</b><span class="mu">${qty(i.q, i.unit)}</span></div><strong>${money(i.amt)}</strong></li>`).join('')}</ul></div><aside class="sm"><dl><dt>सामान</dt><dd>${money(o.sub)}</dd><dt>डिलीवरी</dt><dd>${o.ship ? money(o.ship) : o.mode === 'pickup' ? 'दुकान से' : 'मुफ़्त'}</dd><dt class="t">कुल</dt><dd class="t">${money(o.total)}</dd></dl><p>${PAY[o.pay]}${o.paid ? ', पैसे मिल गए' : ''}</p><p class="mu">${esc(o.name)}, ${esc(o.mobile)}${o.address ? `<br>${esc(o.address)} ${esc(o.pin)}` : ''}${o.slot ? `<br>${esc(o.slot)}` : ''}<br>${when(o.created)}</p>${S.whatsapp ? `<a class="btn g" target="_blank" rel="noopener" href="${wa(S.whatsapp, msg)}">${ic('wa')}दुकान को WhatsApp करें</a>` : ''}<button class="btn w" data-again>यही सामान फिर मँगाएँ</button>${o.status === 'new' ? '<button class="btn tb" data-cancel>ऑर्डर रद्द करें</button>' : ''}<p class="mu">यह पेज सहेज लें, ऑर्डर की हालत यहीं दिखती रहेगी।</p></aside></div>`
  }
}
function coSum() {
  const f = $('#co'); if (!f) return
  const mode = f.mode?.value || f.querySelector('[name=mode]:checked')?.value || 'delivery', s = sums(mode), home = f.querySelector('[data-home]')
  home.hidden = mode !== 'delivery'; f.address.required = f.pin.required = mode === 'delivery'
  $('#cs').innerHTML = `<ul class="mn">${lines().map(l => `<li>${esc(l.p.name)} <span>${qty(l.q, l.p.unit)}</span></li>`).join('')}</ul><dl><dt>सामान</dt><dd>${money(s.sub)}</dd><dt>डिलीवरी</dt><dd>${s.ship ? money(s.ship) : mode === 'pickup' ? 'दुकान से' : 'मुफ़्त'}</dd><dt class="t">कुल</dt><dd class="t">${money(s.total)}</dd></dl><button class="btn y" ${S.open || STATIC ? '' : 'disabled'}>${STATIC ? ic('wa') + 'WhatsApp पर ऑर्डर भेजें' : S.open ? 'ऑर्डर भेजें' : 'ऑर्डर अभी बंद हैं'}</button><p class="er" role="alert"></p>`
}
async function account() {
  try {
    const d = await call('/me'); ME = d.me; const box = $('#ac'); if (!box) return
    box.innerHTML = `<div class="two"><div><h2 class="sh">मेरे ऑर्डर</h2>${d.orders.length ? `<ul class="ol">${d.orders.map(o => `<li><a href="/order/${esc(o.token)}"><b>नंबर ${o.id}</b><span>${when(o.created)}</span><span>${esc(o.items.slice(0, 3).map(i => i.name).join(', '))}${o.items.length > 3 ? ` और ${o.items.length - 3}` : ''}</span><em class="s-${o.status}">${{ new: 'मिल गया', packed: 'तैयार', out: 'रास्ते में', done: 'पूरा', cancelled: 'रद्द' }[o.status]}</em><strong>${money(o.total)}</strong></a></li>`).join('')}</ul>` : `<p class="mu">अभी कोई ऑर्डर नहीं है।</p>`}${d.ledger.length || ME.credit ? `<h2 class="sh">मेरा उधार खाता</h2><p class="bp"><b>${money(ME.due)}</b><span>बाकी</span></p><table class="tb0"><tbody>${d.ledger.map(l => `<tr><td>${when(l.created)}</td><td>${esc(l.note)}</td><td class="${l.amount > 0 ? 'bad' : 'good'}">${l.amount > 0 ? '' : '−'}${money(Math.abs(l.amount))}</td></tr>`).join('')}</tbody></table>` : ''}</div><aside class="sm"><h2 class="sh">मेरी जानकारी</h2><form id="mi" class="fm"><label>नाम<input name="name" required value="${esc(ME.name)}"></label><p class="mu">मोबाइल: ${esc(ME.mobile)}</p><label>पता<textarea name="address" rows="3">${esc(ME.address)}</textarea></label><label>पिन कोड<input name="pin" maxlength="6" inputmode="numeric" value="${esc(ME.pin)}"></label><details><summary>पासवर्ड बदलें</summary><label>पुराना पासवर्ड<input name="old" type="password" autocomplete="current-password"></label><label>नया पासवर्ड<input name="password" type="password" minlength="6" autocomplete="new-password"></label></details><button class="btn w">सेव करें</button></form><button class="btn tb" data-out>${ic('out')}लॉगआउट</button></aside></div>`
  } catch (e) { if (e.code === 401) { ME = null; frame(); go() } else toast(e.message) }
}

// ---------- रास्ता ----------
let cur = null, FI = null
async function go(top = true) {
  let p = decodeURIComponent(location.pathname.slice(BASE.length)) || '/', m; const qs = new URLSearchParams(location.search).get('q') || ''
  FI?.end(); FI = null; cur = null; let title = S.name, html, cat = ''
  if (p === '/') html = V.home()
  else if (m = p.match(/^\/c\/(.+)$/)) { cat = m[1]; if (CATS.includes(cat)) { html = V.list(P.filter(x => x.cat === cat), esc(cat), cat); title = cat } }
  else if (p === '/search') { const w = qs.toLowerCase().split(/\s+/).filter(Boolean); html = V.list(P.filter(x => { const t = `${x.name} ${x.en} ${x.cat}`.toLowerCase(); return w.every(k => t.includes(k)) }), `"${esc(qs)}"`); title = qs }
  else if ((m = p.match(/^\/p\/(.+)$/)) && M.get(m[1])) { const x = M.get(m[1]); html = V.product(x); title = x.name; cat = x.cat }
  else if (p === '/cart') { html = V.cart(); title = 'झोला' }
  else if (p === '/checkout') { html = V.checkout(); title = 'ऑर्डर करें' }
  else if (p === '/account' && !STATIC) { html = V.account(); title = 'मेरा खाता' }
  else if (/^\/(about|delivery|returns|privacy|terms)$/.test(p)) html = V.text(p.slice(1))
  else if ((m = p.match(/^\/order\/([\w-]+)$/)) && !STATIC) { const at = location.pathname; try { cur = (await call('/orders/' + m[1])).order; if (location.pathname !== at) return; html = V.order(cur); title = 'ऑर्डर ' + cur.id } catch (e) { html = `<div class="em"><h1>${esc(e.message)}</h1>${link('/', 'btn k', 'दुकान पर जाएँ')}</div>` } }
  main.innerHTML = html || `<div class="em"><h1>यह पेज नहीं मिला</h1>${link('/', 'btn k', 'दुकान पर जाएँ')}</div>`
  document.body.classList.toggle('home', p === '/'); if (p === '/') FI = film($('.film'), BASE)
  document.title = title === S.name ? `${S.name} | घर बैठे किराना मँगाएँ` : `${title} | ${S.name}`
  document.querySelectorAll('.cn a').forEach(a => a.toggleAttribute('aria-current', a.dataset.cat === cat))
  const si = $('.sr input'); if (si && document.activeElement !== si) si.value = p === '/search' ? qs : ''
  if ($('#sort')) $('#sort').value = sort
  if (p === '/account' && ME) account()
  coSum(); bar(); document.querySelectorAll('input[type=tel]').forEach(waCheck)
  if (top) scrollTo(0, 0)
}
const nav = p => { history.pushState(null, '', u(p)); go() }
addEventListener('popstate', () => go(false))
document.addEventListener('click', async e => {
  const a = e.target.closest('a[href]')
  if (a && a.origin === location.origin && !a.target && !e.metaKey && !e.ctrlKey && !e.shiftKey && a.pathname.startsWith(BASE + '/') && !/^\/(api|admin)/.test(a.pathname) && !a.hash) { e.preventDefault(); if (a.href !== location.href) history.pushState(null, '', a.href); go(); main.focus({ preventScroll: true }); return }
  const to = e.target.closest('[data-to]'); if (to) return $(to.dataset.to).scrollIntoView({ behavior: 'smooth' })
  const wk = e.target.closest('[data-walk]'); if (wk) return FI?.go(+wk.dataset.walk)
  const d = e.target.closest('[data-d]')
  if (d) { const s = d.closest('[data-q]'), id = s.dataset.q, big = 'big' in s.dataset, q = cart[id] || 0, p = M.get(id), dir = +d.dataset.d, host = s.parentElement; if (dir > 0) fly(s); setQ(id, q ? q + step(p, q, dir) : p.loose ? Math.min(1, p.left) : 1); if (location.pathname === u('/cart')) { const y = scrollY; main.innerHTML = V.cart(); scrollTo(0, y); main.querySelector(`[data-q="${CSS.escape(id)}"] [data-d="${dir}"]`)?.focus() } else host.querySelector(`[data-q] [data-d="${dir}"], [data-q] button`)?.focus({ preventScroll: true }); return }
  const w = e.target.closest('[data-set]'); if (w) return setQ(w.dataset.id, +w.dataset.set)
  if (e.target.closest('[data-again]')) { let n = 0; for (const i of cur.items) { const p = M.get(i.id); if (p?.left > 0 && p.price) { cart[i.id] = Math.min(i.q, p.left); n++ } } store('kirana-cart', cart); toast(n < cur.items.length ? 'जो सामान अभी है, वह झोले में डाल दिया' : 'सारा सामान झोले में डाल दिया'); count(); return nav('/cart') }
  const c = e.target.closest('[data-cancel]')
  if (c) { if (!c.dataset.sure) { c.dataset.sure = 1; c.textContent = 'पक्का? फिर से दबाएँ'; return } c.disabled = true; try { await call(`/orders/${cur.token}/cancel`, {}); toast('ऑर्डर रद्द हो गया'); await load() } catch (x) { toast(x.message) } return go(false) }
  if (e.target.closest('[data-out]')) { await call('/logout', {}).catch(() => {}); ME = null; frame(); nav('/') }
})
document.addEventListener('change', e => { if (e.target.id === 'sort') { sort = e.target.value; go(false) } if (e.target.name === 'mode') coSum() })
document.addEventListener('input', e => { if (e.target.type === 'tel') waCheck(e.target) })
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, b = Object.fromEntries(new FormData(f)), btn = f.querySelector('button:not([type=button])')
  if (f.className === 'sr') { if (b.q.trim()) nav('/search?q=' + encodeURIComponent(b.q.trim())); return f.q.blur() }
  if (btn.disabled) return; btn.disabled = true
  try {
    if (f.id === 'co') {
      const s = sums(b.mode); store('kirana-me', { name: b.name, mobile: b.mobile, address: b.address, pin: b.pin })
      if (STATIC) { if (!S.whatsapp) throw new Error('दुकान का WhatsApp नंबर अभी नहीं भरा गया है'); location.href = wa(S.whatsapp, `नया ऑर्डर\n${lines().map(l => `${l.p.name}: ${qty(l.q, l.p.unit)} = ${money(l.p.price * l.q)}`).join('\n')}\nकुल ${money(s.total)}\n\n${b.name}, ${b.mobile}\n${b.mode === 'delivery' ? `${b.address} ${b.pin}` : 'दुकान से लूँगा'}\n${b.slot || ''}\n${b.note || ''}`); return }
      const { order } = await call('/orders', { ...b, items: lines().map(l => ({ id: l.p.id, q: l.q })), total: s.total })
      cart = {}; store('kirana-cart', cart); store('kirana-orders', [order.token, ...(store('kirana-orders') || [])].slice(0, 20)); await load(); count(); nav('/order/' + order.token); toast('ऑर्डर मिल गया'); return
    }
    if (f.id === 'li' || f.id === 'jo') { ME = (await call(f.id === 'li' ? '/login' : '/join', { ...b, orders: store('kirana-orders') || [] })).me; frame(); if (lines().length) nav('/checkout'); else go(); return }
    if (f.id === 'mi') { ME = (await call('/me', b)).me; frame(); toast('सेव हो गया'); account(); return }
    if (f.id === 'ut') { cur = (await call(`/orders/${cur.token}/utr`, b)).order; go(false); toast('नंबर दुकान को मिल गया'); return }
  } catch (x) {
    const er = f.querySelector('.er'); if (er) er.textContent = x.message; else toast(x.message)
    if (x.code === 409 && f.id === 'co') { await load().catch(() => {}); count(); const keep = x.message; coSum(); const n = $('.er'); if (n) n.textContent = keep }
  } finally { btn.disabled = false }
})
setInterval(async () => { if (cur && !document.hidden && !['done', 'cancelled'].includes(cur.status) && !main.contains(document.activeElement?.closest('input'))) { try { const o = (await call('/orders/' + cur.token)).order; if (cur && o.token === cur.token && (o.status !== cur.status || o.paid !== cur.paid)) { cur = o; main.innerHTML = V.order(o) } } catch {} } }, 30000)

document.addEventListener('pointermove', e => { const t = e.pointerType === 'mouse' && e.target.closest('.stage'); if (t) { const r = t.getBoundingClientRect(); t.style.setProperty('--rx', ((e.clientX - r.left) / r.width - .5) * 16 + 'deg'); t.style.setProperty('--ry', (.5 - (e.clientY - r.top) / r.height) * 10 + 'deg') } })
const over = () => document.body.classList.toggle('scrolled', scrollY > innerHeight * (FILM_H - 1) - 40); addEventListener('scroll', over, { passive: true })
if (document.documentElement.classList.contains('opn')) opening(); else $('#op')?.remove()
try { await load(); frame(); await go() } catch (e) { main.innerHTML = `<div class="em"><h1>दुकान अभी नहीं खुली</h1><p>${esc(e.message)}</p><button class="btn k" id="rt">फिर कोशिश करें</button></div>`; $('#rt').addEventListener('click', () => location.reload()) }
