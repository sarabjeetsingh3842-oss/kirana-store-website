// होम पेज की शुरुआत: दुकान के असली पैकेट रोशनी वाले मंच पर खड़े। शेल्फ़ का नाम छूते ही उसका सामान आता है।
const STAY = 6000
export function film(root) {
  const caps = [...root.querySelectorAll('.cap')], dots = [...root.querySelectorAll('.walk button[data-stop]')], pb = root.querySelector('[data-tour]'), N = caps.length
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, lite = navigator.connection?.saveData || calm
  let at = 0, dead = false, auto = !lite && N > 1, seen = true, tm = 0
  const load = i => Promise.all([...caps[i].querySelectorAll('img[data-src]')].map(m => { m.src = m.dataset.src; m.removeAttribute('data-src'); return m.decode().catch(() => {}) }))
  const show = async i => { await load(i); if (dead || at !== i) return; caps.forEach((c, k) => { c.classList.toggle('on', k === i); c.inert = k !== i }); root.style.setProperty('--sc', caps[i].style.getPropertyValue('--sc')); if (!lite) setTimeout(() => dead || load((i + 1) % N), 1200) }
  function to(i) { at = i = (i + N) % N; dots.forEach((d, k) => d.toggleAttribute('aria-current', k === i)); show(i); tour() }
  // अपने आप सैर: छूते ही रुक जाती है
  function tour() { clearTimeout(tm); root.classList.toggle('auto', auto); pb?.setAttribute('aria-pressed', String(auto)); if (auto && seen && !dead && !document.hidden) { dots.forEach(d => d.style.setProperty('--t', STAY + 'ms')); tm = setTimeout(() => document.documentElement.classList.contains('lock') || root.querySelector('.grp:hover') ? tour() : to(at + 1), STAY) } }
  const go = i => { auto = false; to(i) }
  let hv = 0, hi = -1
  dots.forEach((d, i) => { d.addEventListener('click', () => go(i)); d.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || i === at || hi === i || !(e.movementX || e.movementY)) return; hi = i; clearTimeout(hv); hv = setTimeout(() => { hi = -1; go(i) }, 130) }); d.addEventListener('pointerleave', () => { clearTimeout(hv); hi = -1 }) })
  pb?.addEventListener('click', () => { auto = !auto; if (auto) to(at + 1); else tour() })
  root.addEventListener('focusin', e => { if (e.target.matches(':focus-visible') && e.target !== pb) { auto = false; tour() } })
  let sxp = null; root.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') sxp = e.target.closest('.walk') ? null : [e.clientX, e.clientY] }); root.addEventListener('pointerup', e => { if (!sxp) return; const dx = e.clientX - sxp[0], dy = e.clientY - sxp[1]; sxp = null; if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) go(at + (dx < 0 ? 1 : -1)) })
  const io = new IntersectionObserver(([x]) => { seen = x.isIntersecting; tour() }, { threshold: .4 }); io.observe(root); document.addEventListener('visibilitychange', tour); to(0)
  return { go, end: () => { dead = true; clearTimeout(tm); clearTimeout(hv); io.disconnect(); document.removeEventListener('visibilitychange', tour) } }
}
// शुरुआत के चार शब्द, फिर लाल बिंदु में से दुकान खुलती है। एक बार में एक ही बार।
export function opening() {
  const o = document.querySelector('#op'); if (!o) return
  let T = []; const L = [...o.querySelectorAll('p')], done = () => { T.forEach(clearTimeout); T = []; if (o.classList.contains('out')) return; const d = o.querySelector('.dot').getBoundingClientRect(); o.style.setProperty('--x', d.left + d.width / 2 + 'px'); o.style.setProperty('--y', d.top + d.height / 2 + 'px'); o.classList.add('out'); document.documentElement.classList.remove('lock'); setTimeout(() => o.remove(), 1000) }
  document.documentElement.classList.add('lock'); const at = (ms, f) => T.push(setTimeout(f, ms))
  L.forEach((p, i) => at(120 + i * 520 + (i === 3 ? 160 : 0), () => { p.classList.add('in'); if (i) L[i - 1].classList.add('dim') })); at(2950, done)
  o.addEventListener('click', done); addEventListener('keydown', done, { once: true }); addEventListener('wheel', done, { once: true, passive: true })
}
