// Rendered tests for the Product page information boxes (real components in jsdom, compiled through
// Vite's SSR loader). Store settings and the product are MOCKED context values: these tests prove what the page
// renders for a given settings payload. They do not call the backend, MongoDB or the real settings endpoint.
import test, { before, after, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url: 'http://localhost/' })
const defineGlobal = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
for (const name of ['window', 'document', 'HTMLElement', 'Node', 'Event', 'MouseEvent', 'KeyboardEvent', 'getComputedStyle']) {
  defineGlobal(name, name === 'getComputedStyle' ? dom.window.getComputedStyle.bind(dom.window) : dom.window[name] ?? dom.window)
}
defineGlobal('window', dom.window)
defineGlobal('navigator', dom.window.navigator)
defineGlobal('IS_REACT_ACT_ENVIRONMENT', true)

const React = (await import('react')).default
const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { MemoryRouter, Routes, Route } = await import('react-router-dom')
const { createServer } = await import('vite')

const h = React.createElement
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
let vite
let Product
let ShopContext
let defaultSiteSettings
let configured
let mounted

before(async () => {
  vite = await createServer({
    root,
    configFile: path.join(root, 'vite.config.js'),
    appType: 'custom',
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false, watch: null }
  })
  Product = (await vite.ssrLoadModule('/src/pages/Product.jsx')).default
  ShopContext = (await vite.ssrLoadModule('/src/context/ShopContext.jsx')).ShopContext
  defaultSiteSettings = (await vite.ssrLoadModule('/src/config/siteSettings.js')).defaultSiteSettings
  configured = makeConfigured()
})

after(async () => { await vite.close() })

afterEach(async () => {
  if (!mounted) return
  await act(async () => { mounted.reactRoot.unmount() })
  mounted.container.remove()
  mounted = null
})

const variant = (overrides = {}) => ({
  _id: 'v1', sku: 'SKU-1', options: { Colour: 'Red' }, stockOnHand: 5, reserved: 0, active: true, price: 1000, ...overrides
})
const makeProduct = (overrides = {}) => ({
  _id: 'p1', slug: 'red-saree', name: 'Red Silk Saree', description: 'A saree.', productType: 'saree',
  category: 'Silk Sarees', price: 1000, mrp: 1500, collections: [], details: { blousePieceIncluded: true },
  images: [{ url: 'https://mock.test/p1.jpg', role: 'primary', altText: 'Red' }], variants: [variant()], ...overrides
})
const settings = (overrides = {}) => ({
  ...defaultSiteSettings,
  siteUrl: 'https://shop.test',
  ...overrides
})

const render = async ({ product = makeProduct(), siteSettings = settings(), loaded = true, error = '', cartItems = {} } = {}) => {
  const calls = { updateQuantity: [], navigate: [] }
  const value = {
    getProductById: async () => product,
    updateQuantity: async (...args) => { calls.updateQuantity.push(args); return true },
    cartItems,
    navigate: to => calls.navigate.push(to),
    siteSettings,
    siteSettingsLoaded: loaded,
    siteSettingsError: error,
    products: []
  }
  const container = document.createElement('div')
  document.body.appendChild(container)
  const reactRoot = createRoot(container)
  await act(async () => {
    reactRoot.render(h(ShopContext.Provider, { value },
      h(MemoryRouter, { initialEntries: ['/product/red-saree'] },
        h(Routes, null, h(Route, { path: '/product/:productId', element: h(Product) })))))
  })
  await act(async () => { await sleep(60) })
  mounted = { reactRoot, container }
  return { container, calls }
}

const text = el => el.textContent.replace(/\s+/g, ' ').trim()
const box = (container, title) => [...container.querySelectorAll('details.info-box')]
  .find(item => text(item.querySelector('h2')) === title) || null
const titles = container => [...container.querySelectorAll('details.info-box h2')].map(text)
const click = async el => { await act(async () => { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })) }) }
const buttons = (container, label) => [...container.querySelectorAll('button')].filter(el => text(el) === label)

