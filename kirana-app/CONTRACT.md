# Billing app (A, `kirana-app/`) and website (W, repo root)

One Postgres, schema `kirana_app`, created by `kirana-app/schema.sql`. Both servers run that file at start, in one transaction. It is idempotent.

## Who owns what
- A: the only admin (`APP/admin`), shop accounts and passwords, shop profile, payment settings, order status, notifications, WhatsApp, stock and bills, photos of items.
- W: storefront per shop, cart, placing orders, the customer's order page, payment gateways, customer accounts (customers only). W `/admin` redirects to `APP/admin`.

## Shops
- Storefront `SITE/d/<slug>`. Find the shop through `slugs`, so links sent earlier keep working after a rename. Root `/` shows shop `main`.
- Name `n`, WhatsApp `ph`, address `ad`, GST `gs`. `web` = `{off, about, hours, delivery, pickup, cod, online, fee, freeAbove, minOrder, pins, slots, fssai, lang}`. A missing key means: delivery, pickup and cod yes; online yes when a `pay` row exists; numbers 0; text empty.
- `active` false or `web.off` true: show the page, take no orders.

## Products
- View `web_products`. W never writes stock. `left_q` already subtracts open orders.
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
- `pay(shop, kind, cfg, sec)`; row `shop=''` is the admin's default for shops without their own row. kind `off` on a shop's row: no online payment.
- `upi` cfg `{vpa,name}` and `link` cfg `{url}`: the shop confirms by hand. `razorpay` cfg `{key_id}`, sec `{key_secret}`. `cashfree` cfg `{app_id,test}`, sec `{secret}`.
- `sec` = base64(iv 12 bytes | tag 16 | ciphertext) of the JSON, AES-256-GCM, key = sha256(env `PAY_KEY`). Never send secrets to a browser or a log.

## Env
`SITE_URL`, `APP_URL`, `PAY_KEY` (Render env group, generated) on both services.
