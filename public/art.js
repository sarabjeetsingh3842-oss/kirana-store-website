import { t, un, lang } from './i18n.js'
import { TINT } from './tint.js'
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
export const money = n => { const v = Math.round((+n || 0) * 100) / 100; return (v < 0 ? '−' : '') + '₹' + Math.abs(v).toLocaleString('en-IN', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }) }
export const qty = (n, u) => u === 'किलो' && n < 1 ? `${Math.round(n * 1000)} ${un('ग्राम')}` : u === 'लीटर' && n < 1 ? `${Math.round(n * 1000)} ${un('मिली')}` : `${(+n).toLocaleString('en-IN', { maximumFractionDigits: 2 })} ${esc(un(u))}`
export const CC = { 'अनाज': '#f5a800', 'चाय-चीनी': '#c4281c', 'तेल-मसाला': '#007480', 'साबुन': '#1557c0', 'नाश्ता': '#0a7a3c', 'और सामान': '#6b3fb0' }
/** ASSET: फ़ाइलों का पता। BASE: इस दुकान का पता, जैसे /d/sharma-kirana */
export const ASSET = window.KIRANA_STATIC?.base || '', BASE = ASSET || (location.pathname.match(/^\/d\/[^/]+/) || [''])[0]

// दुकानदार की फ़ोटो हो तो वही, नहीं तो उसी पैकेट की असली फ़ोटो, नहीं तो उसी किस्म की नमूना फ़ोटो (सर्वर चुनता है)
export const real = p => p.img || (p.pic?.startsWith('pics/p/') ? p.pic : '')
const tint = p => !p.img && p.pic ? TINT[p.pic.slice(5, -5)] : ''
/** पीछे का हिस्सा हटी हुई फ़ोटो: छोटी c, बड़ी x। दुकान की अपनी फ़ोटो जैसी है वैसी */
const full = p => '23'.includes(tint(p)?.[6] || 'x')
export const src = (p, big) => p.img ? `${BASE}/img/${esc(p.img)}` : tint(p) && (!full(p) || big && tint(p)[6] === '2') ? `${ASSET}/pics/${big ? 'x' : 'c'}/${esc(p.pic.slice(5))}` : `${ASSET}/${esc(p.pic)}`
/** पैकेट का अपना रंग, साफ़ कटा (1; 5 = बिल्कुल ताज़ा पैकेट, यही सबसे आगे दिखता है), पूरी फ़ोटो (2, 3) या नहीं (0), और चौड़ाई-ऊँचाई का अनुपात */
export const hue = p => '#' + (tint(p) || CC[p.cat]?.slice(1) || '8a949c').slice(0, 6)
export const neat = p => '15'.includes(tint(p)?.[6] || 'x'), fresh = p => p.img || tint(p)?.[6] === '5', wide = p => (+tint(p)?.slice(7) || 10) / 10
export const art = (p, big) => p.img || p.pic ? `<img class="pp${full(p) ? ' full' : tint(p) ? '' : p.img ? ' own' : ' raw'}" src="${src(p, big)}" alt="" width="480" height="480" loading="${big ? 'eager' : 'lazy'}" decoding="async">` : ic('cart', 40)

const IC = { upd: 'M20 11a8 8 0 0 0-14.500-3.500L3 10M3 4v6h6M4 13a8 8 0 0 0 14.500 3.500L21 14M21 20v-6h-6', info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 11v5M12 7.600v.01', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2', globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c3 3 3.500 6 3.500 9s-.5 6-3.500 9c-3-3-3.500-6-3.500-9s.5-6 3.500-9', cart: 'M3 4h2l2.400 11h10.200L20 7H6M9 20h.01M17 20h.01', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l5 5', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', x: 'M6 6l12 12M18 6L6 18', user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21c1-5 4-6 8-6s7 1 8 6', ok: 'M5 13l4 4L19 7', wa: 'M4 20l1.300-4A8 8 0 1 1 8 18.800zM9 9c0 3 3 6 6 6l1-1.500-2-1-1 .8c-1-.4-1.800-1.200-2.200-2.200l.8-1-1-2z', back: 'M15 5l-7 7 7 7', truck: 'M2 6h12v10H2zM14 10h4l3 3v3h-7M7 19h.01M17 19h.01', store: 'M4 10v10h16V10M3 10l2-6h14l2 6zM10 20v-6h4v6', phone: 'M5 3h4l2 5-3 2c1 3 3 5 6 6l2-3 5 2v4c-9 2-18-7-16-16', del: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', print: 'M7 9V3h10v6M7 17H4V9h16v8h-3M7 14h10v7H7z', home: 'M3 11l9-8 9 8M5 10v10h14V10', list: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', book: 'M4 4h12a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3zM8 4v16', gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4', shelf: 'M3 4v17M21 4v17M3 11h18M3 19h18M7 11V6h4v5M14 19v-5h4v5', out: 'M10 4H4v16h6M9 12h12M17 8l4 4-4 4', edit: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', bell: 'M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4' }
export const ic = (n, s = 20) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IC[n]}"/></svg>`
export const wa = (m, t) => `https://wa.me/91${m}?text=${encodeURIComponent(t)}`
const loc = () => [lang + '-IN-u-nu-latn', 'hi-IN-u-nu-latn']
export const when = d => new Date(d).toLocaleString(loc(), { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true })
export async function call(url, body) {
  let r
  try { r = await fetch(BASE + '/api' + url, body == null ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) } catch { throw new Error(t('e_net')) }
  const j = await r.json().catch(() => ({})); if (!r.ok) { const x = { ...j.x }; if (x.unit) x.q = qty(x.n, x.unit); if (x.n != null) x.m = money(x.n); throw Object.assign(new Error(t(j.error || 'e_server', x)), { code: r.status }) } return j
}
let tt; export const toast = m => { const t = document.querySelector('#toast'); t.textContent = m; if (t.matches(':popover-open')) t.hidePopover(); t.showPopover(); t.className = 'on'; clearTimeout(tt); tt = setTimeout(() => { t.className = ''; t.hidePopover() }, 3500) }
// नंबर के 10 अंक पूरे होते ही WhatsApp का हरा निशान
export const waMark = '<span class="wm" data-wm></span>'
export function waCheck(input) { const el = input.closest('label')?.querySelector('[data-wm]'); if (!el) return; const d = input.value.replace(/\D/g, '').replace(/^(0|91)(?=\d{10}$)/, ''), ok = /^[6-9]\d{9}$/.test(d); el.className = 'wm' + (ok ? ' y' : ''); el.innerHTML = ok ? ic('wa', 16) + t('digits_ok') : d.length ? t('digits', { n: d.length }) : '' }
