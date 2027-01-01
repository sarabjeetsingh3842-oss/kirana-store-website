// होम पेज की शुरुआत: असली दुकान और सामान की बड़ी तस्वीरें, एक के बाद एक। शेल्फ़ का नाम छूते ही उसकी तस्वीर आती है।
const STOPS = 8, STAY = 5200
// src(नाम, आकार) तस्वीर का पता देता है। पहली तस्वीर हर डिज़ाइन की अपनी है, बाकी सबकी एक: public/pics/h
export function film(root, src, theme) {
  const box = root.querySelector('.scr'), caps = [...root.querySelectorAll('.cap')], dots = [...root.querySelectorAll('.walk button[data-stop]')], pb = root.querySelector('[data-tour]')
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, lite = navigator.connection?.saveData || calm, L = []
  let at = 0, dead = false, auto = !lite, seen = true, tm = 0, want = 0, set = ''
  const load = i => L[i] || (L[i] = new Promise(ok => { const m = new Image(); m.alt = ''; m.decoding = 'async'; m.className = 'sl sl' + i; m.onload = async () => { await m.decode?.().catch(() => {}); ok(m) }; m.onerror = () => { L[i] = null; ok(null) }; m.src = src(i ? 's' + i : theme, set) }))
  const show = async i => { want = i; const m = await load(i); if (dead || want !== i || !m) return; if (!m.isConnected) box.append(m); m.offsetWidth; box.querySelectorAll('.sl').forEach(x => x.classList.toggle('on', x === m)); root.classList.add('ready'); if (!lite) load((i + 1) % STOPS) }
  function size() { const r = box.getBoundingClientRect(), s = r.width / r.height < .85 ? 'p' : 'd'; if (s === set) return; set = s; L.length = 0; box.replaceChildren(); show(at) }
  function to(i) {
    i = (i + STOPS) % STOPS; at = i; dots.forEach((d, k) => d.toggleAttribute('aria-current', k === i)); const b = dots[i], r = b.parentElement; if (r.scrollWidth > r.clientWidth) r.scrollTo({ left: b.offsetLeft - (r.clientWidth - b.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' })
    caps.forEach((c, k) => { c.classList.toggle('on', k === i); c.inert = k !== i }); show(i); tour()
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
  dots[0].setAttribute('aria-current', 'true'); const ro = new ResizeObserver(size); ro.observe(box); const io = new IntersectionObserver(([x]) => { seen = x.isIntersecting; tour() }, { threshold: .4 }); io.observe(root); document.addEventListener('visibilitychange', tour)
  return { go, end: () => { dead = true; clearTimeout(tm); clearTimeout(hv); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', tour) } }
}
// शुरुआत के चार शब्द, फिर लाल बिंदु में से दुकान खुलती है। एक बार में एक ही बार।
export function opening() {
  const o = document.querySelector('#op'); if (!o) return
  let T = []; const L = [...o.querySelectorAll('p')], done = () => { T.forEach(clearTimeout); T = []; if (o.classList.contains('out')) return; const d = o.querySelector('.dot').getBoundingClientRect(); o.style.setProperty('--x', d.left + d.width / 2 + 'px'); o.style.setProperty('--y', d.top + d.height / 2 + 'px'); o.classList.add('out'); document.documentElement.classList.remove('lock'); setTimeout(() => o.remove(), 1000) }
  document.documentElement.classList.add('lock'); const at = (ms, f) => T.push(setTimeout(f, ms))
  L.forEach((p, i) => at(120 + i * 520 + (i === 3 ? 160 : 0), () => { p.classList.add('in'); if (i) L[i - 1].classList.add('dim') })); at(2950, done)
  o.addEventListener('click', done); addEventListener('keydown', done, { once: true }); addEventListener('wheel', done, { once: true, passive: true })
}
