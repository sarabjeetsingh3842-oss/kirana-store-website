# Billing app (A, `kirana-app/`) and website (W, repo root)

One Postgres, schema `kirana_app`, created by `kirana-app/schema.sql`. Both servers run that file at start, in one transaction. It is idempotent.

## Who owns what
- A: the only admin (`APP/admin`), shop accounts and passwords, shop profile, payment settings, order status, notifications, WhatsApp, stock and bills, photos of items.
- W: storefront per shop, cart, placing orders, the customer's order page, payment gateways, customer accounts (customers only). W `/admin` redirects to `APP/admin`.

## Shops
- Storefront `SITE/d/<slug>`. Find the shop through `slugs`, so links sent earlier keep working after a rename. Root `/` shows shop `main`.
- Name `n`, WhatsApp `ph`, address `ad`, GST `gs`. `web` = `{off, about, hours, delivery, pickup, cod, online, fee, freeAbove, minOrder, pins, slots, fssai, lang, design, color, tag}`. A missing key means: delivery, pickup and cod yes; online yes when a `pay` row exists; numbers 0; text empty.
- `active` false or `web.off` true: show the page, take no orders.

## Products
- View `web_products`. W never writes stock. Every priced, not hidden item is in it; without stock `left_q` is 0. Record `P` with `po` = true and `st` <= 0 means the shop never counted it: W lets customers order it, unless `web.needStock` is true; its bills leave `st` at 0 and `po` true. Any count typed sets `po` false. `left_q` already subtracts open orders.
- Photo: `photos(shop, p)`, `photo_v` is its version. Otherwise W falls back to its own photo by name.

## Orders
- `id` is an unguessable token; customer page `SITE/o/<id>`.
- Place in one transaction: lock the `shops` row `for update`, check `web_products`, `no` = max + 1 for the shop, insert as `new`.
- Items: `[{id,n,u,q,r,mrp,gst,amt}]`.
- Then `POST APP/api/ring {"id"}` without waiting for the answer.
- `new` > `accepted` or `rejected` (`why`); `accepted` > `packed` > `out` > `done`; customer may cancel while `new`, the shop until done. On accept the shop may lower quantities, so read items and totals again.
- W writes only the insert, `cancelled` while `new`, and `paid, paid_at, pay_how, pay_ref`. `rev` and `upd` are set by a trigger.
- Offer payment only when status is accepted, packed or out, `pay` is online and `paid` is false.

## Payment
- `pay(shop, kind, cfg, sec)`, one row per shop and no default: a shop without a row takes cash only. kind `off`: no online payment.
- `upi` cfg `{vpa,name}` and `link` cfg `{url}`: the shop confirms by hand. `razorpay` cfg `{key_id}`, sec `{key_secret}`. `cashfree` cfg `{app_id,test}`, sec `{secret}`.
- `sec` = base64(iv 12 bytes | tag 16 | ciphertext) of the JSON, AES-256-GCM, key = sha256(env `PAY_KEY`). Never send secrets to a browser or a log.

## Design and address
- `web.design` is one of bazaar, haveli, bagh, neel, kesar, gulab, sona, chandni; `web.color` is hex without #. A gives each new shop the next design in turn. Preview: `SITE/d/<slug>?design=<key>&color=<hex>`. Logo and cover are photos `_logo` and `_cover`.
- `conf` rows: `domain` `{base}` makes a shop's address `https://<slug>.<base>`, otherwise `SITE/d/<slug>`. `google` `{client_id}` turns on customer sign-in, redirect `SITE/auth/google`. `vapid` `{publicKey, privateKey}`.

## Delivery and customer notices
- `proofs(ord)` holds the delivery photo, `orders.proof` its version (0 = none).
- W writes `buyer_push(endpoint, ord, sub, lang)`. A sends `{t, b, u}` on accepted, rejected, packed, out, done and on cancelled by the shop.

## Bill
- From `accepted` on, `SITE/o/<id>` is the customer's bill, numbered by the order. On delivery the app adds the shop's own bill, record `B` with id `w<order id>`, `no` in the shop's running series and `on` = the order number.

## Staff and roles
Only the app uses these: `staff_links` (one link per staff member), `devices.staff`, and `shop.roles` / `shop.staff` inside the shop record. Roles never change what the website shows. The website should leave them as they are.

## Links people open
Shop site, order and app links sent to people use LINK_SITE and LINK_APP (addresses that wake a sleeping server first). Without them SITE_URL and the app's own address are used. Server calls, callbacks and sign-in keep SITE_URL and APP_URL.

## Env
`SITE_URL`, `APP_URL`, `PAY_KEY` (Render env group, generated) on both services.

## WhatsApp free trial (app side only)
`conf` key `wa` with `trial: true` = Meta's test number: `{id, sec, num, trial, shops}` (up to 5 shop ids). A sends a plain text about a new order to those shops' own WhatsApp; it is delivered only within 24 hours after that shop wrote to the number ("Hi" button in the app, time in `conf` `wa_hi:<shop>`). Nothing goes to customers in a trial. Last failure: `conf` `wa_err`.

## Udhaar payment page (app side only)
`APP/u/<token>` (sent as `LINK_APP/u/<token>`): token = `lk` in the customer record `C`. Shows the balance and the shop's own `pay` method. Answers are `R` records: `k` = `claim` (`st` wait, ok, bad), `no` (refused), `pay` (gateway confirmed). A claim lowers the balance only after the shop confirms it; a gateway payment does so by itself. Gateway links: table `due_pay`.
Orders: when the shop confirms a UPI payment, `pay_how` stays `upi` (`दुकान` only when the method is not known).

