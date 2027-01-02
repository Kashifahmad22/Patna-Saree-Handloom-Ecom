---
name: website-cleanup
description: Finds and removes what a website no longer needs (unused files, pictures, styles, code, routes, packages), finds broken links, broken pictures, script errors and layout overflow on every page, and proves with page pictures that the clean-up changed nothing people can see. Use whenever someone asks to refactor, clean up, tidy, audit or slim down a website or web app, to check for broken links or unused content, or before a redesign, handover or release, even if they only say "check the whole site".
---

# Website clean-up

The order matters: first record how the site looks and behaves, then remove, then prove nothing changed. Without the
"before" pictures nobody can tell a safe removal from a broken page.

Run everything against a copy on this computer with sample data. The scripts need Node 22+ and Playwright.

## 1. Record the start

```bash
node scripts/look.mjs take http://localhost:5173 /tmp/before /,/products,/cart,/login --widths 390,820,1280
node scripts/crawl.mjs http://localhost:5173/ --paths /cart,/login
```

- `crawl.mjs` follows every link and reports script errors, failed requests, broken pictures and links, missing names and
  labels, double ids and pages wider than the screen. Pages that need a sign-in, or that no link leads to, go in `--paths`.
- To sign in, pass `--script setup.mjs`, which exports `default async context => {}` (a Playwright browser context).
- On a live site always add `--read-only`, so the check is not counted as a visitor and cannot submit anything.
- Take the pictures twice and compare them. Whatever differs between two equal runs (clocks, carousels) is noise.
- Run the tests, linter and build too, and note the results.

## 2. Find what is unused

| What | How |
|---|---|
| Files, exports, packages | `npx knip` in each app |
| Pictures, fonts | `node scripts/assets.mjs frontend backend` |
| Styles | `node scripts/css.mjs frontend src/index.css src/theme.css` (stylesheets in load order) |
| Server routes | compare the routes with the addresses the apps call |
| Old settings files | deploy files for a host that is no longer used |

These tools guess. Before removing anything, search for its name in the whole repository, including the server, tests,
emails and database seeds. Names built in code (`badge--${kind}`), files fetched by address (`robots.txt`, service
workers, icons in a manifest), pictures whose address is saved in the database, and addresses opened by outside services (payment webhooks, old links in emails) look
unused and are not.

Ask before deleting anything that holds data or that the owner may not know about. Code stays in the git history;
uploads and database records do not.

## 3. Remove and tidy, in small steps

- `css.mjs --fix` removes unused rules, and settings that a later rule always replaces.
- Split a file when it does several jobs. Move the logic without screen code (checks, calculations) into plain functions
  first, with tests that were seen to fail, then the large pieces of screen.
- Tests that read source text break when code moves. Point them at the new place, or better, replace them with a test of
  the behaviour. Never delete one just to get green.

## 4. Prove it

```bash
node scripts/look.mjs take http://localhost:5173 /tmp/after /,/products,/cart,/login --widths 390,820,1280
node scripts/look.mjs compare /tmp/before /tmp/after
```

Look at every page that is reported as changed; do not explain it away. Run the crawl, tests, linter and build again, and
use the main paths by hand or with a browser script: sign in, add, edit, buy, cancel.

## 5. Keep it clean

Copy `assets/site-health.yml` to `.github/workflows/` and fill in the three marked values. Every week it checks the live
site for broken pages and the packages for known security problems; GitHub emails the owner if it fails.

## Report

Say what was removed and how much, which faults were fixed, what was left alone and why, and the proof (pages compared,
tests passed). List separately anything that could not be checked.
