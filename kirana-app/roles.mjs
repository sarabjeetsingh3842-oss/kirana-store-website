// अपने आप बना है। मूल फ़ाइल: ऐप का src/core/roles.ts
/**
 * किस रोल में क्या-क्या। मालिक रोल बनाते हैं; यही नियम ऐप और सर्वर दोनों लगाते हैं,
 * ताकि कर्मचारी के फ़ोन पर वही डेटा पहुँचे और वही काम चले जो उसके रोल में है।
 */
                                
import { BAND } from './sync.mjs'
                                               
                                                               
/** [चाबी, नाम, समझ] */
export const PERMS                                                 = [
  ['cart', 'बिक्री', [['sale', 'नया बिल बनाना', 'बेचना और बिल छापना या भेजना'], ['disc', 'छूट देना और भाव बदलना', 'बिल बनाते समय'], ['ret', 'सामान वापस लेना', 'पुराने बिल से वापसी'], ['bills', 'पुराने बिल देखना', 'दुकान के सारे बिल']]],
  ['bell', 'ऑनलाइन दुकान', [['ord', 'ऑर्डर पैक करना और पहुँचाना', 'पता, फ़ोन और पहुँचने की फ़ोटो'], ['ordok', 'ऑर्डर स्वीकार या मना करना', 'नए ऑर्डर और पेमेंट देखना'], ['web', 'वेबसाइट बदलना', 'डिज़ाइन, फ़ोटो और डिलीवरी']]],
  ['shelf', 'स्टॉक और खरीद', [['stock', 'स्टॉक देखना', 'क्या बचा और क्या कम है'], ['add', 'स्टॉक चढ़ाना और भाव बदलना', 'खरीद भाव भी दिखेगा'], ['label', 'बारकोड लेबल छापना', ''], ['buy', 'खरीद और सप्लायर खाता', 'खरीद भाव भी दिखेगा']]],
  ['book', 'पैसा और हिसाब', [['khata', 'ग्राहक उधार और रिमाइंडर', 'उधार लिखना, पैसा जमा करना'], ['cash', 'गल्ला और खर्च', ''], ['rep', 'रिपोर्ट और मुनाफ़ा', 'होम पेज भी दिखेगा']]],
]
export const ALL = PERMS.flatMap(g => g[2].map(p => p[0]))
export const ROLES            = [
  { id: 'mgr', n: 'मैनेजर', p: ALL },
  { id: 'cash', n: 'कैशियर', p: ['sale', 'ret', 'bills', 'khata', 'ord', 'ordok'] },
  { id: 'stk', n: 'स्टॉक वाला', p: ['stock', 'add', 'label', 'buy'] },
  { id: 'dlv', n: 'डिलीवरी वाला', p: ['ord'] },
]
/** 2.3 से पहले जुड़े कर्मचारी */
const OLD                           = { 'सिर्फ़ बिल': ['sale', 'disc', 'ret', 'bills', 'khata', 'ord', 'ordok'], 'बिल और स्टॉक': ['sale', 'disc', 'ret', 'bills', 'khata', 'ord', 'ordok', 'add', 'stock', 'label', 'buy'], 'सब कुछ': ALL }
export const rolesOf = (shop                             )            => Array.isArray(shop?.roles) ? (shop.roles             ).filter(r => r && typeof r.id === 'string' && Array.isArray(r.p)) : ROLES
export const roleName = (shop                                        , r        ) => rolesOf(shop).find(x => x.id === r)?.n ?? (Object.hasOwn(OLD, r) ? r : 'रोल नहीं चुना')
export const permsOf = (shop                                        , r        )              => {
  const p = new Set((rolesOf(shop).find(x => x.id === r)?.p ?? (Object.hasOwn(OLD, r) ? OLD[r] : [])).filter(k => ALL.includes(k))); if (p.has('ordok')) p.add('ord'); if (p.has('add')) p.add('stock'); return p
}
export const hasAny = (p             , ...k          ) => k.some(x => p.has(x))
/** खरीद भाव किसे दिखे */
export const seesCost = (p             ) => hasAny(p, 'add', 'buy', 'rep')
const PAGE                           = { home: ['rep'], buys: ['buy'], sup: ['buy'], rem: ['khata'], dev: ['sale', 'label'], set: [], team: [] }
export const seesPage = (p             , page        ) => hasAny(p, ...(PAGE[page] ?? [page]))

