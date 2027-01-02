// Measures pages with Lighthouse, three times each, and prints the middle result.
// Usage: node measure.mjs http://localhost:5173 /,/products [--runs 3] [--save before.json] [--compare before.json]
// Needs: npm i -D lighthouse, and Chrome (set CHROME_PATH if it is not found).
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import fs from 'node:fs'

const args = process.argv.slice(2)
const option = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback)
const [base, pages = '/'] = args
if (!/^https?:/.test(base || '')) { console.error('Give the address of the site.'); process.exit(2) }
const runs = Number(option('runs', 3))
const before = option('compare') && JSON.parse(fs.readFileSync(option('compare'), 'utf8'))
const run = promisify(execFile)
const middle = list => list.sort((a, b) => a - b)[Math.floor(list.length / 2)]
const result = {}

for (const page of pages.split(',')) {
  const all = []
  // One at a time: two measurements at once would slow each other down.
  for (let i = 0; i < runs; i++) {
    const { stdout } = await run('npx', ['lighthouse', new URL(page, base).href, '--quiet', '--output=json', '--chrome-flags=--headless --no-sandbox'], { maxBuffer: 64 * 1024 * 1024 })
    all.push(JSON.parse(stdout))
  }
  const number = pick => middle(all.map(pick))
  result[page] = {
    speed: Math.round(number(r => r.categories.performance.score) * 100),
    accessibility: Math.round(number(r => r.categories.accessibility.score) * 100),
    seo: Math.round(number(r => r.categories.seo.score) * 100),
    'main picture s': +(number(r => r.audits['largest-contentful-paint'].numericValue) / 1000).toFixed(1),
    'busy ms': Math.round(number(r => r.audits['total-blocking-time'].numericValue)),
    jump: +number(r => r.audits['cumulative-layout-shift'].numericValue).toFixed(3),
    kB: Math.round(number(r => r.audits['total-byte-weight'].numericValue) / 1024)
  }
  const old = before?.[page]
  console.log(page, Object.entries(result[page]).map(([name, value]) => `${name} ${old && old[name] !== value ? `${old[name]} -> ` : ''}${value}`).join(' | '))
  const worst = Object.values(all[0].audits).filter(a => a.details?.overallSavingsMs > 100 || a.details?.overallSavingsBytes > 20000)
  if (!before) for (const audit of worst) console.log(`   ${audit.title}: ${audit.displayValue || ''}`)
}
if (option('save')) fs.writeFileSync(option('save'), JSON.stringify(result, null, 2))
