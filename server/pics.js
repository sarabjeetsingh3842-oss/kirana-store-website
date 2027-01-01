// हर सामान की असली फ़ोटो। पहले उसी पैकेट की (pics/p), नहीं तो उसी किस्म की नमूना फ़ोटो (pics/k)।
// दुकानदार की चढ़ाई फ़ोटो इन दोनों से पहले दिखती है। नियम: data/pics.txt, पूरी सूची: public/pics.json
import fs from 'node:fs'
import { dress } from '../public/look.js'
const at = f => new URL('../' + f, import.meta.url), key = n => n.toLowerCase().replace(/\s+/g, ' ').trim()
const bare = n => key(n).replace(/\b\d+(\.\d+)?\s?(kg|g|gm|ml|l|ltr|pcs|pc|m|pack)\b|\brs\.? ?\d+( pack)?\b|\b(pouch|pack|packet)\b/g, ' ').replace(/\s+/g, ' ').trim()
const ALL = new Map(Object.entries(JSON.parse(fs.readFileSync(at('public/pics.json'), 'utf8')))), BARE = new Map()
for (const [n, v] of ALL) if (v.startsWith('pics/p/') && !BARE.has(bare(n))) BARE.set(bare(n), v)
const KIND = { baby: 'babycream', pads: 'pad', mosq: 'mosquito', clean: 'floorclean', dish: 'dishgel', wash: 'powder', teeth: 'toothpaste', hair: 'shampoo', soap: 'soap', skin: 'bodycream', oil: 'oil', ghee: 'ghee', pickle: 'pickle', sauce: 'ketchup', tea: 'chai', coffee: 'coffee', sweet0: 'sugar', health: 'choco', honey: 'honey', noodle: 'noodles', soup: 'soup', salt: 'salt', water: 'water', cold: 'cola', choc: 'choc', bisc: 'biscuit', namkeen: 'namkeen', dairy: 'milk', mix: 'gulabjamun', cereal: 'muesli', nuts: 'almond', atta: 'atta', rice: 'basmati', dal: 'toor', masala: 'masala', pooja: 'incense', power: 'bulb', paper: 'napkin', desk: 'notebook', med: 'pills', veg: 'aloo' }
const CAT = { 'अनाज': 'atta', 'चाय-चीनी': 'chai', 'तेल-मसाला': 'masala', 'नाश्ता': 'biscuit', 'साबुन': 'soap', 'और सामान': 'candle' }
const RULES = fs.readFileSync(at('data/pics.txt'), 'utf8').split('\n').filter(l => l && l[0] !== '#').map(l => {
  const i = l.indexOf(':'); let kind = '', q = l.slice(i + 1).replace(/^ /, ''); q = q.replace(/\$?&(wash|powder|skin|lal|kagaz|zz)$|\$?&\((.*)\)$/, (m, a, b) => { kind = a || b; return '' })
  return { k: l.slice(0, i).split('>').pop(), re: new RegExp('(?:^| )(?:' + q + ')', 'i'), kind, same: ['wash', 'skin'].includes(kind), also: kind && new RegExp(kind, 'i') }
})
const ALIAS = { cerealbowl: 'kheer', kashmirichilli: 'kashmiri', gudpaste: 'paste', vaporub: 'bodycream', lipbalm: 'jelly', babyoil: 'oil', schezwan: 'redchutney' }, HAVE = new Set(fs.readdirSync(at('public/pics/k')).map(f => f.replace('.webp', '')))
const general = (n, cat) => {
  const p = dress({ name: n, en: n, icon: 'box', color: '#6d7fa8' }), s = ' ' + n.toLowerCase(), r = RULES.find(r => r.re.test(s) && (!r.kind || (r.same ? p.kind === r.kind : r.also.test(s)))), k = r && (ALIAS[r.k] || r.k)
  return 'pics/k/' + [k, KIND[p.kind], CAT[cat], 'atta'].find(x => HAVE.has(x)) + '.webp'
}
const MEMO = new Map()
export function picOf(name, en, cat) {
  const m = name + '|' + en + '|' + cat; let v = MEMO.get(m); if (v) return v
  v = ALL.get(key(name)) || ALL.get(key(en || '')) || BARE.get(bare(name)) || (en && BARE.get(bare(en))) || general(en || name, cat)
  if (MEMO.size > 20000) MEMO.clear(); MEMO.set(m, v); return v
}
