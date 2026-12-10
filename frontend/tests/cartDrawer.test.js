// Slide-out bag rendered in jsdom (real component via Vite's SSR loader) with a mock shop context, plus the
// pure free-shipping progress helper. Products, prices and settings are MOCK data; nothing touches the backend.
import test, { before, after, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
const defineGlobal = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
for (const name of ['window', 'document', 'HTMLElement', 'Node', 'Event', 'MouseEvent', 'KeyboardEvent']) {
  defineGlobal(name, dom.window[name] ?? dom.window)
}
defineGlobal('window', dom.window)
defineGlobal('navigator', dom.window.navigator)
defineGlobal('IS_REACT_ACT_ENVIRONMENT', true)

const React = (await import('react')).default
const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { MemoryRouter } = await import('react-router-dom')
const { createServer } = await import('vite')
const h = React.createElement

let vite
let CartDrawer
let ShopContext
let lines
let mounted

before(async () => {
  vite = await createServer({
    root,
    configFile: path.join(root, 'vite.config.js'),
    appType: 'custom',
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false, watch: null }
  })
  CartDrawer = (await vite.ssrLoadModule('/src/components/CartDrawer.jsx')).default
  ShopContext = (await vite.ssrLoadModule('/src/context/ShopContext.jsx')).ShopContext
  lines = await vite.ssrLoadModule('/src/hooks/useCartLines.js')
})
after(async () => { await vite.close() })
afterEach(async () => {
  if (!mounted) return
  await act(async () => { mounted.reactRoot.unmount() })
  mounted.container.remove()
  mounted = null
})

const variant = (overrides = {}) => ({ _id: 'v1', sku: 'RED-1', price: 1299, stockOnHand: 5, reserved: 0, active: true, options: {}, ...overrides })
const product = (overrides = {}) => ({
  _id: 'p1', slug: 'red-saree', name: 'Red Silk Saree', pricePaise: 129900,
  images: [{ url: 'https://mock.test/red.jpg', role: 'primary' }], variants: [variant()], ...overrides
})

const render = async (overrides = {}) => {
  const calls = { close: 0, navigate: [], update: [] }
  const value = {
    cartDrawerOpen: true,
    closeCartDrawer: () => { calls.close += 1 },
    navigate: to => calls.navigate.push(to),
    updateQuantity: async (...args) => { calls.update.push(args); return true },
    getCartAmountPaise: () => 259800,
    siteSettings: { shipping: { freeShippingThresholdPaise: 499900, feePaise: 5000 } },
    cartItems: { p1: { v1: 2 } },
    products: [product()],
    ...overrides
  }
  const container = document.createElement('div')
  document.body.appendChild(container)
  const reactRoot = createRoot(container)
  await act(async () => { reactRoot.render(h(MemoryRouter, null, h(ShopContext.Provider, { value }, h(CartDrawer)))) })
  mounted = { reactRoot, container }
  calls.close = 0 // ignore the close issued for the initial route
  return { container, calls }
}
const text = el => el.textContent.replace(/\s+/g, ' ').trim()

test('free-shipping progress follows the configured threshold and is off without one', () => {
  assert.deepEqual(lines.freeShippingProgress(259800, null), { enabled: false })
  assert.deepEqual(lines.freeShippingProgress(259800, 0), { enabled: false })
  const partial = lines.freeShippingProgress(250000, 500000)
  assert.deepEqual(partial, { enabled: true, unlocked: false, remainingPaise: 250000, ratio: 0.5 })
  assert.deepEqual(lines.freeShippingProgress(600000, 500000), { enabled: true, unlocked: true, remainingPaise: 0, ratio: 1 })
})

test('the open bag lists lines with quantity, line price, subtotal and progress to free shipping', async () => {
  const { container } = await render()
  const drawer = container.querySelector('.cart-drawer')
  assert.ok(drawer.classList.contains('cart-drawer--open'))
  assert.equal(drawer.getAttribute('aria-hidden'), 'false')
  assert.match(text(container.querySelector('#cart-drawer-title')), /Your bag \(2 items\)/)
  assert.equal(text(container.querySelector('.cart-drawer__name')), 'Red Silk Saree')
  assert.match(text(container.querySelector('.cart-drawer__price')), /₹2,598/)
  assert.match(text(container.querySelector('.cart-drawer__subtotal')), /₹2,598/)
  assert.match(text(container.querySelector('.cart-drawer__shipping')), /Add ₹2,401 more for free shipping/)
  assert.equal(container.querySelector('.cart-drawer__progress span').style.transform, `scaleX(${259800 / 499900})`)
  assert.equal(container.querySelector('.cart-drawer__checkout').disabled, false)
})

test('no free-shipping message is shown when the store has no threshold', async () => {
  const { container } = await render({ siteSettings: { shipping: { freeShippingThresholdPaise: null } } })
  assert.equal(container.querySelector('.cart-drawer__shipping'), null)
})

test('stepper and remove update the cart; checkout closes the bag and goes to checkout', async () => {
  const { container, calls } = await render()
  await act(async () => { container.querySelector('[aria-label="Increase quantity of Red Silk Saree"]').click() })
  await act(async () => { container.querySelector('.cart-drawer__remove').click() })
  assert.deepEqual(calls.update, [['p1', 'v1', 3], ['p1', 'v1', 0]])
  await act(async () => { container.querySelector('.cart-drawer__checkout').click() })
  assert.equal(calls.close, 1)
  assert.deepEqual(calls.navigate, ['/place-order'])
})

test('Escape closes the bag and the body scroll lock is released when it closes', async () => {
  const { calls } = await render()
  assert.equal(document.body.style.overflow, 'hidden')
  await act(async () => { window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' })) })
  assert.equal(calls.close, 1)
  await act(async () => { mounted.reactRoot.unmount() })
  mounted.container.remove()
  mounted = null
  assert.equal(document.body.style.overflow, '')
})

test('an unavailable line blocks checkout and says why', async () => {
  const { container } = await render({ products: [product({ variants: [variant({ stockOnHand: 0 })] })] })
  assert.equal(container.querySelector('.cart-drawer__checkout').disabled, true)
  assert.match(text(container.querySelector('.cart-drawer__warning')), /Currently unavailable/)
})

test('an empty bag offers a way back to the catalogue', async () => {
  const { container } = await render({ cartItems: {}, getCartAmountPaise: () => 0 })
  assert.match(text(container.querySelector('.cart-drawer__empty')), /Your bag is empty/)
  assert.equal(container.querySelector('.cart-drawer__footer'), null)
})

test('a closed bag is hidden from assistive technology', async () => {
  const { container } = await render({ cartDrawerOpen: false })
  assert.equal(container.querySelector('.cart-drawer').getAttribute('aria-hidden'), 'true')
  assert.equal(document.body.style.overflow, '')
})
