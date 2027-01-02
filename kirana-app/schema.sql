-- ऐप और वेबसाइट, दोनों का साझा डेटाबेस। दोनों सर्वर चालू होते समय यही फ़ाइल चलाते हैं, इसलिए हर लाइन दोबारा चलने लायक हो।
-- दोनों एक साथ चालू हों तो आपस में न टकराएँ:
select pg_advisory_xact_lock(820270101);
create schema if not exists kirana_app;
create table if not exists kirana_app.admin(id int primary key default 1 check (id = 1), salt text not null, pw text not null, setup text not null, fails int not null default 0, until timestamptz);
create table if not exists kirana_app.sessions(tok text primary key, at timestamptz not null default now());
create table if not exists kirana_app.shops(id text primary key, n text not null, ph text not null, ad text not null default '', gs text not null default '', link text not null unique, pin jsonb, pinv int not null default 0, fails int not null default 0, until timestamptz, active boolean not null default true, seq bigint not null default 0, devn int not null default 0, sent timestamptz, seen timestamptz, at timestamptz not null default now());
create table if not exists kirana_app.devices(tok text primary key, shop text not null references kirana_app.shops(id), no int not null, name text not null default '', last bigint not null default 0, off boolean not null default false, seen timestamptz, at timestamptz not null default now());
create table if not exists kirana_app.recs(shop text not null references kirana_app.shops(id), s text not null, id text not null, d jsonb, seq bigint not null, primary key (shop, s, id));
create index if not exists recs_seq on kirana_app.recs(shop, seq);

-- दुकान की वेबसाइट: छोटा नाम (slug) और प्रोफ़ाइल
alter table kirana_app.shops add column if not exists slug text;
alter table kirana_app.shops add column if not exists web jsonb not null default '{}';
create unique index if not exists shops_slug on kirana_app.shops(slug);
-- नाम बदलने पर भेजे हुए पुराने लिंक भी चलते रहें
create table if not exists kirana_app.slugs(slug text primary key, shop text not null references kirana_app.shops(id));
create table if not exists kirana_app.conf(k text primary key, v jsonb not null);

-- ऑर्डर
create sequence if not exists kirana_app.ord_rev;
create table if not exists kirana_app.orders(
  id text primary key, shop text not null references kirana_app.shops(id), no int not null, rev bigint not null default 0,
  at timestamptz not null default now(), upd timestamptz not null default now(),
  name text not null, ph text not null, ad text not null default '', pin text not null default '',
  mode text not null check (mode in ('delivery','pickup')), slot text not null default '', pay text not null check (pay in ('cod','online')),
  items jsonb not null, sub numeric(12,2) not null, ship numeric(12,2) not null default 0, total numeric(12,2) not null,
  note text not null default '', lang text not null default 'hi',
  status text not null default 'new' check (status in ('new','accepted','rejected','packed','out','done','cancelled')), why text not null default '',
  paid boolean not null default false, paid_at timestamptz, pay_how text not null default '', pay_ref text not null default '',
  dev int, rung int not null default 0, rung_at timestamptz, unique (shop, no));
alter table kirana_app.orders add column if not exists told text not null default '';
create index if not exists orders_rev on kirana_app.orders(shop, rev);
create index if not exists orders_open on kirana_app.orders(shop) where status in ('new','accepted','packed','out');
create or replace function kirana_app.ord_touch() returns trigger language plpgsql as $f$ begin new.rev := nextval('kirana_app.ord_rev'); new.upd := now(); return new; end $f$;
create or replace trigger ord_touch before insert or update on kirana_app.orders for each row execute function kirana_app.ord_touch();

