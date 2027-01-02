import { film } from './film.js'
import { opening } from './open.js'
import { pager, turnPages, reset } from './pages.js'
import { motion, swap } from './motion.js'
import { pick as pickMap, here, follow, following } from './map.js'
import { esc, money, qty, art, real, ic, CC, BASE, ASSET, wa, when, call, toast, waMark, waCheck, src, hue, neat, fresh as crisp, wide } from './art.js'
import { DESIGNS } from './designs.js'
import { dress, find, kinds, brands, brandOf, W2, rank } from './look.js'
import { t, pn, un, has, lang, LANGS, chosen, setLang } from './i18n.js'
const $ = s => document.querySelector(s), STATIC = !!window.KIRANA_STATIC, main = $('#main')
const LOOK = DESIGNS[document.documentElement.dataset.d] ? document.documentElement.dataset.d : 'bazaar'
const u = p => BASE + p, link = (p, c, x, a = '') => `<a href="${u(p)}" class="${c}" ${a}>${x}</a>`
let S, CATS, P = [], M = new Map(), ME = null, sort = 'std'
const K = k => k + BASE // हर दुकान का झोला और ऑर्डर अलग
const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)) } catch { return null } }
let cart = store(K('kirana-cart')) || {}
const cn = c => { const i = CATS.indexOf(c); return i < 0 ? c : t('c' + i) }, nm = p => esc(pn(p)), tag = () => S.tag ? S.tag : S.tagline && (lang === S.lang || !has('tagline')) ? S.tagline : t('tagline')

const load = async () => {
  const d = STATIC ? await (await fetch(u('/shop.json'))).json() : await call('/shop')
  S = d.shop; CATS = d.cats; P = d.products.map(dress); ME = d.me; M = new Map(P.map(p => [p.id, p]))
  for (const id in cart) { const p = M.get(id); if (!p || !p.price || p.left <= 0) delete cart[id]; else if (cart[id] > p.left) cart[id] = p.loose ? Math.floor(p.left * 4) / 4 : Math.floor(p.left); if (!cart[id]) delete cart[id] }
  store(K('kirana-cart'), cart)
}
const lines = () => Object.entries(cart).map(([id, q]) => ({ p: M.get(id), q })).filter(l => l.p)
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100
const sums = (mode = 'delivery') => { const L = lines(), sub = r2(L.reduce((s, l) => s + r2(l.p.price * l.q), 0)), save = r2(L.reduce((s, l) => s + (l.p.mrp - l.p.price) * l.q, 0)), ship = mode === 'delivery' && !(S.freeAbove > 0 && sub >= S.freeAbove) ? S.deliveryFee : 0; return { n: L.length, sub, save, ship, total: r2(sub + ship) } }
const step = (p, q, d) => p.loose ? (d > 0 ? (q < 1 ? .25 : .5) : (q <= 1 ? -.25 : -.5)) : d
function setQ(id, q) {
  const p = M.get(id); q = Math.round(q * 100) / 100
  if (q > p.left) { toast(t('only_left', { q: qty(p.left, p.unit) })); q = p.loose ? p.left : Math.floor(p.left) }
  if (q > 100) q = 100
  if (q <= 0) delete cart[id]; else cart[id] = q
  store(K('kirana-cart'), cart); document.querySelectorAll(`[data-q="${CSS.escape(id)}"]`).forEach(e => { e.outerHTML = stepper(p, 'big' in e.dataset) }); document.querySelectorAll(`[data-c="${CSS.escape(id)}"]`).forEach(e => e.classList.toggle('in', !!cart[id])); bar(); count()
}
const stepper = (p, big) => {
  const q = cart[p.id], a = `data-q="${esc(p.id)}" ${big ? 'data-big' : ''}`, name = nm(p)
  if (p.left <= 0 || !p.price) return `<span class="st off" ${a}>${t('no_stock')}</span>`
  return q ? `<span class="st on" ${a}><button data-d="-1" aria-label="${t('less_a', { name })}">${ic('minus', 18)}</button><b>${qty(q, p.unit)}</b><button data-d="1" aria-label="${t('more_a', { name })}">${ic('plus', 18)}</button></span>` : `<span class="st" ${a}><button data-d="1" aria-label="${t('add_a', { name })}">${ic('plus', 18)}${t(big ? 'add_big' : 'add')}</button></span>`
}
const off = p => p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0
const url = p => u('/p/' + encodeURIComponent(p.id)), cat = c => '/c/' + encodeURIComponent(c)
// सामान पर कहीं भी टैप: झोले में। जानकारी का पेज छोटे (i) से खुलता है
const tap = (p, x, c = '') => `<button type="button" class="tp ${c}" data-add="${esc(p.id)}" aria-label="${p.left > 0 ? t('add_a', { name: nm(p) }) : `${nm(p)}: ${t('no_stock')}`}">${x}</button>`, info = p => `<a class="nf" href="${url(p)}" aria-label="${nm(p)}">${ic('info', 20)}</a>`
const card = p => `<article class="cd${p.left <= 0 ? ' no' : ''}${cart[p.id] ? ' in' : ''}" data-c="${esc(p.id)}" style="--k:${hue(p)}">${tap(p, `<div class="pic">${art(p)}</div>${off(p) >= 5 ? `<em class="of">${t('off', { n: off(p) })}</em>` : ''}<h3>${nm(p)}</h3>`)}${info(p)}<p class="pr"><b>${money(p.price)}</b>${p.loose ? `<span>/${esc(un(p.unit))}</span>` : ''}${off(p) ? `<s>${money(p.mrp)}</s>` : ''}</p>${stepper(p)}</article>`
const mini = p => `<div class="mi" style="--k:${hue(p)}">${tap(p, art(p))}<div><b>${nm(p)}</b><span>${money(p.price)}${p.loose ? '/' + esc(un(p.unit)) : ''}</span></div>${stepper(p)}</div>`
const five = L => { const s = new Set(), ok = L.filter(p => p.left > 0 && p.price && (p.img || neat(p)) && !s.has(src(p)) && s.add(src(p))), tall = ok.filter(p => wide(p) < .9); return [...tall, ...ok.filter(p => !tall.includes(p))].slice(0, 5) }
const group = L => `<div class="grp">${L.map((p, i) => `<button type="button" class="pk k${i}" data-add="${esc(p.id)}" aria-label="${t('add_a', { name: nm(p) })}"><img data-src="${src(p, !i)}" alt="" decoding="async"><span>${money(p.price)}</span></button>`).join('')}</div>`
const pg = (L, key) => pager(L, key, card, { next: t('next'), prev: t('prev') })
// पहले बिल्कुल साफ़ फ़ोटो वाले, उनमें भी जाना-पहचाना सामान, फिर बाकी जाना-पहचाना, फिर सब
const best = L => { const f = new Map(L.map(p => [p, crisp(p) ? 0 : 1])), B = L.filter(p => rank(p) < 99 || !f.get(p)).sort((a, b) => f.get(a) - f.get(b) || rank(a) - rank(b)), s = new Set(); return [...new Set([...B.filter(p => { const k = rank(p) < 99 ? rank(p) : p.pic; return !s.has(k) && s.add(k) }), ...L])] }
const inCat = c => { const L = P.filter(p => p.cat === c), ok = L.filter(p => p.left > 0); return [L, [...new Set([...ok.filter(p => p.featured), ...best(ok.filter(p => real(p))), ...ok, ...L])]] }
// शेल्फ़ की सूची: लैपटॉप पर किनारे, फ़ोन पर ऊपर
const rail = on => `<nav class="rl" aria-label="${t('items')}">${CATS.map(c => { const [L, f] = inCat(c), p = f.find(x => x.left > 0 && neat(x) && real(x)) || f[0]; return link(cat(c), '', `<i aria-hidden="true">${p ? art(p) : ''}</i><span>${esc(cn(c))}<small>${L.length}</small></span>`, `style="--k:${p ? hue(p) : CC[c]}" ${c === on ? 'aria-current="page"' : ''}`) }).join('')}</nav>`
const fee = () => S.freeAbove ? t('free_above', { m: money(S.freeAbove) }) : S.deliveryFee ? t('fee_is', { m: money(S.deliveryFee) }) : t('is_free')

