// भाषा: स्क्रीन हिंदी में बनती है, फिर यहाँ चुनी हुई भाषा में बदलती है। सेव होने वाला डेटा नहीं बदलता।
export const LANGS = [['hi', 'हिन्दी'], ['en', 'English'], ['as', 'অসমীয়া'], ['bn', 'বাংলা'], ['brx', 'बड़ो'], ['doi', 'डोगरी'], ['gom', 'कोंकणी'], ['gu', 'ગુજરાતી'], ['kn', 'ಕನ್ನಡ'], ['ks', 'کٲشُر'], ['mai', 'मैथिली'], ['ml', 'മലയാളം'], ['mni', 'মৈতৈলোন্'], ['mr', 'मराठी'], ['ne', 'नेपाली'], ['or', 'ଓଡ଼ିଆ'], ['pa', 'ਪੰਜਾਬੀ'], ['sa', 'संस्कृतम्'], ['sat', 'ᱥᱟᱱᱛᱟᱲᱤ'], ['sd', 'سنڌي'], ['ta', 'தமிழ்'], ['te', 'తెలుగు'], ['ur', 'اردو'], ['bho', 'भोजपुरी'], ['awa', 'अवधी'], ['hne', 'छत्तीसगढ़ी'], ['raj', 'राजस्थानी'], ['bgc', 'हरियाणवी']]
const RTL = new Set(['ur', 'ks', 'sd']), HAS = /[\u0900-\u097f]/, ATTR = ['placeholder', 'aria-label', 'data-tip', 'title'], load = {}
export let lang = 'hi'
try { const l = localStorage.getItem('lang'); if (LANGS.some(x => x[0] === l)) lang = l } catch { /* सेव नहीं हो सकता */ }
/** फ़ाइल: { "हिंदी {0}": "..." }। {0} की जगह नाम, रकम या गिनती आती है। */
const dict = l => l === 'hi' ? Promise.resolve(null) : load[l] ??= fetch(`/i18n/${l}.json`).then(r => { if (!r.ok) throw 0; return r.json() }).then(build).catch(() => { delete load[l]; return null })
const rx = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
function build(o) {
  const m = new Map(Object.entries(o)), pat = []
  for (const [k, v] of m) if (/\{\d\}/.test(k)) { const ids = [...k.matchAll(/\{(\d)\}/g)].map(x => x[1]), fix = k.replace(/\{\d\}/g, ''), word = fix.split(/\s+/).filter(w => HAS.test(w)).sort((a, b) => b.length - a.length)[0]; if (word) pat.push([new RegExp('^' + k.split(/\{\d\}/).map(rx).join('(.*?)') + '$', 's'), ids, v, word, fix.length]) }
  pat.sort((a, b) => b[4] - a[4]); return { m, pat, c: new Map() }
}
function one(d, t) {
  const hit = d.m.get(t); if (hit !== undefined) return hit
  for (const [r, ids, v, w] of d.pat) { if (!t.includes(w)) continue; const x = r.exec(t); if (!x) continue; const g = {}; ids.forEach((n, i) => { g[n] = HAS.test(x[i + 1]) ? part(d, x[i + 1]) : x[i + 1] }); return v.replace(/\{(\d)\}/g, (_, n) => g[n] ?? '') }
}
/** पूरा वाक्य न मिले तो टुकड़े: "बिल 12, उधार" */
function part(d, t) { const s = t.trim(); if (!s || !HAS.test(s)) return t; const a = one(d, s); if (a !== undefined) return t.replace(s, () => a); if (s.endsWith(':')) return t.replace(s, () => part(d, s.slice(0, -1)) + ':'); const sp = /^(.*?[।?])( )(.*)$/s.exec(s) ?? /^(.*?)(, | · |: | \/ )(.*)$/s.exec(s); if (sp) return t.replace(s, () => part(d, sp[1]) + sp[2] + part(d, sp[3])); const n = /^([\d,.₹−+%\s]+)(.+)$/s.exec(s) ?? /^(.+?)([\s\d,.₹−+%]+)$/s.exec(s); if (n && n[1] && n[2]) { const b = [0, 1].map(i => HAS.test(n[i + 1]) ? part(d, n[i + 1]) : n[i + 1]).join(''); return t.replace(s, () => b) } return t }
export function tr(d, t) { if (!d || !HAS.test(t)) return t; let r = d.c.get(t); if (r === undefined) { r = part(d, t.replace(/\s+/g, ' ')); if (d.c.size > 4000) d.c.clear(); d.c.set(t, r) } return r }
let cur = null; const done = new WeakMap()
function text(n) { const v = n.nodeValue; if (!HAS.test(v) || done.get(n) === v || n.parentElement?.closest('[data-raw],script,style,textarea')) return; const r = tr(cur, v); if (r !== v) { done.set(n, r); n.nodeValue = r } }
function walk(e) {
  if (e.nodeType === 3) return text(e); if (e.nodeType !== 1 && e.nodeType !== 11) return
  const w = document.createTreeWalker(e, 5); let n = w.currentNode; while (n) { if (n.nodeType === 3) text(n); else if (n.getAttribute) for (const a of ATTR) { const v = n.getAttribute(a); if (v && HAS.test(v) && done.get(n)?.[a] !== v) { const r = tr(cur, v); if (r !== v) { done.set(n, { ...done.get(n), [a]: r }); n.setAttribute(a, r) } } } n = w.nextNode() }
}
const ob = new MutationObserver(l => { for (const m of l) if (m.type === 'childList') m.addedNodes.forEach(walk); else if (m.type === 'characterData') text(m.target) })
export async function startLang() { document.documentElement.lang = lang; document.documentElement.dir = RTL.has(lang) ? 'rtl' : 'ltr'; if (lang === 'hi') return; cur = await dict(lang); if (!cur) return; walk(document.body); ob.observe(document.body, { childList: true, subtree: true, characterData: true }) }
export function setLang(l) { if (!LANGS.some(x => x[0] === l)) return; localStorage.setItem('lang', l); location.reload() }
/** किसी और की भाषा में लिखना, जैसे ग्राहक को संदेश। एक-एक लाइन बदलती है, {name} जैसे निशान वही रहते हैं। */
export async function trTo(l, t) { const d = await dict(l || 'hi'); return d ? t.split('\n').map(x => d.m.get(x) ?? x).join('\n') : t }
/** छपने वाला कागज़ */
export function trHtml(h) { if (!cur) return h; const x = new DOMParser().parseFromString(h, 'text/html'); walk(x.documentElement); return '<!DOCTYPE html>' + x.documentElement.outerHTML }
export const langSel = id => `<label class="lang" data-raw><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg><select id="${id}" aria-label="भाषा, Language">${LANGS.map(([c, n]) => `<option value="${c}"${c === lang ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`
if (typeof document !== 'undefined') document.addEventListener('change', e => { if (e.target.closest?.('.lang')) setLang(e.target.value) })
