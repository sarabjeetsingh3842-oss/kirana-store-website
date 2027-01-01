// होम पेज की 3D दुकान: स्क्रॉल के साथ कैमरा एक शेल्फ़ से दूसरी शेल्फ़ तक चलता है।
import { board, drawSign, SIGN_LAST } from './sign.js'
const SEG = 16, STOPS = 8, LAST = SEG * (STOPS - 1), HOLD = .62, GO = 1 // हर पड़ाव पर ठहराव, फिर चलना (स्क्रीन की ऊँचाई में)
export const FILM_H = STOPS * HOLD + (STOPS - 1) * GO + 1
const pad = n => String(n).padStart(3, '0')
// theme: इस डिज़ाइन के रंग की दुकान। सिर्फ़ बाहर वाले फ़्रेम अलग हैं, अंदर सबकी एक।
export function film(root, base, theme, name) {
  const cv = root.querySelector('canvas'), sg = root.querySelector('.sg'), sx = sg.getContext('2d'), cx = cv.getContext('2d', { alpha: false }), still = root.querySelector('.still'), caps = [...root.querySelectorAll('.cap')], dots = [...document.querySelectorAll('.walk button')]
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, lite = navigator.connection?.saveData || calm
  let set, F = [], cur = 0, want = 0, drawn = -1, stop = -1, raf = 0, dead = false, more = false, W, H
  let plate = null; const own = (k, n) => theme !== 'bazaar' && n <= (k ? 0 : set === 'd' ? 16 : 11)
  const url = (k, n) => `${base}/film/${own(k, n) ? theme + '/' : ''}${k}${set}/${pad(n)}.webp`
  const sign = n => { sx.clearRect(0, 0, sg.width, sg.height); if (!plate || n > SIGN_LAST) return; const a = set === 'd' ? 16 / 9 : 9 / 16, w = Math.max(sg.width, sg.height * a), h = w / a; drawSign(sx, plate, set, n, (sg.width - w) / 2, (sg.height - h) / 2, w, h) }
  const get = n => F[n] || (F[n] = new Promise(ok => { const i = new Image(); i.decoding = 'async'; i.onload = async () => { await i.decode?.().catch(() => {}); if (F[n]) { F[n].img = i; if (Math.abs(n - cur) < SEG) { drawn = -1; tick() } } ok() }; i.onerror = ok; i.src = url('', n) }))
  const queue = async L => { let i = 0; await Promise.all(Array.from({ length: 6 }, async () => { while (i < L.length && !dead) await get(L[i++]) })) }
  const rest = async () => { if (more || lite) return; more = true; const S = set; for (const st of [8, 4, 2, 1]) { if (dead || S !== set) return; const L = []; for (let n = 0; n <= LAST; n += st) L.push(n); await queue(L.sort((a, b) => Math.abs(a - cur) - Math.abs(b - cur))) } }
  function size() {
    const r = cv.parentElement.getBoundingClientRect(), s = r.width / r.height < .85 ? 'p' : 'd'; W = r.width; H = r.height
    const k = Math.min(devicePixelRatio || 1, 1.5); cv.width = W * k; cv.height = H * k; sg.width = cv.width; sg.height = cv.height; drawn = -1
    if (s !== set) { set = s; F = []; more = false; stop = -1; get(0); queue(Array.from({ length: STOPS }, (_, i) => i * SEG)).then(() => scrollY > 40 && rest()) }
    read()
  }
  // स्क्रॉल से फ़्रेम: पड़ाव पर रुकता है, बीच में चलता है
  const top = () => root.getBoundingClientRect().top + scrollY
  function read() {
    let y = Math.max(0, (scrollY - top()) / innerHeight), f = 0
    for (let i = 0; i < STOPS; i++) { if (y <= HOLD) { f = i * SEG; break } y -= HOLD; if (i === STOPS - 1) { f = LAST; break } if (y <= GO) { f = (i + y / GO) * SEG; break } y -= GO }
    want = lite ? Math.round(f / SEG) * SEG : f; if (scrollY > 40) rest(); tick()
  }
  const near = n => { for (let d = 0; d <= LAST; d++) { if (F[n - d]?.img) return n - d; if (F[n + d]?.img) return n + d } return -1 }
  const tick = () => { if (!raf && !dead) raf = requestAnimationFrame(step) }
  function step() {
    raf = 0; if (dead) return
    cur = lite || Math.abs(want - cur) < .04 || Math.abs(want - cur) > SEG * 2.5 ? want : cur + (want - cur) * .2
    const n = near(Math.round(cur))
    if (n >= 0 && n !== drawn) { const i = F[n].img, k = Math.max(cv.width / i.naturalWidth, cv.height / i.naturalHeight), w = i.naturalWidth * k, h = i.naturalHeight * k; cx.imageSmoothingQuality = 'high'; cx.drawImage(i, (cv.width - w) / 2, (cv.height - h) / 2, w, h); { const d = Math.sign(want - cur); if (d) for (let j = 2; j < 6; j++) F[n + d * j]?.img?.decode?.().catch(() => {}) } drawn = n; sign(n); root.classList.add('ready') }
    const at = Math.round(cur / SEG), off = Math.abs(cur - at * SEG), on = off < 3.2 ? at : -1
    if (on !== stop) { stop = on; caps.forEach((c, i) => { c.classList.toggle('on', i === on); c.inert = i !== on }); root.classList.toggle('mv', on < 0); dots.forEach((d, i) => d.toggleAttribute('aria-current', i === at)); if (on >= 0) { const s = url('s', on * SEG); still.onload = () => { still.dataset.at = on; tick() }; if (still.getAttribute('src') !== s) { still.classList.remove('on'); still.dataset.at = ''; still.src = s } } }
    still.classList.toggle('on', off < .25 && still.dataset.at === String(at))
    if (cur !== want) tick()
  }
  const go = i => scrollTo({ top: top() + (i * (HOLD + GO) + HOLD * .4) * innerHeight, behavior: calm ? 'auto' : 'smooth' })
  dots.forEach((d, i) => d.addEventListener('click', () => go(i)))
  const face = () => { if (!dead) { plate = board(name); drawn = -1; tick() } }; document.fonts.load(`700 60px ${getComputedStyle(document.documentElement).getPropertyValue('--hf').split(',')[0]}`, name).then(face, face)
  const ro = new ResizeObserver(size); ro.observe(cv.parentElement); addEventListener('scroll', read, { passive: true })
  return { go, end: () => { dead = true; ro.disconnect(); removeEventListener('scroll', read); cancelAnimationFrame(raf) } }
}
// शुरुआत के चार शब्द, फिर लाल बिंदु में से दुकान खुलती है। एक बार में एक ही बार।
export function opening() {
  const o = document.querySelector('#op'); if (!o) return
  let T = []; const L = [...o.querySelectorAll('p')], done = () => { T.forEach(clearTimeout); T = []; if (o.classList.contains('out')) return; const d = o.querySelector('.dot').getBoundingClientRect(); o.style.setProperty('--x', d.left + d.width / 2 + 'px'); o.style.setProperty('--y', d.top + d.height / 2 + 'px'); o.classList.add('out'); document.documentElement.classList.remove('lock'); setTimeout(() => o.remove(), 1000) }
  document.documentElement.classList.add('lock'); const at = (ms, f) => T.push(setTimeout(f, ms))
  L.forEach((p, i) => at(120 + i * 520 + (i === 3 ? 160 : 0), () => { p.classList.add('in'); if (i) L[i - 1].classList.add('dim') })); at(2950, done)
  o.addEventListener('click', done); addEventListener('keydown', done, { once: true }); addEventListener('wheel', done, { once: true, passive: true })
}