// ---------- ऊपर और नीचे ----------
const acn = () => t(ME || !S.google ? 'my_orders' : 'login')
const langs = id => `<label class="lng" title="${t('language')}">${ic('globe', 21)}<span class="vh">${t('language')}</span><select id="${id}" data-lang>${Object.entries(LANGS).map(([k, n]) => `<option value="${k}" lang="${k}" ${k === lang ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`
function frame() {
  const updb = `<button type="button" class="hb up" data-upd title="${t('upd')}" aria-label="${t('upd')}">${ic('upd', 21)}<span>${t('upd')}</span></button>`
  const nt = S.notice || (S.open || STATIC ? '' : t(S.locked ? 'e_closed' : 'preparing')), run = [nt && `<em>${esc(nt)}</em>`, `<b>${esc(S.name)}</b>`, esc(tag()), S.delivery ? fee() : t('self_pick'), `<b>${esc(S.name)}</b>`, S.hours && `${ic('clock', 16)}${esc(S.hours)}`, t('bad_change'), S.cod && t('pay_cod')].filter(Boolean).map(x => `<span>${x}</span>`).join('')
  const sub = [S.delivery ? fee() : t('self_pick'), S.hours, t('home_title')].filter(Boolean)
  $('#hd').innerHTML = `${nt ? `<p class="vh" role="status">${esc(nt)}</p>` : ''}<div class="tick" aria-hidden="true"><div>${run}</div><div>${run}</div></div><div class="top">${link('/', 'lg', `${S.logo ? `<img class="lo0" src="${u('/img/' + esc(S.logo))}" alt="" width="48" height="48">` : `<img src="${ASSET}/icon.png" alt="" width="48" height="48">`}<span class="bz"><b>${esc(S.name)}</b><small class="n${sub.length}">${sub.map(x => `<span>${esc(x)}</span>`).join('')}</small></span>`, `aria-label="${esc(S.name)}"`)}<form class="sr" role="search"><input name="q" type="search" placeholder="${t('search_ph')}" aria-label="${t('search')}" autocomplete="off"><button aria-label="${t('search')}">${ic('search')}</button></form><div class="hr">${STATIC ? '' : updb}${langs('l1')}${STATIC ? '' : link('/account', 'hb ac', `${ic('user', 23)}<span>${ME ? esc(ME.name.split(' ')[0]) : acn()}</span>`, `aria-label="${acn()}"`)}${link('/cart', 'hb ct', `${ic('cart', 23)}<span>${t('bag')}</span><b class="cnt"></b>`, `aria-label="${t('bag')}"`)}</div></div>`
  const info = [[S.address, 'store'], [S.hours, 'clock'], [S.whatsapp && '+91 ' + S.whatsapp, 'phone']].filter(x => x[0]).map(x => `<p>${ic(x[1], 20)}<span>${esc(x[0]).replace(/\n/g, '<br>')}</span></p>`).join('')
  const say = [[S.delivery && fee(), 'truck'], [S.pickup && t('self_pick'), 'store'], [S.cod && t('pay_cod'), 'ok'], [t('bad_change'), 'upd']].filter(x => x[0]).slice(0, 4)
  const face = c => { const f = inCat(c)[1]; return f.find(x => x.left > 0 && neat(x) && real(x)) || f[0] }
  $('#ft').innerHTML = `<div class="f0"><div><p class="fb">${esc(S.name)}<i class="dot"></i></p><p class="ft">${esc(tag())}</p></div>${S.whatsapp ? `<div class="bs"><a class="btn g" href="${wa(S.whatsapp, `नमस्ते ${S.name}`)}" target="_blank" rel="noopener">${ic('wa')}${t('whatsapp')}</a><a class="btn gl" href="tel:+91${esc(S.whatsapp)}">${ic('phone')}${t('call')}</a></div>` : ''}</div>
    <nav class="fc" aria-label="${t('items')}">${CATS.filter(c => P.some(p => p.cat === c)).map(c => { const p = face(c); return link(cat(c), '', `<i aria-hidden="true">${p ? art(p) : ''}</i><span>${esc(cn(c))}</span>`, `style="--k:${p ? hue(p) : CC[c]}"`) }).join('')}</nav>
    <div class="fi"><div class="f1"><h2>${t('shop')}</h2>${info}</div><div class="f3">${say.map(x => `<p>${ic(x[1], 20)}<span>${x[0]}</span></p>`).join('')}</div><nav aria-label="${t('shop_info')}"><h2>${t('shop_info')}</h2><div>${['about', 'delivery', 'returns', 'privacy', 'terms'].map(k => link('/' + k, '', t(k))).join('')}<a href="${ASSET}/pics/CREDITS.txt" target="_blank" rel="noopener">${t('photo_by')}</a></div></nav></div>
    <div class="f2"><p>© ${new Date().getFullYear()} ${esc(S.name)}${S.gstin ? `<span>GSTIN ${esc(S.gstin)}</span>` : ''}${S.fssai ? `<span>FSSAI ${esc(S.fssai)}</span>` : ''}</p>${langs('l2')}</div>`
  count()
}
// सामान की फ़ोटो उड़कर झोले में जाती है
function fly(s) {
  const im = (s.closest('.pk') || s.closest('.cd,.mi,.pd'))?.querySelector('img'), c = $('.ct'); if (!im || !c || matchMedia('(prefers-reduced-motion:reduce)').matches) return
  const a = im.getBoundingClientRect(), b = c.getBoundingClientRect(), g = im.cloneNode(); g.className = 'fly'; g.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px`; document.body.append(g)
  const x = b.left + b.width / 2 - a.left - a.width / 2, y = b.top + b.height / 2 - a.top - a.height / 2
  g.animate([{ transform: 'none' }, { transform: `translate(${x * .5}px,${Math.min(y, 0) * .6 - 60}px) scale(.6) rotate(-10deg)`, offset: .5 }, { transform: `translate(${x}px,${y}px) scale(.08)`, opacity: .6 }], { duration: 620, easing: 'cubic-bezier(.4,0,.3,1)' }).onfinish = () => { g.remove(); c.animate([{ scale: 1 }, { scale: 1.18 }, { scale: 1 }], 260) }
}
const count = () => { const n = lines().length; document.querySelectorAll('.cnt').forEach(e => { e.textContent = n || ''; e.hidden = !n }) }
// फ़ोन पर नीचे के बटन
function bar() {
  const p = location.pathname.slice(BASE.length) || '/', s = sums(), on = x => x ? 'aria-current="page"' : ''
  $('#bar').innerHTML = `<nav aria-label="${t('shop_parts')}">${link('/', '', `${ic('home', 23)}<span>${t('shop')}</span>`, on(p === '/'))}${link(cat(CATS[0]), '', `${ic('shelf', 23)}<span>${t('items')}</span>`, on(/^\/[cp]\//.test(p)))}${link('/search', '', `${ic('search', 23)}<span>${t('search')}</span>`, on(p === '/search'))}${STATIC ? '' : link('/account', '', `${ic('user', 23)}<span>${acn()}</span>`, on(p === '/account'))}${link('/cart', 'ct', `${ic('cart', 23)}<span>${s.n ? money(s.sub) : t('bag')}</span><b class="cnt"></b>`, on(/^\/(cart|checkout)/.test(p)))}</nav>`
  // झोले में कुछ हो तो हर पेज पर नीचे: कुल और ऑर्डर का बटन। लैपटॉप पर खाली हो तो बताता है कि क्या करना है
  const buy = !/^\/(cart|checkout|o\/|account)/.test(p); document.body.classList.toggle('buy', buy); document.body.classList.toggle('has', buy && !!s.n)
  $('#go').innerHTML = !buy ? '' : s.n ? `${link('/cart', 'gs', `${ic('cart', 24)}<b>${t('n_items', { n: s.n })}</b><strong>${money(s.sub)}</strong><span>${t('see_bag')}</span>`)}${link('/checkout', 'btn y', `${t('checkout')}${ic('back', 20)}`)}` : `<p>${ic('cart', 24)}${t('bag_empty2')}</p>`
  count()
}
const closed = () => S.open || STATIC ? '' : `<p class="warn">${t(S.locked ? 'e_closed' : 'closed')}</p>`
const G0 = '<svg width="24" height="24" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z"/><path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z"/><path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z"/><path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z"/></svg>'
// ग्राहक का लॉगिन: सिर्फ़ Gmail
const gate = next => `<div class="gl1"><h1>${t('login')}</h1>${new URLSearchParams(location.search).has('e') ? `<p class="er" role="alert">${t('e_google')}</p>` : ''}${S.google ? `<p>${t('g_why')}</p><a class="gb" target="_self" href="${u('/auth/google?next=' + next)}">${G0}${t('g_in')}</a>` : `<p>${t('g_soon')}</p>${link('/', 'btn k', t('see_items'))}`}</div>`
const waShop = (msg, text, c = 'g') => S.whatsapp ? `<a class="btn ${c}" target="_blank" rel="noopener" href="${wa(S.whatsapp, msg)}">${ic('wa')}${text}</a>` : ''

