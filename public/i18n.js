// भाषाएँ। शब्द lang/<कोड>.json में हैं। सामान के नाम उसी भाषा की लिपि में बदल जाते हैं, या अंग्रेज़ी में।
export const LANGS = { hi: 'हिन्दी', en: 'English', as: 'অসমীয়া', bn: 'বাংলা', brx: 'बड़ो', doi: 'डोगरी', gu: 'ગુજરાતી', kn: 'ಕನ್ನಡ', ks: 'کٲشُر', kok: 'कोंकणी', mai: 'मैथिली', ml: 'മലയാളം', mni: 'মৈতৈলোন্', mr: 'मराठी', ne: 'नेपाली', or: 'ଓଡ଼ିଆ', pa: 'ਪੰਜਾਬੀ', sa: 'संस्कृतम्', sat: 'ᱥᱟᱱᱛᱟᱲᱤ', sd: 'سنڌي', ta: 'தமிழ்', te: 'తెలుగు', ur: 'اردو' }
const ROOT = window.KIRANA_STATIC?.base || '', BLOCK = { as: 0x80, bn: 0x80, mni: 0x80, pa: 0x100, gu: 0x180, or: 0x200, ta: 0x280, te: 0x300, kn: 0x380, ml: 0x400 }
const KEEP = ['hi', 'mr', 'ne', 'sa', 'mai', 'kok', 'doi', 'brx'], RTL = ['ur', 'ks', 'sd']
let D = {}
export let lang = 'hi'
const save = v => { try { return v ? localStorage.setItem('kirana-lang', v) : localStorage.getItem('kirana-lang') } catch { return null } }
export const chosen = () => { const c = save(); return LANGS[c] ? c : null }
export async function setLang(c, keep) {
  if (!LANGS[c]) c = 'hi'
  const r = await fetch(`${ROOT}/lang/${c}.json`); if (!r.ok) throw new Error('lang'); D = await r.json(); lang = c; if (keep) save(c)
  const h = document.documentElement; h.lang = c; h.dir = RTL.includes(c) ? 'rtl' : 'ltr'; h.classList.toggle('dv', KEEP.includes(c) || c === 'en')
}
export const t = (k, v) => (D[k] ?? k).replace(/\{(\w+)\}/g, (m, n) => v && n in v ? v[n] : m)
export const has = k => k in D
// देवनागरी से दूसरी भारतीय लिपि: यूनिकोड में अक्षर एक ही क्रम में हैं। जो अक्षर उस लिपि में नहीं, उसका पास वाला।
const NEAR = { ta: { 'ख': 'क', 'ग': 'क', 'घ': 'क', 'छ': 'च', 'झ': 'ज', 'ठ': 'ट', 'ड': 'ट', 'ढ': 'ट', 'थ': 'त', 'द': 'त', 'ध': 'त', 'फ': 'प', 'ब': 'प', 'भ': 'प', 'श': 'ச', 'ृ': 'ிரு', 'ः': '', 'ँ': 'ன்' }, bn: { 'व': 'ব', 'ळ': 'ল' }, as: { 'व': 'ৱ', 'र': 'ৰ', 'ळ': 'ল' }, mni: { 'व': 'ৱ', 'ळ': 'ল' }, pa: { 'ष': 'ਸ਼', 'श': 'ਸ਼', 'ृ': '੍ਰਿ', 'ळ': 'ਲ' }, or: { 'व': 'ୱ' } }
const cut = { te: 1, kn: 1, ml: 1, ta: 1, gu: 1 }
const NASAL = [[/ं(?=[कखगघ])/g, 'ङ्'], [/ं(?=[चछजझ])/g, 'ञ्'], [/ं(?=[टठडढ])/g, 'ण्'], [/ं(?=[तथदध])/g, 'न्'], [/ं(?=[पफबभम])/g, 'म्']]
function script(s) {
  const o = BLOCK[lang], near = NEAR[lang] || {}, south = ['ta', 'te', 'kn', 'ml'].includes(lang), R = (a, b) => { s = s.replace(a, b) }
  s = s.normalize('NFD'); R(/ऑ/g, 'ओ'); R(/ॉ/g, south ? 'ा' : 'ो'); R(/ऍ/g, 'ए'); R(/ॅ/g, 'े'); if (cut[lang]) R(/़/g, '')
  if (south) R(/([क-ह])(?![ऀ-ॣ])/g, '$1्') // दक्षिण की लिपियों में आखिरी अक्षर आधा लिखा जाता है
  if (o === 0x80 || ['or', 'ml', 'ta'].includes(lang)) for (const [a, b] of NASAL) R(a, b)
  if (lang === 'ta') R(/ं/g, 'न्'); if (['ml', 'te', 'kn'].includes(lang)) R(/ँ/g, 'ं')
  if (o === 0x80) R(/([ऀ-ॣ])(?<!्)य/g, '$1य़')
  if (lang === 'pa') { R(/([िुू]|[क-ह])ं/g, '$1ੰ'); R(/्य/g, 'िआ'.slice(0, 1) + 'य'); R(/्(?![रहव])/g, '') }
  return [...s].map(c => { const m = near[c]; if (m !== undefined) return /[ऀ-ॿ]/.test(m) ? String.fromCharCode(m.charCodeAt(0) + o) : m; const n = c.charCodeAt(0); return n >= 0x900 && n < 0x964 ? String.fromCharCode(n + o) : c }).join('').replace(/(?<=[஀-௿])ந(?!்?த)/g, 'ன').normalize('NFC')
}
/** सामान का नाम ग्राहक की भाषा में */
export const pn = p => KEEP.includes(lang) || !/[ऀ-ॿ]/.test(p.name) ? p.name : BLOCK[lang] ? script(p.name) : p.en || p.name
const U = { 'किलो': 'u_kg', 'ग्राम': 'u_g', 'लीटर': 'u_l', 'मिली': 'u_ml', 'पैकेट': 'u_pkt', 'नग': 'u_pc', 'बोतल': 'u_btl', 'दर्जन': 'u_doz', 'मीटर': 'u_m' }
export const un = u => U[u] ? t(U[u]) : u
