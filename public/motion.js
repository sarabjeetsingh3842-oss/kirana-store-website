// जिस चीज़ पर कर्सर या उँगली जाए वह हिले: झुकाव, रोशनी, और दबाने पर लहर
const calm = matchMedia('(prefers-reduced-motion:reduce)'), HOT = '.cd:not(.e),.mi,.kt,.stage,.sb,.gb,.op'
export function motion() {
  let el = null, raf = 0, x = 0, y = 0
  const off = e => { e.style.removeProperty('--rx'); e.style.removeProperty('--ry'); e.classList.remove('hot') }
  const draw = () => { raf = 0; if (!el) return; const r = el.getBoundingClientRect(), a = (x - r.left) / r.width, b = (y - r.top) / r.height; el.style.setProperty('--px', a * 100 + '%'); el.style.setProperty('--py', b * 100 + '%'); el.style.setProperty('--rx', (a - .5) * 16 + 'deg'); el.style.setProperty('--ry', (.5 - b) * 12 + 'deg') }
  document.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || calm.matches) return
    const n = e.target.closest?.(HOT); if (n !== el) { if (el) off(el); el = n; n?.classList.add('hot') }
    if (el) { x = e.clientX; y = e.clientY; raf ||= requestAnimationFrame(draw) }
    const f = e.target.closest?.('.film'); if (f) { f.style.setProperty('--mx', (e.clientX / innerWidth - .5).toFixed(3)); f.style.setProperty('--my', (e.clientY / innerHeight - .5).toFixed(3)) }
  }, { passive: true })
  document.addEventListener('pointerdown', e => {
    if (calm.matches) return; const c = e.target.closest?.(HOT); if (c && e.pointerType !== 'mouse') { c.classList.add('hot'); setTimeout(() => c.classList.remove('hot'), 900) }
    const b = e.target.closest?.('.btn,.tp,.st button,.kt,.pk,.tabs button,.rl a,#bar a,.walk button,.pgc button,.gb'); if (!b || b.disabled) return
    const r = b.getBoundingClientRect(), i = document.createElement('i'), s = Math.max(r.width, r.height) * 2.2; i.className = 'rp'; i.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`; b.append(i); setTimeout(() => i.remove(), 620)
  }, { passive: true })
  // सामान के पेज पर फ़ोटो छूते ही बड़ी होकर पास आती है, फिर जिधर उँगली या कर्सर जाए उधर का हिस्सा दिखता है
  const at = (s, e) => { const r = s.getBoundingClientRect(); s.style.setProperty('--zx', (e.clientX - r.left) / r.width * 100 + '%'); s.style.setProperty('--zy', (e.clientY - r.top) / r.height * 100 + '%') }
  document.addEventListener('click', e => { const s = e.target.closest?.('[data-zoom]'); if (s) { at(s, e); s.classList.toggle('zm') } })
  document.addEventListener('pointermove', e => { const s = e.target.closest?.('.stage.zm'); if (s) at(s, e) }, { passive: true })
}
/** पेज बदलते समय सामान की फ़ोटो उड़कर बड़े पेज पर बैठती है */
export function swap(a, open) {
  if (!document.startViewTransition || calm.matches) return open()
  const im = a.closest('.cd,.mi')?.querySelector('.pic img,.tp>img'), goes = im && /\/p\//.test(a.pathname); if (goes) im.style.viewTransitionName = 'hero'
  const v = document.startViewTransition(async () => { if (goes) im.style.viewTransitionName = ''; await open(); const s = goes && document.querySelector('.stage .tilt>*'); if (s) { s.style.viewTransitionName = 'hero'; s.style.animation = 'none' } })
  v.ready.catch(() => {}); v.finished.finally(() => { const s = document.querySelector('.stage .tilt>*'); if (s) s.style.viewTransitionName = '' }).catch(() => {})
}
