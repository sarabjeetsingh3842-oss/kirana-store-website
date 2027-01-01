// फ़ोटो की जाँच: क्या फ़ोटो दुकान के सामान की है, और क्या वही सामान है जो बिका? सब इसी सर्वर पर, मुफ़्त; फ़ोटो बाहर नहीं जाती।
// मॉडल: OpenAI CLIP ViT-B/32 (MIT), vis/clip.onnx। vis.json और vis.bin में शब्दों के तैयार वेक्टर (1,792 सामान के नाम)।
import { readFileSync, existsSync } from 'node:fs'
const D = new URL('./vis/', import.meta.url), ON = existsSync(new URL('clip.onnx', D)) && process.env.VIS !== 'off', norm = n => String(n).replace(/\s+/g, ' ').trim().toLowerCase()
export const GOOD = .65, SAME = .6, KSAME = .5
let M = null, W = null, F = null, idle = null, line = Promise.resolve()
function words() {
  if (W) return W; const j = JSON.parse(readFileSync(new URL('vis.json', D), 'utf8')), b = readFileSync(new URL('vis.bin', D)), v = new Int8Array(b.buffer, b.byteOffset, b.length)
  return W = { ...j, v, n0: j.good + j.neg.length, ix: new Map(j.names.map((n, i) => [n, i])), rx: j.rx.map(([k, r]) => [k, new RegExp(r, 'i')]) }
}
/** असली पैकेट की फ़ोटो के तैयार वेक्टर (वेबसाइट की pics/p): नाम → फ़ोटो */
function refs() { if (F) return F; const j = JSON.parse(readFileSync(new URL('ref.json', D), 'utf8')), b = readFileSync(new URL('ref.bin', D)); return F = { ...j, v: new Int8Array(b.buffer, b.byteOffset, b.length), ix: new Map(Object.entries(j.names)) } }
const drop = () => { clearTimeout(idle); idle = setTimeout(() => { line = line.then(async () => { const m = M; M = null; await m?.s.release() }).catch(() => {}) }, 6e5); idle.unref() }
async function model() { if (M) return M; const [{ default: ort }, { default: sharp }] = await Promise.all([import('onnxruntime-node'), import('sharp')]); sharp.cache(false); sharp.concurrency(1); return M = { ort, sharp, s: await ort.InferenceSession.create(new URL('clip.onnx', D).pathname, { intraOpNumThreads: 1, interOpNumThreads: 1, enableCpuMemArena: false }) } }
const MEAN = [.48145466, .4578275, .40821073], STD = [.26862954, .26130258, .27577711]
async function see(buf) {
  const m = await model(), im = () => m.sharp(buf, { limitInputPixels: 4e7 }).rotate().flatten({ background: '#fff' }).toColourspace('srgb'), r = await im().resize(224, 224, { fit: 'fill', kernel: 'cubic' }).raw().toBuffer(), g = await im().greyscale().resize(9, 8, { fit: 'fill' }).raw().toBuffer(), ch = g.length / 72
  const x = new Float32Array(150528); for (let i = 0; i < 50176; i++) for (let c = 0; c < 3; c++) x[c * 50176 + i] = (r[i * 3 + c] / 255 - MEAN[c]) / STD[c]
  const o = Object.values(await m.s.run({ [m.s.inputNames[0]]: new m.ort.Tensor('float32', x, [1, 3, 224, 224]) }))[0].data; let l = 0; for (const a of o) l += a * a; l = Math.sqrt(l)
  let h = ''; for (let y = 0; y < 8; y++) for (let k = 0; k < 8; k++) h += g[(y * 9 + k) * ch] > g[(y * 9 + k + 1) * ch] ? '1' : '0'; return { e: Float32Array.from(o, a => a / l), h }
}
/** सामान की किस्म, नाम से */
export const kind = n => words().rx.find(([, r]) => r.test(n))?.[0] ?? ''
/** buf = फ़ोटो, items = [सामान के नाम]। null = जाँच नहीं हो सकी। */
export function look(buf, items = []) {
  if (!ON) return Promise.resolve(null)
  const go = async () => {
    const w = words(), { e, h } = await see(buf), N = w.mu.length, s = new Float32Array(N); for (let i = 0; i < N; i++) { let t = 0; for (let k = 0, p = i * 512; k < 512; k++) t += w.v[p + k] * e[k]; s[i] = 100 * t * w.q[i] }
    let mx = -1e9; for (let i = 0; i < w.n0; i++) mx = Math.max(mx, s[i]); const p = Array.from({ length: w.n0 }, (_, i) => Math.exp(s[i] - mx)), sum = (a, b) => p.slice(a, b).reduce((x, y) => x + y, 0), all = sum(0, w.n0), good = sum(0, w.good) / all
    let bi = w.good; for (let i = w.good; i < w.n0; i++) if (p[i] > p[bi]) bi = i
    const bank = Array.from({ length: N - w.n0 }, (_, i) => s[w.n0 + i] - w.mu[w.n0 + i]).sort((a, b) => a - b), pct = v => { let a = 0, b = bank.length; while (a < b) { const m = a + b >> 1; if (bank[m] < v) a = m + 1; else b = m } return a / bank.length }
    const f = refs(), rs = f.mu.map((m, i) => { let t = 0; for (let k = 0, p = i * 512; k < 512; k++) t += f.v[p + k] * e[k]; return t * f.q[i] - m }), rank = [...rs].sort((a, b) => a - b)
    // उसी पैकेट की फ़ोटो हो तो उससे मिलाओ (80% बाकी पैकेटों से ज़्यादा मिले = वही), वरना नाम और किस्म से
    let same = null; for (const n of items) { const g = f.ix.get(norm(n)); if (g !== undefined) { same = Math.max(same ?? 0, rank.filter(x => x < rs[g]).length / rank.length * .75); continue } const i = w.ix.get(norm(n)), k = kind(n), a = i === undefined ? null : pct(s[w.n0 + i] - w.mu[w.n0 + i]), b = k ? pct(Math.max(...w.kinds.map((x, j) => x === k ? s[j] - w.mu[j] : -99))) : null; if (a === null && b === null) { same = null; break } const v = a === null ? b + SAME - KSAME : b === null ? a : (a + b) / 2; same = Math.max(same ?? 0, v) }
    return { good, like: w.neg[bi - w.good], bag: sum(w.bag[0], w.bag[1]) / all, same, h }
  }
  const r = line.then(go).catch(e => { console.error('फ़ोटो की जाँच', e.message); return null }).finally(drop); line = r
  return Promise.race([r, new Promise(f => setTimeout(f, 4e4, null).unref())])
}
export const near = (a, b) => { if (!a || !b || a.length !== b.length) return 64; let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n }
/** पैकेट पर पढ़े शब्द सामान के नाम से मिलते हैं? */
const COMMON = new Set('pack packet pouch bottle masala powder refill classic original fresh special premium natural pure gold rich small large combo free liquid loose with flavour india'.split(' '))
export function read(txt, items) { const T = new Set(String(txt ?? '').slice(0, 4000).toLowerCase().split(/[^a-z\u0900-\u097f]+/).filter(x => x.length > 3)); return items.some(n => n.toLowerCase().split(/[^a-z\u0900-\u097f]+/).some(x => x.length > 3 && !COMMON.has(x) && T.has(x))) }
