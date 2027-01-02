// पहली बार खुलने पर छोटी 3D फ़िल्म: कैमरा दुकान के असली सामान के बीच से गुज़रता है, हर शेल्फ़ दिखाता है, फिर मुख्य पेज खुलता है।
// सिर्फ़ CSS 3D और एक ही चलती परत, इसलिए साधारण फ़ोन पर भी हल्की। कहीं भी छूने से आगे बढ़ जाती है।
const D = 2600, SEG = 1150, END = 1500
// पैकेट की जगह: [x, y, गहराई, घुमाव, ऊँचाई], स्क्रीन के हिस्सों में
const LAND = [[-.33, .06, 60, 24, .54], [.34, .05, 40, -24, .54], [-.2, .27, 260, 12, .36], [.21, .28, 240, -13, .36], [.44, -.24, -420, -28, .34], [-.45, -.25, -460, 28, .34]]
const PORT = [[-.26, .25, 40, 18, .27], [.27, .26, 20, -18, .27], [.02, .31, 220, 0, .25], [-.3, -.29, -200, 24, .21], [.31, -.3, -240, -24, .21], [.02, -.36, -520, 0, .18]]
const ease = x => x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2, cl = (v, a, b) => Math.max(a, Math.min(b, v))

export function opening(o, scenes, skip) {
  const root = document.documentElement, port = innerWidth < innerHeight, A = port ? PORT : LAND, W = innerWidth, H = innerHeight
  o.innerHTML = `<div class="wd">${scenes.map((s, i) => `<section class="sc" style="--k:${s.k};transform:translateZ(${-i * D - 430}px)"><i class="rg"></i><div class="tx0">${s.h}</div>${s.p.slice(0, 6).map((p, j) => { const a = A[j]; return `<img alt="" data-src="${p}" decoding="async" style="height:${Math.round(a[4] * H)}px;transform:translate(-50%,-50%) translate3d(${Math.round(a[0] * W)}px,${Math.round(a[1] * H)}px,${a[2]}px) rotateY(${a[3]}deg)">` }).join('')}</section>`).join('')}</div><div class="pr0">${scenes.map(() => '<i></i>').join('')}</div><button type="button">${skip}<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 5l7 7-7 7M13 5l7 7-7 7"/></svg></button>`
  const wd = o.firstChild, sc = [...wd.children], bars = [...o.querySelectorAll('.pr0 i')], N = sc.length, total = (N - 1) * SEG + END
  const get = i => sc[i] ? Promise.all([...sc[i].querySelectorAll('img[data-src]')].map(m => { m.src = m.dataset.src; m.removeAttribute('data-src'); return m.decode().then(() => m.classList.add('y'), () => m.remove()) })) : 0
  let raf = 0, t0 = 0, over = false, at = -1
  const done = () => { if (over) return; over = true; cancelAnimationFrame(raf); removeEventListener('keydown', done); removeEventListener('wheel', done); o.classList.add('out'); root.classList.remove('lock', 'opn'); setTimeout(() => o.remove(), 800) }
  const draw = now => {
    t0 ||= now; const t = now - t0; if (t >= total) return done()
    const i = Math.min(N - 1, Math.floor(t / SEG)), u = i === N - 1 ? .62 * (t - i * SEG) / END : (t - i * SEG) / SEG
    const z = D * (i + (u < .66 ? .155 * u / .66 : .155 + .845 * ease((u - .66) / .34)))
    if (i !== at) { at = i; get(i + 2); get(i + 3); o.style.setProperty('--k', scenes[i].k); bars.forEach((b, k) => b.className = k < i ? 'f' : k === i ? 'r' : '') }
    wd.style.transform = `rotateY(${(Math.sin(t / 800) * 3).toFixed(2)}deg) rotateX(${(Math.sin(t / 1000) * 1.4).toFixed(2)}deg) translateZ(${z.toFixed(1)}px)`
    sc.forEach((s, k) => { const d = z - k * D - 430, v = d < 0 ? cl((d + 2500) / 1100, 0, 1) : cl(1 - (d - 250) / 420, 0, 1); s.style.visibility = v ? 'visible' : 'hidden'; s.style.opacity = v.toFixed(2) })
    raf = requestAnimationFrame(draw)
  }
  root.classList.add('lock'); o.style.setProperty('--seg', SEG + 'ms'); o.style.setProperty('--end', END + 'ms')
  o.addEventListener('click', done); addEventListener('keydown', done); addEventListener('wheel', done, { passive: true })
  // पहले दो दृश्य आ जाएँ तब चले, पर कमज़ोर इंटरनेट पर ज़्यादा न रुके
  sc.forEach((s, k) => { s.style.visibility = k ? 'hidden' : 'visible' })
  Promise.race([Promise.all([get(0), get(1)]), new Promise(r => setTimeout(r, 1600))]).then(() => { if (!over) { o.classList.add('go'); raf = requestAnimationFrame(draw) } })
}
