import { film, opening, FILM_H } from './film.js'
import { esc, money, qty, art, shot, ic, CC, BASE, ASSET, wa, when, call, toast, waMark, waCheck } from './art.js'
import { DESIGNS } from './designs.js'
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
  S = d.shop; CATS = d.cats; P = d.products; ME = d.me; M = new Map(P.map(p => [p.id, p]))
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
  store(K('kirana-cart'), cart); document.querySelectorAll(`[data-q="${CSS.escape(id)}"]`).forEach(e => { e.outerHTML = stepper(p, 'big' in e.dataset) }); bar(); count()
}
const stepper = (p, big) => {
  const q = cart[p.id], a = `data-q="${esc(p.id)}" ${big ? 'data-big' : ''}`, name = nm(p)
  if (p.left <= 0 || !p.price) return `<span class="st off" ${a}>${t('no_stock')}</span>`
  return q ? `<span class="st on" ${a}><button data-d="-1" aria-label="${t('less_a', { name })}">${ic('minus', 18)}</button><b>${qty(q, p.unit)}</b><button data-d="1" aria-label="${t('more_a', { name })}">${ic('plus', 18)}</button></span>` : `<span class="st" ${a}><button data-d="1" aria-label="${t('add_a', { name })}">${ic('plus', 18)}${t(big ? 'add_big' : 'add')}</button></span>`
}
const off = p => p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0
const url = p => u('/p/' + encodeURIComponent(p.id)), cat = c => '/c/' + encodeURIComponent(c)
const card = p => `<article class="cd${p.left <= 0 ? ' no' : ''}" style="--c:${CC[p.cat]}"><a href="${url(p)}"><div class="pic">${art(p)}${off(p) >= 5 ? `<em class="of">${t('off', { n: off(p) })}</em>` : ''}</div><h3>${nm(p)}</h3></a><div class="cf"><p class="pr"><b>${money(p.price)}</b>${p.loose ? `<span>/${esc(un(p.unit))}</span>` : ''}${off(p) ? `<s>${money(p.mrp)}</s>` : ''}</p>${stepper(p)}</div></article>`
const mini = p => `<div class="mi"><a href="${url(p)}" aria-label="${nm(p)}">${art(p)}</a><div><b>${nm(p)}</b><span>${money(p.price)}${p.loose ? '/' + esc(un(p.unit)) : ''}</span></div>${stepper(p)}</div>`
const grid = L => `<div class="gr">${L.map(card).join('')}</div>`
const fee = () => S.freeAbove ? t('free_above', { m: money(S.freeAbove) }) : S.deliveryFee ? t('fee_is', { m: money(S.deliveryFee) }) : t('is_free')