## Balance messages (app side only)
Every new line in a customer's ledger (`C.L`), from a device or from the payment page, makes the app server tell the shop and the customer: amount, and balance left. Shop: push, plus WhatsApp when the trial (Hi within 24 h) or WhatsApp Business is on. Customer: push if turned on at `/u/` (table `due_push`), WhatsApp Business template `kirana_khata_update`; otherwise the app opens a ready WhatsApp message. `C.told` = time of the last ledger entry the customer was told about. `orders` returns `seq` so an open app syncs at once.

## Pay-by date
`C.by` (YYYY-MM-DD) is the date by which a customer pays the rest, `C.bt` when it was set. Set by the shop or by the customer at `/u/` (`dueno` with `by`, at most 60 days). It ends by itself once the balance reached 0 after `bt` (`byOf` in logic.ts and due.mjs). A cleared customer leaves the dues list; the ledger and history stay.

## Shop UPI ID
When the owner saves a UPI ID in the shop settings, the app server creates the shop's `pay` row (kind `upi`), or updates its `vpa` if the kind is already `upi`. Any other kind is left alone. So the website shows the same UPI ID.

## ऐप का वर्ज़न (2.7 से)
हर दुकान का ऐप वही वर्ज़न चलाता है जो उसने "अपडेट" पेज से लगाया है। इसलिए सर्वर को पुराने ऐप (src/news.json के `min` तक) के साथ चलते रहना है। सर्वर का बदलाव पुराने ऐप को तोड़े तो `min` बढ़ाएँ, तब वह अपडेट अपने आप लगता है। हर रिलीज़ में news.json का `v` और `notes` बदलना ज़रूरी है।

## दुकान मिटाना (ऐप 2.8.1)
- एडमिन `admin/wipe` (wipe.mjs) एक लेन-देन में दुकान की हर पंक्ति मिटाता है: kirana_app की सारी टेबल, और वेबसाइट की paylinks, buyer_orders, customers, tickets। **दुकान से जुड़ी नई टेबल बनाएँ तो उसे wipe.mjs में भी जोड़ें।**
- पहली दुकान (main) मिटे तो conf में `cleared` लिखा जाता है, ताकि वेबसाइट उसे दोबारा न बनाए।
- `kirana_app.gone` में मिटी दुकानों के डिवाइस की चाबी का sha256 रहता है। ऐसे डिवाइस को 401 और `gone: true` मिलता है।

## लाइसेंस (ऐप 3.0)
- `kirana_app.shops.lic` = दुकान का सॉफ्टवेयर कब तक चलेगा। null = कोई तारीख नहीं, कभी लॉक नहीं होता। इतिहास और OTP `kirana_app.lics` में।
- तारीख निकलने पर दुकान के ऐप की हर माँग (sync, orders, join) 402 और `lic` लौटाती है, `unlock` {link, code} को छोड़कर। **वेबसाइट खुली रहती है, पर `lic <= now()` हो तो नए ऑर्डर नहीं लेती (409)।** पुराने ऑर्डर, उनके पेज और /u/ पेज चलते रहते हैं। lic null = कभी लॉक नहीं।

## पहुँचाने की फ़ोटो की जाँच (ऐप 3.1)
- ऐप का सर्वर फ़ोटो को खुद देखता है (vis.mjs, मुफ़्त मॉडल, फ़ोटो बाहर नहीं जाती)। `orders.pchk`: null = जाँच बाकी, ok, ask = मालिक देखे, none = बिना फ़ोटो पूरा हुआ। **फ़ोटो ग्राहक को तभी दिखाएँ जब `orders.proof > 0`।** ask में proof 0 रहता है, फ़ोटो proofs में होती है।

- Item photos (3.2): the app shows the shop's own photo, else `SITE_URL/pics.json` by name, else the same rules as the website's server/pics.js, copied into the app at build time (src/ui/picrule.js, look.js). If data/pics.txt, look.js or the file names in public/pics change, tell the app side. vis/ref.bin + ref.json hold ready vectors of public/pics/p for the delivery check (names in lower case).

## Live delivery (3.3)
- A writes, W reads: orders.rider (staff id, '' = owner, null = none), rider_n, rider_ph (the rider's number, else the shop's), rider_at, rider_ok (rider took it), near_at (at the door), otp (4 digits or null; W shows it from `out` on), otp_ok (true = code matched, false = handed over without the code, null = no code).
- W writes orders.lat, orders.lng (the customer's spot, nullable) when placing the order. Delivery instructions go first in orders.note.
- Shop's spot: shops.web.lat, shops.web.lng. shops.web.otp = false turns the code off.
- kirana_app.track: one row per open order, newest fix, about every 5 s moving, 15 s standing. trail is empty until `out`. A trigger deletes the row on done, cancelled, rejected, or another rider. `at` is the time of the fix.

## Built-in items (app 3.4.0)
Every shop gets the whole list from `public/items.json` (built from catalog.tsv, 2,760 items) on its first join. Existing shops get only what they lack, once per list version (`shop.ktl`); their own items are not touched. Ids are made from the name. Branded: mrp and sell filled, st 0, po true. Loose goods and items without a known price: sell 0, so they stay out of web_products until the shop types a rate. `al` = Hindi search words, `ck` = MRP not confirmed.
