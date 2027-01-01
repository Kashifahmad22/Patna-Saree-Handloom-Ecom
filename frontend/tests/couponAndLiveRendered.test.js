// Coupons in the cart and the live numbers on the product page, rendered for real in jsdom.
// Only the network is replaced, below axios.
import test, { before, after, afterEach, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url: 'http://localhost/' })
const defineGlobal = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
for (const name of ['document', 'HTMLElement', 'Node', 'Event', 'MouseEvent', 'localStorage', 'sessionStorage']) defineGlobal(name, dom.window[name])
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
  sessionStorage.clear()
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
    if (!url) throw new Error(`no mock for ${config.url}`)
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

const text = element => element?.textContent.replace(/\s+/g, ' ').trim()
const button = (container, label) => [...container.querySelectorAll('button')].find(item => text(item) === label)
const type = async (input, value) => act(async () => {
  Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value').set.call(input, value)
  input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
})
const item = extra => ({
  _id: 'p1', slug: 'silk', name: 'Silk Saree', productType: 'saree', category: 'Sarees', price: 2000, pricePaise: 200000, details: {}, images: [],
  variants: [{ _id: 'v1', sku: 'A1', active: true, stockOnHand: 9, reserved: 0, options: {}, price: 2000 }], ...extra
})
const serve = product => {
  routes['/api/product/list'] = () => ({ success: true, products: [product], pagination: { pages: 1, total: 1 } })
  routes['/api/product/silk'] = () => ({ success: true, product })
  routes['/api/coupon/offers'] = () => ({ success: true, offers: [{ code: 'NEW200', discountType: 'flat', discountValue: 200, minOrderPaise: 99900, endsAt: null, firstOrderOnly: true, allowWithSale: false }] })
}

test('a coupon typed in the cart comes off the total, survives a reload and can be removed', async () => {
  serve(item())
  localStorage.setItem('guestCart', JSON.stringify({ p1: { v1: 1 } }))
  const { saveGuestCart } = await vite.ssrLoadModule('/src/utils/guestCart.js')
  saveGuestCart({ p1: { v1: 1 } })
  routes['/api/coupon/check'] = body => body.couponCode === 'WELCOME10'
    ? { success: true, coupon: { code: 'WELCOME10', discountPaise: 20000 } }
    : { status: 409, data: { success: false, message: 'This coupon code is not valid.' } }
  const container = await mount(await page('pages/Cart'))
  assert.match(text(container.querySelector('.coupon-box__offers')), /NEW200 ₹200 offon orders from ₹999 · first order only · not during a sale/)

  await type(container.querySelector('#coupon-code'), 'wrong')
  await act(async () => button(container, 'Apply').click()); await flush()
  assert.match(text(container.querySelector('[role="alert"]')), /not valid/)
  assert.match(text(container.querySelector('.cart-summary dl')), /Total payable₹2,050/)

  await type(container.querySelector('#coupon-code'), ' welcome 10 ')
  await act(async () => button(container, 'Apply').click()); await flush()
  assert.match(text(container.querySelector('.coupon-box')), /WELCOME10 applied\. You save ₹200/)
  assert.match(text(container.querySelector('.cart-summary dl')), /Coupon WELCOME10-₹200.*Total payable₹1,850/)
  assert.equal(sessionStorage.getItem('couponCode'), 'WELCOME10')

  await act(async () => container.querySelector('.coupon-box--applied button').click()); await flush()
  assert.match(text(container.querySelector('.cart-summary dl')), /Total payable₹2,050/)
  assert.equal(sessionStorage.getItem('couponCode'), null)
})

const openProduct = async () => {
  const Product = await page('pages/Product')
  const { Routes, Route } = await import('react-router-dom')
  return mount(() => h(Routes, null, h(Route, { path: '/product/:productId', element: h(Product) })), '/product/silk')
}

test('the product page shows the real numbers, and one shopper keeps one id', async () => {
  serve(item({ showViewing: true, boughtWindow: '24h' }))
  routes['/api/product/p1/live'] = () => ({ success: true, viewing: 3, bought: { count: 1250, window: '24h' } })
  const container = await openProduct()
  assert.equal(text(container.querySelector('.live-badges')), '1,250 bought in 24 hours3 viewing now')
  const sent = () => calls.filter(call => call.url.endsWith('/live')).map(call => call.body.viewerId)
  await act(async () => document.dispatchEvent(new dom.window.Event('visibilitychange'))); await flush()
  assert.equal(new Set(sent()).size, 1)
  assert.ok(sent().length >= 2)
})

test('only true numbers are shown, and nothing is asked when the badges are off', async () => {
  serve(item({ showViewing: true, boughtWindow: '24h' }))
  routes['/api/product/p1/live'] = () => ({ success: true, viewing: 1, bought: { count: 0, window: '24h' } })
  assert.equal(text((await openProduct()).querySelector('.live-badges')), '1 viewing now', 'no sale is claimed before there is one')
  await act(async () => mounted.unmount()); mounted = null; calls = []
  serve(item())
  assert.equal((await openProduct()).querySelector('.live-badges'), null)
  assert.equal(calls.filter(call => call.url.endsWith('/live')).length, 0)
})