let tab = ''
// बिना लॉगिन के भी इसी फ़ोन या कंप्यूटर से किए ऑर्डर याद रहते हैं: पता, हाल और सामान
const mine = () => store(K('kirana-orders')) || [], had = () => (store(K('kirana-had')) || []).map(id => M.get(id)).filter(p => p && p.price && p.left > 0)
const keep = o => { const L = o.items.map(i => i.id); store(K('kirana-had'), [...new Set([...L, ...(store(K('kirana-had')) || [])])].slice(0, 48)) }
const olist = L => `<ul class="ol">${L.map(o => `<li>${link('/o/' + esc(o.id), '', `<b>${t('order_no', { n: o.no })}</b><span>${when(o.created)}</span><span>${o.items.slice(0, 3).map(i => nm(M.get(i.id) || i)).join(', ')}${o.items.length > 3 ? ' ' + t('and_n', { n: o.items.length - 3 }) : ''}</span><em class="s-${o.status}">${t('s_' + o.status)}</em><strong>${money(o.total)}</strong>`)}</li>`).join('')}</ul>`
let past = null
const guest = async () => { const L = (await Promise.all(mine().slice(0, 10).map(id => call('/orders/' + id).then(r => r.order, e => { if (e.code === 404) store(K('kirana-orders'), mine().filter(x => x !== id)); return null })))).filter(Boolean); if (L.length && !store(K('kirana-had'))) L.slice().reverse().forEach(keep); return past = L }
async function running() { // होम पेज पर चलता हुआ ऑर्डर सामने
  if (STATIC || !mine().length) return; const o = (await guest()).find(o => !['done', 'cancelled', 'rejected'].includes(o.status)), box = $('.c0 .bs'); if (o && box && !box.querySelector('.ro')) box.insertAdjacentHTML('beforeend', link('/o/' + esc(o.id), 'btn y ro', `${ic('truck', 22)}${t('order_no', { n: o.no })}: ${t('s_' + o.status)}`))
}
const deals = () => P.filter(p => p.left > 0 && off(p) >= 10).sort((a, b) => off(b) - off(a)).slice(0, 24)
const daily = () => { // पहले दुकान का चुना हुआ, फिर जिनकी फ़ोटो है, हर शेल्फ़ से बारी-बारी
  const ok = P.filter(p => p.left > 0), F = ok.filter(p => p.featured), seen = new Set(), pics = best(ok.filter(p => real(p))).filter(p => !p.featured && !seen.has(real(p)) && seen.add(real(p))), by = CATS.map(c => pics.filter(p => p.cat === c)), mix = []
  for (let i = 0; i < 24; i++) for (const L of by) if (L[i]) mix.push(L[i])
  return [...new Set([...F, ...mix, ...(ok.length ? ok : P)])].slice(0, Math.max(matchMedia('(max-width:760px)').matches ? 12 : 24, F.length))
}
const tabs = () => [...(had().length ? [['had', t('again')]] : []), ['day', t('daily')], ...(deals().length ? [['deal', t('deals')]] : []), ...CATS.filter(c => P.some(p => p.cat === c)).map(c => [c, cn(c)])]
function showTab(k) {
  const box = $('#bp'); if (!box) return; if (k) { tab = k; reset('tab') }
  $('#bt').textContent = tab === 'had' ? t('again') : tab === 'day' ? t('daily') : tab === 'deal' ? t('deals') : cn(tab); box.style.setProperty('--c', CC[tab] || 'var(--rd)')
  box.innerHTML = pg(tab === 'had' ? had() : tab === 'day' ? daily() : tab === 'deal' ? deals() : inCat(tab)[1], 'tab'); document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab === tab))); turnPages()
}
// ---------- पेज ----------
const V = {
  home() {
    const walk = CATS.filter(c => P.some(p => p.cat === c)), best5 = Object.fromEntries(walk.map(c => [c, five(inCat(c)[1])]))
    const top = [...walk.map(c => best5[c][0])].filter(Boolean).sort((a, b) => rank(a) - rank(b)).slice(0, 5), more = walk.flatMap(c => best5[c].slice(1)); while (top.length < 5 && more.length) top.push(more.shift())
    const stops = walk.map(c => { const [L] = inCat(c), G = best5[c]; return `<div class="cap" inert style="--sc:${G[0] ? hue(G[0]) : CC[c]}"><div class="ct1"><h2>${esc(cn(c))}</h2><p>${t('d' + CATS.indexOf(c))}</p><div class="bs">${link(cat(c), 'btn rd', t('see_shelf', { n: L.length }))}</div></div>${group(G)}</div>` }).join('')
    const facts = [S.delivery && [ic('truck', 26), fee(), S.minOrder ? t('min_is', { m: money(S.minOrder) }) : ''], S.pickup && [ic('store', 26), t('self_pick'), t('self_pick2')], S.cod && [ic('ok', 26), t('pay_cod'), S.online ? t('pay_online') : ''], [ic('bell', 26), t('track'), t('track2')]].filter(Boolean)
    // किस्म के हिसाब से: हर खाने में उसी किस्म का जाना-पहचाना पैकेट
    const KN = kinds(P, lang), kt = (href, name, n, p) => p ? link(href, 'kt', `<i>${art(p)}</i><b>${name}</b><small>${n}</small>`, `style="--k:${hue(p)}"`) : '', face = L => { const B = best(L.filter(p => p.left > 0 && p.pic)); return B.find(p => p.img || real(p) && neat(p)) || B.find(neat) || B[0] || L[0] }
    const tiles = KN.length > 7 ? KN.slice(0, 24).map(([k, n, c]) => { const L = P.filter(p => p.kind === k), m = {}; L.forEach(p => m[p.cat] = (m[p.cat] || 0) + 1); const home = Object.keys(m).sort((a, b) => m[b] - m[a])[0]; return kt(cat(home) + '?k=' + k, n, c, face(L.filter(p => p.cat === home))) }).join('') : walk.map(c => { const L = P.filter(p => p.cat === c); return kt(cat(c), esc(cn(c)), L.length, face(L)) }).join('')
    const T = tabs(), o = DESIGNS[LOOK].o
    if (!T.some(x => x[0] === tab)) tab = o[0] === 'deal' && T.some(x => x[0] === 'deal') ? 'deal' : 'day'
    const browse = `<section class="fit bd" id="shelf">${P.length ? `<header class="sx"><h2 id="bt"></h2><div class="tabs" role="group" aria-label="${t('items')}">${T.map(([k, n]) => `<button type="button" data-tab="${esc(k)}" style="--c:${CC[k] || 'var(--rd)'}">${esc(n)}</button>`).join('')}</div></header><div id="bp" class="pgb"></div>` : `<div class="em"><h2 class="sh">${t('soon')}</h2><p>${t('soon2')}</p>${waShop(`नमस्ते ${S.name}`, t('ask_shop'))}</div>`}</section>`
    const shelves = tiles ? `<section class="bd kg"><header class="sx"><h2>${t('which_shelf')}</h2></header><div class="kts">${tiles}</div></section>` : ''
    return `<section class="film" aria-label="${t('shop')}">
      <div class="cap c0 on" style="--sc:var(--rd)"><div class="ct1"><h1><small>${esc(S.name)}</small>${t('hero1')} <br>${t('hero2')}<i class="dot"></i></h1><p>${esc(tag())}</p><div class="bs"><button class="btn rd" data-to="#shelf">${t('see_items')}</button></div></div>${group(top)}</div>
      ${stops}
      <nav class="walk" aria-label="${t('shop_parts')}">${[[t('shop'), top[0]], ...walk.map(c => [cn(c), best5[c][1] || best5[c][0]])].map(([x, p]) => `<button type="button" data-stop style="--k:${p ? hue(p) : 'var(--rd)'}"><i aria-hidden="true">${p ? art(p) : ic('store', 24)}</i><span>${esc(x)}</span></button>`).join('')}<button type="button" class="ps" data-tour aria-pressed="true" aria-label="${t('walk_in')}"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path class="a" d="M7 5h4v14H7zM14 5h4v14h-4z"/><path class="b" d="M7 4l13 8-13 8z"/></svg></button></nav></section>
    ${o.indexOf('wall') < o.indexOf('day') ? shelves + browse : browse + shelves}
    <section class="last"><header class="sx"><h2>${t('easy')}</h2></header><ol class="how">${[['h1', { q: qty(.25, 'किलो') }], ['h2'], ['h3']].map(([k, v], i) => `<li><b>${i + 1}</b><div><h3>${t(k)}</h3><p>${t(k + 'b', v)}</p></div></li>`).join('')}</ol><ul class="fx">${facts.map(f => `<li>${f[0]}<div><b>${f[1]}</b>${f[2] ? `<span>${f[2]}</span>` : ''}</div></li>`).join('')}</ul></section>`
  },
  list(L, title, c) {
    const all = L, Q = new URLSearchParams(location.search), kk = Q.get('k') || '', kb = Q.get('b') || '', KN = kinds(all, lang), BR = brands(kk ? all.filter(p => p.kind === kk) : all)
    L = L.filter(p => (!kk || p.kind === kk) && (!kb || brandOf(p) === kb))
    const chips = KN.length > 1 && all.length > 12 ? `<div class="kn" role="group" aria-label="${t('items')}"><button type="button" data-kind="" aria-pressed="${!kk}">${W2('all', lang)} <small>${all.length}</small></button>${KN.map(([k, n, c]) => `<button type="button" data-kind="${k}" aria-pressed="${k === kk}">${n} <small>${c}</small></button>`).join('')}</div>` : ''
    const br = BR.length > 1 || kb ? `<select id="brand" aria-label="${W2('brand', lang)}"><option value="">${W2('brand', lang)}</option>${BR.map(([b, n]) => `<option value="${esc(b)}" ${b === kb ? 'selected' : ''}>${esc(b)} (${n})</option>`).join('')}</select>` : ''
    if (sort === 'low') L = [...L].sort((a, b) => a.price - b.price); if (sort === 'high') L = [...L].sort((a, b) => b.price - a.price); if (sort === 'off') L = [...L].sort((a, b) => off(b) - off(a))
    L = [...L.filter(p => p.left > 0), ...L.filter(p => p.left <= 0)]
    return `<div class="fit ls" style="--c:${CC[c] || 'var(--rd)'}">${rail(c)}<section><header class="lh"><h1>${title || t('items')}</h1><span>${t('n_items', { n: L.length })}</span><label class="so">${br}<span class="vh">${t('sort')}</span><select id="sort">${['std', 'low', 'high', 'off'].map(k => `<option value="${k}">${t('sort_' + k)}</option>`).join('')}</select></label></header>${chips}${L.length ? pg(L, location.pathname + location.search) : `<div class="em"><p>${t(c ? 'soon2' : 'none')}</p>${waShop('नमस्ते, मुझे यह सामान चाहिए: ' + (new URLSearchParams(location.search).get('q') || c || ''), t('ask_shop'))}</div>`}</section></div>`
  },
  product(p) {
    const near = P.filter(x => x.cat === p.cat && x.id !== p.id && x.left > 0).sort((a, b) => (b.kind === p.kind) * 4 + (real(b) ? 2 : 0) + (rank(b) < 99) - ((a.kind === p.kind) * 4 + (real(a) ? 2 : 0) + (rank(a) < 99))).slice(0, 8), sub = p.en && p.en !== pn(p) ? p.en : ''
    return `<section class="pd fit" style="--k:${hue(p)}"><div class="stage" data-zoom><div class="tilt">${art(p, 1)}</div>${!real(p) && !p.loose ? `<small class="smp">${t('sample')}</small>` : ''}${off(p) >= 5 ? `<em class="of">${t('off', { n: off(p) })}</em>` : ''}</div><div class="inf"><nav class="bc" aria-label="${t('shop')}">${link('/', '', t('shop'))} / ${link(cat(p.cat), '', esc(cn(p.cat)))}</nav><h1>${nm(p)}</h1>${sub ? `<p class="mu" lang="en">${esc(sub)}</p>` : ''}<p class="bp"><b>${money(p.price)}</b><span>/${esc(un(p.unit))}</span></p>${off(p) ? `<p class="mu">MRP <s>${money(p.mrp)}</s>, ${t('save_mrp', { m: money(p.mrp - p.price) })}</p>` : ''}<p class="mu">${t('tax_in')}</p>${p.loose && p.left > 0 ? `<div class="qs" role="group" aria-label="${t('pick_weight')}">${[.25, .5, 1, 2, 5].filter(n => n <= p.left).map(n => `<button data-set="${n}" data-id="${esc(p.id)}">${qty(n, p.unit)}<small>${money(p.price * n)}</small></button>`).join('')}</div>` : ''}${stepper(p, 1)}${p.left > 0 && p.left <= 5 ? `<p class="lo">${t('only_left', { q: qty(p.left, p.unit) })}</p>` : ''}<ul class="pf">${S.delivery ? `<li>${ic('truck', 22)}${fee()}</li>` : ''}${S.cod ? `<li>${ic('ok', 22)}${t('pay_cod')}</li>` : ''}<li>${ic('back', 22)}${t('bad_change')}</li></ul>${p.about ? `<p class="ab">${esc(p.about).replace(/\n/g, '<br>')}</p>` : ''}</div>${near.length ? `<aside class="nr"><h2>${t('more_in', { cat: esc(cn(p.cat)) })}</h2><div>${near.map(mini).join('')}</div></aside>` : ''}</section>`
  },
  cart() {
    const s = sums(), L = lines()
    if (!L.length) return `<div class="em"><h1>${t('bag_empty')}</h1><p>${t('bag_empty2')}</p>${link('/', 'btn k', t('see_items'))}</div>`
    const short = S.minOrder - s.sub, more = daily().filter(p => !cart[p.id]).slice(0, 10)
    const pc = S.delivery && S.freeAbove > 0 && !STATIC ? `<div class="fd"><p>${s.sub >= S.freeAbove ? t('is_free') : t('to_free', { m: money(S.freeAbove - s.sub) })}</p><span><i style="width:${Math.min(100, s.sub / S.freeAbove * 100)}%"></i></span></div>` : ''
    return `<div class="fit bag"><header class="hh"><h1>${t('bag')}</h1>${pc}</header><div class="two"><ul class="ln">${L.map(({ p, q }) => `<li><a href="${url(p)}" class="pic" style="--k:${hue(p)}" tabindex="-1" aria-hidden="true">${art(p)}</a><div><b>${nm(p)}</b><span class="mu">${money(p.price)}/${esc(un(p.unit))}</span></div>${stepper(p)}<strong>${money(p.price * q)}</strong></li>`).join('')}</ul>${more.length ? `<aside class="nr"><h2>${t('more_items')}</h2><div>${more.map(mini).join('')}</div></aside>` : ''}<aside class="sm"><dl><dt>${t('items')}</dt><dd>${money(s.sub)}</dd>${STATIC || !S.delivery ? '' : `<dt>${t('delivery')}</dt><dd>${s.ship ? money(s.ship) : t('free')}</dd>`}<dt class="t">${t('total')}</dt><dd class="t">${money(STATIC || !S.delivery ? s.sub : s.total)}</dd></dl>${s.save > 0 ? `<p class="sv">${t('saving', { m: money(s.save) })}</p>` : ''}${short > 0 && S.delivery ? `<p class="mu">${t('to_min', { m: money(short) })}</p>` : ''}${link('/checkout', 'btn y', t('checkout'))}</aside></div></div>`
  },
  checkout() {
    if (!lines().length) return V.cart()
    if (S.google && !ME && !STATIC) return gate('/checkout')
    const d = store('kirana-me') || {}, me = ME || {}, low = sums().sub < S.minOrder, mode = S.delivery && !(low && S.pickup) ? 'delivery' : 'pickup', opt = (n, v, x, s, on, dis) => `<label class="op${dis ? ' dis' : ''}"><input type="radio" name="${n}" value="${v}" ${on ? 'checked' : ''} ${dis ? 'disabled' : ''} required><span><b>${x}</b>${s ? `<small>${s}</small>` : ''}</span></label>`, v = k => esc(d[k] || me[k] || '')
    const slots = S.slots.split('\n').map(s => s.trim()).filter(Boolean)
    return `<div class="fit co"><header class="hh"><h1>${t('finish')}</h1>${closed()}</header><form id="co" class="two"><div class="cf3"><fieldset class="f-a"><legend>${t('how_take')}</legend>${S.delivery ? opt('mode', 'delivery', t('at_home'), low ? t('need_min', { m: money(S.minOrder) }) : fee(), mode === 'delivery', low) : ''}${S.pickup ? opt('mode', 'pickup', t('from_shop'), esc(S.address) || t('self_pick2'), mode === 'pickup') : ''}</fieldset>
    <fieldset class="f-b"><legend>${t('your_info')}</legend><label>${t('name')}<input name="name" required maxlength="80" autocomplete="name" value="${v('name')}"></label><label>${t('wa_mobile')} ${waMark}<input name="mobile" required inputmode="numeric" type="tel" autocomplete="tel-national" maxlength="14" value="${v('mobile')}"></label><div data-home><label>${t('address')}<textarea name="address" rows="2" maxlength="300" autocomplete="street-address">${v('address')}</textarea></label><label>${t('pin')}<input name="pin" inputmode="numeric" maxlength="6" autocomplete="postal-code" value="${v('pin')}"></label>${STATIC ? '' : `<button type="button" class="btn w" data-spot>${ic('home')}${t('mp_btn')}</button><div class="hmb" id="hm"></div><div class="tips" role="group" aria-label="${t('dl_tips')}"><span>${t('dl_tips')}</span>${Object.keys(TIPS).map(k => `<label><input type="checkbox" name="tip" value="${k}"><span>${t(k)}</span></label>`).join('')}</div>`}</div>${slots.length ? `<label>${t('when')}<select name="slot"><option value="">${t('asap')}</option>${slots.map(s => `<option>${esc(s)}</option>`).join('')}</select></label>` : ''}<label>${t('note')}<input name="note" maxlength="300" placeholder="${t('note_ph')}"></label></fieldset>
    ${STATIC ? '' : `<fieldset class="f-c"><legend>${t('how_pay')}</legend>${S.cod ? opt('pay', 'cod', t('pay_cod'), '', 1) : ''}${S.online ? opt('pay', 'online', t('pay_online'), t('pay_online2'), !S.cod) : ''}</fieldset>`}</div><aside class="sm" id="cs"></aside></form></div>`
  },
  account() {
    if (!ME) return S.google ? gate('/account') + (mine().length ? `<h2 class="sh">${t('my_orders')}</h2><div id="gu"><p class="wait">${t('loading')}</p></div>` : '') : `<header class="hh"><h1>${t('my_orders')}</h1></header><div id="gu">${mine().length ? `<p class="wait">${t('loading')}</p>` : ''}</div>`
    return `<header class="hh"><h1>${t('hello', { name: esc(ME.name) })}</h1></header><div id="ac"><p class="wait">${t('loading')}</p></div>`
  },
  text(k) {
    const row = (l, x) => x ? `<p>${t(l)}: ${x}</p>` : '', con = `${row('phone', S.whatsapp && `<a href="tel:+91${esc(S.whatsapp)}">${esc(S.whatsapp)}</a>`)}${row('email', S.email && `<a href="mailto:${esc(S.email)}">${esc(S.email)}</a>`)}${row('addr', esc(S.address))}`, p = (...a) => `<p>${t(...a)}</p>`
    const T = {
      about: () => `${S.cover ? `<img class="cv0" src="${u('/img/' + esc(S.cover))}" alt="">` : ''}<p>${esc(tag())}</p>${row('hours', esc(S.hours))}${con}${row('owner', esc(S.owner))}`,
      delivery: () => (S.delivery ? p('x_deliv', { a: money(S.minOrder), b: money(S.deliveryFee) }) + (S.freeAbove ? p('free_above', { m: money(S.freeAbove) }) : '') + (S.pins ? p('x_pins', { p: esc(S.pins) }) : '') : p('x_nodel')) + (S.pickup ? p('x_pick') : ''),
      returns: () => S.returns ? `<p>${esc(S.returns).replace(/\n/g, '<br>')}</p>` : p('x_ret1') + p('x_ret2') + con,
      privacy: () => p('x_priv1', { shop: esc(S.name) }) + p('x_priv2') + (S.google ? p('x_priv4') : '') + p('x_priv3') + con,
      terms: () => p('x_term1') + p('x_term2') + con
    }; return `<div class="nar tx"><h1 class="ph">${t(k)}</h1>${T[k]()}</div>`
  },
  order(o) {
    const F = [['new', 'st_new'], ['accepted', 'st_acc'], ...(o.mode === 'pickup' ? [['packed', 'st_ready'], ['done', 'st_took']] : [['packed', 'st_pack'], ['out', 'st_out'], ['done', 'st_done']])], at = F.findIndex(f => f[0] === o.status), dead = ['cancelled', 'rejected'].includes(o.status), billed = at > 0, on = o.pay === 'online', D = o.due
    const msg = `नमस्ते, ${o.status === 'new' ? 'मैंने आपकी वेबसाइट से ऑर्डर किया है। कृपया मंज़ूर करें।\n' : ''}ऑर्डर नंबर ${o.no}\n${o.items.map(i => `${i.name}: ${i.q} ${i.unit}`).join('\n')}\nकुल ${money(o.total)}\n${o.name}, ${o.mobile}${o.address ? `\n${o.address} ${o.pin}` : ''}\n${location.origin}/o/${o.id}`
    const ref = o.ref ? `<p>${t('ref_got', { n: esc(o.ref) })}</p>` : `<form id="rf"><label>${t('ref')}<input name="ref" required minlength="6" maxlength="40" autocomplete="off"></label><button class="btn w">${t('send')}</button></form>`, m = money(o.total)
    const box = dead ? `<section class="sb no">${ic('x', 30)}<div><h2>${t(o.status === 'rejected' ? 'rej1' : 'can1')}</h2>${o.why ? `<p>${t('rej2', { why: esc(o.why) })}</p>` : ''}</div></section>`
      : o.status === 'new' ? `<section class="sb wt"><span class="pu"></span><div><h2>${t('wait1')}</h2><p>${t('wait2')}${on ? ' ' + t('wait_pay') : ''}</p>${waShop(msg, t('send_too'))}</div></section>`
      : D?.kind === 'upi' ? `<section class="upi"><img src="${BASE}/api/orders/${esc(o.id)}/upi.svg?a=${o.total}" alt="UPI QR" width="200" height="200"><div><h2>${t('pay_upi', { m })}</h2><p>${t('pay_upi2')}</p><a class="btn rd ph0" href="${esc(D.url)}">${t('open_upi')}</a>${ref}</div></section>`
      : D ? `<section class="upi"><div><h2>${o.status === 'accepted' ? t('acc1') : t('pay_online')}</h2><p>${t('pay_safe')}</p><button class="btn y" data-pay>${t('pay_now', { m })}</button>${D.kind === 'link' ? ref : ''}</div></section>`
      : o.status === 'done' ? `<section class="sb ok">${ic('ok', 30)}<div><h2>${t('done1')}</h2>${o.paid ? `<p>${t('paid')}</p>` : ''}<p>${t('bad_change')}</p>${waShop(`नमस्ते, ऑर्डर नंबर ${o.no} में सामान गलत, कम या खराब मिला है:\n${o.items.map(i => `${i.name}: ${i.q} ${i.unit}`).join('\n')}\n${location.origin}/o/${o.id}`, t('ask_shop'))}</div></section>`
      : o.status === 'accepted' || o.paid ? `<section class="sb ok">${ic('ok', 30)}<div><h2>${t(o.paid ? 'paid_thanks' : 'acc1')}</h2>${o.status === 'done' ? '' : `<p>${t('acc2')}</p>`}</div></section>` : ''
    return `<div class="fit ord${billed ? ' bl' : ''}"><header class="hh"><h1>${t('order_no', { n: o.no })}</h1>${dead ? '' : `<ol class="tk">${F.map((f, i) => `<li class="${i <= at ? 'y' : ''}" ${i === at ? 'aria-current="step"' : ''}>${t(f[1])}</li>`).join('')}</ol>`}</header><div class="two"><div class="ob">${following(o) ? rider(o) : ''}${box}${o.photo ? `<figure class="dp"><img src="${BASE}/api/orders/${esc(o.id)}/photo?v=${o.photo}" alt="${t('done_ph')}"><figcaption>${t('done_ph')}</figcaption></figure>` : ''}${S.push && !dead && o.status !== 'done' && 'PushManager' in window && 'serviceWorker' in navigator ? `<p class="pb" id="pb">${store('kirana-push-' + o.id) ? `<span class="good">${ic('bell')} ${t('push_ok')}</span>` : `<button class="btn w" data-push>${ic('bell')}${t('push_on')}</button>`}</p>` : ''}</div><div class="ot">${billed ? bill(o) : `<ul class="ln">${o.items.map(i => { const p = M.get(i.id) || i; return `<li><span class="pic" style="--c:${CC[p.cat] || '#45525e'}">${art(p)}</span><div><b>${nm({ ...p, name: i.name })}</b><span class="mu">${qty(i.q, i.unit)}</span></div><strong>${money(i.amt)}</strong></li>` }).join('')}</ul>`}</div><aside class="sm"><dl><dt>${t('items')}</dt><dd>${money(o.sub)}</dd>${o.mode === 'pickup' ? '' : `<dt>${t('delivery')}</dt><dd>${o.ship ? money(o.ship) : t('free')}</dd>`}<dt class="t">${t('total')}</dt><dd class="t">${m}</dd></dl><p>${o.paid ? t('paid') : t(on ? 'pay_online' : 'pay_cod')}</p><p class="mu">${esc(o.name)}, ${esc(o.mobile)}${o.address ? `<br>${esc(o.address)} ${esc(o.pin)}` : ''}${o.slot ? `<br>${esc(o.slot)}` : ''}<br>${when(o.created)}</p>${o.status === 'new' ? '' : waShop(msg, t('whatsapp'))}<button class="btn w" data-again>${t('again')}</button>${o.status === 'new' ? `<button class="btn tb" data-cancel>${t('cancel')}</button>` : ''}<p class="mu">${t('keep_page')}</p></aside></div></div>`
  }
}
// डिलीवरी वाला: नाम, कॉल, कोड और चलता हुआ नक्शा
const rider = o => `<section class="rdr"><header><span class="rf">${ic('truck', 26)}</span><div><h2>${o.near ? t('rd_near') : o.status === 'out' ? t('rd_out') : t('rd_set', { name: esc(o.rider.name || S.name) })}</h2>${o.status === 'out' && o.rider.name ? `<p class="rn">${esc(o.rider.name)}</p>` : ''}<p id="lt"></p><p class="lv" id="ls"></p></div>${o.rider.phone ? `<a class="btn rd1" href="tel:+91${esc(o.rider.phone)}" aria-label="${t('rd_call')}" title="${t('rd_call')}">${ic('phone', 22)}</a>` : ''}</header>${o.otp ? `<p class="ot1"><span>${t('rd_otp')}</span><b>${esc(o.otp)}</b></p>` : ''}<div id="lm" hidden></div></section>`
const paint = o => { main.innerHTML = V.order(o); trace() }
const trace = () => follow(() => cur, S.tile, S.spot, () => poll(true))
// ऑर्डर करते समय घर की जगह (ज़रूरी नहीं)
let SPOT = null, PM = null
async function homeMap(ask) {
  const b = $('#hm'); if (!b) return; SPOT ??= (store('kirana-me') || {}).spot || null
  const show = async () => {
    b.innerHTML = `<div class="mp"></div><p class="mph"><span>${t('mp_hint')}</span><button type="button" class="tb btn" data-nospot>${t('mp_del')}</button></p>`
    try { PM?.remove(); PM = null; PM = await pickMap(b.firstChild, S.tile, SPOT, S.spot, x => { SPOT = x; draft() }) } catch { b.innerHTML = '' }
  }
  if (!ask) { if (SPOT) await show(); return }
  const k = $('[data-spot]'); k.disabled = true
  try { SPOT = await here(); draft() } catch { toast(t('mp_no')) } finally { k.disabled = false }
  await show()
}
// दुकान के स्वीकार करते ही ग्राहक का बिल
function bill(o) {
  const G = {}; for (const i of o.items) if (i.gst) G[i.gst] = (G[i.gst] || 0) + i.amt * i.gst / (100 + i.gst)
  return `<section class="bill"><header><div><h2>${esc(S.name)}</h2>${[S.address && esc(S.address), S.gstin && `GSTIN ${esc(S.gstin)}`, S.fssai && `FSSAI ${esc(S.fssai)}`, S.whatsapp && esc(S.whatsapp)].filter(Boolean).map(x => `<p>${x}</p>`).join('')}</div><div><b class="bt">${t('bill')}</b><p>${t('order_no', { n: o.no })}</p><p>${when(o.created)}</p></div></header><p class="bc"><b>${esc(o.name)}</b>, ${esc(o.mobile)}${o.address ? `<br>${esc(o.address)} ${esc(o.pin)}` : ''}</p><ul>${o.items.map(i => `<li><span><b>${nm({ ...(M.get(i.id) || i), name: i.name })}</b><small>${qty(i.q, i.unit)} × ${money(i.price)}</small></span><strong>${money(i.amt)}</strong></li>`).join('')}</ul><dl><dt>${t('items')}</dt><dd>${money(o.sub)}</dd>${o.mode === 'pickup' ? '' : `<dt>${t('delivery')}</dt><dd>${o.ship ? money(o.ship) : t('free')}</dd>`}<dt class="t">${t('total')}</dt><dd class="t">${money(o.total)}</dd></dl>${Object.keys(G).length ? `<p class="mu">${t('tax_in')}: ${Object.entries(G).map(([r, a]) => `GST ${r}% ${money(Math.round(a * 100) / 100)}`).join(', ')}</p>` : ''}<footer>${o.paid ? `<b class="pd1">${t('paid')}</b>` : `<span>${t(o.pay === 'online' ? 'pay_online' : 'pay_cod')}</span>`}<button class="btn w" data-print>PDF / Print</button></footer></section>`
}
function coSum() {
  const f = $('#co'); if (!f) return
  const mode = f.querySelector('[name=mode]:checked')?.value || 'delivery', s = sums(mode), home = f.querySelector('[data-home]')
  home.hidden = mode !== 'delivery'; f.address.required = f.pin.required = mode === 'delivery'
  $('#cs').innerHTML = `<ul class="mn">${lines().map(l => `<li>${nm(l.p)} <span>${qty(l.q, l.p.unit)}</span></li>`).join('')}</ul><dl><dt>${t('items')}</dt><dd>${money(s.sub)}</dd>${mode === 'pickup' ? '' : `<dt>${t('delivery')}</dt><dd>${s.ship ? money(s.ship) : t('free')}</dd>`}<dt class="t">${t('total')}</dt><dd class="t">${money(s.total)}</dd></dl><button class="btn y" ${S.open || STATIC ? '' : 'disabled'}>${STATIC ? ic('wa') + t('send_wa') : t('send_order')}</button><p class="er" role="alert"></p>`
}
async function account() {
  try {
    const d = await call('/me'); ME = d.me; const box = $('#ac'); if (!box) return
    box.innerHTML = `<div class="two"><div><h2 class="sh">${t('my_orders')}</h2>${d.orders.length ? olist(d.orders) : `<p class="mu">${t('no_orders')}</p>`}</div><aside class="sm"><h2 class="sh">${t('my_info')}</h2><form id="mi" class="fm"><label>${t('name')}<input name="name" required value="${esc(ME.name)}"></label><p class="mu">${esc(ME.email)}</p><label>${t('wa_mobile')} ${waMark}<input name="mobile" type="tel" inputmode="numeric" maxlength="14" value="${esc(ME.mobile)}"></label><label>${t('address')}<textarea name="address" rows="3">${esc(ME.address)}</textarea></label><label>${t('pin')}<input name="pin" maxlength="6" inputmode="numeric" value="${esc(ME.pin)}"></label><button class="btn w">${t('save')}</button></form><button class="btn tb" data-out>${ic('out')}${t('logout')}</button></aside></div>`
  } catch (e) { if (e.code === 401) { ME = null; frame(); go() } else toast(e.message) }
}

