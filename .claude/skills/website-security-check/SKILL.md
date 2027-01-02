---
name: website-security-check
description: Checks the owner's own website or Node/Express API for security holes by trying them on a local test copy - admin routes without a guard, forged logins, one customer reaching another's orders, price tampering, injection, unsafe uploads, leaked keys, missing headers and outdated packages - and fixes what it finds with a test for each. Use whenever someone asks for a security check, audit or hardening of their site, shop or API, asks "is it safe?" or "can it be hacked?", or before a site goes live or handles payments or customer data.
---

# Website security check

Only check sites that belong to the person asking, and only on a copy on this computer with sample data. An unguarded
route really runs when it is called: on the live site it could delete products or send emails. Live sites may only be
read: headers, and whether pages answer.

Reading the code finds what someone forgot to think about; trying it finds what someone thought was handled. Do both.

## 1. Every route, four ways

```bash
node scripts/routes.mjs backend http://localhost:4000 --customer <token of a normal test customer>
```

It reads the Express routes from the code, then calls each as a stranger, with an unsigned token, with a token signed
with a guessable key, and as a normal customer. It reports admin routes that answer and crashes, and lists every route
that is open to anyone: go through that list with the code and ask whether each should be.

If the admin guard has another name, pass `--admin-word requireAdmin`; for `Authorization: Bearer`, `--header authorization`.
For a server that is not Express, make the same table by hand. Check that the number of routes found is plausible.

## 2. The attacks a list of routes cannot show

Work through `references/attacks.md`: sign-in, other people's data, money, input, server.

## 3. Secrets and packages

```bash
git log --all --diff-filter=A --name-only --format= | grep -iE '\.env|\.pem|credential|service-account' | sort -u
git log --all -p -G '(sk_live|rzp_live|AKIA[0-9A-Z]{16}|mongodb\+srv://[^<]+:[^<]+@|-----BEGIN)' --format=%h | head
npm audit && npm outdated
```

- Never repeat a found key in chat, a commit or a report. Say where it is; its owner must replace it, because deleting it
  from the code does not remove it from the history.
- `npm audit` does not report packages that are merely abandoned. `npm view <package> deprecated` does; for example
  multer 1.x passes the audit although its own authors advise version 2.

## 4. Fix

For each hole: a test that shows it, then the fix, then the whole test suite. Fix the cause in one shared place (a guard, a
parser) and not in each route. After upgrading a package, use the features that depend on it in a real browser.

## Report

Worst first: what someone could do with it, in plain words, where it was, and that it is fixed. Then what was tried
without success, and what was not checked. Do not call a site "secure"; say what was tested.