const makeConfigured = () => settings({
  policies: { privacy: '', terms: '', 
    shipping: '- Orders are generally processed within **1–3 business days**.\n- Delivery takes **5–10 business days** after dispatch.',
    returns: '- The issue must be reported within **7 days of delivery**.\n\nWe do not take back a product only because you changed your mind.' },
  shipping: { feePaise: 5000, freeShippingThresholdPaise: 200000, message: 'Dispatch details are shared after confirmation.' },
  support: { phone: '+91 99999 00000', whatsapp: '', email: 'care@example.test', businessHours: '10am to 6pm', description: '' },
  checkout: { codAvailable: true, codAdvancePercent: 30, prepaidAvailable: true, serviceabilityCheckAvailable: false }
})

test('five boxes hold the product facts, one shared group, all closed', async () => {
  const { container } = await render({
    siteSettings: configured,
    product: makeProduct({ details: {
      fabric: 'Organza', colour: 'Indigo', printTechnique: 'Digital print', sareeLength: '5.5 m', blousePieceIncluded: true, blouseFabric: 'Silk',
      careInstructions: 'Dry clean only.', whatsIncluded: 'Saree with blouse piece', specifications: [{ label: 'Tassels', value: 'Hand-tied' }]
    } })
  })
  assert.deepEqual(titles(container), ['Product details', 'Returns and exchanges', 'Shipping', 'Seller information', 'Need help?'])
  const boxes = [...container.querySelectorAll('details.info-box')]
  assert.deepEqual(boxes.map(item => item.open), [false, false, false, false, false])
  assert.equal(new Set(boxes.map(item => item.getAttribute('name'))).size, 1, 'opening one closes the others')
  const details = text(box(container, 'Product details'))
  for (const expected of [/Organza · Digital print · 5\.5 m/, /FabricOrganza/, /ColourIndigo/, /TasselsHand-tied/, /Blouse.*FabricSilk/, /Dry clean only/, /Saree with blouse piece/, /SKU: SKU-1/, /About this saree.*A saree\./]) assert.match(details, expected)
})

test('shipping times and the return window are read from the published policies', async () => {
  const { container } = await render({ siteSettings: configured })
  const shipping = text(box(container, 'Shipping'))
  for (const expected of [/Dispatched.*1–3 business days/, /5–10 business days/, /₹50 flat shipping per order\./, /Free shipping on orders of ₹2,000 or more\./, /Dispatch details are shared after confirmation\./, /Pay 30% now/]) assert.match(shipping, expected)
  assert.ok(box(container, 'Shipping').querySelector('a[href="/shipping-policy"]'))
  const returns = text(box(container, 'Returns and exchanges'))
  assert.match(returns, /within 7 days of delivery/)
  assert.match(returns, /changed your mind/)
  assert.ok(box(container, 'Returns and exchanges').querySelector('a[href="/returns-policy"]'))
  assert.ok(box(container, 'Returns and exchanges').querySelector('a[href="/orders"]'))
  const help = box(container, 'Need help?')
  assert.match(text(help), /10am to 6pm/)
  assert.ok(help.querySelector('a[href="mailto:care@example.test"]') && help.querySelector('a[href^="tel:"]') && help.querySelector('a[href="/contact"]'))
})

test('blank settings produce no made-up policy, time, support or free-shipping text', async () => {
  const { container } = await render({
    siteSettings: settings({
      policies: { privacy: '', terms: '', shipping: '', returns: '' },
      support: { phone: '', whatsapp: '', email: '', businessHours: '', description: '' },
      checkout: { codAvailable: false, prepaidAvailable: false }
    })
  })
  const all = text(container.querySelector('.info-boxes'))
  assert.doesNotMatch(all, /\b\d+[–-]?\d* (?:business |working )?days?\b|within|guarantee|\bfree\b|Cash on delivery|Pay online/i)
  assert.equal(container.querySelector('.info-boxes a[href="/shipping-policy"], .info-boxes a[href="/returns-policy"], .info-boxes a[href^="mailto:"]'), null)
  assert.ok(box(container, 'Returns and exchanges').querySelector('a[href="/contact"]'))
})

