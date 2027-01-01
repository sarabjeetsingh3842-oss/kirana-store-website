// सामान एक स्क्रीन में जितना आए उतना, बाकी अगले पन्ने पर। पन्ने उँगली से, तीर से, माउस के पहिये से या बटन से पलटते हैं।
import { ic } from './art.js'
// फ़ोन पर पन्ने नहीं: पूरी सूची एक साथ, सीधे नीचे तक
const phone = matchMedia('(max-width:760px)'), B = new Map(), calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches
export const reset = k => { if (k) { const b = B.get(k); if (b) b.i = b.at = 0 } else B.forEach(b => b.i = b.at = 0) }
/** L: सामान, key: यही सूची दोबारा बने तो उसी पन्ने पर रहे */
export function pager(L, key, draw, w) {
  B.set(key, { L, draw, i: B.get(key)?.i || 0, at: B.get(key)?.at || 0, w })
  return `<div class="pgr" data-pg="${key.replace(/"/g, '&quot;')}"><div class="pgt" tabindex="0"></div><div class="pgc"><button type="button" data-turn="-1" aria-label="${w.prev}">${ic('back', 24)}</button><span class="pgd" aria-hidden="true"></span><b class="pgn" aria-live="polite"></b><button type="button" data-turn="1" aria-label="${w.next}">${ic('back', 24)}</button></div></div>`
}
const rtl = () => document.documentElement.dir === 'rtl' ? -1 : 1
function mark(el, b) {
  b.fill?.(); const n = b.n; el.querySelector('.pgn').textContent = `${b.i + 1} / ${n}`; el.querySelector('.pgd').innerHTML = n > 12 ? '' : Array.from({ length: n }, (_, i) => `<i ${i === b.i ? 'class="y"' : ''}></i>`).join('')
  const [p, x] = el.querySelectorAll('[data-turn]'); p.disabled = b.i === 0; x.disabled = b.i === n - 1; if (document.activeElement?.disabled) el.querySelector('.pgt').focus({ preventScroll: true }); el.querySelector('.pgc').hidden = n < 2
}
function turn(el, d) { const b = B.get(el.dataset.pg), i = Math.max(0, Math.min(b.n - 1, b.i + d)), t = el.querySelector('.pgt'); if (i === b.i) return false; b.i = i; b.hold = Date.now() + 700; mark(el, b); t.scrollTo({ left: i * t.clientWidth * rtl(), behavior: calm() ? 'auto' : 'smooth' }); return true }
function lay(el) {
  const b = B.get(el.dataset.pg), t = el.querySelector('.pgt'), open = phone.matches, W = t.clientWidth, H = open ? 1 : t.clientHeight; if (!b || !W || !H) return
  const cs = getComputedStyle(t), mw = parseFloat(cs.getPropertyValue('--mw')) || 180, mh = parseFloat(cs.getPropertyValue('--mh')) || 236, cols = Math.max(2, Math.floor(W / mw)), all = b.L.length, max = Math.max(1, Math.floor(H / mh)), rows = open ? Math.ceil(all / cols) : Math.min(max, Math.ceil(all / cols)), n = cols * rows, sig = cols + 'x' + rows + open
  if (t.dataset.sig === sig) return; if (b.cols) b.i = Math.floor(b.i * b.per / n)
  t.dataset.sig = sig; b.cols = cols; b.per = n; b.n = Math.max(1, Math.ceil(all / n)); b.i = Math.min(b.i, b.n - 1); t.style.setProperty('--n', cols); t.style.setProperty('--r', rows)
  // बड़ी सूची (हज़ारों सामान) एक साथ नहीं बनती: लैपटॉप पर पास के पन्ने, फ़ोन पर नीचे जाते-जाते
  const CH = Math.ceil(60 / cols) * cols, size = open ? CH : n, html = i => { const P = b.L.slice(i, i + size), empty = (cols - P.length % cols) % cols; return `${(D => D + `<i class="cd e" style="--c:${D.match(/--c:([^";]+)(?![\s\S]*--c:)/)?.[1] || 'var(--rd)'}" aria-hidden="true"></i>`.repeat(empty))(P.map(b.draw).join(''))}` }
  if (open) {
    t.innerHTML = `<div class="pg">${html(0)}</div>`; const g = t.firstChild, more = () => { if (b.at >= all) return false; g.insertAdjacentHTML('beforeend', html(b.at)); b.at += CH; return true }
    const want = b.at || CH; b.at = CH; while (b.at < want && more());
    if (b.at < all) { const s = t.appendChild(document.createElement('i')); s.className = 'mr'; const io = new IntersectionObserver(E => { if (!E[0].isIntersecting) return; io.unobserve(s); if (!s.isConnected || !more()) return s.remove(); if (b.at < all) io.observe(s); else s.remove() }, { rootMargin: '1400px' }); io.observe(s) }
  } else {
    b.at = 0; t.innerHTML = '<div class="pg"></div>'.repeat(b.n)
    b.fill = () => { for (let k = Math.max(0, b.i - 1); k <= Math.min(b.n - 1, b.i + 1); k++) { const g = t.children[k]; if (g && !g.firstChild) g.innerHTML = html(k * n) } }; b.fill()
  }
  t.scrollLeft = b.i * W * rtl(); mark(el, b)
  t.querySelectorAll('.pg:nth-child(' + (b.i + 1) + ') .cd').forEach((c, i) => c.style.setProperty('--i', i))
  if (el.dataset.up) return; el.dataset.up = 1
  t.addEventListener('scroll', () => { if (b.hold > Date.now()) return; const i = Math.max(0, Math.min(b.n - 1, Math.round(Math.abs(t.scrollLeft) / t.clientWidth))); if (i !== b.i) { b.i = i; mark(el, b) } }, { passive: true })
  // सूची वाले पेज पर माउस का पहिया पन्ना पलटता है। आखिरी पन्ने के बाद पेज नीचे जाता है।
  if (el.closest('.ls')) el.addEventListener('wheel', e => { if (phone.matches || Math.abs(e.deltaY) <= Math.abs(e.deltaX) || e.ctrlKey || scrollY > 4) return; if (b.cool > Date.now()) return e.preventDefault(); if (turn(el, Math.sign(e.deltaY))) { b.cool = Date.now() + 520; e.preventDefault() } }, { passive: false })
  el.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1, PageDown: 1, PageUp: -1 }[e.key]; if (d && !e.target.closest('input,select')) { e.preventDefault(); turn(el, d * (e.key[0] === 'A' ? rtl() : 1)) } })
  ro.observe(t)
}
const ro = new ResizeObserver(L => L.forEach(x => x.target.isConnected ? lay(x.target.closest('.pgr')) : ro.unobserve(x.target)))
export const turnPages = () => document.querySelectorAll('.pgr').forEach(lay)
document.addEventListener('click', e => { const b = e.target.closest('[data-turn]'); if (b) turn(b.closest('.pgr'), +b.dataset.turn) })
