// Finds style rules that no page uses, and settings that a later rule with the same selector always replaces.
// Usage: node css.mjs <app-folder> src/index.css src/theme.css [--keep active,is-open] [--fix]
// Give the stylesheets in the order in which they load. Run it in a project that has postcss installed.
// Check the page pictures (look.mjs) before and after --fix.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const fix = args.includes('--fix')
const keep = new Set((args.includes('--keep') ? args[args.indexOf('--keep') + 1] : '').split(',').filter(Boolean))
const [app, ...sheets] = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--keep')
if (!app || !sheets.length) { console.error('Give the app folder and its stylesheets.'); process.exit(2) }
const postcss = createRequire(path.resolve(app, 'x.js'))('postcss')

const code = ['index.html', ...fs.readdirSync(path.join(app, 'src'), { recursive: true }).map(f => path.join('src', f))]
  .filter(f => /\.(html|[jt]sx?|vue|svelte)$/.test(f) && fs.existsSync(path.join(app, f))).map(f => fs.readFileSync(path.join(app, f), 'utf8')).join('\n')
// `badge--${kind}` in the code may make any class that begins with badge--.
const made = [...new Set([...code.matchAll(/([\w-]+-)\$\{/g)].map(m => m[1]))]
const used = name => keep.has(name) || made.some(start => name.startsWith(start)) ||
  new RegExp(`(?<![\\w-])${name.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}(?![\\w-])`).test(code)

const roots = sheets.map(file => postcss.parse(fs.readFileSync(path.join(app, file), 'utf8'), { from: file }))
const SHORT = { background: /^background-/, margin: /^margin-/, padding: /^padding-/, border: /^border-(top|right|bottom|left|width|style|color)/, 'border-radius': /^border-.*-radius$/ }
const unused = new Set()
let rules = 0, settings = 0

for (const root of roots) root.walkRules(rule => {
  if (rule.parent.type === 'atrule' && /keyframes/.test(rule.parent.name)) return
  const left = rule.selectors.filter(selector => {
    const outside = selector.replace(/:not\([^)]*\)/g, '')
    // Inside :is(.a, .b) one used name is enough, so such selectors are left alone.
    if (/:(is|where|has)\(/.test(outside)) return true
    const dead = [...outside.matchAll(/\.(-?[A-Za-z_][\w-]*)/g)].map(m => m[1]).filter(name => !used(name))
    dead.forEach(name => unused.add(name))
    return !dead.length
  })
  if (!left.length) { rules++; rule.remove() } else if (left.length < rule.selectors.length) rule.selectors = left
})
// Walk from the last rule to the first, remembering what each selector sets outside any media query.
const later = new Map()
for (const root of [...roots].reverse()) {
  const list = []
  root.walkRules(rule => { if (!(rule.parent.type === 'atrule' && /keyframes/.test(rule.parent.name))) list.push(rule) })
  for (const rule of list.reverse()) {
    const plain = rule.parent.type === 'root'
    if (rule.parent.type !== 'root' && !['media', 'supports'].includes(rule.parent.name)) continue
    for (const decl of rule.nodes.filter(node => node.type === 'decl')) {
      const beaten = rule.selectors.every(selector => {
        const set = later.get(selector)
        return set && [...set].some(([prop, important]) => (prop === decl.prop || SHORT[prop]?.test(decl.prop)) && (important || !decl.important))
      })
      if (beaten) { settings++; decl.remove() }
    }
    if (plain) for (const selector of rule.selectors) {
      if (!later.has(selector)) later.set(selector, new Map())
      rule.each(node => { if (node.type === 'decl') later.get(selector).set(node.prop, node.important || later.get(selector).get(node.prop)) })
    }
    if (!rule.nodes.some(node => node.type === 'decl')) rule.remove()
  }
  root.walkAtRules(/^(media|supports)$/, at => { if (!at.nodes?.length) at.remove() })
}
console.log(`${unused.size} unused class names, ${rules} rules with no use, ${settings} settings that are always replaced`)
if (unused.size) console.log([...unused].sort().join(', '))
if (fix) roots.forEach((root, i) => fs.writeFileSync(path.join(app, sheets[i]), root.toString()))