test('store facts wait for the settings; a failure shows a notice and the policy links only', async () => {
  let { container } = await render({ loaded: false })
  assert.deepEqual(titles(container), ['Product details'])
  await act(async () => { mounted.reactRoot.unmount() }); mounted.container.remove();
  ({ container } = await render({ loaded: false, error: 'down' }))
  assert.deepEqual(titles(container), ['Product details'])
  assert.match(text(container.querySelector('.info-boxes [role="status"]')), /could not be loaded/)
  assert.deepEqual([...container.querySelectorAll('.info-boxes a')].map(a => a.getAttribute('href')), ['/shipping-policy', '/returns-policy'])
})

test('an available product shows no stock light', async () => {
  const { container } = await render({ siteSettings: configured })
  assert.doesNotMatch(text(container), /In stock/i)
})

test('the poster is only the uploaded image, and takes no space without one', async () => {
  const sale = { name: 'Diwali Sale', discount: '20%', startsAt: new Date(Date.now() - 1000).toISOString(), endsAt: new Date(Date.now() + 9e6).toISOString() }
  let { container } = await render({ siteSettings: { ...configured, sale } })
  assert.equal(container.querySelector('.product-poster'), null)
  await act(async () => { mounted.reactRoot.unmount() }); mounted.container.remove();
  ({ container } = await render({ siteSettings: { ...configured, productPoster: { imageUrl: 'https://img.test/winter.jpg', width: 1200, height: 400 } } }))
  const poster = container.querySelector('.product-poster')
  assert.equal(text(poster), '')
  const image = poster.querySelector('img')
  assert.equal(image.getAttribute('src'), 'https://img.test/winter.jpg')
  assert.deepEqual([image.getAttribute('width'), image.getAttribute('height')], ['1200', '400'], 'the page does not jump while it loads')
  assert.ok(image.getAttribute('alt'))
})

test('a long description can be opened in full', async () => {
  const { container } = await render({ siteSettings: configured, product: makeProduct({ description: 'Soft silk. '.repeat(60) }) })
  const more = buttons(container, 'Read more')[0]
  assert.equal(more.getAttribute('aria-expanded'), 'false')
  await click(more)
  assert.equal(buttons(container, 'Read less')[0].getAttribute('aria-expanded'), 'true')
})

test('Add to cart, Buy now and quantity validation still work with the information boxes present', async () => {
  const { container, calls } = await render({ siteSettings: configured })
  assert.ok(container.querySelector('.info-boxes'))
  const input = container.querySelector('input[inputmode="numeric"]')
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value').set
    setter.call(input, '99')
    input.dispatchEvent(new window.Event('input', { bubbles: true }))
  })
  assert.equal(input.getAttribute('aria-invalid'), 'true')
  assert.equal(buttons(container, 'Add to cart')[0].disabled, true)
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value').set
    setter.call(input, '2')
    input.dispatchEvent(new window.Event('input', { bubbles: true }))
  })
  await click(buttons(container, 'Add to cart')[0])
  assert.deepEqual(calls.updateQuantity.at(-1), ['p1', 'v1', 2])
  await click(buttons(container, 'Buy now')[0])
  assert.deepEqual(calls.navigate, ['/place-order'])
})

test('the mobile sticky purchase bar renders and adds the selected variant', async () => {
  const { container, calls } = await render({ siteSettings: configured })
  const sticky = container.querySelector('.product-sticky-cart')
  assert.ok(sticky)
  await click([...sticky.querySelectorAll('button')].find(el => text(el) === 'Add to cart'))
  assert.deepEqual(calls.updateQuantity.at(-1), ['p1', 'v1', 1])
})

test('out-of-stock variants stay disabled and the page still shows the information boxes', async () => {
  const { container } = await render({
    product: makeProduct({ variants: [variant({ stockOnHand: 0 })] }), siteSettings: configured
  })
  assert.match(text(container), /Currently out of stock/)
  assert.ok(container.querySelector('.info-boxes'))
  assert.equal(buttons(container, 'Unavailable')[0].disabled, true)
})

test('error and not-found states are unchanged and render no information boxes', async () => {
  const { container } = await render({ product: null })
  assert.equal(container.querySelector('.info-boxes'), null)
})