-- पेमेंट: shop='' एडमिन का डिफ़ॉल्ट है
create table if not exists kirana_app.pay(shop text primary key, kind text not null, cfg jsonb not null default '{}', sec text not null default '', upd timestamptz not null default now());
-- दुकान के सामान की अपनी फ़ोटो
create table if not exists kirana_app.photos(shop text not null references kirana_app.shops(id), p text not null, type text not null, data bytea not null, v bigint not null, primary key (shop, p));
-- सूचना (push) किस डिवाइस पर जाए
create table if not exists kirana_app.push(endpoint text primary key, shop text not null references kirana_app.shops(id), tok text not null, sub jsonb not null, at timestamptz not null default now());

-- वेबसाइट पर दिखने वाला सामान। left_q = स्टॉक, खुले ऑर्डर घटाकर
create or replace function kirana_app.n(t text) returns numeric language sql immutable as $f$ select case when t ~ '^-?[0-9]{1,12}(\.[0-9]{1,9})?$' then t::numeric else 0 end $f$;
create or replace view kirana_app.web_products as
  select r.shop, r.id, r.d->>'n' as name, coalesce(r.d->>'al','') as al, coalesce(r.d->>'cat','और सामान') as cat, coalesce(r.d->>'u','नग') as unit,
    (r.d->>'u') in ('किलो','लीटर','मीटर') as loose, kirana_app.n(r.d->>'sell') as price, greatest(kirana_app.n(r.d->>'mrp'), kirana_app.n(r.d->>'sell')) as mrp,
    kirana_app.n(r.d->>'gst') as gst, coalesce(r.d->>'about','') as about, coalesce(r.d->>'ic','box') as ic, coalesce(r.d->>'co','#6d7fa8') as co,
    (select v from kirana_app.photos f where f.shop = r.shop and f.p = r.id) as photo_v,
    greatest(0, kirana_app.n(r.d->>'st') - coalesce((select sum(kirana_app.n(i->>'q')) from kirana_app.orders o, jsonb_array_elements(o.items) i where o.shop = r.shop and o.status in ('new','accepted','packed','out') and i->>'id' = r.id), 0)) as left_q
  from kirana_app.recs r where r.s = 'P' and r.d is not null and kirana_app.n(r.d->>'sell') > 0 and coalesce(r.d->>'hide','') <> 'true';

-- सामान पहुँचाने की फ़ोटो। proof = 0 मतलब नहीं है, वरना फ़ोटो का संस्करण। फ़ोटो APP/proof/<ऑर्डर id> पर है।
alter table kirana_app.orders add column if not exists proof bigint not null default 0;
create table if not exists kirana_app.proofs(ord text primary key references kirana_app.orders(id), type text not null, data bytea not null, at timestamptz not null default now());
-- ग्राहक के फ़ोन या कंप्यूटर पर ऑर्डर की सूचना। वेबसाइट लिखती है, ऐप का सर्वर भेजता है।
create table if not exists kirana_app.buyer_push(endpoint text primary key, ord text not null references kirana_app.orders(id) on delete cascade, sub jsonb not null, lang text not null default 'hi', at timestamptz not null default now());
create index if not exists buyer_push_ord on kirana_app.buyer_push(ord);

-- कर्मचारी का अपना लिंक, और कौन-सा डिवाइस किस कर्मचारी का है (खाली मतलब मालिक)
create table if not exists kirana_app.staff_links(tok text primary key, shop text not null references kirana_app.shops(id), staff text not null, fails int not null default 0, until timestamptz, unique (shop, staff));
alter table kirana_app.devices add column if not exists staff text;

-- उधार का पेमेंट पेज: ग्राहक के रिकॉर्ड में lk उसका गुप्त लिंक है। गेटवे पर बने पेमेंट लिंक यहाँ, ताकि पैसा आया या नहीं, पूछा जा सके।
create index if not exists recs_due on kirana_app.recs((d->>'lk')) where s = 'C';
create table if not exists kirana_app.due_pay(link text primary key, shop text not null references kirana_app.shops(id), c text not null, kind text not null, url text not null, amt numeric(12,2) not null, over boolean not null default false, at timestamptz not null default now());
create index if not exists due_pay_open on kirana_app.due_pay(shop, c) where not over;

