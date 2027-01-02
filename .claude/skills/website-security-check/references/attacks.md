# What to try on a test copy

Write one short script that tries each line and prints PASS or FAIL. Expect a clear refusal (400, 401, 403, 404, 409, 413
or 429), never a 500 and never a success.

## Sign-in
- Send objects in place of text: `{"email":{"$gt":""},"password":{"$gt":""}}` (MongoDB), `' OR 1=1 --` (SQL).
- Register with extra fields: `role`, `isAdmin`, `tokenVersion`, `balance`.
- Guess the admin password eight times; it should be blocked. Check that the limit cannot be escaped with a made-up
  `X-Forwarded-For` (the `trust proxy` setting must match the number of proxies in front of the server).
- After a password change, old sessions must stop working. A reset link must work once and expire.
- The answers for "unknown email" and "wrong password" should be the same.

## Other people's data
With a second customer's sign-in, use the first customer's order number on every route: view, cancel, return, pay again,
print. Also send `{"orderId":{"$ne":null}}`.

## Money
- Send your own `price`, `total`, `discount`, `paymentStatus`; the server must work these out itself.
- Quantities: -5, 0, 1.5, 1e9, text. The same item twice. One more than the stock, from two browsers at once.
- A coupon twice at the same moment; an expired one.
- The same order request twice (double click): one order.
- A payment confirmation with a wrong signature, for another order, or with another amount. A webhook without a signature.
- Refund more than was paid, and the same refund twice.

## Input
- `<script>alert(1)</script>` and `"><img src=x onerror=alert(1)>` in names, reviews, addresses; look at them in the shop,
  the admin panel, emails and printed pages.
- Text that starts with `=`, `+`, `-` or `@` in anything exported as CSV; it must be made harmless.
- Very long text, broken JSON, a body of 200 kB, `page=-1`, `limit=100000`, a search for `(((a+)+)+`.
- Uploads: HTML renamed to .jpg, `../../x` as the file name, a file over the limit, too many files.

## Server and hosting
- Another website's `Origin` must not be allowed by CORS, above all together with credentials.
- Headers on every site: Content-Security-Policy without `unsafe-inline` for scripts, Strict-Transport-Security,
  X-Content-Type-Options, a frame rule, Referrer-Policy, Permissions-Policy.
- Errors must not show stack traces, database text or versions.
- Logs must not hold passwords, tokens, card or full contact details.
- Nothing secret in the browser bundle: search the built files for `key`, `secret`, `mongodb`, `sk_`.
