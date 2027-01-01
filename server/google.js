// ग्राहक का Gmail लॉगिन (OpenID Connect)। सिर्फ़ Client ID चाहिए। हर दुकान से एक ही पते पर लौटता है, फिर उसी दुकान पर भेज देता है।
import crypto from 'node:crypto'
const KEYS = 'https://www.googleapis.com/oauth2/v3/certs', b64 = s => Buffer.from(s, 'base64url')
export function google(fetch_ = fetch, secret = process.env.PAY_KEY || crypto.randomBytes(32).toString('hex')) {
  const mac = s => crypto.createHmac('sha256', 'google:' + secret).update(s).digest('base64url')
  let keys = [], got = 0
  const key = async kid => {
    if (Date.now() - got > 36e5 || (!keys.some(k => k.kid === kid) && Date.now() - got > 60e3)) { const r = await fetch_(KEYS, { signal: AbortSignal.timeout(10000) }); keys = (await r.json()).keys || []; got = Date.now() }
    return keys.find(k => k.kid === kid && k.kty === 'RSA')
  }
  return {
    sign: o => { const s = Buffer.from(JSON.stringify(o)).toString('base64url'); return s + '.' + mac(s) },
    open: s => { const [a, b] = String(s || '').split('.'), m = mac(a || ''); if (!b || b.length !== m.length || !crypto.timingSafeEqual(Buffer.from(b), Buffer.from(m))) return null; const o = JSON.parse(b64(a)); return o.exp > Date.now() ? o : null },
    url: (id, back, state, nonce) => 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: id, redirect_uri: back, response_type: 'id_token', response_mode: 'form_post', scope: 'openid email profile', nonce, state, prompt: 'select_account' }),
    async verify(tok, id, nonce) {
      const [h, p, s] = String(tok || '').split('.'); if (!s) return null
      const H = JSON.parse(b64(h)), P = JSON.parse(b64(p)), k = H.alg === 'RS256' && await key(H.kid); if (!k) return null
      const ok = crypto.verify('RSA-SHA256', Buffer.from(h + '.' + p), crypto.createPublicKey({ key: k, format: 'jwk' }), b64(s)), now = Date.now() / 1000
      return ok && ['https://accounts.google.com', 'accounts.google.com'].includes(P.iss) && P.aud === id && P.exp > now - 60 && P.nonce === nonce && P.sub && P.email && P.email_verified === true ? { sub: String(P.sub), email: String(P.email), name: String(P.name || P.email.split('@')[0]) } : null
    }
  }
}