-- उधार वाले ग्राहक के फ़ोन पर बाकी की सूचना
create table if not exists kirana_app.due_push(endpoint text primary key, shop text not null references kirana_app.shops(id) on delete cascade, c text not null, sub jsonb not null, at timestamptz not null default now());
create index if not exists due_push_c on kirana_app.due_push(shop, c);

-- मिटाई हुई दुकानों के डिवाइस। सिर्फ़ उनकी चाबी का sha256, और कुछ नहीं।
create table if not exists kirana_app.gone(tok text primary key, at timestamptz not null default now());

-- लाइसेंस: lic = कब तक (null = कोई तारीख नहीं)। lic_f, lic_u = गलत OTP की गिनती और रोक। वेबसाइट इन्हें नहीं पढ़ती।
alter table kirana_app.shops add column if not exists lic timestamptz, add column if not exists lic_f int not null default 0, add column if not exists lic_u timestamptz;
create table if not exists kirana_app.lics(id bigserial primary key, shop text not null references kirana_app.shops(id) on delete cascade, m int not null, how text not null, code text, till timestamptz, at timestamptz not null default now(), used timestamptz);
create unique index if not exists lics_open on kirana_app.lics(shop) where how = 'otp' and used is null;

-- पहुँचाने की फ़ोटो की जाँच। pchk: null = जाँच बाकी, ok = सही, ask = मालिक देखे, none = बिना फ़ोटो पूरा हुआ। ask में proof 0 रहता है, ग्राहक को फ़ोटो नहीं दिखती।
alter table kirana_app.orders add column if not exists pchk text, add column if not exists pwhy text not null default '', add column if not exists ptry int not null default 0, add column if not exists pv bigint not null default 0;
alter table kirana_app.proofs add column if not exists h text, add column if not exists v bigint not null default 0;

-- डिलीवरी वाला और उसकी लाइव लोकेशन (3.3)। rider: कर्मचारी की id, '' = मालिक खुद, null = अभी कोई नहीं। otp ग्राहक को दिखता है, डिलीवरी वाला देते समय डालता है।
alter table kirana_app.orders add column if not exists rider text, add column if not exists rider_n text not null default '', add column if not exists rider_ph text not null default '', add column if not exists rider_at timestamptz, add column if not exists rider_ok timestamptz, add column if not exists near_at timestamptz, add column if not exists otp text, add column if not exists otp_ok boolean, add column if not exists lat double precision, add column if not exists lng double precision;
alter table kirana_app.orders add column if not exists lat double precision, add column if not exists lng double precision;
-- हर चालू ऑर्डर की सबसे नई लोकेशन। trail सिर्फ़ सामान उठाने के बाद का रास्ता: [[lat,lng,सेकंड],...]
create table if not exists kirana_app.track(ord text primary key references kirana_app.orders(id) on delete cascade, lat double precision not null, lng double precision not null, acc real, spd real, hdg real, at timestamptz not null, trail jsonb not null default '[]');
-- ऑर्डर पूरा या रद्द होते ही लोकेशन मिट जाए, चाहे किसी ने भी बदला हो
create or replace function kirana_app.trk_clear() returns trigger language plpgsql as $f$ begin if new.status in ('done','cancelled','rejected') or new.rider is distinct from old.rider then delete from kirana_app.track where ord = new.id; end if; return null; end $f$;
create or replace trigger trk_clear after update of status, rider on kirana_app.orders for each row execute function kirana_app.trk_clear();
-- Android की लोकेशन सेवा की चाबी: सिर्फ़ लोकेशन भेज सकती है, और कुछ नहीं
create table if not exists kirana_app.track_keys(tok text primary key, shop text not null references kirana_app.shops(id) on delete cascade, staff text not null, at timestamptz not null default now(), used timestamptz);
