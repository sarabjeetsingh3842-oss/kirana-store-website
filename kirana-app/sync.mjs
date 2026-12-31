// अपने आप बना है। मूल फ़ाइल: ऐप का src/core/sync.ts
/**
 * एक दुकान, कई डिवाइस। हर काम "क्या बदला" बनकर सर्वर को जाता है, पूरा रिकॉर्ड नहीं:
 * स्टॉक में घट-बढ़ और खाते में नई लाइन। इसलिए मोबाइल और लैपटॉप दोनों ने बिना नेट के बेचा हो तब भी स्टॉक सही जुड़ता है।
 * यही फ़ाइल सर्वर भी इस्तेमाल करता है।
 */
                                     
                                               
                
                                             
                                     
                                                                                                                   
/** सेटिंग की ये बातें हर डिवाइस की अपनी हैं */
const OWN = new Set(['pb', 'pl', 'bk', 'gid', 'gsec', 'otp'])
const BANNED = new Set(['__proto__', 'constructor', 'prototype', 'id'])
const eq = (a         , b         ) => a === b || JSON.stringify(a) === JSON.stringify(b)
const r3 = (n        ) => Math.round((n + Number.EPSILON * Math.sign(n)) * 1000) / 1000
export const synced = (s        , id        ) => s !== 'M' || id === 'shop'
const strip = (s        , d     )      => s === 'M' ? Object.fromEntries(Object.entries(d).filter(([k]) => !OWN.has(k)))        : d

export function diff(s        , old                 , now     )            {
  if (!old) return { s, id: now.id, k: 'n', d: strip(s, now) }
  const o = strip(s, old), n = strip(s, now), set                          = {}, inc                         = {}; let add                       
  for (const k of Object.keys(n)) {
    if (k === 'id' || eq(o[k], n[k])) continue
    if (s === 'P' && k === 'st') { inc.st = r3(Number(n.st) - Number(o.st)); continue }
    if (k === 'L' && Array.isArray(o.L) && Array.isArray(n.L) && n.L.length > o.L.length && eq(n.L.slice(0, o.L.length), o.L)) { add = n.L.slice(o.L.length); continue }
    set[k] = n[k]
  }
  if (!Object.keys(set).length && !Object.keys(inc).length && !add) return null
  return { s, id: now.id, k: 'p', ...(Object.keys(set).length ? { set } : {}), ...(Object.keys(inc).length ? { inc } : {}), ...(add ? { add } : {}) }
}
/** बदलाव लगाना। null मतलब रिकॉर्ड नहीं रहा। मूल रिकॉर्ड नहीं बदलता। */
export function patch(old                        , op    )             {
  if (op.k === 'd') return null
  if (op.k === 'n') return { ...old, ...op.d }
  if (!old) return null
  const d      = { ...old }
  for (const [k, v] of Object.entries(op.set ?? {})) if (!BANNED.has(k)) d[k] = v
  for (const [k, v] of Object.entries(op.inc ?? {})) if (!BANNED.has(k)) d[k] = r3((Number(d[k]) || 0) + (Number(v) || 0))
  if (op.add?.length) d.L = [...(Array.isArray(d.L) ? d.L : []), ...op.add]
  return d
}
export function toOps(find                                            , ch          )       {
  const seen = new Map                         (), out       = []
  for (const c of ch) {
    const d = c.d                  ; if (!synced(c.s, d.id)) continue
    const key = c.s + d.id, old = seen.has(key) ? seen.get(key) : find(c.s, d.id)
    if (c.del) { if (old) out.push({ s: c.s, id: d.id, k: 'd' }); seen.set(key, undefined); continue }
    const o = diff(c.s, old, d); if (o) out.push(o); seen.set(key, d)
  }
  return out
}
/** हर डिवाइस के बिल नंबर अलग पट्टी में: पहला 1 से, दूसरा 2000001 से। दो बिल का नंबर कभी एक नहीं होगा। */
export const BAND = 1e6
export const bandNo = (B                  , dev        ) => { const lo = dev > 1 ? dev * BAND : 0, hi = dev > 1 ? lo + BAND : 2 * BAND; return B.reduce((a, b) => b.no > a && b.no < hi ? b.no : a, lo) + 1 }