// ---------- रास्ता ----------
let cur = null, FI = null, where = ''
async function go(top = true) {
  let p = location.pathname.slice(BASE.length) || '/', m; try { p = decodeURIComponent(p) } catch {} const qs = new URLSearchParams(location.search).get('q') || '', keep = top ? 0 : scrollY
  FI?.end(); FI = null; cur = null; let title = S.name, html, c0 = ''
  if (p === '/') html = V.home()
  else if (m = p.match(/^\/c\/(.+)$/)) { c0 = m[1]; if (CATS.includes(c0)) { html = V.list(inCat(c0)[1], esc(cn(c0)), c0); title = cn(c0) } }
  else if (p === '/search') { html = V.list(find(P, qs), qs ? `"${esc(qs)}"` : t('items')); title = qs || t('search') }
  else if ((m = p.match(/^\/p\/(.+)$/)) && M.get(m[1])) { const x = M.get(m[1]); html = V.product(x); title = pn(x); c0 = x.cat }
  else if (p === '/cart') { html = V.cart(); title = t('bag') }
  else if (p === '/checkout') { html = V.checkout(); title = t('finish') }
  else if (p === '/account' && !STATIC) { html = V.account(); title = acn() }
  else if (/^\/(about|delivery|returns|privacy|terms)$/.test(p)) { html = V.text(p.slice(1)); title = t(p.slice(1)) }
  else if ((m = p.match(/^\/o\/([\w-]+)$/)) && !STATIC) { const at = location.pathname; try { const o = (await call('/orders/' + m[1])).order; if (location.pathname !== at) return; cur = o; html = V.order(cur); title = t('order_no', { n: cur.no }) } catch (e) { html = `<div class="em"><h1>${esc(e.message)}</h1>${link('/', 'btn k', t('to_shop'))}</div>` } }
  main.innerHTML = html || `<div class="em"><h1>${t('no_page')}</h1>${link('/', 'btn k', t('to_shop'))}</div>`
  document.body.classList.toggle('home', p === '/'); document.body.dataset.p = p.split('/')[1] || 'home'; if (p === '/') { FI = film($('.film')); showTab() }
  document.title = title === S.name ? `${S.name} | ${t('home_title')}` : `${title} | ${S.name}`
  const si = $('.sr input'); if (si && document.activeElement !== si) si.value = p === '/search' ? qs : ''
  if ($('#sort')) $('#sort').value = sort
  if (p === '/account' && ME) account(); else if (p === '/account' && $('#gu')) guest().then(L => { const g = $('#gu'); if (g) g.innerHTML = L.length ? olist(L) : `<div class="em"><p>${t('no_orders')}</p>${link('/', 'btn k', t('see_items'))}</div>` })
  if (p === '/') running()
  if (p === '/checkout') homeMap(); if (/^\/o\//.test(p) && cur) trace()
  coSum(); bar(); turnPages(); document.querySelectorAll('input[type=tel]').forEach(waCheck); over()
  if (p === '/search' && !qs && top) si?.focus({ preventScroll: true })
  scrollTo(0, keep); where = location.pathname + location.search; fresh()
}
const pick = (k, v) => { const q = new URLSearchParams(location.search); v ? q.set(k, v) : q.delete(k); if (k === 'k') q.delete('b'); const s = q.toString(); history.replaceState(null, '', location.pathname + (s ? '?' + s : '')); go(false) }
const nav = p => { history.pushState(null, '', u(p)); go() }
addEventListener('popstate', () => { if (location.pathname + location.search !== where) go() })
document.addEventListener('click', async e => {
  const a = e.target.closest('a[href]')
  if (a && a.origin === location.origin && !a.target && !e.metaKey && !e.ctrlKey && !e.shiftKey && (a.pathname + '/').startsWith(BASE + '/') && !a.hash) { e.preventDefault(); const open = () => { if (a.href !== location.href) history.pushState(null, '', a.href); const d = go(); if (!/\/search$/.test(a.pathname)) main.focus({ preventScroll: true }); return d }; swap(a, open); return }
  const to = e.target.closest('[data-to]'); if (to) return $(to.dataset.to).scrollIntoView({ behavior: 'smooth' })
  const tb = e.target.closest('[data-tab]'); if (tb) { showTab(tb.dataset.tab); tb.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); return }
  const kd = e.target.closest('[data-kind]'); if (kd) return pick('k', kd.dataset.kind)
  const wk = e.target.closest('[data-walk]'); if (wk) return FI?.go(+wk.dataset.walk)
  const ad = e.target.closest('[data-add]')
  if (ad) {
    const p = M.get(ad.dataset.add), q = cart[p.id] || 0; if (p.left <= 0 || !p.price) return toast(`${pn(p)}: ${t('no_stock')}`)
    fly(ad); setQ(p.id, q ? q + step(p, q, 1) : p.loose ? Math.min(1, p.left) : 1); if (location.pathname === u('/cart')) { const y = scrollY; main.innerHTML = V.cart(); scrollTo(0, y) } else if (cart[p.id] !== q) toast(`✓ ${pn(p)}, ${qty(cart[p.id], p.unit)}`)
    return
  }
  if (e.target.closest('[data-upd]')) { e.target.closest('[data-upd]').classList.add('go'); try { sessionStorage.setItem('kirana-upd', 1) } catch {} await Promise.all([location.href, ASSET + '/shop.js', ASSET + '/store.css', ASSET + '/pages.js', ASSET + '/motion.js', ASSET + '/map.js', ASSET + '/film.js', ASSET + '/art.js', ASSET + '/tint.js', ASSET + '/i18n.js'].map(x => fetch(x, { cache: 'reload' }).catch(() => {}))); return location.reload() }
  const d = e.target.closest('button[data-d]')
  if (d) { const s = d.closest('[data-q]'), id = s.dataset.q, q = cart[id] || 0, p = M.get(id), dir = +d.dataset.d, host = s.parentElement; if (dir > 0) fly(s); setQ(id, q ? q + step(p, q, dir) : p.loose ? Math.min(1, p.left) : 1); if (location.pathname === u('/cart')) { const y = scrollY, ly = $('.ln')?.scrollTop || 0; main.innerHTML = V.cart(); scrollTo(0, y); const l = $('.ln'); if (l) l.scrollTop = ly; main.querySelector(`[data-q="${CSS.escape(id)}"] [data-d="${dir}"]`)?.focus() } else host.querySelector(`[data-q] [data-d="${dir}"], [data-q] button`)?.focus({ preventScroll: true }); return }
  const w = e.target.closest('[data-set]'); if (w) return setQ(w.dataset.id, +w.dataset.set)
  const py = e.target.closest('[data-pay]')
  if (py) { py.disabled = true; try { const { url } = await call(`/orders/${cur.id}/pay`, {}); location.href = url } catch (x) { toast(x.message) } finally { py.disabled = false } return }
  if (e.target.closest('[data-again]')) { let n = 0; for (const i of cur.items) { const p = M.get(i.id); if (p?.left > 0 && p.price) { cart[i.id] = Math.min(i.q, p.left); n++ } } store(K('kirana-cart'), cart); toast(t(n < cur.items.length ? 't_some' : 't_all')); count(); return nav('/cart') }
  if (e.target.closest('[data-print]')) return print()
  if (e.target.closest('[data-spot]')) return homeMap(true)
  if (e.target.closest('[data-nospot]')) { SPOT = null; PM?.remove(); PM = null; $('#hm').innerHTML = ''; const d = store('kirana-me') || {}; delete d.spot; store('kirana-me', d); return }
  const pb = e.target.closest('[data-push]')
  if (pb) {
    pb.disabled = true
    try {
      if (await Notification.requestPermission() !== 'granted') return toast(t('push_no'))
      const g = await navigator.serviceWorker.register(ASSET + '/push.js', { scope: '/' }); await navigator.serviceWorker.ready
      const k = Uint8Array.from(atob(S.push.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), old = await g.pushManager.getSubscription(), sub = old || await g.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k })
      await call(`/orders/${cur.id}/push`, { sub: sub.toJSON() }); store('kirana-push-' + cur.id, 1); $('#pb').innerHTML = `<span class="good">${ic('bell')} ${t('push_ok')}</span>`
    } catch (x) { console.warn(x); toast(t('push_no')) } finally { pb.disabled = false }
    return
  }
  const c = e.target.closest('[data-cancel]')
  if (c) { if (!c.dataset.sure) { c.dataset.sure = 1; c.textContent = t('sure'); return } c.disabled = true; try { await call(`/orders/${cur.id}/cancel`, {}); toast(t('t_cancel')); await load() } catch (x) { toast(x.message) } return go(false) }
  if (e.target.closest('[data-out]')) { await call('/logout', {}).catch(() => {}); ME = null; frame(); nav('/') }
})
const TIPS = { dl_1: 'घंटी न बजाएँ', dl_2: 'गेट पर दे दें', dl_3: 'पहुँचकर कॉल करें' } // दुकान को हिंदी में जाता है
const draft = () => { const f = $('#co'); if (f) { const b = Object.fromEntries(new FormData(f)); store('kirana-me', { name: b.name, mobile: b.mobile, address: b.address, pin: b.pin, spot: SPOT || undefined }) } }
document.addEventListener('change', async e => {
  const x = e.target
  if (x.id === 'brand') pick('b', x.value)
  if (x.id === 'sort') { sort = x.value; reset(); go(false) }
  if (x.name === 'mode') coSum()
  if ('lang' in x.dataset) { draft(); try { await setLang(x.value, true) } catch { x.value = lang; return toast(t('e_net')) } frame(); go(false) }
})
// लिखते-लिखते सामान दिखता जाए
let ty = 0
document.addEventListener('input', e => {
  if (e.target.type === 'tel') waCheck(e.target)
  if (e.target.name === 'q') { const v = e.target.value.trim(), here = location.pathname === u('/search'); clearTimeout(ty); if (!v && !here || v.length === 1) return; ty = setTimeout(() => { history[here ? 'replaceState' : 'pushState'](null, '', u('/search' + (v ? '?q=' + encodeURIComponent(v) : ''))); go() }, 220) }
})
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, b = Object.fromEntries(new FormData(f)), btn = f.querySelector('button:not([type=button])')
  if (f.className === 'sr') { clearTimeout(ty); const v = '/search?q=' + encodeURIComponent(b.q.trim()); if (b.q.trim() && location.pathname + location.search !== u(v)) nav(v); return f.q.blur() }
  if (btn.disabled) return; btn.disabled = true
  try {
    if (f.id === 'co') {
      const s = sums(b.mode); draft()
      if (STATIC) { if (!S.whatsapp) throw new Error(t('closed')); location.href = wa(S.whatsapp, `नया ऑर्डर\n${lines().map(l => `${l.p.name}: ${l.q} ${l.p.unit} = ${money(l.p.price * l.q)}`).join('\n')}\nकुल ${money(s.total)}\n\n${b.name}, ${b.mobile}\n${b.mode === 'delivery' ? `${b.address} ${b.pin}` : 'दुकान से लूँगा'}\n${b.slot || ''}\n${b.note || ''}`); return }
      const { order } = await call('/orders', { ...b, tip: undefined, note: [...new FormData(f).getAll('tip').map(k => TIPS[k]), b.note.trim()].filter(Boolean).join(', '), spot: b.mode === 'delivery' ? SPOT : null, lang, items: lines().map(l => ({ id: l.p.id, q: l.q })), total: s.total })
      cart = {}; store(K('kirana-cart'), cart); keep(order); store(K('kirana-orders'), [order.id, ...(store(K('kirana-orders')) || [])].slice(0, 20)); load().then(count).catch(() => {}); nav('/o/' + order.id); toast(t('t_got')); return
    }
    if (f.id === 'mi') { ME = (await call('/me', b)).me; frame(); toast(t('saved')); account(); return }
    if (f.id === 'rf') { cur = (await call(`/orders/${cur.id}/ref`, b)).order; paint(cur); toast(t('t_ref')); return }
  } catch (x) {
    const er = f.querySelector('.er'); if (er) er.textContent = x.message; else toast(x.message)
    if (x.code === 409 && f.id === 'co') { await load().catch(() => {}); count(); coSum(); const n = $('.er'); if (n) n.textContent = x.message }
  } finally { btn.disabled = false }
})
// ऑर्डर का पेज खुला हो तो दुकान का जवाब अपने आप दिखे: जवाब के इंतज़ार में हर 6 सेकंड, बाद में हर 20 सेकंड
const beep = () => { try { const a = new AudioContext(), g = a.createGain(); g.gain.value = .12; g.connect(a.destination);[660, 880].forEach((f, i) => { const o = a.createOscillator(); o.frequency.value = f; o.connect(g); o.start(a.currentTime + i * .16); o.stop(a.currentTime + i * .16 + .14) }) } catch {} }
let busy = false, last = 0
async function poll(now) {
  const o = cur; if (!o || busy || ['cancelled', 'rejected'].includes(o.status) || (o.status === 'done' && (o.paid || o.pay === 'cod')) || (!now && Date.now() - last < (o.status === 'new' || o.due ? 5500 : 19500))) return
  busy = true; last = Date.now()
  try { const n = (await call('/orders/' + o.id)).order; if (cur === o && (n.status !== o.status || n.paid !== o.paid || n.total !== o.total || n.ref !== o.ref || n.photo !== o.photo || n.near !== o.near || n.otp !== o.otp || n.rider?.name !== o.rider?.name || n.rider?.phone !== o.rider?.phone)) { cur = n; if (main.contains(document.activeElement) && document.activeElement.tagName === 'INPUT' && n.status === o.status) return; paint(n); if (n.status !== o.status) { toast(t('s_' + n.status)); beep(); document.title = `${t('s_' + n.status)} | ${S.name}` } } } catch {} finally { busy = false }
}
setInterval(poll, 2000); document.addEventListener('visibilitychange', () => document.hidden || poll(true)); addEventListener('pageshow', e => e.persisted && poll(true))

