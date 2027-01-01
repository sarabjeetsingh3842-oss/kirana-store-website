// ग्राहक का उधार पेज
const $ = s => document.querySelector(s), m = $('#m'), t = location.pathname.split('/')[2], esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const mo = n => '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 }), dt = a => new Date(a).toLocaleDateString('hi-IN-u-nu-latn', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
async function api(p, b = {}) { let r; try { r = await fetch('/api/' + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t, ...b }) }) } catch { throw new Error('इंटरनेट देखकर फिर से करें।') } const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.err ?? 'दिक्कत आई। थोड़ी देर बाद फिर करें।'), { code: r.status }); return j }
const say = x => x.k === 'no' ? ['आपने बताया: अभी नहीं दे सकते', x.why, ''] : x.k === 'pay' || x.st === 'ok' ? [`${x.how} से पैसा जमा हुआ`, x.ref && 'नंबर ' + x.ref, 'g'] : x.st === 'bad' ? [`${x.how} का पैसा दुकान को नहीं मिला`, 'दुकान से बात करें', 'r'] : [`${x.how} से देने की बात बताई`, 'दुकान अभी देख रही है', '']
let D
function draw() {
  const d = D, W = d.log.find(x => x.k === 'claim' && x.st === 'wait'), gate = ['razorpay', 'cashfree'].includes(d.kind); $('#h').textContent = d.shop.n; document.title = d.shop.n + ', आपका हिसाब'
  m.innerHTML = `<section><p>नमस्ते ${esc(d.n)} जी</p><p class="mu">${d.due ? 'आप पर बाकी है' : 'आपका हिसाब साफ़ है'}</p><strong class="due ${d.due ? '' : 'ok'}">${mo(d.due)}</strong></section>
${W ? `<p class="nt" role="status">आपने ${mo(W.a)} देने की बात बताई है। दुकान पक्का करते ही यह रकम बाकी से घट जाएगी।</p>` : ''}
${d.due ? `${d.kind ? `<section><h2>ऑनलाइन पैसे दें</h2><label>कितने रुपये<input id="a" inputmode="decimal" value="${d.due}"></label><p class="er" id="e1" role="alert"></p>${d.kind === 'upi' ? `<div class="qr" id="q"></div><p class="vp">UPI ID: <b>${esc(d.vpa)}</b></p><a class="b pri" id="u" href="#">UPI ऐप खोलें</a><button id="cp">UPI ID कॉपी करें</button><p class="mu">इसी फ़ोन पर हैं तो बटन दबाएँ। दूसरे फ़ोन से QR स्कैन करें। पैसे देने के बाद नीचे ज़रूर बताएँ।</p>` : `<button class="pri" id="go">पैसे दें</button>${gate ? '<p class="mu">पैसा मिलते ही हिसाब में अपने आप जमा हो जाएगा।</p>' : '<p class="mu">पैसे देने के बाद नीचे ज़रूर बताएँ।</p>'}`}</section>` : ''}
<section><h2>मैंने पैसे दे दिए</h2><form id="c"><label>कितने रुपये दिए<input name="a" inputmode="decimal" value="${d.due}"></label><label>कैसे दिए<select name="how">${[d.kind === 'link' ? 'ऑनलाइन लिंक' : '', 'UPI', 'नकद', 'बैंक'].filter(Boolean).map(x => `<option>${x}</option>`).join('')}</select></label><label id="rf">UPI या बैंक का नंबर (UTR), हो तो<input name="ref" autocomplete="off" maxlength="40"></label><p class="er" role="alert"></p><button>दुकान को बताएँ</button></form></section>
<section><h2>अभी नहीं दे सकते?</h2><form id="n"><label>कब तक देंगे या क्या वजह है<input name="why" maxlength="120" placeholder="जैसे: 5 तारीख को दूँगा"></label><p class="er" role="alert"></p><button>दुकान को बताएँ</button></form></section>` : ''}
${d.log.length ? `<section><h2>पेमेंट की हिस्ट्री</h2><div>${d.log.map(x => { const [a, b, c] = say(x); return `<div class="li"><span>${esc(a)}<small>${esc([dt(x.at), b].filter(Boolean).join(', '))}</small></span><b class="${c}">${x.k === 'no' ? '' : mo(x.a)}</b></div>` }).join('')}</div></section>` : ''}
<section><h2>पिछला लेन-देन</h2><div>${d.L.map(x => `<div class="li"><span>${esc(x.t)}<small>${esc([dt(x.at), x.ref].filter(Boolean).join(', '))}</small></span><b class="${x.g ? 'r' : 'g'}">${x.g ? '+' : '−'}${mo(x.g || x.r)}</b></div>`).join('') || '<p class="mu">अभी कुछ नहीं है।</p>'}</div></section>
<a class="b" href="https://wa.me/91${esc(d.shop.ph)}">दुकान को WhatsApp करें</a>`
  let w, k = 0; const a = $('#a'), e1 = $('#e1')
  const qr = async () => { const me = ++k; try { const r = await api('duepay', { a: a.value }); if (me !== k) return; $('#q').innerHTML = r.qr; $('#u').href = r.upi; $('#u').hidden = false; e1.textContent = '' } catch (x) { if (me === k) { e1.textContent = x.message; $('#q').innerHTML = ''; $('#u').hidden = true } } }
  if (d.due && d.kind === 'upi') { qr(); a.oninput = () => { clearTimeout(w); w = setTimeout(qr, 600) }; $('#cp').onclick = async e => { await navigator.clipboard.writeText(d.vpa); e.target.textContent = 'कॉपी हो गई' } }
  if ($('#go')) $('#go').onclick = async e => { e.target.disabled = true; try { location.href = (await api('duepay', { a: a.value })).url } catch (x) { e1.textContent = x.message } e.target.disabled = false }
  const form = (id, p) => { const f = $(id); if (f) f.onsubmit = async e => { e.preventDefault(); const b = f.querySelector('button'), er = f.querySelector('.er'); b.disabled = true; er.textContent = ''; try { D = await api(p, Object.fromEntries(new FormData(f))); draw(); scrollTo({ top: 0 }); if (p === 'dueno') m.insertAdjacentHTML('afterbegin', '<p class="nt" role="status">दुकान को बता दिया।</p>') } catch (x) { er.textContent = x.message; b.disabled = false } } }
  form('#c', 'dueclaim'); form('#n', 'dueno'); const h = $('[name=how]'); if (h) h.onchange = () => { $('#rf').hidden = h.value === 'नकद' }
}
const load = async () => { D = await api('duesee'); draw() }
const first = async n => { try { await load() } catch (x) { if (x.code === 503 && n < 20) return setTimeout(() => first(n + 1), 4000); m.innerHTML = `<section><p>${esc(x.message)}</p></section>` } }
first(0)
// पैसे देकर लौटने पर ताज़ा हाल। फ़ॉर्म भरते समय नहीं।
document.addEventListener('visibilitychange', () => { if (!document.hidden && D?.due && ['razorpay', 'cashfree'].includes(D.kind)) load().catch(() => {}) })
if (/[?&]/.test(location.search)) [4000, 12000, 30000].forEach(x => setTimeout(() => D?.due && load().catch(() => {}), x))
