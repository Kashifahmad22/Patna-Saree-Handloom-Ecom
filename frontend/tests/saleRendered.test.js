// The store-wide sale on the product page, cards, top bar and home page, rendered for real in jsdom.
// Only the network is replaced, below axios.
import test, { before, after, afterEach, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url: 'http://localhost/' })
const defineGlobal = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
for (const name of ['document', 'HTMLElement', 'Node', 'Event', 'MouseEvent', 'localStorage']) defineGlobal(name, dom.window[name])
defineGlobal('getComputedStyle', dom.window.getComputedStyle.bind(dom.window))
defineGlobal('window', dom.window)
defineGlobal('navigator', dom.window.navigator)
defineGlobal('IS_REACT_ACT_ENVIRONMENT', true)
window.scrollTo = () => {}

const React = (await import('react')).default
const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { MemoryRouter } = await import('react-router-dom')
const { createServer } = await import('vite')
const axios = (await import('axios')).default
const h = React.createElement

let overrides = {}
let vite, ctx, settings, page, routes, calls, mounted

before(async () => {
  vite = await createServer({
    root, configFile: path.join(root, 'vite.config.js'), appType: 'custom', logLevel: 'error',
    server: { middlewareMode: true, hmr: false, watch: null }
  })
  ctx = await vite.ssrLoadModule('/src/context/ShopContext.jsx')
  settings = (await vite.ssrLoadModule('/src/config/siteSettings.js')).defaultSiteSettings
  page = async name => (await vite.ssrLoadModule(`/src/${name}.jsx`)).default
})
after(async () => { await vite.close() })

beforeEach(() => {
  localStorage.clear()
  calls = []
  overrides = {}
  routes = {
    '/api/product/list': () => ({ success: true, products: [{ _id: 'p1', name: 'Saree', pricePaise: 100, variants: [{ _id: 'v1', active: true, stockOnHand: 9, availableStock: 9 }, { _id: 'v2', active: true, stockOnHand: 9, availableStock: 9 }] }], pagination: { pages: 1 } }),
    '/api/storefront/public': () => ({ success: true, settings: { ...settings, ...overrides } }),
    '/api/cart/get': () => ({ success: true, cartData: {} }),
    '/api/cart/update': () => ({ success: true })
  }
  axios.defaults.adapter = async config => {
    const body = config.data ? JSON.parse(config.data) : undefined
    const url = Object.keys(routes).find(key => config.url.includes(key))
    calls.push({ url: config.url, body })
    const result = await routes[url](body)
    const response = { data: result.data ?? result, status: result.status || 200, headers: {}, config }
    if (response.status < 400) return response
    throw Object.assign(new Error('failed'), { response, config, isAxiosError: true })
  }
})
afterEach(async () => { if (mounted) await act(async () => mounted.unmount()); mounted = null; document.body.innerHTML = '' })

const flush = () => act(async () => { for (let i = 0; i < 12; i += 1) await new Promise(resolve => setTimeout(resolve, 0)) })
const mount = async (page, at = '/') => {
  const container = document.body.appendChild(document.createElement('div'))
  mounted = createRoot(container)
  await act(async () => { mounted.render(h(MemoryRouter, { initialEntries: [at] }, h(ctx.default, null, h(page)))) })
  await flush()
  return container
}

const MINUTE = 60 * 1000
const live = (now = Date.now(), extra = {}) => ({
  sale: { name: 'Pre-Wedding Sale', discount: '20%', startsAt: new Date(now - MINUTE).toISOString(), endsAt: new Date(now + 62 * MINUTE + 23500).toISOString() },
  saleChangesAt: new Date(now + 62 * MINUTE + 23500).toISOString(), serverTime: now, ...extra
})
const product = extra => ({
  _id: 'p1', slug: 'silk', name: 'Silk Saree', productType: 'saree', category: 'Sarees', price: 1039, mrp: 4035, pricePaise: 103900, details: {}, images: [],
  variants: [{ _id: 'v1', sku: 'A1', active: true, stockOnHand: 9, reserved: 0, options: {}, price: 1039, priceOverridePaise: 103900, regularPrice: 1299, priorPrice: 1299, ...extra }]
})
const serve = (saleSettings, item = product()) => {
  routes['/api/storefront/public'] = () => ({ success: true, settings: { ...settings, ...saleSettings } })
  routes['/api/product/list'] = () => ({ success: true, products: [item], pagination: { pages: 1, total: 1 } })
  routes['/api/product/silk'] = () => ({ success: true, product: item })
}
const ProductAt = async () => {
  const Product = await page('pages/Product')
  const { Routes, Route } = await import('react-router-dom')
  return () => h(Routes, null, h(Route, { path: '/product/:productId', element: h(Product) }))
}