// सॉफ्टवेयर में भाव, स्टॉक, फ़ोटो या दुकान की जानकारी बदले तो खुली वेबसाइट भी अपने आप बदल जाए।
// पेज सामने हो और ग्राहक कुछ कर रहा हो तभी पूछते हैं, ताकि पड़ा हुआ टैब सर्वर को जगाए न रखे।
let ver = '', build = '', asking = false, asked = Date.now(), used = Date.now()
for (const e of ['pointermove', 'pointerdown', 'keydown', 'scroll']) addEventListener(e, () => { used = Date.now() }, { passive: true })
async function fresh(now) {
  if (STATIC || !S || asking || document.hidden || (!now && Date.now() - asked < 12e3) || /[?&]design=/.test(location.search)) return
  asking = true; asked = Date.now()
  try {
    const { v, b } = await call('/ver'); if (b && build && b !== build) $('.up')?.classList.add('new'); build ||= b; if (v === ver) return; const old = ver; ver = v; if (!old) return
    const s0 = JSON.stringify(S), p0 = JSON.stringify(P), look = S.design + S.color; await load(); const shopNew = JSON.stringify(S) !== s0; if (!shopNew && JSON.stringify(P) === p0) return
    const p = location.pathname.slice(BASE.length) || '/', typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)
    if (S.design + S.color !== look && !typing && p !== '/checkout') return location.reload()
    if (shopNew && !typing) frame(); bar(); count()
    if (p === '/checkout') coSum(); else if (/^\/(o\/|account)/.test(p) || typing) return; else if (p === '/' && !shopNew && $('#bp') && P.length) { reset('tab'); showTab() } else go(false)
  } catch {} finally { asking = false }
}
setInterval(() => Date.now() - used < 180e3 && Date.now() - asked > 29e3 && fresh(), 5000)
document.addEventListener('visibilitychange', () => { used = Date.now(); fresh(Date.now() - asked > 3000) }); addEventListener('focus', () => fresh(Date.now() - asked > 3000)); addEventListener('pageshow', e => e.persisted && fresh(true))

