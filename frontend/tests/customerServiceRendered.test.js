// Cancelling, returning, unsubscribing, expired sessions and guest-cart safety. Everything runs for real in jsdom;
// only the network is replaced, below axios, so interceptors and headers behave as they do in the browser.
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

let vite, ctx, Orders, Unsubscribe, routes, calls, mounted

before(async () => {
  vite = await createServer({
    root, configFile: path.join(root, 'vite.config.js'), appType: 'custom', logLevel: 'error',
    server: { middlewareMode: true, hmr: false, watch: null }
  })
  ctx = await vite.ssrLoadModule('/src/context/ShopContext.jsx')
  Orders = (await vite.ssrLoadModule('/src/pages/Orders.jsx')).default
  Unsubscribe = (await vite.ssrLoadModule('/src/pages/Unsubscribe.jsx')).default
})
after(async () => { await vite.close() })

beforeEach(() => {
  localStorage.clear()
  calls = []
  routes = {
    '/api/product/list': () => ({ success: true, products: [{ _id: 'p1', name: 'Saree', pricePaise: 100, variants: [{ _id: 'v1', active: true, stockOnHand: 9, availableStock: 9 }, { _id: 'v2', active: true, stockOnHand: 9, availableStock: 9 }] }], pagination: { pages: 1 } }),
    '/api/storefront/public': () => ({ success: false }),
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
const Probe = () => {
  const { token, cartItems } = React.useContext(ctx.ShopContext)
  return h('output', { id: 'state' }, JSON.stringify({ token, cartItems }))
}
const mount = async (page, at = '/orders') => {
  const container = document.body.appendChild(document.createElement('div'))
  mounted = createRoot(container)
  await act(async () => { mounted.render(h(MemoryRouter, { initialEntries: [at] }, h(ctx.default, null, h(Probe), page && h(page)))) })
  await flush()
  return container
}
const state = c => JSON.parse(c.querySelector('#state').textContent)
const button = (c, text) => [...c.querySelectorAll('button')].find(b => text.test(b.textContent))
const click = async element => { await act(async () => element.click()); await flush() }
const setValue = async (element, value) => {
  const proto = Object.getPrototypeOf(element)
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(element, value)
    element.dispatchEvent(new dom.window.Event(element.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }))
  })
}
const order = extra => ({
  _id: '665f1c2e8f1b2c0012345678', status: 'Order Placed', paymentMethod: 'COD', paymentStatus: 'cod_pending',
  items: [{ productId: 'p1', variantId: 'v1', name: 'Silk Saree', quantity: 1, price: 100, image: [] }],
  totalPaise: 10000, address: {}, date: 1, timeline: [], cancelMode: '', cancellationRequest: '', returnUntil: null, ...extra
})
const signedIn = list => {
  localStorage.setItem('token', 'tok')
  let current = list
  routes['/api/order/userorders'] = () => ({ success: true, orders: current })
  return next => { current = next }
}

test('a customer cancels an order after confirming, with an optional reason', async () => {
  const setOrders = signedIn([order({ cancelMode: 'cancel' })])
  routes['/api/order/cancel'] = () => { setOrders([order({ status: 'Cancelled' })]); return { success: true, requested: false, message: 'Your order has been cancelled.' } }
  const c = await mount(Orders)
  await click(button(c, /^Cancel order$/))
  assert.equal(calls.some(call => call.url.includes('/cancel')), false, 'nothing is sent before confirming')
  await setValue(c.querySelector('.order-request input'), 'Wrong colour')
  await click(button(c, /^Yes, cancel this order$/))
  assert.deepEqual(calls.find(call => call.url.includes('/order/cancel')).body, { orderId: order()._id, reason: 'Wrong colour' })
  assert.match(c.textContent, /Cancelled/)
  assert.equal(button(c, /^Cancel order$/), undefined)
})

test('a paid order says the refund comes first, and an open request is shown instead of the button', async () => {
  signedIn([order({ cancelMode: 'request', paymentMethod: 'Razorpay', paymentStatus: 'paid' })])
  let c = await mount(Orders)
  await click(button(c, /^Request cancellation$/))
  assert.match(c.querySelector('.order-request').textContent, /refund/i)
  await act(async () => mounted.unmount())
  signedIn([order({ cancellationRequest: 'open' })])
  c = await mount(Orders)
  assert.match(c.textContent, /cancellation request/i)
  assert.equal(button(c, /cancel/i), undefined)
})

