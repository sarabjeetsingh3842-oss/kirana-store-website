// लाइसेंस: एडमिन दुकान को 1, 3, 6 या 12 महीने देता है। समय पूरा होते ही सॉफ्टवेयर लॉक, वेबसाइट चलती रहती है।
// lic = null मतलब कोई तारीख नहीं, दुकान कभी लॉक नहीं होती। OTP सिर्फ़ उसी दुकान का, एक ही बार, 7 दिन तक।
import { randomInt } from 'node:crypto'
export const MONTHS = [1, 3, 6, 12]
/** बची हुई तारीख में जुड़ता है; तारीख निकल चुकी हो तो आज से। भारत के समय से दिन के आखिर तक। */
const ADD = `(((greatest(now() at time zone 'Asia/Kolkata', coalesce(lic, now()) at time zone 'Asia/Kolkata')::date + make_interval(months => $2))::date + interval '1 day' - interval '1 second') at time zone 'Asia/Kolkata')`
export const late = s => !!s.lic && new Date(s.lic) <= new Date()
export function licence({ Q, tx, Err, limit, me, wait, locked, byLink, byStaff, one }) {
  const month = m => { if (!MONTHS.includes(+m)) throw new Err(400, 'कितने महीने का लाइसेंस देना है, यह चुनें।'); return +m }
  /** ऐप को बताना: कब तक, सर्वर का समय, और एडमिन का नंबर */
  const state = async (s, q = Q) => { const a = s.lic ? await me(q) : {}; return { till: s.lic ? +new Date(s.lic) : 0, now: Date.now(), ph: a.ph ?? '', by: a.firm || a.n || '', ...(late(s) ? { wait: +(await q(`select count(*) n from kirana_app.orders where shop=$1 and status='new'`, [s.id]))[0].n } : {}) } }
  const gate = async (s, q = Q) => { if (late(s)) throw new Err(402, 'लाइसेंस का समय पूरा हो गया है। नया OTP डालने तक सॉफ्टवेयर लॉक रहेगा।', { lic: await state(s, q) }) }
  const grant = (q, id, m) => q(`update kirana_app.shops set lic=${ADD}, lic_f=0, lic_u=null where id=$1 returning *`, [id, m])
  return { state, gate, grant, month,
    admin: {
      /** act: otp = कोड बनाओ, now = बिना कोड अभी, till = तारीख खुद, none = तारीख हटाओ, drop = OTP रद्द */
      async lic(b) {
        const id = String(b.id ?? ''); await one(id)
        if (b.act) await tx(async q => {
          await q('select 1 from kirana_app.shops where id=$1 for update', [id]); const note = (m, how, t = null, code = null) => q('insert into kirana_app.lics(shop,m,how,code,till) values($1,$2,$3,$4,$5)', [id, m, how, code, t]), drop = () => q(`delete from kirana_app.lics where shop=$1 and how='otp' and used is null`, [id])
          if (b.act === 'otp') { const m = month(b.m); await drop(); await note(m, 'otp', null, String(randomInt(100000, 1000000))); await q('update kirana_app.shops set lic_f=0, lic_u=null where id=$1', [id]) }
          else if (b.act === 'now') { const m = month(b.m), [s] = await grant(q, id, m); await note(m, 'now', s.lic) }
          else if (b.act === 'till') { if (!/^20\d\d-\d\d-\d\d$/.test(b.till ?? '') || Number.isNaN(Date.parse(b.till))) throw new Err(400, 'तारीख सही चुनें।'); const [s] = await q(`update kirana_app.shops set lic=($2::date + interval '1 day' - interval '1 second') at time zone 'Asia/Kolkata' where id=$1 returning lic`, [id, b.till]); await note(0, 'till', s.lic) }
          else if (b.act === 'none') { await q('update kirana_app.shops set lic=null where id=$1', [id]); await note(0, 'none') }
          else if (b.act === 'drop') await drop(); else throw new Err(400, 'गलत अनुरोध')
        })
        return { shop: await one(id), log: (await Q(`select m, how, till, at, used from kirana_app.lics where shop=$1 and (how <> 'otp' or used is not null) order by coalesce(used, at) desc limit 30`, [id])) }
      },
    },
    shop: {
      /** दुकानदार का OTP। लिंक से चलता है, ताकि लॉक दुकान में लॉगिन से पहले भी डल सके। */
      async unlock(b, req) {
        limit(req, 'unlock', 15); const code = String(b.code ?? '').replace(/[०-९]/g, c => c.charCodeAt(0) - 0x966).replace(/\D/g, ''); let bad = null
        const r = await tx(async q => {
          const f = await byStaff(b.link, q, ' for update'), s = f?.s ?? await byLink(b.link, q, ' for update'); if (!s.active) throw new Err(403, 'यह दुकान अभी बंद है। एडमिन से बात करें।'); locked({ until: s.lic_u })
          const [l] = await q(`select * from kirana_app.lics where shop=$1 and how='otp' and used is null and at > now() - interval '7 days' for update`, [s.id])
          if (!l || code !== l.code) { const [o] = await q(`select used from kirana_app.lics where shop=$1 and how='otp' and code=$2 and used is not null limit 1`, [s.id, code]); await q('update kirana_app.shops set lic_f=lic_f+1, lic_u=$2 where id=$1', [s.id, wait(s.lic_f + 1)]); bad = new Err(403, o ? 'यह OTP पहले ही लग चुका है। एडमिन से नया OTP माँगें।' : 'OTP गलत है या पुराना हो गया है। एडमिन से नया माँगें।'); return }
          const [n] = await grant(q, s.id, l.m); await q('update kirana_app.lics set used=now(), till=$2 where id=$1', [l.id, n.lic]); return n
        })
        if (bad) throw bad; return { lic: await state(r), m: 1 }
      },
    } }
}