motion()
new ResizeObserver(([x]) => document.documentElement.style.setProperty('--hd', x.borderBoxSize[0].blockSize + 'px')).observe($('#hd'))
let scrolled = null
const over = () => { const v = scrollY > innerHeight * .5; if (v !== scrolled) document.body.classList.toggle('scrolled', scrolled = v) }; addEventListener('scroll', over, { passive: true })
const start = () => { if (document.documentElement.classList.contains('opn') && P.length) {
  const W = CATS.filter(c => P.some(p => p.cat === c)), B = W.map(c => five(inCat(c)[1]).map(p => src(p, 1))), first = B.map(x => x[0]).filter(Boolean), last = B.map(x => x[1] || x[0]).filter(Boolean), rd = 'var(--rd)'
  opening($('#op'), [{ k: rd, p: first, h: `<small>${esc(S.name)}</small><b>${t('hero1')}<br>${t('hero2')}</b>` }, ...W.map((c, i) => { const p = five(inCat(c)[1])[0]; return { k: p ? hue(p) : CC[c], p: B[i], h: `<b>${esc(cn(c))}</b><p>${t('d' + CATS.indexOf(c))}</p>` } }), { k: rd, p: last, h: `<b>${esc(S.name)}</b><p>${S.delivery ? fee() : t('self_pick')}</p>` }], t('see_items'))
} else { document.documentElement.classList.remove('opn'); $('#op')?.remove() } }
const first = chosen()
try {
  const l = setLang(first || 'hi'); l.catch(() => {}); await load(); await l
  if (!first && S.lang !== 'hi' && LANGS[S.lang]) await setLang(S.lang)
  const had = store(K('kirana-orders')) || []; if (ME && had.length && store(K('kirana-claim')) !== had[0]) { await call('/claim', { orders: had }).catch(() => {}); store(K('kirana-claim'), had[0]) }
  frame(); await go(); start(); fresh(true)
  try { if (sessionStorage.getItem('kirana-upd')) { sessionStorage.removeItem('kirana-upd'); toast(`✓ ${t('upd')} ${new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`) } } catch {}
} catch (e) { $('#op')?.remove(); main.innerHTML = `<div class="em"><h1>${has('not_open') ? t('not_open') : 'दुकान अभी नहीं खुली'}</h1><p>${esc(e.message)}</p><button class="btn k" id="rt">${has('retry') ? t('retry') : 'फिर कोशिश करें'}</button></div>`; $('#rt').addEventListener('click', () => location.reload()) }