test('a countdown shows days only when there are any, and stops at zero', async () => {
  const { formatTimeLeft } = await vite.ssrLoadModule('/src/utils/sale.js')
  assert.equal(formatTimeLeft(62 * MINUTE + 23000), '01:02:23')
  assert.equal(formatTimeLeft(50 * 60 * MINUTE), '2 days 02:00:00')
  assert.equal(formatTimeLeft(25 * 60 * MINUTE), '1 day 01:00:00')
  assert.equal(formatTimeLeft(-5), '00:00:00')
})

test('the product page shows the MRP, the normal price, the red sale price and a live countdown', async () => {
  serve(live())
  const c = await mount(await ProductAt(), '/product/silk')
  const box = c.querySelector('.sale-price')
  assert.ok(box)
  assert.equal(box.querySelector('.sale-price__now').textContent, '₹1,039')
  assert.equal(box.querySelector('s').textContent, '₹1,299')
  assert.match(box.textContent, /Extra 20% off/i)
  assert.match(box.textContent, /MRP ₹4,035/)
  assert.match(box.textContent, /You save ₹260/, 'the saving is against the real earlier price, not the MRP')
  assert.doesNotMatch(box.textContent, /74%|2,996/)
  assert.match(box.textContent, /Ends in 01:02:2\d/)
})

test('a wrong clock on the phone does not change the countdown', async () => {
  serve(live(Date.now() + 5 * 60 * MINUTE))
  const c = await mount(await ProductAt(), '/product/silk')
  assert.match(c.querySelector('.sale-price').textContent, /Ends in 01:02:2\d/)
})

test('after a cheaper earlier sale no reduction is claimed, only the sale price', async () => {
  serve(live(), product({ priorPrice: null }))
  const c = await mount(await ProductAt(), '/product/silk')
  const box = c.querySelector('.sale-price')
  assert.equal(box.querySelector('s'), null)
  assert.doesNotMatch(box.textContent, /You save|% off/i)
  assert.match(box.textContent, /₹1,039.*Sale price/)
})

test('without a sale nothing about one appears', async () => {
  serve({ sale: null, saleChangesAt: null, serverTime: Date.now() }, product({ price: 1299, priceOverridePaise: undefined, regularPrice: undefined, priorPrice: null }))
  const c = await mount(await ProductAt(), '/product/silk')
  assert.equal(c.querySelector('.sale-price'), null)
  assert.doesNotMatch(c.textContent, /Ends in/)
})

test('the top bar and the home page say which sale is live', async () => {
  serve(live())
  const bar = await mount(await page('components/Navbar'))
  assert.match(bar.querySelector('.sale-bar').textContent, /Pre-Wedding Sale is live.*Extra 20% off.*Ends in 01:02/)
  assert.ok(bar.querySelector('.sale-bar a[href="/collection"]'))
  await act(async () => mounted.unmount())
  const home = await mount(await page('pages/Home'))
  const banner = home.querySelector('.sale-banner')
  assert.match(banner.querySelector('h2').textContent, /Pre-Wedding Sale is live/)
  assert.match(banner.textContent, /Extra 20% off/)
  assert.ok(banner.querySelector('a[href="/collection"]'))
})

test('a card shows the sale price in red with the normal price crossed out', async () => {
  const Card = await page('components/ProductItem')
  let c = await mount(() => h(Card, { product: product() }))
  assert.match(c.querySelector('.product-price--sale').textContent, /₹1,039.*₹1,299.*20% off/)
  await act(async () => mounted.unmount())
  c = await mount(() => h(Card, { product: product({ priorPrice: null }) }))
  assert.equal(c.querySelector('.product-card__badge').textContent, 'Sale')
})

test('when the sale ends the page loads the normal prices by itself', async () => {
  const now = Date.now()
  const soon = new Date(now + 300).toISOString()
  serve(live(now, { sale: { ...live().sale, endsAt: soon }, saleChangesAt: soon }))
  const c = await mount(await ProductAt(), '/product/silk')
  assert.ok(c.querySelector('.sale-price'))
  serve({ sale: null, saleChangesAt: null, serverTime: now + 1000 }, product({ price: 1299, priceOverridePaise: undefined, regularPrice: undefined, priorPrice: null }))
  await act(async () => { await new Promise(done => setTimeout(done, 4200)) })
  assert.equal(c.querySelector('.sale-price'), null)
  assert.match(c.querySelector('.product-price-block').textContent, /₹1,299/)
})
