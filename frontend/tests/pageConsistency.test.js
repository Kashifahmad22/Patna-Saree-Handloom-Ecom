// Every page shares one set of building blocks: the same page heading, section heading, empty state and tiles, and
// no in-page navigation (breadcrumbs, side menus, "on this page" lists). Pages render for real in jsdom.
import test, { before, after, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url: 'http://localhost/' })
const defineGlobal = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
for (const name of ['document', 'HTMLElement', 'Node', 'Event', 'MouseEvent', 'localStorage', 'sessionStorage']) defineGlobal(name, dom.window[name])
defineGlobal('window', dom.window)
defineGlobal('getComputedStyle', dom.window.getComputedStyle.bind(dom.window))
defineGlobal('navigator', dom.window.navigator)
defineGlobal('IS_REACT_ACT_ENVIRONMENT', true)
window.scrollTo = () => {}
window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })

const React = (await import('react')).default
const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { MemoryRouter, Routes, Route } = await import('react-router-dom')
const { createServer } = await import('vite')
const axios = (await import('axios')).default

const h = React.createElement
let vite
let ShopContext
const pages = {}
let mounted

const NAMES = ['Home', 'Collection', 'CategoryPage', 'Product', 'Cart', 'Wishlist', 'Orders', 'OrderConfirmation',
  'PlaceOrder', 'About', 'Contact', 'Policy', 'NotFound', 'Verify']

before(async () => {
  vite = await createServer({
    root, configFile: path.join(root, 'vite.config.js'), appType: 'custom', logLevel: 'error',
    server: { middlewareMode: true, hmr: false, watch: null }
  })
  ShopContext = (await vite.ssrLoadModule('/src/context/ShopContext.jsx')).ShopContext
  await Promise.all(NAMES.map(async name => { pages[name] = (await vite.ssrLoadModule(`/src/pages/${name}.jsx`)).default }))
})
after(async () => { await vite.close() })
afterEach(async () => {
  if (!mounted) return
  await act(async () => { mounted.reactRoot.unmount() })
  mounted.container.remove()
  mounted = null
})

const makeProduct = n => ({
  _id: `p${n}`, slug: `saree-${n}`, name: `Silk Saree ${n}`, description: 'Handwoven.', category: 'Sarees', productType: 'saree',
  bestseller: true, collections: ['Diwali'], price: [900, 2400, 6000][n % 3], details: { fabric: 'Silk', occasion: n % 2 ? 'Wedding' : 'Party' },
  images: [{ url: `https://res.cloudinary.com/x/image/upload/${n}.jpg`, role: 'primary', altText: 'Saree', order: 0 }],
  variants: [{ _id: `v${n}`, sku: `S${n}`, active: true, stockOnHand: 5, reserved: 0, price: [900, 2400, 6000][n % 3], options: {} }]
})
const products = [1, 2, 3, 4, 5, 6].map(makeProduct)
const policyText = ['# Shipping', 'Intro text.', '## One', 'A', '## Two', 'B', '## Three', 'C', '## Four', 'D'].join('\n\n')
const siteSettings = {
  announcement: '', heroSlides: [], siteUrl: '', socialLinks: [],
  brand: { publicName: 'PSH', tagline: 'The art of ethnic wear', description: 'Sarees.' },
  legal: {}, support: { whatsapp: '919876543210', phone: '+91 98765 43210', email: 'help@example.com' },
  shipping: { feePaise: 5000, freeShippingThresholdPaise: null, message: '' }, checkout: { prepaidAvailable: true },
  policies: { shipping: policyText, returns: '', privacy: '', terms: '' }
}
const context = overrides => ({
  products, productsLoading: false, productsError: '', refreshProducts() {}, getProductById: async id => products.find(p => p.slug === id || p._id === id),
  siteSettings, siteSettingsLoaded: true, siteSettingsError: '', backendUrl: 'http://mock.test', token: 'tok', cartItems: {},
  navigate() {}, setCartItems() {}, addToCart: async () => true, updateQuantity() {}, openCartDrawer() {},
  getCartAmount: () => 0, getCartAmountPaise: () => 0, getShippingAmount: () => 50, refreshCart: async () => {}, ...overrides
})
const review = { _id: 'r1', rating: 5, title: 'Lovely', body: 'Beautiful', displayName: 'Asha D.', date: '2026-12-01', verifiedPurchase: true, images: [], product: { slug: 'saree-1', name: 'Silk Saree 1' } }
const respond = url => {
  if (url.includes('/review/recent')) return { success: true, reviews: [review] }
  if (url.includes('/review/product')) return { success: true, reviews: [review], summary: { count: 1, average: 5, distribution: { 5: 1 } }, pagination: { pages: 1 } }
  if (url.includes('/review/')) return { success: true, review: null }
  if (url.includes('facets')) return { success: true, facets: { categories: [], fabrics: [], colours: [], occasions: [] } }
  if (url.includes('/product/')) return { success: true, products, product: products[0], pagination: { page: 1, pages: 1, total: 6 } }
  return { success: true, orders: [] }
}
const mount = async (name, { entry = '/', route = '*', props = {}, value = {} } = {}) => {
  axios.get = async url => ({ data: respond(url) })
  axios.post = async url => ({ data: respond(url) })
  const container = document.createElement('div')
  document.body.appendChild(container)
  const reactRoot = createRoot(container)
  mounted = { reactRoot, container }
  await act(async () => {
    reactRoot.render(h(MemoryRouter, { initialEntries: [entry] }, h(ShopContext.Provider, { value: context(value) },
      h(Routes, null, h(Route, { path: route, element: h(pages[name], props) })))))
  })
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 30)) })
  return container
}

