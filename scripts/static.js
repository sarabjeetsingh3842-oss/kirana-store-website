// GitHub Pages के लिए बिना सर्वर वाली दुकान। ऑर्डर WhatsApp पर जाते हैं।
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as csv from '../server/csv.js'
import { CATS } from '../server/app.js'
import { DEFAULTS } from '../server/seed.js'
import { look } from '../public/designs.js'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.join(root, 'dist'), base = (process.env.BASE || '').replace(/\/$/, '')
if (base && !/^\/[\w.-]+$/.test(base)) throw new Error('BASE should look like /repo-name')
fs.rmSync(out, { recursive: true, force: true }); fs.cpSync(path.join(root, 'public'), out, { recursive: true })
const products = csv.parse(fs.readFileSync(path.join(root, 'data/products.csv'), 'utf8')).filter(r => r.active !== '0').map(r => ({ id: r.id, name: r.name, en: r.en, cat: r.cat, unit: r.unit, price: +r.price, mrp: +r.mrp, left: +r.stock, icon: r.icon, color: r.color, img: null, about: r.about, loose: r.loose === '1', featured: r.featured === '1' })).sort((a, b) => b.featured - a.featured)
fs.writeFileSync(path.join(out, 'shop.json'), JSON.stringify({ shop: { ...DEFAULTS, lang: 'hi', online: false }, cats: CATS, products, me: null }))
fs.writeFileSync(path.join(out, 'env.js'), `window.KIRANA_STATIC=${JSON.stringify({ base })}`)
const html = fs.readFileSync(path.join(out, 'index.html'), 'utf8').replace('<!--head-->', `<title>${DEFAULTS.name}</title><script src="/env.js"></script>`).replace('<html lang="hi">', () => { const l = look(); return `<html lang="hi" data-d="${l.k}" data-h="${l.d.h}" data-k="${l.d.k}" data-w="${l.d.w}" style="${l.style}">` }).replace('<!--font-->', '').replace(/<link rel="manifest"[^>]*>/, '').replace(/(href|src)="\/(?!\/)/g, `$1="${base}/`)
fs.writeFileSync(path.join(out, 'index.html'), html); fs.writeFileSync(path.join(out, '404.html'), html); fs.writeFileSync(path.join(out, '.nojekyll'), '')
console.log(`dist/ तैयार, ${products.length} सामान`)
