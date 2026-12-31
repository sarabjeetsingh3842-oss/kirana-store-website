// CSV पढ़ना और बनाना। Excel की फ़ाइल भी चले, इसलिए BOM और ; दोनों संभाले हैं।
export function parse(text) {
  text = String(text).replace(/^\uFEFF/, '')
  const head = text.split('\n', 1)[0], sep = head.split(';').length > head.split(',').length ? ';' : ','
  const rows = []
  let row = [], cell = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++ } else quoted = false } else cell += c }
    else if (c === '"') quoted = true
    else if (c === sep) { row.push(cell); cell = '' }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = '' }
    else if (c !== '\r') cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  const keys = (rows.shift() || []).map(k => k.trim())
  return rows.filter(r => r.some(x => x.trim())).map(r => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])))
}
// =, +, -, @ से शुरू होने वाला लिखा हुआ Excel में फ़ॉर्मूला न बन जाए
const cell = v => { let s = String(v ?? ''); if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s }
export const make = (keys, rows) => '\uFEFF' + [keys.join(','), ...rows.map(r => keys.map(k => cell(r[k])).join(','))].join('\r\n') + '\r\n'