/** दुकान की वे सेटिंग जो छापने वाला बदल सकता है */
const PRN = ['lsz', 'lsh', 'lmrp', 'pr'], num = (x         ) => Number(x) || 0
/** क्या यह बदलाव इस रोल में हो सकता है। बिना नेट बना बिल कभी नहीं रुकता, भले ही रोल बाद में बदल गया हो। */
export function okOp(p             , o    , old                        )          {
  if (o.k === 'd' || o.s === 'T') return false
  if (o.k === 'n') {
    if (old) return false; const d = o.d
    if (o.s === 'B') return Array.isArray(d.it); if (o.s === 'C') return ledOK(p, d.L); if (o.s === 'P') return hasAny(p, 'add', 'buy'); if (o.s === 'V' || o.s === 'U') return p.has('buy')
    if (o.s === 'K') return num(d.in) >= 0 && (num(d.out) === 0 || num(d.out) > 0 && hasAny(p, 'cash', 'ret', 'buy')); return o.s === 'R' && p.has('khata')
  }
  const set = Object.keys(o.set ?? {}), inc = Object.keys(o.inc ?? {})
  if (o.s === 'P') return !o.add && inc.every(k => k === 'st') && (!set.length || hasAny(p, 'add', 'buy'))
  if (inc.length) return false
  if (o.s === 'M') return o.id === 'shop' && !o.add && set.every(k => PRN.includes(k)) && hasAny(p, 'sale', 'label')
  if (o.s === 'C') return ledOK(p, o.add) && !set.includes('L') && (p.has('khata') || set.every(k => k === 'next' || k === 'told' || k === 'lk' && !old?.lk))
  if (o.s === 'V') return p.has('buy') && !set.includes('L')
  return o.s === 'B' && !o.add && p.has('ret') && set.every(k => k === 'it' || k === 'back')
}
const ledOK = (p             , L         ) => (Array.isArray(L) ? L : []).every(e => num(e?.g) >= 0 && (num(e?.r) === 0 || num(e?.r) > 0 && hasAny(p, 'khata', 'ret')))

/** सर्वर: कर्मचारी के फ़ोन से आए बिल में नाम और खरीद भाव सही भरना, और वापसी में सिर्फ़ मात्रा बदलने देना */
export function tidy(o    , old                        , name        , buyOf                        )     {
  if (o.s !== 'B' || o.k === 'd') return o
  if (o.k === 'n') return { ...o, d: { ...o.d, by: o.id.startsWith('w') ? 'वेबसाइट' : name, it: (o.d.it         ).map(i => ({ ...i, buy: buyOf(String(i.p)) })) } }
  const set                          = {}, was = (old?.it ?? [])                             , now = o.set?.it                                         
  if (Array.isArray(now)) set.it = was.map((i, k) => { const q = Math.min(num(i.q), Math.max(num(i.rq), num(now[k]?.rq))); return q ? { ...i, rq: q } : i })
  if (o.set && 'back' in o.set) set.back = Math.min(num(old?.tot), Math.max(num(old?.back), num(o.set.back)))
  return { ...o, set }
}
/** सर्वर: कर्मचारी के फ़ोन पर क्या भेजें। null मतलब यह उसके रोल में नहीं है। */
export function view(p             , s        , d     , me        , dev        )             {
  const cost = seesCost(p), free = (i     ) => { const { buy: _, ...x } = i; return { ...x, buy: 0 } }
  if (s === 'M') return d
  if (s === 'P') return cost ? d : free(d)                  
  if (s === 'T') return d.id === me ? d : null
  if (s === 'C') return hasAny(p, 'sale', 'khata') ? d : null
  if (s === 'V' || s === 'U') return p.has('buy') ? d : null
  if (s === 'K') return hasAny(p, 'cash', 'rep') ? d : null
  if (s === 'R') return p.has('khata') ? d : null
  if (s === 'B') { const own = num(d.no) > dev * BAND && num(d.no) < dev * BAND + BAND; return !own && !hasAny(p, 'bills', 'khata', 'rep') ? null : cost || !Array.isArray(d.it) ? d : { ...d, it: (d.it         ).map(free) } }
  return null
}
