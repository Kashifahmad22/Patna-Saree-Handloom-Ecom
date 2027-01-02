// Calls every API route of an Express app as a stranger, with a forged login and as a normal customer,
// and lists each route that answers. Anything unexpected in the list is a hole.
// Usage: node routes.mjs <backend-folder> <api-base-url> [--customer <token>] [--admin-word adminAuth] [--header token]
// Run it against a TEST copy only: a route without a guard really runs.
import fs from 'node:fs'
import path from 'node:path'
import { createHmac } from 'node:crypto'

const args = process.argv.slice(2)
const option = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback)
const [folder, base] = args
if (!folder || !/^https?:\/\/(localhost|127\.0\.0\.1)/.test(base || '')) { console.error('Give the backend folder and the address of a test copy on this computer.'); process.exit(2) }
const header = option('header', 'token')
const adminWord = option('admin-word', 'adminAuth')
const withToken = token => ({ [header]: header.toLowerCase() === 'authorization' ? `Bearer ${token}` : token })

const files = fs.readdirSync(folder, { recursive: true }).filter(f => /\.(js|mjs|ts)$/.test(f) && !/node_modules|test/i.test(f)).map(f => path.join(folder, f))
const METHODS = 'get|post|put|patch|delete|all'
// Every app and router: its routes and what is mounted on it. The key is the file and the name of the variable.
const nodes = new Map()
const defaults = new Map()
for (const file of files) {
  const text = fs.readFileSync(file, 'utf8')
  for (const m of text.matchAll(/(\w+)\s*=\s*(?:\w+\.)?(Router|express)\(/g)) {
    nodes.set(`${file}#${m[1]}`, { file, name: m[1], isApp: m[2] === 'express', routes: [], mounts: [], guarded: false })
  }
  const shared = text.match(/(?:export\s+default|module\.exports\s*=)\s+(\w+)/)
  if (shared) defaults.set(file, `${file}#${shared[1]}`)
}
const fileOf = (from, name) => {
  const text = fs.readFileSync(from, 'utf8')
  const source = text.match(new RegExp(`import\\s+${name}\\s+from\\s+['"]([^'"]+)['"]`))?.[1] || text.match(new RegExp(`\\b${name}\\s*=\\s*require\\(['"]([^'"]+)['"]`))?.[1]
  if (!source?.startsWith('.')) return null
  const target = path.join(path.dirname(from), source)
  return files.find(f => [target, `${target}.js`, `${target}.mjs`, `${target}.ts`, path.join(target, 'index.js'), target.replace(/\.js$/, '.ts')].includes(f))
}
for (const node of nodes.values()) {
  const text = fs.readFileSync(node.file, 'utf8')
  const calls = [...text.matchAll(new RegExp(`\\b${node.name}\\.(${METHODS}|use)\\(`, 'g'))]
  for (const call of calls) {
    // Read up to the next statement, so that guards on the following lines are seen too.
    const rest = text.slice(call.index + call[0].length).split(/;\s*\n|\n(?=\w+\.\w+\()/)[0]
    const address = rest.match(/^\s*(['"`])([^'"`]*)\1/)?.[2]
    const admin = new RegExp(`\\b${adminWord}\\b`).test(rest)
    if (call[1] !== 'use') { if (address?.startsWith('/')) node.routes.push({ method: call[1] === 'all' ? 'GET' : call[1].toUpperCase(), path: address, admin }); continue }
    const mounted = [...rest.matchAll(/\b(\w+)\b/g)].map(m => m[1]).map(name => nodes.has(`${node.file}#${name}`) ? `${node.file}#${name}` : defaults.get(fileOf(node.file, name))).find(key => key && nodes.has(key))
    if (mounted) node.mounts.push({ key: mounted, path: address || '', admin })
    else if (admin && !address) node.guarded = true
  }
}
const routes = []
const placed = new Set()
const walk = (key, prefix, admin) => {
  const node = nodes.get(key)
  placed.add(key)
  for (const route of node.routes) routes.push({ ...route, path: `${prefix}${route.path === '/' && prefix ? '' : route.path}`, admin: admin || node.guarded || route.admin })
  for (const mount of node.mounts) if (!key.startsWith(mount.key)) walk(mount.key, prefix + mount.path.replace(/\/$/, ''), admin || node.guarded || mount.admin)
}
for (const [key, node] of nodes) if (node.isApp) walk(key, '', false)
const lost = [...nodes].filter(([key, node]) => !placed.has(key) && node.routes.length)
const part = value => Buffer.from(JSON.stringify(value)).toString('base64url')
const unsigned = `${part({ alg: 'none', typ: 'JWT' })}.${part({ role: 'admin', id: '000000000000000000000001' })}.`
const body = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ role: 'admin', id: '000000000000000000000001', exp: 4102444800 })}`
const wrongKey = `${body}.${createHmac('sha256', 'secret').update(body).digest('base64url')}`
const people = { stranger: {}, 'unsigned token': withToken(unsigned), 'token signed with "secret"': withToken(wrongKey) }
if (option('customer')) people.customer = withToken(option('customer'))

let holes = 0
const open = []
for (const route of routes) {
  const url = base + route.path.replace(/:\w+/g, '000000000000000000000001')
  for (const [who, headers] of Object.entries(people)) {
    const answer = await fetch(url, { method: route.method, headers: { 'content-type': 'application/json', ...headers }, ...(route.method === 'GET' ? {} : { body: '{}' }) }).catch(error => ({ status: error.message }))
    const refused = [401, 403].includes(answer.status)
    if (route.admin && !refused) { holes++; console.log(`HOLE   ${who} reached admin route ${route.method} ${route.path} (${answer.status})`) }
    else if (answer.status >= 500 && answer.status !== 503) { holes++; console.log(`CRASH  ${who} ${route.method} ${route.path} (${answer.status})`) }
    else if (who === 'stranger' && !route.admin && !refused) open.push(`${route.method} ${route.path} (${answer.status})`)
  }
}
console.log(`${routes.length} routes, ${routes.filter(r => r.admin).length} for admins, ${holes} problems`)
console.log(`Open to anyone. Check that each one should be:\n  ${open.join('\n  ')}`)
if (lost.length) console.log(`NOT CHECKED, because their address could not be worked out. Try these by hand:\n  ${lost.flatMap(([, node]) => node.routes.map(route => `${route.method} ${route.path} in ${node.file}`)).join('\n  ')}`)
process.exit(holes || lost.length ? 1 : 0)