const VIEWS = {
  Home: ['Home'],
  'Shop all': ['Collection', { entry: '/collection', route: '/collection' }],
  Festive: ['Collection', { entry: '/collections/diwali', route: '/collections/:campaignSlug', props: { mode: 'campaign' } }],
  Category: ['CategoryPage', { entry: '/category/sarees', route: '/category/:categorySlug' }],
  'Empty category': ['CategoryPage', { entry: '/category/lehengas', route: '/category/:categorySlug' }],
  Product: ['Product', { entry: '/product/saree-1', route: '/product/:productId' }],
  Bag: ['Cart'], Wishlist: ['Wishlist'], Orders: ['Orders'],
  'Order confirmation': ['OrderConfirmation', { entry: '/order-confirmation/x', route: '/order-confirmation/:orderId' }],
  Checkout: ['PlaceOrder'], About: ['About'], Contact: ['Contact'],
  Policy: ['Policy', { props: { policyKey: 'shipping' } }],
  'Unpublished policy': ['Policy', { props: { policyKey: 'returns' } }],
  'Not found': ['NotFound'], Verify: ['Verify']
}
const OWN_HEADING = new Set(['Home', 'Product'])

for (const [view, [name, options]] of Object.entries(VIEWS)) {
  test(`${view}: no in-page navigation, one h1, shared heading`, async () => {
    const container = await mount(name, options)
    const navs = [...container.querySelectorAll('nav')].filter(nav => !/pages$/.test(nav.getAttribute('aria-label') || ''))
    assert.deepEqual(navs.map(nav => nav.getAttribute('aria-label')), [])
    assert.equal(container.querySelectorAll('a[href^="#"]').length, 0)
    assert.equal(container.querySelectorAll('h1').length, 1)
    if (!OWN_HEADING.has(view)) assert.ok(container.querySelector('main > .page-heading h1, main > form > .page-heading h1'), 'uses the shared page heading')
  })
}

test('home and product sections all use the shared left-aligned section heading', async () => {
  const home = await mount('Home')
  const sections = [...home.querySelectorAll('.shop-section')]
  assert.ok(sections.length >= 6)
  for (const section of sections) assert.ok(section.querySelector(':scope > .shop-heading--split h2 span'), section.getAttribute('aria-labelledby'))
  await act(async () => { mounted.reactRoot.unmount() })
  mounted.container.remove()
  const product = await mount('Product', VIEWS.Product[1])
  assert.deepEqual([...product.querySelectorAll('.shop-section > .shop-heading--split h2')].map(el => el.textContent.trim()),
    ['Customer reviews', 'You may also like'])
})

test('occasion, price and festive tiles are the same component', async () => {
  const home = await mount('Home')
  for (const id of ['home-occasions-heading', 'home-price-heading', 'home-festive-heading']) {
    const section = home.querySelector(`[aria-labelledby="${id}"]`)
    assert.ok(section, id)
    const tiles = [...section.querySelectorAll('.tile-grid > li > a.tile')]
    assert.ok(tiles.length > 0, id)
    for (const tile of tiles) for (const part of ['.tile__note', '.tile__title', '.tile__cta']) assert.ok(tile.querySelector(part), `${id} ${part}`)
  }
})

test('customer reviews use the same card on the homepage and the product page', async () => {
  const cardShape = container => [...container.querySelector('.review-card').children].map(el => el.className)
  const home = cardShape(await mount('Home'))
  await act(async () => { mounted.reactRoot.unmount() })
  mounted.container.remove()
  assert.deepEqual(cardShape(await mount('Product', VIEWS.Product[1])), home)
})

test('empty pages share one empty state', async () => {
  for (const name of ['Cart', 'Wishlist', 'Orders', 'NotFound', 'Verify']) {
    const container = await mount(name)
    assert.ok(container.querySelector('.empty-state .button--wine'), name)
    await act(async () => { mounted.reactRoot.unmount() })
    mounted.container.remove()
  }
  mounted = null
})

test('no stylesheet or component keeps the retired heading, tile or navigation classes', () => {
  const retired = /collection-heading|shopping-heading|page-title|info-page__hero|(product|collection)-breadcrumb|crumb-link|info-nav|policy-toc|occasion-tile|campaign-card|price-band(?!s)|catalogue-empty|promotion-banner|bg-rose-950/
  const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? walk(path.join(dir, entry.name)) : /\.(jsx|css)$/.test(entry.name) ? [path.join(dir, entry.name)] : [])
  for (const file of walk(path.join(root, 'src'))) {
    assert.doesNotMatch(fs.readFileSync(file, 'utf8'), retired, path.relative(root, file))
  }
})
