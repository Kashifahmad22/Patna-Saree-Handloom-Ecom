// Opens every page a visitor can reach by following links, and reports what is broken on it.
// Usage: node crawl.mjs <start-url> [--max 80] [--width 390] [--paths /cart,/login] [--script setup.mjs] [--skip-external] [--read-only]
//   --read-only blocks everything except reading. Use it on a live site, so that the check is not counted as a visitor.
// setup.mjs may export default async (context) => {} to sign in or answer outside requests.
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import path from 'node:path'

const args = process.argv.slice(2)
const option = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback)
const start = args[0]
if (!start || start.startsWith('--')) { console.error('Give the address to start from.'); process.exit(2) }

let chromium
for (const base of [path.join(process.cwd(), 'x.js'), import.meta.url]) {
  try { ({ chromium } = createRequire(base)('playwright')); break } catch { /* try the next place */ }
}
if (!chromium) { console.error('Playwright is needed: npm i -D playwright && npx playwright install chromium'); process.exit(2) }

const origin = new URL(start).origin
const max = Number(option('max', 80))
const width = Number(option('width', 390))
const clean = url => { const u = new URL(url); u.hash = ''; return u.href }
const queue = [clean(start), ...option('paths', '').split(',').filter(Boolean).map(p => clean(new URL(p, origin).href))]
const seen = new Set(queue), from = new Map(), external = new Map(), problems = [], unconfirmed = []
const add = (page, kind, detail) => problems.push({ page, kind, detail })

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width, height: 900 } })
if (args.includes('--read-only')) await context.route('**/*', route => ['GET', 'HEAD', 'OPTIONS'].includes(route.request().method()) ? route.fallback() : route.abort('aborted'))
const setup = option('script')
if (setup) await (await import(pathToFileURL(path.resolve(setup)))).default(context)

const visit = async url => {
  const page = await context.newPage()
  const where = url.replace(origin, '') || '/'
  page.on('pageerror', e => add(where, 'script error', e.message))
  page.on('console', m => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && add(where, 'console error', m.text().slice(0, 200)))
  page.on('response', r => r.status() >= 400 && r.request().resourceType() !== 'document' && add(where, `failed request ${r.status()}`, r.url()))
  page.on('requestfailed', r => !/ABORTED/.test(r.failure()?.errorText) && add(where, 'request did not load', `${r.url()} ${r.failure()?.errorText}`))
  try {
    const answer = await page.goto(url, { waitUntil: 'load', timeout: 20000 })
    await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(300)
    if (answer?.status() >= 400) add(where, `page ${answer.status()}`, `linked from ${from.get(url) || 'start'}`)
    const found = await page.evaluate(() => {
      const visible = e => e.getClientRects().length > 0
      const name = e => (e.getAttribute('aria-label') || e.textContent || e.title || [...e.querySelectorAll('img')].map(i => i.alt).join('') || e.querySelector('[aria-label]')?.getAttribute('aria-label') || '').trim()
      const ids = [...document.querySelectorAll('[id]')].map(e => e.id)
      return {
        text: document.body.innerText,
        title: document.title,
        links: [...document.querySelectorAll('a[href]')].map(a => ({ href: a.href, raw: a.getAttribute('href'), blank: a.target === '_blank' && !/noopener|noreferrer/.test(a.rel) })),
        broken: [...document.images].filter(i => i.complete && !i.naturalWidth && visible(i)).map(i => i.src),
        noAlt: [...document.images].filter(i => !i.hasAttribute('alt')).map(i => i.src),
        noName: [...document.querySelectorAll('a[href], button')].filter(e => visible(e) && !name(e)).map(e => e.outerHTML.slice(0, 120)),
        noLabel: [...document.querySelectorAll('input:not([type=hidden]), select, textarea')].filter(e => visible(e) && !e.labels?.length && !e.getAttribute('aria-label') && !e.getAttribute('aria-labelledby')).map(e => e.outerHTML.slice(0, 120)),
        h1: [...document.querySelectorAll('h1')].filter(visible).length,
        twice: [...new Set(ids.filter((id, i) => id && ids.indexOf(id) !== i))],
        anchors: [...document.querySelectorAll('a[href^="#"]')].map(a => a.getAttribute('href').slice(1)).filter(id => id && !document.getElementById(id)),
        wide: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }
    })
    if (/page not found|404/i.test(`${found.title} ${found.text.slice(0, 600)}`)) add(where, 'shows "not found"', `linked from ${from.get(url) || 'start'}`)
    for (const src of found.broken) add(where, 'broken image', src)
    for (const src of found.noAlt) add(where, 'image without alt', src)
    for (const html of found.noName) add(where, 'link or button without a name', html)
    for (const html of found.noLabel) add(where, 'field without a label', html)
    for (const id of found.twice) add(where, 'same id used twice', id)
    for (const id of found.anchors) add(where, 'jump link to nothing', `#${id}`)
    if (found.h1 !== 1) add(where, 'main headings (should be 1)', found.h1)
    if (found.wide > 0) add(where, 'wider than the screen', `${found.wide}px`)
    for (const link of found.links) {
      if (/^(#|javascript:;?|)$/.test(link.raw)) { add(where, 'link that goes nowhere', link.raw || '(empty)'); continue }
      if (!/^https?:/.test(link.href)) continue
      if (link.blank) add(where, 'new-tab link without rel=noreferrer', link.href)
      const target = clean(link.href)
      if (new URL(target).origin !== origin) {
        // Chat and share links differ only in their message, so one of each is enough.
        external.set(/wa\.me|whatsapp\.com|share|intent\//.test(target) ? target.split('?')[0] : target, where); continue
      }
      if (!seen.has(target) && seen.size < max) { seen.add(target); from.set(target, where); queue.push(target) }
    }
  } catch (error) { add(where, 'page did not open', error.message.split('\n')[0]) }
  await page.close()
}

while (queue.length) await Promise.all(queue.splice(0, 4).map(visit))
await browser.close()

if (!args.includes('--skip-external')) {
  await Promise.all([...external].map(async ([url, where]) => {
    try {
      const answer = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'Mozilla/5.0 link-check' } })
      // Many sites refuse automatic visits, so only a clear "gone" counts as broken.
      if ([404, 410].includes(answer.status)) add(where, `outside link ${answer.status}`, url)
      else if (!answer.ok) unconfirmed.push(`${url} (${answer.status})`)
    } catch (error) {
      if (error.cause?.code === 'ENOTFOUND' && !process.env.HTTPS_PROXY) add(where, 'outside link: no such website', url)
      else unconfirmed.push(`${url} (${error.cause?.code || error.message})`)
    }
  }))
}
const groups = new Map()
for (const { page, kind, detail } of problems) {
  const key = `${kind}: ${detail}`
  if (!groups.has(key)) groups.set(key, new Set())
  groups.get(key).add(page)
}
console.log(`${seen.size} pages opened${seen.size >= max ? ' (limit reached, raise --max)' : ''}, ${external.size} outside links, ${groups.size} different problems`)
for (const [key, pages] of [...groups].sort()) console.log(`- ${key}\n    on ${[...pages].slice(0, 5).join(', ')}${pages.size > 5 ? ` and ${pages.size - 5} more` : ''}`)
if (unconfirmed.length) console.log(`Open these yourself, the site did not answer an automatic visit:\n  ${unconfirmed.join('\n  ')}`)
process.exit(groups.size ? 1 : 0)