test('a return is requested with a reason and details while the 7-day window is open', async () => {
  const setOrders = signedIn([order({ status: 'Delivered', returnUntil: new Date(Date.now() + 3600000).toISOString() })])
  routes['/api/order/return'] = () => { setOrders([order({ status: 'Return Requested' })]); return { success: true, message: 'Received.' } }
  const c = await mount(Orders)
  await click(button(c, /^Request a return$/))
  assert.match(c.querySelector('.order-request').textContent, /Delivered later than promised/)
  assert.match(c.querySelector('.order-request').textContent, /we pay the return courier/i)
  await setValue(c.querySelector('.order-request select'), 'damaged')
  await setValue(c.querySelector('.order-request textarea'), 'Tear near the border')
  await click(button(c, /^Send return request$/))
  assert.deepEqual(calls.find(call => call.url.includes('/order/return')).body,
    { orderId: order()._id, reason: 'damaged', details: 'Tear near the border' })
  assert.equal(button(c, /^Request a return$/), undefined)
})

test('orders that cannot be changed offer neither action', async () => {
  signedIn([order({ status: 'Shipped' })])
  const c = await mount(Orders)
  assert.equal(button(c, /cancel|return/i), undefined)
})

test('an expired session signs the customer out and asks them to sign in', async () => {
  localStorage.setItem('token', 'old')
  const expired = () => ({ status: 401, data: { success: false, message: 'Session expired or invalid. Please sign in again.' } })
  routes['/api/order/userorders'] = expired
  routes['/api/cart/get'] = expired
  const c = await mount(Orders)
  assert.equal(state(c).token, '')
  assert.equal(localStorage.getItem('token'), null)
  assert.match(c.textContent, /Sign in to see your orders/)
})

const guest = items => localStorage.setItem('psh_guest_cart_v1', JSON.stringify({ version: 1, items }))
const savedGuest = () => JSON.parse(localStorage.getItem('psh_guest_cart_v1') || '{"items":{}}').items

test('a guest bag stays saved until the server has accepted it', async () => {
  localStorage.setItem('token', 'tok')
  guest({ p1: { v1: 2 } })
  let answer
  routes['/api/cart/get'] = () => new Promise(resolve => { answer = resolve })
  const c = await mount(null)
  assert.deepEqual(savedGuest(), { p1: { v1: 2 } }, 'closing the tab now must not lose the bag')
  answer({ success: true, cartData: {} })
  await flush()
  assert.deepEqual(savedGuest(), {})
  assert.deepEqual(state(c).cartItems, { p1: { v1: 2 } })
})

test('only the lines that could not be sent are kept for the next attempt', async () => {
  localStorage.setItem('token', 'tok')
  guest({ p1: { v1: 2, v2: 1 } })
  routes['/api/cart/update'] = body => {
    if (body.variantId === 'v2') return { status: 503, data: { success: false, message: 'Busy' } }
    return { success: true }
  }
  await mount(null)
  assert.deepEqual(savedGuest(), { p1: { v2: 1 } })
})

test('a guest bag survives a session that has already expired', async () => {
  localStorage.setItem('token', 'old')
  guest({ p1: { v1: 2 } })
  routes['/api/cart/get'] = () => ({ status: 401, data: { success: false, message: 'Session expired.' } })
  const c = await mount(null)
  assert.deepEqual(state(c), { token: '', cartItems: { p1: { v1: 2 } } })
  assert.deepEqual(savedGuest(), { p1: { v1: 2 } })
})

test('the unsubscribe page acts only when the button is pressed', async () => {
  routes['/api/newsletter/unsubscribe'] = () => ({ success: true, message: 'You have been unsubscribed.' })
  const c = await mount(Unsubscribe, '/unsubscribe#token=abc.def')
  assert.equal(calls.some(call => call.url.includes('unsubscribe')), false)
  await click(button(c, /^Unsubscribe$/))
  assert.deepEqual(calls.find(call => call.url.includes('unsubscribe')).body, { token: 'abc.def' })
  assert.match(c.textContent, /You have been unsubscribed/)
})

test('an unsubscribe page opened without its link points to the contact page', async () => {
  const c = await mount(Unsubscribe, '/unsubscribe')
  assert.equal(button(c, /^Unsubscribe$/), undefined)
  assert.ok(c.querySelector('a[href="/contact"]'))
})
