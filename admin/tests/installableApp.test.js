import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { installMode } from '../src/utils/installApp.js'

const file = path => new URL(`../${path}`, import.meta.url)
const read = path => readFileSync(file(path), 'utf8')
// A PNG states its width and height in bytes 16 to 23.
const pngSize = path => { const data = readFileSync(file(path)); return `${data.readUInt32BE(16)}x${data.readUInt32BE(20)}` }

test('the manifest makes the admin installable, with icons of the stated size', () => {
  const manifest = JSON.parse(read('public/manifest.webmanifest'))
  assert.deepEqual([manifest.start_url, manifest.scope, manifest.display], ['/', '/', 'standalone'])
  assert.ok(manifest.short_name.length <= 12, 'fits under the phone icon')
  for (const icon of manifest.icons) assert.equal(pngSize(`public${icon.src}`), icon.sizes, icon.src)
  assert.ok(['192x192', '512x512'].every(size => manifest.icons.some(icon => icon.sizes === size && icon.purpose === 'any')))
  assert.ok(manifest.icons.some(icon => icon.purpose === 'maskable'))
  assert.deepEqual(manifest.shortcuts.map(item => item.url), ['/add', '/orders'])
  const html = read('index.html')
  assert.match(html, /rel="manifest" href="\/manifest\.webmanifest"/)
  assert.match(html, /rel="apple-touch-icon" href="\/icons\/apple-touch-icon\.png"/)
  assert.equal(pngSize('public/icons/apple-touch-icon.png'), '180x180')
})

const worker = ({ fetch }) => {
  const handlers = {}, cached = []
  vm.runInNewContext(read('public/sw.js'), {
    self: { addEventListener: (name, handler) => { handlers[name] = handler }, skipWaiting() {}, clients: { claim() {} } },
    caches: { open: async () => ({ add: async request => cached.push(request.url || request) }), match: async url => `cached ${url}`, keys: async () => [], delete: async () => {} },
    Request: class { constructor(url) { this.url = url } },
    fetch
  })
  return { handlers, cached }
}

test('the service worker keeps only the offline page, never store data', async () => {
  const { handlers, cached } = worker({ fetch: async () => { throw new Error('offline') } })
  await new Promise(resolve => handlers.install({ waitUntil: promise => resolve(promise) }))
  assert.deepEqual(cached, ['/offline.html'])
  let answer
  handlers.fetch({ request: { mode: 'cors', url: '/api/order/list' }, respondWith: value => { answer = value } })
  assert.equal(answer, undefined, 'orders and uploads always go straight to the server')
  handlers.fetch({ request: { mode: 'navigate', url: '/add' }, respondWith: value => { answer = value } })
  assert.equal(await answer, 'cached /offline.html')
})

test('the offline page works under the content policy', () => {
  assert.doesNotMatch(read('public/offline.html'), /<style|<script|onclick/)
})

test('each phone is told the right way to install, and an installed app is not', () => {
  const mode = options => installMode({ standalone: false, prompt: false, userAgent: '', touchPoints: 0, ...options })
  assert.equal(mode({ standalone: true, prompt: true }), '')
  assert.equal(mode({ prompt: true }), 'button')
  assert.equal(mode({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)' }), 'iphone')
  assert.equal(mode({ userAgent: 'Mozilla/5.0 (Macintosh)', touchPoints: 5 }), 'iphone', 'an iPad calls itself a Mac')
  assert.equal(mode({ userAgent: 'Mozilla/5.0 (Linux; Android 15)' }), 'android')
  assert.equal(mode({ userAgent: 'Mozilla/5.0 (Windows NT 10.0)' }), '')
})
