---
name: installable-admin-app
description: Turns an existing website or admin panel into an app that can be installed on an Android phone, iPhone or computer from the browser (a PWA), with an icon, an install button, staying signed in and forms that work on a small screen, without app stores. Use whenever someone wants to install, download or "make an app" of their site, admin panel or dashboard, asks for a PWA, a home screen icon or an APK-like shortcut, or wants staff to manage a shop easily from a phone.
---

# Installable app from a website

Prefer this to a store app when the site already works: one code base, updates at once, no store fees or review. Say
clearly what it is not: it is not in the Play Store or App Store, and iPhone owners add it by hand from Safari.

If someone wants "the website and the admin" as an app, the admin usually gains most. Shoppers seldom install a shop.

## 1. The app itself

Templates are in `assets/`. Change names, colours and paths.

1. `manifest.webmanifest` and `offline.html` into the public folder; icons with
   `node scripts/icons.mjs logo.svg public/icons "#1e1218"`, then look at them.
2. In `<head>`: `<link rel="manifest">`, `<link rel="apple-touch-icon">`, `<meta name="theme-color">`,
   `<meta name="apple-mobile-web-app-title">`.
3. `sw.js` into the public folder. It keeps **only** the "no internet" page. Do not store orders, customers or the app's own
   files: an old stock number or a version that will not update causes more trouble than offline use is worth.
4. `installApp.js`: call `startInstalledApp()` before the app renders, because the browser offers installation only once.
   It also reloads, once, when an app left open for days asks for a file that an update has replaced.
5. `InstallApp.jsx`: the button, and the steps by hand for iPhone. Give it the look of the site.
6. Hosting: the manifest and `sw.js` must not be rewritten to index.html, `sw.js` must not be cached for long, and the
   Content-Security-Policy must allow them (`default-src 'self'` does).

## 2. Staying signed in, safely

Being signed out each time makes an app useless, but a lost phone must not open the shop. Offer a tick box "Keep me signed
in for 7 days", off by default. Tick: a 7-day token in localStorage. No tick: one hour, in sessionStorage. Tie the token to
the current password (for example a short hash of the stored password hash), so that changing the password signs out every
phone. Tell the owner that this is what to do when a phone is lost.

## 3. Made for a thumb

- A bar at the bottom with the three or four daily actions; the rest under "More". Add `env(safe-area-inset-bottom)`.
- Long forms in short steps, with required fields first. Name the steps and show "Step 2 of 5". When a required field is
  missing, open its step and point at the field. The keyboard's Go key must not save a half-filled form.
- `<input type="file" accept="image/*" capture="environment">` opens the camera. Offer the gallery too, and shrink photos in
  the browser before sending: phones make files of 5 to 12 MB.
- Inputs of at least 16px, otherwise an iPhone zooms in. Buttons at least 44px high. No sideways scrolling at 320px.

## 4. Check

```bash
node scripts/check.mjs http://localhost:5174/     # the production build
```

Then do the main task from start to finish on a phone-sized screen. Say plainly if it was not tried on a real phone, and
give the owner the install steps for Android and iPhone in a few lines.