// ---------- ऊपर और नीचे ----------
const langs = id => `<label class="lng" title="${t('language')}">${ic('globe', 21)}<span class="vh">${t('language')}</span><select id="${id}" data-lang>${Object.entries(LANGS).map(([k, n]) => `<option value="${k}" lang="${k}" ${k === lang ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`
function frame() {
  const nt = S.notice || (S.open || STATIC ? '' : t('preparing'))
  $('#hd').innerHTML = `${nt ? `<p class="nt">${esc(nt)}</p>` : ''}<div class="top">${link('/', 'lg', `${S.logo ? `<img class="lo0" src="${u('/img/' + esc(S.logo))}" alt="" width="44" height="44">` : `<img src="${ASSET}/icon.png" alt="" width="38" height="38">`}<span>${esc(S.name)}</span>`)}<form class="sr" role="search"><input name="q" type="search" placeholder="${t('search_ph')}" aria-label="${t('search')}" autocomplete="off"><button aria-label="${t('search')}">${ic('search')}</button></form>${langs('l1')}${STATIC ? '' : link('/account', 'hb', `${ic('user', 22)}<span>${ME ? esc(ME.name.split(' ')[0]) : t('login')}</span>`, `aria-label="${t('login')}"`)}${link('/cart', 'hb ct', `${ic('cart', 22)}<span>${t('bag')}</span><b id="cn"></b>`, `aria-label="${t('bag')}"`)}</div><nav class="cn" aria-label="${t('items')}">${CATS.map(c => link(cat(c), '', esc(cn(c)), `style="--c:${CC[c]}" data-cat="${esc(c)}"`)).join('')}</nav>`
  const info = [[S.address, 'store'], [S.hours, 'clock']].filter(x => x[0]).map(x => `<p>${ic(x[1], 20)}<span>${esc(x[0]).replace(/\n/g, '<br>')}</span></p>`).join('')
  $('#ft').innerHTML = `<div class="fi"><div class="f1"><p class="fb">${esc(S.name)}<i class="dot"></i></p><p class="ft">${esc(tag())}</p>${info}${S.whatsapp ? `<div class="bs"><a class="btn g" href="${wa(S.whatsapp, `नमस्ते ${S.name}`)}" target="_blank" rel="noopener">${ic('wa')}${t('whatsapp')}</a><a class="btn gl" href="tel:+91${esc(S.whatsapp)}">${ic('phone')}${t('call')}</a></div>` : ''}</div><nav aria-label="${t('items')}"><h2>${t('items')}</h2>${CATS.map(c => link(cat(c), '', esc(cn(c)))).join('')}</nav><nav aria-label="${t('shop_info')}"><h2>${t('shop_info')}</h2>${['about', 'delivery', 'returns', 'privacy', 'terms'].map(k => link('/' + k, '', t(k))).join('')}</nav></div><div class="f2"><p>© ${new Date().getFullYear()} ${esc(S.name)}${S.gstin ? `<span>GSTIN ${esc(S.gstin)}</span>` : ''}${S.fssai ? `<span>FSSAI ${esc(S.fssai)}</span>` : ''}</p>${langs('l2')}</div>`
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
  const s = sums(), show = s.n && !/\/(cart|checkout|o)(\/|$)/.test(location.pathname)
  $('#bar').innerHTML = show ? link('/cart', '', `<span>${t('bar', { n: s.n, m: `<b>${money(s.sub)}</b>` })}${!STATIC && S.delivery && S.freeAbove > s.sub ? `<small>${t('bar_free', { m: money(S.freeAbove - s.sub) })}</small>` : ''}</span><span class="go">${t('see_bag')}</span>`) : ''
  document.body.classList.toggle('hasbar', !!show)
}
const closed = () => S.open || STATIC ? '' : `<p class="warn">${t('closed')}</p>`
const G0 = '<svg width="24" height="24" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z"/><path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z"/><path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z"/><path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z"/></svg>'
// ग्राहक का लॉगिन: सिर्फ़ Gmail
const gate = next => `<div class="gl1"><h1>${t('login')}</h1>${new URLSearchParams(location.search).has('e') ? `<p class="er" role="alert">${t('e_google')}</p>` : ''}${S.google ? `<p>${t('g_why')}</p><a class="gb" target="_self" href="${u('/auth/google?next=' + next)}">${G0}${t('g_in')}</a>` : `<p>${t('g_soon')}</p>${link('/', 'btn k', t('see_items'))}`}</div>`
const waShop = (msg, text, c = 'g') => S.whatsapp ? `<a class="btn ${c}" target="_blank" rel="noopener" href="${wa(S.whatsapp, msg)}">${ic('wa')}${text}</a>` : ''

// ---------- पेज ----------
const V = {
  home() {
    const inCat = c => { const L = P.filter(p => p.cat === c), ok = L.filter(p => p.left > 0); return [L, [...ok.filter(p => p.featured), ...ok.filter(p => p.img || shot(p)), ...ok, ...L].filter((p, i, a) => a.indexOf(p) === i)] }
    const walk = ['अनाज', 'चाय-चीनी', 'तेल-मसाला', 'नाश्ता', 'साबुन', 'और सामान'] // फ़िल्म में शेल्फ़ इसी क्रम में हैं
    const stops = walk.map(c => { const [L, f] = inCat(c); return `<div class="cap" inert><div class="ct1"><h2>${esc(cn(c))}</h2><p>${t('d' + CATS.indexOf(c))}</p>${L.length ? link(cat(c), 'btn gl', t('see_shelf', { n: L.length })) : ''}</div><div class="ms">${f.slice(0, 3).map(mini).join('')}</div></div>` }).join('')
    const facts = [S.delivery && [ic('truck', 26), fee(), S.minOrder ? t('min_is', { m: money(S.minOrder) }) : ''], S.pickup && [ic('store', 26), t('self_pick'), t('self_pick2')], S.cod && [ic('ok', 26), t('pay_cod'), S.online ? t('pay_online') : ''], [ic('bell', 26), t('track'), t('track2')]].filter(Boolean)
    const deal = P.filter(p => p.left > 0 && off(p) >= 10).sort((a, b) => off(b) - off(a)).slice(0, 12), ok = P.filter(p => p.left > 0), day = [...ok.filter(p => p.featured), ...ok.filter(p => p.img || shot(p)), ...ok].filter((p, i, a) => a.indexOf(p) === i).slice(0, Math.max(15, Math.min(20, ok.filter(p => p.featured).length)))
    const wall = CATS.map(c => { const [L, f] = inCat(c); return L.length ? link(cat(c), 'tl', `<h3>${esc(cn(c))}</h3><span>${t('n_items', { n: L.length })}</span><i>${f.slice(0, 3).map(p => art(p)).join('')}</i>`, `style="--c:${CC[c]}"`) : '' }).join('')
    const part = { day: `<section class="bd" id="shelf">${P.length ? `<header class="sx"><h2>${t('daily')}</h2><p>${t('daily2')}</p></header>${grid(day)}` : `<div class="em"><h2 class="sh">${t('soon')}</h2><p>${t('soon2')}</p>${waShop(`नमस्ते ${S.name}`, t('ask_shop'))}</div>`}</section>`, wall: wall ? `<section class="bd"><header class="sx"><h2>${t('which_shelf')}</h2></header><div class="wall">${wall}</div></section>` : '', deal: deal.length ? `<section class="deal"><header class="sx"><h2>${t('deals')}</h2><p>${t('deals2')}</p></header><div class="rail">${deal.map(card).join('')}</div></section>` : '' }
    return `<section class="film" style="height:${FILM_H * 100}svh" aria-label="${t('shop')}"><div class="scr"><canvas aria-hidden="true"></canvas><img class="still" alt=""><canvas class="sg" aria-hidden="true"></canvas><div class="shade"></div>
      <div class="cap c0 on"><div class="ct1"><h1>${t('hero1')}<br>${t('hero2')}<i class="dot"></i></h1><p>${esc(tag())}</p><div class="bs"><button class="btn rd" data-to="#shelf">${t('see_items')}</button><button class="btn gl" data-walk="1">${t('walk_in')}</button></div></div></div>
      ${stops}
      <div class="cap c7" inert><div class="ct1"><h2>${t('end1')}<br>${t('end2')}<i class="dot"></i></h2><p>${S.delivery ? fee() : t('self_pick')}</p><div class="bs">${link('/cart', 'btn rd', t('see_bag'))}<button class="btn gl" data-to="#shelf">${t('more_items')}</button></div></div></div>
      <nav class="walk" aria-label="${t('shop_parts')}">${[t('outside'), ...walk.map(cn), t('bag')].map(x => `<button type="button"><span>${esc(x)}</span></button>`).join('')}</nav></div></section>
    ${DESIGNS[LOOK].o.map(k => part[k]).join('')}
    <section class="bd last"><header class="sx"><h2>${t('easy')}</h2></header><ol class="how">${[['h1', { q: qty(.25, 'किलो') }], ['h2'], ['h3']].map(([k, v], i) => `<li><b>${i + 1}</b><h3>${t(k)}</h3><p>${t(k + 'b', v)}</p></li>`).join('')}</ol><ul class="fx">${facts.map(f => `<li>${f[0]}<div><b>${f[1]}</b>${f[2] ? `<span>${f[2]}</span>` : ''}</div></li>`).join('')}</ul></section>`
  },
  list(L, title, c) {
    if (sort === 'low') L = [...L].sort((a, b) => a.price - b.price); if (sort === 'high') L = [...L].sort((a, b) => b.price - a.price); if (sort === 'off') L = [...L].sort((a, b) => off(b) - off(a))
    L = [...L.filter(p => p.left > 0), ...L.filter(p => p.left <= 0)]
    return `<div class="lh${c ? '' : ' pl'}" ${c ? `style="--c:${CC[c]}"` : ''}><h1>${title}</h1><span>${t('n_items', { n: L.length })}</span>${c ? `<i aria-hidden="true">${L.filter(p => shot(p)).slice(0, 3).map(p => art(p)).join('')}</i>` : ''}<label>${t('sort')} <select id="sort">${['std', 'low', 'high', 'off'].map(k => `<option value="${k}">${t('sort_' + k)}</option>`).join('')}</select></label></div>${L.length ? grid(L) : `<div class="em"><p>${t(c ? 'soon2' : 'none')}</p>${waShop('नमस्ते, मुझे यह सामान चाहिए: ' + (new URLSearchParams(location.search).get('q') || c || ''), t('ask_shop'))}</div>`}`
  },
  product(p) {
    const near = P.filter(x => x.cat === p.cat && x.id !== p.id && x.left > 0).sort((a, b) => (b.icon === p.icon) - (a.icon === p.icon)).slice(0, 6), sub = p.en && p.en !== pn(p) ? p.en : ''
    return `<nav class="bc" aria-label="${t('shop')}">${link('/', '', t('shop'))} / ${link(cat(p.cat), '', esc(cn(p.cat)))}</nav><section class="pd" style="--c:${CC[p.cat]}"><div class="stage"><div class="tilt">${art(p, 1)}</div>${off(p) >= 5 ? `<em class="of">${t('off', { n: off(p) })}</em>` : ''}</div><div class="inf"><h1>${nm(p)}</h1>${sub ? `<p class="mu" lang="en">${esc(sub)}</p>` : ''}<p class="bp"><b>${money(p.price)}</b><span>/${esc(un(p.unit))}</span></p>${off(p) ? `<p class="mu">MRP <s>${money(p.mrp)}</s>, ${t('save_mrp', { m: money(p.mrp - p.price) })}</p>` : ''}<p class="mu">${t('tax_in')}</p>${p.loose && p.left > 0 ? `<div class="qs" role="group" aria-label="${t('pick_weight')}">${[.25, .5, 1, 2, 5].filter(n => n <= p.left).map(n => `<button data-set="${n}" data-id="${esc(p.id)}">${qty(n, p.unit)}<small>${money(p.price * n)}</small></button>`).join('')}</div>` : ''}${stepper(p, 1)}${p.left > 0 && p.left <= 5 ? `<p class="lo">${t('only_left', { q: qty(p.left, p.unit) })}</p>` : ''}<ul class="pf">${S.delivery ? `<li>${ic('truck', 22)}${fee()}</li>` : ''}${S.cod ? `<li>${ic('ok', 22)}${t('pay_cod')}</li>` : ''}<li>${ic('back', 22)}${t('bad_change')}</li></ul>${p.about ? `<p class="ab">${esc(p.about).replace(/\n/g, '<br>')}</p>` : ''}</div></section>${near.length ? `<section><h2 class="sh">${t('more_in', { cat: esc(cn(p.cat)) })}</h2>${grid(near)}</section>` : ''}`
  },
  cart() {
    const s = sums(), L = lines()
    if (!L.length) return `<div class="em"><h1>${t('bag_empty')}</h1><p>${t('bag_empty2')}</p>${link('/', 'btn k', t('see_items'))}</div>`
    const short = S.minOrder - s.sub
    const pc = S.delivery && S.freeAbove > 0 && !STATIC ? `<div class="fd"><p>${s.sub >= S.freeAbove ? t('is_free') : t('to_free', { m: money(S.freeAbove - s.sub) })}</p><span><i style="width:${Math.min(100, s.sub / S.freeAbove * 100)}%"></i></span></div>` : ''
    return `<h1 class="ph">${t('bag')}</h1>${pc}<div class="two"><ul class="ln">${L.map(({ p, q }) => `<li><a href="${url(p)}" class="pic" style="--c:${CC[p.cat]}" tabindex="-1" aria-hidden="true">${art(p)}</a><div><b>${nm(p)}</b><span class="mu">${money(p.price)}/${esc(un(p.unit))}</span></div>${stepper(p)}<strong>${money(p.price * q)}</strong></li>`).join('')}</ul><aside class="sm"><dl><dt>${t('items')}</dt><dd>${money(s.sub)}</dd>${STATIC || !S.delivery ? '' : `<dt>${t('delivery')}</dt><dd>${s.ship ? money(s.ship) : t('free')}</dd>`}<dt class="t">${t('total')}</dt><dd class="t">${money(STATIC || !S.delivery ? s.sub : s.total)}</dd></dl>${s.save > 0 ? `<p class="sv">${t('saving', { m: money(s.save) })}</p>` : ''}${short > 0 && S.delivery ? `<p class="mu">${t('to_min', { m: money(short) })}</p>` : ''}${link('/checkout', 'btn y', t('checkout'))}</aside></div>`
  },
  checkout() {
    if (!lines().length) return V.cart()
    if (S.google && !ME && !STATIC) return gate('/checkout')
    const d = store('kirana-me') || {}, me = ME || {}, low = sums().sub < S.minOrder, mode = S.delivery && !(low && S.pickup) ? 'delivery' : 'pickup', opt = (n, v, x, s, on, dis) => `<label class="op${dis ? ' dis' : ''}"><input type="radio" name="${n}" value="${v}" ${on ? 'checked' : ''} ${dis ? 'disabled' : ''} required><span><b>${x}</b>${s ? `<small>${s}</small>` : ''}</span></label>`, v = k => esc(d[k] || me[k] || '')
    const slots = S.slots.split('\n').map(s => s.trim()).filter(Boolean)
    return `<h1 class="ph">${t('finish')}</h1>${closed()}<form id="co" class="two"><div><fieldset><legend>${t('how_take')}</legend>${S.delivery ? opt('mode', 'delivery', t('at_home'), low ? t('need_min', { m: money(S.minOrder) }) : fee(), mode === 'delivery', low) : ''}${S.pickup ? opt('mode', 'pickup', t('from_shop'), esc(S.address) || t('self_pick2'), mode === 'pickup') : ''}</fieldset>
    <fieldset><legend>${t('your_info')}</legend><label>${t('name')}<input name="name" required maxlength="80" autocomplete="name" value="${v('name')}"></label><label>${t('wa_mobile')} ${waMark}<input name="mobile" required inputmode="numeric" type="tel" autocomplete="tel-national" maxlength="14" value="${v('mobile')}"></label><div data-home><label>${t('address')}<textarea name="address" rows="3" maxlength="300" autocomplete="street-address">${v('address')}</textarea></label><label>${t('pin')}<input name="pin" inputmode="numeric" maxlength="6" autocomplete="postal-code" value="${v('pin')}"></label></div>${slots.length ? `<label>${t('when')}<select name="slot"><option value="">${t('asap')}</option>${slots.map(s => `<option>${esc(s)}</option>`).join('')}</select></label>` : ''}<label>${t('note')}<input name="note" maxlength="300" placeholder="${t('note_ph')}"></label></fieldset>
    ${STATIC ? '' : `<fieldset><legend>${t('how_pay')}</legend>${S.cod ? opt('pay', 'cod', t('pay_cod'), '', 1) : ''}${S.online ? opt('pay', 'online', t('pay_online'), t('pay_online2'), !S.cod) : ''}</fieldset>`}</div><aside class="sm" id="cs"></aside></form>`
  },
  account() {
    if (!ME) return gate('/account')
    return `<h1 class="ph">${t('hello', { name: esc(ME.name) })}</h1><div id="ac"><p class="wait">${t('loading')}</p></div>`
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
      : o.status === 'done' ? `<section class="sb ok">${ic('ok', 30)}<div><h2>${t('done1')}</h2>${o.paid ? `<p>${t('paid')}</p>` : ''}</div></section>`
      : o.status === 'accepted' || o.paid ? `<section class="sb ok">${ic('ok', 30)}<div><h2>${t(o.paid ? 'paid_thanks' : 'acc1')}</h2>${o.status === 'done' ? '' : `<p>${t('acc2')}</p>`}</div></section>` : ''
    return `<h1 class="ph">${t('order_no', { n: o.no })}</h1>${dead ? '' : `<ol class="tk">${F.map((f, i) => `<li class="${i <= at ? 'y' : ''}" ${i === at ? 'aria-current="step"' : ''}>${t(f[1])}</li>`).join('')}</ol>`}<div class="two"><div>${box}${o.photo ? `<figure class="dp"><img src="${BASE}/api/orders/${esc(o.id)}/photo?v=${o.photo}" alt="${t('done_ph')}"><figcaption>${t('done_ph')}</figcaption></figure>` : ''}${S.push && !dead && o.status !== 'done' && 'PushManager' in window && 'serviceWorker' in navigator ? `<p class="pb" id="pb">${store('kirana-push-' + o.id) ? `<span class="good">${ic('bell')} ${t('push_ok')}</span>` : `<button class="btn w" data-push>${ic('bell')}${t('push_on')}</button>`}</p>` : ''}${billed ? bill(o) : `<ul class="ln">${o.items.map(i => { const p = M.get(i.id) || i; return `<li><span class="pic" style="--c:${CC[p.cat] || '#45525e'}">${art(p)}</span><div><b>${nm({ ...p, name: i.name })}</b><span class="mu">${qty(i.q, i.unit)}</span></div><strong>${money(i.amt)}</strong></li>` }).join('')}</ul>`}</div><aside class="sm"><dl><dt>${t('items')}</dt><dd>${money(o.sub)}</dd>${o.mode === 'pickup' ? '' : `<dt>${t('delivery')}</dt><dd>${o.ship ? money(o.ship) : t('free')}</dd>`}<dt class="t">${t('total')}</dt><dd class="t">${m}</dd></dl><p>${o.paid ? t('paid') : t(on ? 'pay_online' : 'pay_cod')}</p><p class="mu">${esc(o.name)}, ${esc(o.mobile)}${o.address ? `<br>${esc(o.address)} ${esc(o.pin)}` : ''}${o.slot ? `<br>${esc(o.slot)}` : ''}<br>${when(o.created)}</p>${o.status === 'new' ? '' : waShop(msg, t('whatsapp'))}<button class="btn w" data-again>${t('again')}</button>${o.status === 'new' ? `<button class="btn tb" data-cancel>${t('cancel')}</button>` : ''}<p class="mu">${t('keep_page')}</p></aside></div>`
  }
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
    box.innerHTML = `<div class="two"><div><h2 class="sh">${t('my_orders')}</h2>${d.orders.length ? `<ul class="ol">${d.orders.map(o => `<li>${link('/o/' + esc(o.id), '', `<b>${t('order_no', { n: o.no })}</b><span>${when(o.created)}</span><span>${o.items.slice(0, 3).map(i => nm(M.get(i.id) || i)).join(', ')}${o.items.length > 3 ? ' ' + t('and_n', { n: o.items.length - 3 }) : ''}</span><em class="s-${o.status}">${t('s_' + o.status)}</em><strong>${money(o.total)}</strong>`)}</li>`).join('')}</ul>` : `<p class="mu">${t('no_orders')}</p>`}</div><aside class="sm"><h2 class="sh">${t('my_info')}</h2><form id="mi" class="fm"><label>${t('name')}<input name="name" required value="${esc(ME.name)}"></label><p class="mu">${esc(ME.email)}</p><label>${t('wa_mobile')} ${waMark}<input name="mobile" type="tel" inputmode="numeric" maxlength="14" value="${esc(ME.mobile)}"></label><label>${t('address')}<textarea name="address" rows="3">${esc(ME.address)}</textarea></label><label>${t('pin')}<input name="pin" maxlength="6" inputmode="numeric" value="${esc(ME.pin)}"></label><button class="btn w">${t('save')}</button></form><button class="btn tb" data-out>${ic('out')}${t('logout')}</button></aside></div>`
  } catch (e) { if (e.code === 401) { ME = null; frame(); go() } else toast(e.message) }
}

// ---------- रास्ता ----------
let cur = null, FI = null, where = ''
async function go(top = true) {
  let p = location.pathname.slice(BASE.length) || '/', m; try { p = decodeURIComponent(p) } catch {} const qs = new URLSearchParams(location.search).get('q') || '', keep = top ? 0 : scrollY
  FI?.end(); FI = null; cur = null; let title = S.name, html, c0 = ''
  if (p === '/') html = V.home()
  else if (m = p.match(/^\/c\/(.+)$/)) { c0 = m[1]; if (CATS.includes(c0)) { html = V.list(P.filter(x => x.cat === c0), esc(cn(c0)), c0); title = cn(c0) } }
  else if (p === '/search') { const w = qs.toLowerCase().split(/\s+/).filter(Boolean); html = V.list(P.filter(x => { const s = `${x.name} ${x.en} ${x.cat} ${pn(x)}`.toLowerCase(); return w.every(k => s.includes(k)) }), `"${esc(qs)}"`); title = qs }
  else if ((m = p.match(/^\/p\/(.+)$/)) && M.get(m[1])) { const x = M.get(m[1]); html = V.product(x); title = pn(x); c0 = x.cat }
  else if (p === '/cart') { html = V.cart(); title = t('bag') }
  else if (p === '/checkout') { html = V.checkout(); title = t('finish') }
  else if (p === '/account' && !STATIC) { html = V.account(); title = t('login') }
  else if (/^\/(about|delivery|returns|privacy|terms)$/.test(p)) { html = V.text(p.slice(1)); title = t(p.slice(1)) }
  else if ((m = p.match(/^\/o\/([\w-]+)$/)) && !STATIC) { const at = location.pathname; try { const o = (await call('/orders/' + m[1])).order; if (location.pathname !== at) return; cur = o; html = V.order(cur); title = t('order_no', { n: cur.no }) } catch (e) { html = `<div class="em"><h1>${esc(e.message)}</h1>${link('/', 'btn k', t('to_shop'))}</div>` } }
  main.innerHTML = html || `<div class="em"><h1>${t('no_page')}</h1>${link('/', 'btn k', t('to_shop'))}</div>`
  document.body.classList.toggle('home', p === '/'); if (p === '/') FI = film($('.film'), ASSET, LOOK, S.name)
  document.title = title === S.name ? `${S.name} | ${t('home_title')}` : `${title} | ${S.name}`
  document.querySelectorAll('.cn a').forEach(a => { if (a.dataset.cat === c0) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current') })
  const si = $('.sr input'); if (si && document.activeElement !== si) si.value = p === '/search' ? qs : ''
  if ($('#sort')) $('#sort').value = sort
  if (p === '/account' && ME) account()
  coSum(); bar(); document.querySelectorAll('input[type=tel]').forEach(waCheck); over()
  scrollTo(0, keep); where = location.pathname + location.search
}
const nav = p => { history.pushState(null, '', u(p)); go() }
addEventListener('popstate', () => { if (location.pathname + location.search !== where) go() })
document.addEventListener('click', async e => {
  const a = e.target.closest('a[href]')
  if (a && a.origin === location.origin && !a.target && !e.metaKey && !e.ctrlKey && !e.shiftKey && (a.pathname + '/').startsWith(BASE + '/') && !a.hash) { e.preventDefault(); if (a.href !== location.href) history.pushState(null, '', a.href); go(); main.focus({ preventScroll: true }); return }
  const to = e.target.closest('[data-to]'); if (to) return $(to.dataset.to).scrollIntoView({ behavior: 'smooth' })
  const wk = e.target.closest('[data-walk]'); if (wk) return FI?.go(+wk.dataset.walk)
  const d = e.target.closest('button[data-d]')
  if (d) { const s = d.closest('[data-q]'), id = s.dataset.q, q = cart[id] || 0, p = M.get(id), dir = +d.dataset.d, host = s.parentElement; if (dir > 0) fly(s); setQ(id, q ? q + step(p, q, dir) : p.loose ? Math.min(1, p.left) : 1); if (location.pathname === u('/cart')) { const y = scrollY; main.innerHTML = V.cart(); scrollTo(0, y); main.querySelector(`[data-q="${CSS.escape(id)}"] [data-d="${dir}"]`)?.focus() } else host.querySelector(`[data-q] [data-d="${dir}"], [data-q] button`)?.focus({ preventScroll: true }); return }
  const w = e.target.closest('[data-set]'); if (w) return setQ(w.dataset.id, +w.dataset.set)
  const py = e.target.closest('[data-pay]')
  if (py) { py.disabled = true; try { const { url } = await call(`/orders/${cur.id}/pay`, {}); location.href = url } catch (x) { toast(x.message) } finally { py.disabled = false } return }
  if (e.target.closest('[data-again]')) { let n = 0; for (const i of cur.items) { const p = M.get(i.id); if (p?.left > 0 && p.price) { cart[i.id] = Math.min(i.q, p.left); n++ } } store(K('kirana-cart'), cart); toast(t(n < cur.items.length ? 't_some' : 't_all')); count(); return nav('/cart') }
  if (e.target.closest('[data-print]')) return print()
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
const draft = () => { const f = $('#co'); if (f) { const b = Object.fromEntries(new FormData(f)); store('kirana-me', { name: b.name, mobile: b.mobile, address: b.address, pin: b.pin }) } }
document.addEventListener('change', async e => {
  const x = e.target
  if (x.id === 'sort') { sort = x.value; go(false) }
  if (x.name === 'mode') coSum()
  if ('lang' in x.dataset) { draft(); try { await setLang(x.value, true) } catch { x.value = lang; return toast(t('e_net')) } frame(); go(false) }
})
document.addEventListener('input', e => { if (e.target.type === 'tel') waCheck(e.target) })
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, b = Object.fromEntries(new FormData(f)), btn = f.querySelector('button:not([type=button])')
  if (f.className === 'sr') { if (b.q.trim()) nav('/search?q=' + encodeURIComponent(b.q.trim())); return f.q.blur() }
  if (btn.disabled) return; btn.disabled = true
  try {
    if (f.id === 'co') {
      const s = sums(b.mode); draft()
      if (STATIC) { if (!S.whatsapp) throw new Error(t('closed')); location.href = wa(S.whatsapp, `नया ऑर्डर\n${lines().map(l => `${l.p.name}: ${l.q} ${l.p.unit} = ${money(l.p.price * l.q)}`).join('\n')}\nकुल ${money(s.total)}\n\n${b.name}, ${b.mobile}\n${b.mode === 'delivery' ? `${b.address} ${b.pin}` : 'दुकान से लूँगा'}\n${b.slot || ''}\n${b.note || ''}`); return }
      const { order } = await call('/orders', { ...b, lang, items: lines().map(l => ({ id: l.p.id, q: l.q })), total: s.total })
      cart = {}; store(K('kirana-cart'), cart); store(K('kirana-orders'), [order.id, ...(store(K('kirana-orders')) || [])].slice(0, 20)); load().then(count).catch(() => {}); nav('/o/' + order.id); toast(t('t_got')); return
    }
    if (f.id === 'mi') { ME = (await call('/me', b)).me; frame(); toast(t('saved')); account(); return }
    if (f.id === 'rf') { cur = (await call(`/orders/${cur.id}/ref`, b)).order; main.innerHTML = V.order(cur); toast(t('t_ref')); return }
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
  try { const n = (await call('/orders/' + o.id)).order; if (cur === o && (n.status !== o.status || n.paid !== o.paid || n.total !== o.total || n.ref !== o.ref || n.photo !== o.photo)) { cur = n; if (main.contains(document.activeElement) && document.activeElement.tagName === 'INPUT' && n.status === o.status) return; main.innerHTML = V.order(n); if (n.status !== o.status) { toast(t('s_' + n.status)); beep(); document.title = `${t('s_' + n.status)} | ${S.name}` } } } catch {} finally { busy = false }
}
setInterval(poll, 2000); document.addEventListener('visibilitychange', () => document.hidden || poll(true)); addEventListener('pageshow', e => e.persisted && poll(true))

document.addEventListener('pointermove', e => { const s = e.pointerType === 'mouse' && e.target.closest?.('.stage'); if (s) { const r = s.getBoundingClientRect(); s.style.setProperty('--rx', ((e.clientX - r.left) / r.width - .5) * 16 + 'deg'); s.style.setProperty('--ry', (.5 - (e.clientY - r.top) / r.height) * 10 + 'deg') } }, { passive: true })
let scrolled = null
const over = () => { const v = scrollY > innerHeight * (FILM_H - 1) - 40; if (v !== scrolled) document.body.classList.toggle('scrolled', scrolled = v) }; addEventListener('scroll', over, { passive: true })
if (document.documentElement.classList.contains('opn')) opening(); else $('#op')?.remove()
const first = chosen()
try {
  const l = setLang(first || 'hi'); l.catch(() => {}); await load(); await l
  if (!first && S.lang !== 'hi' && LANGS[S.lang]) await setLang(S.lang)
  const had = store(K('kirana-orders')) || []; if (ME && had.length && store(K('kirana-claim')) !== had[0]) { await call('/claim', { orders: had }).catch(() => {}); store(K('kirana-claim'), had[0]) }
  frame(); await go()
} catch (e) { main.innerHTML = `<div class="em"><h1>${has('not_open') ? t('not_open') : 'दुकान अभी नहीं खुली'}</h1><p>${esc(e.message)}</p><button class="btn k" id="rt">${has('retry') ? t('retry') : 'फिर कोशिश करें'}</button></div>`; $('#rt').addEventListener('click', () => location.reload()) }
