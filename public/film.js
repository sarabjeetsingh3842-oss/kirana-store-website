// होम पेज की 3D दुकान: एक ही स्क्रीन में। शेल्फ़ का नाम छूते ही या खुद-ब-खुद कैमरा उस शेल्फ़ तक चलकर जाता है।
import { board, drawSign, SIGN_LAST } from './sign.js'
const SEG = 16, STOPS = 8, LAST = SEG * (STOPS - 1), STAY = 5200
const pad = n => String(n).padStart(3, '0'), ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
// theme: इस डिज़ाइन के रंग की दुकान। सिर्फ़ बाहर वाले फ़्रेम अलग हैं, अंदर सबकी एक।
export function film(root, base, theme, name) {
  const cv = root.querySelector('canvas'), sg = root.querySelector('.sg'), sx = sg.getContext('2d'), cx = cv.getContext('2d', { alpha: false }), still = root.querySelector('.still'), caps = [...root.querySelectorAll('.cap')], dots = [...root.querySelectorAll('.walk button[data-stop]')], pb = root.querySelector('[data-tour]')
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, lite = navigator.connection?.saveData || calm
  let set, F = [], cur = 0, drawn = -1, stop = -1, at = 0, run = null, raf = 0, dead = false, more = false, auto = !lite, seen = true, tm = 0
  let plate = null; const own = (k, n) => theme !== 'bazaar' && n <= (k ? 0 : set === 'd' ? 16 : 11)
  const url = (k, n) => `${base}/film/${own(k, n) ? theme + '/' : ''}${k}${set}/${pad(n)}.webp`
  const sign = n => { sx.clearRect(0, 0, sg.width, sg.height); if (!plate || n > SIGN_LAST) return; const a = set === 'd' ? 16 / 9 : 9 / 16, w = Math.max(sg.width, sg.height * a), h = w / a; drawSign(sx, plate, set, n, (sg.width - w) / 2, (sg.height - h) / 2, w, h) }
  const get = n => F[n] || (F[n] = new Promise(ok => { const i = new Image(); i.decoding = 'async'; i.onload = async () => { await i.decode?.().catch(() => {}); if (F[n]) { F[n].img = i; if (Math.abs(n - cur) < SEG) { drawn = -1; tick() } } ok() }; i.onerror = ok; i.src = url('', n) }))
  const queue = async L => { let i = 0; await Promise.all(Array.from({ length: 6 }, async () => { while (i < L.length && !dead) await get(L[i++]) })) }
  // फ़ोन पर आधे फ़्रेम, ताकि इंटरनेट कम लगे
  const rest = async () => { if (more || lite) return; more = true; const S = set; for (const st of S === 'p' ? [8, 4, 2] : [8, 4, 2, 1]) { if (dead || S !== set) return; const L = []; for (let n = 0; n <= LAST; n += st) L.push(n); await queue(L.sort((a, b) => Math.abs(a - cur) - Math.abs(b - cur))) } }
  function size() {
    const r = cv.parentElement.getBoundingClientRect(), s = r.width / r.height < .85 ? 'p' : 'd', k = Math.min(devicePixelRatio || 1, 1.5)
    cv.width = r.width * k; cv.height = r.height * k; sg.width = cv.width; sg.height = cv.height; drawn = -1
    if (s !== set) { set = s; F = []; more = false; stop = -1; get(at * SEG); queue(Array.from({ length: STOPS }, (_, i) => i * SEG)).then(rest) }
    tick()
  }
  const near = n => { for (let d = 0; d <= LAST; d++) { if (F[n - d]?.img) return n - d; if (F[n + d]?.img) return n + d } return -1 }
  const tick = () => { if (!raf && !dead) raf = requestAnimationFrame(step) }
  function step(now) {
    raf = 0; if (dead) return
    if (run) { const t = Math.min(1, (now - (run.t0 ??= now)) / run.ms); cur = run.from + (run.to - run.from) * ease(t); if (t === 1) { cur = run.to; run = null } }
    const n = near(Math.round(cur))
    if (n >= 0 && n !== drawn) { const i = F[n].img, k = Math.max(cv.width / i.naturalWidth, cv.height / i.naturalHeight), w = i.naturalWidth * k, h = i.naturalHeight * k; cx.imageSmoothingQuality = 'high'; cx.drawImage(i, (cv.width - w) / 2, (cv.height - h) / 2, w, h); if (run) { const d = Math.sign(run.to - cur); for (let j = 2; j < 7; j++) F[n + d * j]?.img?.decode?.().catch(() => {}) } drawn = n; sign(n); root.classList.add('ready') }
    const on = Math.abs(cur - at * SEG) < 4.5 ? at : -1
    if (on !== stop) { stop = on; caps.forEach((c, i) => { c.classList.toggle('on', i === on); c.inert = i !== on }); root.classList.toggle('mv', on < 0) }
    if (!run) { const s = url('s', at * SEG); still.onload = () => { still.dataset.at = at; tick() }; if (still.getAttribute('src') !== s) { still.dataset.at = ''; still.src = s } }
    still.classList.toggle('on', !run && still.dataset.at === String(at))
    if (run) tick()
  }
  function to(i) {
    i = (i + STOPS) % STOPS; at = i; dots.forEach((d, k) => d.toggleAttribute('aria-current', k === i)); const b = dots[i], r = b.parentElement; if (r.scrollWidth > r.clientWidth) r.scrollTo({ left: b.offsetLeft - (r.clientWidth - b.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' })
    const gap = Math.abs(i * SEG - cur); rest(); run = gap ? { from: cur, to: i * SEG, ms: lite ? 1 : Math.min(1900, 620 + gap * 26) } : null; tick(); tour()
  }
  // अपने आप सैर: छूते ही रुक जाती है
  function tour() { clearTimeout(tm); root.classList.toggle('auto', auto); pb?.setAttribute('aria-pressed', String(auto)); if (auto && seen && !dead && !document.hidden) { dots.forEach(d => d.style.setProperty('--t', STAY + 'ms')); tm = setTimeout(() => document.documentElement.classList.contains('lock') ? tour() : to(at + 1), STAY) } }
  const go = i => { auto = false; to(i) }
  let hv = 0, hi = -1
  dots.forEach((d, i) => { d.addEventListener('click', () => go(i)); d.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || i === at || hi === i || !(e.movementX || e.movementY)) return; hi = i; clearTimeout(hv); hv = setTimeout(() => { hi = -1; go(i) }, 130) }); d.addEventListener('pointerleave', () => { clearTimeout(hv); hi = -1 }) })
  pb?.addEventListener('click', () => { auto = !auto; if (auto) to(at + 1); else tour() })
  root.addEventListener('focusin', e => { if (e.target.matches(':focus-visible') && e.target !== pb) { auto = false; tour() } })
  let sxp = null; root.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') sxp = e.target.closest('.walk') ? null : [e.clientX, e.clientY] }); const up = e => { if (!sxp) return; const dx = e.clientX - sxp[0], dy = e.clientY - sxp[1]; sxp = null; if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) go(at + (dx < 0 ? 1 : -1)) }; root.addEventListener('pointerup', up)
  root.querySelectorAll('[data-hop]').forEach(b => b.addEventListener('click', () => go(at + +b.dataset.hop)))
  const face = () => { if (!dead) { plate = board(name); drawn = -1; tick() } }; document.fonts.load(`700 60px ${getComputedStyle(document.documentElement).getPropertyValue('--hf').split(',')[0]}`, name).then(face, face)
  dots[0].setAttribute('aria-current', 'true'); const ro = new ResizeObserver(size); ro.observe(cv.parentElement); const io = new IntersectionObserver(([x]) => { seen = x.isIntersecting; tour() }, { threshold: .4 }); io.observe(root); document.addEventListener('visibilitychange', tour)
  return { go, end: () => { dead = true; clearTimeout(tm); clearTimeout(hv); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', tour); cancelAnimationFrame(raf) } }
}
// शुरुआत के चार शब्द, फिर लाल बिंदु में से दुकान खुलती है। एक बार में एक ही बार।
export function opening() {
  const o = document.querySelector('#op'); if (!o) return
  let T = []; const L = [...o.querySelectorAll('p')], done = () => { T.forEach(clearTimeout); T = []; if (o.classList.contains('out')) return; const d = o.querySelector('.dot').getBoundingClientRect(); o.style.setProperty('--x', d.left + d.width / 2 + 'px'); o.style.setProperty('--y', d.top + d.height / 2 + 'px'); o.classList.add('out'); document.documentElement.classList.remove('lock'); setTimeout(() => o.remove(), 1000) }
  document.documentElement.classList.add('lock'); const at = (ms, f) => T.push(setTimeout(f, ms))
  L.forEach((p, i) => at(120 + i * 520 + (i === 3 ? 160 : 0), () => { p.classList.add('in'); if (i) L[i - 1].classList.add('dim') })); at(2950, done)
  o.addEventListener('click', done); addEventListener('keydown', done, { once: true }); addEventListener('wheel', done, { once: true, passive: true })
}
