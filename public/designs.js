// आठ डिज़ाइन। दुकान जुड़ते ही एक मिलता है, सॉफ्टवेयर से बदला जा सकता है। वेबसाइट और सर्वर दोनों इसे पढ़ते हैं।
// h: शुरुआत का पर्दा, k: सामान का कार्ड, w: शेल्फ़ की दीवार, o: पेज का क्रम
export const DESIGNS = {
  bazaar: { n: 'बाज़ार', color: 'd3202a', night: '#04151a', teal: '#0c3f47', y: '#ffc23d', bg: '#ffffff', sf: '#eef4f4', h: 'split', k: 'fill', w: 'tile', o: ['day', 'wall', 'deal'] },
  haveli: { n: 'हवेली', color: '9c1f2e', night: '#1f080b', teal: '#4d141c', y: '#e9b44c', bg: '#fdf8ef', sf: '#f6ecdb', h: 'mid', k: 'arch', w: 'arch', o: ['wall', 'day', 'deal'] },
  bagh: { n: 'बाग़', color: '1e7a3c', night: '#07190d', teal: '#1b4a29', y: '#ffc65a', bg: '#f2f7ee', sf: '#e3eedc', h: 'panel', k: 'lift', w: 'disc', o: ['day', 'deal', 'wall'] },
  neel: { n: 'नील', color: '2446c8', night: '#070c24', teal: '#14205c', y: '#ffcb2e', bg: '#ffffff', sf: '#eef1fb', h: 'split', k: 'line', w: 'row', o: ['deal', 'day', 'wall'] },
  kesar: { n: 'केसर', color: 'e06a00', night: '#211002', teal: '#5b2506', y: '#ffc04d', bg: '#fffaf1', sf: '#fbeed9', h: 'split', k: 'vivid', w: 'disc', o: ['day', 'wall', 'deal'] },
  gulab: { n: 'गुलाब', color: 'c2256b', night: '#220a18', teal: '#571a3d', y: '#ffb3c9', bg: '#fff6f8', sf: '#fbe6ed', h: 'panel', k: 'arch', w: 'tile', o: ['wall', 'deal', 'day'] },
  sona: { n: 'सोना', color: 'c9973a', night: '#0b0b0c', teal: '#1c1b1d', y: '#e3bb68', bg: '#121213', sf: '#1e1e20', h: 'mid', k: 'dark', w: 'row', o: ['day', 'wall', 'deal'] },
  chandni: { n: 'चाँदनी', color: '0b6e8f', night: '#0c1f2a', teal: '#17475c', y: '#9fdcf0', bg: '#ffffff', sf: '#f0f5f7', h: 'panel', k: 'line', w: 'arch', o: ['day', 'wall', 'deal'] }
}
const rgb = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)), lum = h => rgb(h).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0)
const con = (a, b) => { const x = lum(a) + .05, y = lum(b) + .05; return x > y ? x / y : y / x }, mix = (h, to, k) => rgb(h).map((v, i) => Math.round(v + (rgb(to)[i] - v) * k).toString(16).padStart(2, '0')).join('')
/** दुकान का चुना रंग हर जगह पढ़ने लायक रहे: बटन के अक्षर सफ़ेद या काले, सफ़ेद पर वही रंग गहरा। */
export function look(key, color) {
  const k = Object.hasOwn(DESIGNS, key) ? key : 'bazaar', d = DESIGNS[k], c = /^[0-9a-f]{6}$/i.test(color || '') ? color.toLowerCase() : d.color, bg = d.bg.slice(1), dark = lum(bg) < .2
  const on = con(c, 'ffffff') >= 4.3 ? 'ffffff' : '150d06'; let tx = c; for (let i = 0; i < 12 && con(tx, bg) < 4.6; i++) tx = mix(tx, dark ? 'ffffff' : '000000', .12)
  let lt = c; for (let i = 0; i < 12 && con(lt, 'ffffff') < 4.6; i++) lt = mix(lt, '000000', .12)
  return { k, d, c, style: `--night:${d.night};--teal:${d.teal};--y:${d.y};--bg:${d.bg};--sf:${d.sf};--rd:#${c};--rd2:#${mix(c, on === 'ffffff' ? '000000' : 'ffffff', .16)};--on:#${on};--rt:#${tx};--rw:#${lt}` }
}
