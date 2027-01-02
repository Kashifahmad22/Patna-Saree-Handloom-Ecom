---
name: website-speed
description: Measures how fast a website is and makes it faster - slow first load, heavy pictures and fonts, pages that jump while loading, missing browser caching, large scripts and servers that sleep - with before and after numbers. Use whenever someone says a site is slow or laggy, asks for optimisation, performance, Lighthouse or Core Web Vitals work, or wants better Google ranking through speed.
---

# Website speed

Measure, change one thing, measure again. Guesses about speed are usually wrong, and a single Lighthouse run varies by
5 to 10 points.

```bash
node scripts/measure.mjs http://localhost:5173 /,/products,/product/example --save before.json
node scripts/measure.mjs http://localhost:5173 /,/products,/product/example --compare before.json
```

Measure the production build, served with compression, never the development server. Take "before" and "after" on the
same computer with nothing else running.

## Look at the live server first

```bash
curl -so /dev/null -w '%{time_starttransfer}s\n' https://api.example.com/health   # first visit after an hour of rest
curl -sI https://shop.example.com/assets/<file>.js | grep -i cache-control
```

A server on a free plan may sleep and need 20 seconds or more to wake. No change to the website makes up for that, so tell
the owner plainly: it needs a plan that stays on. Do not hide it with stored prices or stock, which may be wrong.

## What usually helps most, in order

1. **The main picture.** Right size for the screen, WebP or AVIF, `fetchpriority="high"`, not `loading="lazy"`. In a
   carousel, load only the first slide with the page and the others a few seconds later.
2. **Fonts.** Serve them from the site itself as WOFF2 with `font-display: swap`, and preload the one or two used at the
   top. A stylesheet from another website holds up the whole page. Keep the `unicode-range` lines; check that currency
   signs such as ₹ still show. Use the same weights, otherwise the text looks different.
3. **Caching.** Files with a hash in the name: `public, max-age=31536000, immutable`. Never the HTML page or the service
   worker, or visitors stay on an old version.
4. **Jumping pages.** Give pictures `width` and `height` or a fixed shape. While content loads, keep the space (for
   example `min-height: 100vh`), so the footer does not move.
5. **Scripts.** Load pages on demand (`React.lazy`). Load payment, chat and map scripts only when they are needed.
6. **Styles.** Remove what nothing uses (see the website-cleanup skill).
7. **Server.** An index for every filter and sort, `.lean()` or chosen fields, pages of results, requests in parallel,
   compression.

Stop when the numbers stop moving. Do not trade away readability, accessibility or correct prices for points.

## Report

A small table of before and after for each page, what was changed, and what only the owner can change (server plan, CDN).
Say that local numbers show the direction, and that real visitors' numbers come from Search Console or PageSpeed Insights.
