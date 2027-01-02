// नक्शा: ऑर्डर करते समय घर की जगह, और डिलीवरी वाले की चलती लोकेशन। Leaflet तभी आता है जब नक्शा चाहिए।
import { ASSET, ic, call } from './art.js'
import { t } from './i18n.js'
let L, lib
const leaflet = () => lib ||= new Promise((ok, no) => {
  const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = ASSET + '/leaflet/leaflet.css'; document.head.append(c)
  const s = document.createElement('script'); s.src = ASSET + '/leaflet/leaflet.js'; s.onload = () => { L = window.L; ok() }; s.onerror = () => { lib = null; s.remove(); no(new Error('map')) }; document.head.append(s)
})
const pin = (k, i, txt) => L.divIcon({ className: 'mk ' + k, html: `<span>${ic(i, 20)}</span>`, iconSize: [40, 40], iconAnchor: k === 'rid' ? [20, 20] : [20, 44] })
const make = (el, tile, o) => {
  const m = L.map(el, { zoomControl: false, attributionControl: false, scrollWheelZoom: false, ...o })
  L.control.zoom({ position: 'topright' }).addTo(m); L.control.attribution({ prefix: false, position: 'bottomleft' }).addTo(m)
  L.tileLayer(tile, { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>' }).addTo(m); return m
}
// ---------- घर की जगह ----------
export const here = () => new Promise((ok, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => ok([p.coords.latitude, p.coords.longitude]), no, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }) : no(new Error('geo')))
export async function pick(el, tile, at, shop, set) {
  await leaflet(); if (!el.isConnected) return
  const m = make(el, tile), p = at || shop, k = L.marker(p || [22.8, 79.5], { icon: pin('hm', 'home'), draggable: true, keyboard: false })
  m.setView(p || [22.8, 79.5], at ? 17 : shop ? 14 : 5); if (at) k.addTo(m)
  const put = x => { k.setLatLng(x).addTo(m); set([x.lat, x.lng]) }
  k.on('dragend', () => put(k.getLatLng())); m.on('click', e => put(e.latlng)); return m
}
// ---------- चलती लोकेशन ----------
const R = Math.PI / 180, km = (a, b) => { const x = Math.sin((b[0] - a[0]) * R / 2) ** 2 + Math.cos(a[0] * R) * Math.cos(b[0] * R) * Math.sin((b[1] - a[1]) * R / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)) }
// सड़क सीधी नहीं होती, इसलिए सीधी दूरी × 1.35। चाल: पिछले 5 मिनट की, वरना 18 किमी/घंटा।
export function eta(k, home) {
  if (!home || k.lat == null) return null
  const d = km([k.lat, k.lng], home) * 1.35, T = (k.trail || []).filter(p => p[2] > k.now / 1000 - 300); let v = 18
  if (T.length > 3) { let s = 0; for (let i = 1; i < T.length; i++) s += km(T[i - 1], T[i]); const h = (T.at(-1)[2] - T[0][2]) / 3600; if (h > .015) v = Math.min(40, Math.max(10, s / h)) }
  return { d, min: Math.max(1, Math.ceil(d / v * 60 + .5)) }
}
const box = document.createElement('div'); box.className = 'mp'
let map, id, K = {}, line, raf, moved = false, timer, state, gone = false
const fit = () => { const a = Object.values(K).filter(x => map.hasLayer(x)).map(x => x.getLatLng()); if (a.length > 1) map.fitBounds(L.latLngBounds(a), { padding: [46, 46], maxZoom: 17 }); else if (a.length) map.setView(a[0], 16) }
const glide = (k, to) => {
  cancelAnimationFrame(raf); const a = k.getLatLng(), t0 = performance.now(), far = a.distanceTo(to) > 1500 || matchMedia('(prefers-reduced-motion:reduce)').matches; if (far) return k.setLatLng(to)
  const go = n => { const p = Math.min(1, (n - t0) / 4600); k.setLatLng([a.lat + (to[0] - a.lat) * p, a.lng + (to[1] - a.lng) * p]); if (p < 1) raf = requestAnimationFrame(go) }; raf = requestAnimationFrame(go)
}
const nice = d => new Intl.NumberFormat('en-IN', { maximumFractionDigits: d < 10 ? 1 : 0 }).format(Math.max(.1, d))
function words(o, k) {
  const e = document.querySelector('#lt'); if (!e) return
  const age = k?.at ? Math.floor((k.now - new Date(k.at)) / 60e3) : null, g = k && o.status === 'out' && !o.near ? eta(k, o.spot) : null
  const live = age != null && age < 1
  e.innerHTML = o.near ? '' : g ? `${live ? `<b>${t('rd_eta', { n: g.min })}</b>` : ''}<span>${t('rd_km', { n: nice(g.d) })}</span>` : ''
  const s = document.querySelector('#ls'); s.className = live ? 'lv on' : 'lv'; s.textContent = age == null ? t('rd_wait') : live ? t('rd_live') : t('rd_seen', { n: age })
}
async function draw(o, tile, shop, k) {
  state = k; words(o, k); const has = k?.lat != null, slot = document.querySelector('#lm'); if (!slot) return
  slot.hidden = !has; if (!has) return
  await leaflet(); if (!slot.isConnected) return
  if (id !== o.id) { map?.remove(); map = null; id = o.id; K = {}; line = null; moved = false }
  if (box.parentElement !== slot) { slot.append(box); map?.invalidateSize() }
  const first = !map, at = [k.lat, k.lng]
  if (first) { map = make(box, tile); map.setView(at, 15); map.on('dragstart', () => { moved = true }); box.addEventListener('wheel', () => { moved = true }, { passive: true }); if (shop) K.shop = L.marker(shop, { icon: pin('sp', 'store'), keyboard: false }).addTo(map); if (o.spot) K.home = L.marker(o.spot, { icon: pin('hm', 'home'), keyboard: false }).addTo(map) }
  K.rider ? glide(K.rider, at) : K.rider = L.marker(at, { icon: pin('rid', 'truck'), zIndexOffset: 500, keyboard: false }).addTo(map)
  const T = (k.trail || []).map(p => [p[0], p[1]]); if (T.length) { line ? line.setLatLngs(T) : line = L.polyline(T, { color: '#1464d2', weight: 5, opacity: .75, lineCap: 'round' }).addTo(map) } else if (line) { line.remove(); line = null }
  if (first || !moved) fit()
}
export const following = o => !!o && !!o.rider && o.mode === 'delivery' && ['accepted', 'packed', 'out'].includes(o.status)
// get(): अभी खुला ऑर्डर। changed(): दुकान की तरफ़ से कुछ बदला, पेज नया बनाओ।
export function follow(get, tile, shop, changed) {
  clearTimeout(timer); const o = get(); if (!following(o)) { if (id) { map?.remove(); map = null; id = null } return }
  if (state && id === o.id) draw(o, tile, shop, state).catch(() => {})
  else words(o, null)
  const tick = async () => {
    const c = get(); if (c?.id !== o.id || !following(c)) return
    if (!document.hidden && !gone) { gone = true; try { const k = await call(`/orders/${o.id}/track`), n = get(); if (n?.id === o.id) { if (k.status !== n.status || k.near !== n.near) changed(); else await draw(n, tile, shop, k) } } catch { if (state) words(get() || o, { ...state, now: Date.now() }) } finally { gone = false } }
    clearTimeout(timer); timer = setTimeout(tick, 5000)
  }
  timer = setTimeout(tick, state && id === o.id ? 3000 : 0)
}
