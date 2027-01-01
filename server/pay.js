// पेमेंट गेटवे। चाबियाँ सॉफ्टवेयर में भरी जाती हैं और बंद करके रखी जाती हैं; यहाँ से बाहर कभी नहीं जातीं।
import crypto from 'node:crypto'
const key = () => crypto.createHash('sha256').update(process.env.PAY_KEY || '').digest()
export const seal = o => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key(), iv), b = Buffer.concat([c.update(JSON.stringify(o), 'utf8'), c.final()]); return Buffer.concat([iv, c.getAuthTag(), b]).toString('base64') }
const unseal = s => { const b = Buffer.from(s, 'base64'), d = crypto.createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8')) }

/** हर गेटवे के दो काम: लिंक बनाना, और गेटवे से पूछना कि पैसा आया या नहीं। */
export function gateways(fetch_ = fetch) {
  const ask = async (url, o) => { const r = await fetch_(url, { ...o, signal: AbortSignal.timeout(12000) }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(`gateway ${r.status} ${String(j.error?.description || j.message || '').slice(0, 200)}`); return j }
  const rz = p => ({ Authorization: 'Basic ' + Buffer.from(`${p.cfg.key_id}:${unseal(p.sec).key_secret}`).toString('base64'), 'Content-Type': 'application/json' })
  const cf = p => ({ 'x-client-id': p.cfg.app_id, 'x-client-secret': unseal(p.sec).secret, 'x-api-version': '2025-01-01', 'Content-Type': 'application/json' }), cfu = p => `https://${p.cfg.test ? 'sandbox' : 'api'}.cashfree.com/pg/links`
  const ref = o => `${o.id.slice(0, 30)}-${crypto.randomBytes(3).toString('hex')}`
  return {
    razorpay: {
      async make(p, o, shop, back) { const r = await ask('https://api.razorpay.com/v1/payment_links', { method: 'POST', headers: rz(p), body: JSON.stringify({ amount: Math.round(o.total * 100), currency: 'INR', reference_id: ref(o), description: `${shop} order ${o.no}`, customer: { name: o.name, contact: '+91' + o.ph }, notify: { sms: false, email: false }, reminder_enable: false, callback_url: back, callback_method: 'get' }) }); return { link: r.id, url: r.short_url } },
      async check(p, L) { const r = await ask('https://api.razorpay.com/v1/payment_links/' + encodeURIComponent(L.link), { headers: rz(p) }); return { paid: r.status === 'paid' && r.amount_paid >= Math.round(L.amount * 100), over: ['expired', 'cancelled'].includes(r.status), ref: r.payments?.[0]?.payment_id || r.id } },
      cancel: (p, L) => ask(`https://api.razorpay.com/v1/payment_links/${encodeURIComponent(L.link)}/cancel`, { method: 'POST', headers: rz(p) })
    },
    cashfree: {
      async make(p, o, shop, back) { const r = await ask(cfu(p), { method: 'POST', headers: cf(p), body: JSON.stringify({ link_id: ref(o), link_amount: o.total, link_currency: 'INR', link_purpose: `${shop} order ${o.no}`.slice(0, 500), customer_details: { customer_phone: o.ph, customer_name: o.name }, link_notify: { send_sms: false, send_email: false }, link_meta: { return_url: back } }) }); return { link: r.link_id, url: r.link_url } },
      async check(p, L) { const r = await ask(`${cfu(p)}/${encodeURIComponent(L.link)}`, { headers: cf(p) }); return { paid: r.link_status === 'PAID' && +r.link_amount_paid >= L.amount, over: ['EXPIRED', 'CANCELLED'].includes(r.link_status), ref: String(r.cf_link_id || r.link_id) } },
      cancel: (p, L) => ask(`${cfu(p)}/${encodeURIComponent(L.link)}/cancel`, { method: 'POST', headers: cf(p) })
    }
  }
}
export const upiLink = (c, o) => `upi://pay?pa=${encodeURIComponent(c.vpa)}&pn=${encodeURIComponent(c.name || '')}&am=${o.total.toFixed(2)}&cu=INR&tn=${encodeURIComponent('Order ' + o.no)}`
