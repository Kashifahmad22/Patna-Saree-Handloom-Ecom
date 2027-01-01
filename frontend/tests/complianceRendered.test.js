// Complaints, grievance officer, product information, prior price, GST and privacy notices, rendered for real in jsdom.
// Only the network is replaced, below axios.
import { existsSync } from 'node:fs'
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
const button = (c, text) => [...c.querySelectorAll('button')].find(b => text.test(b.textContent))
const click = async element => { await act(async () => element.click()); await flush() }
const setValue = async (element, value) => {
  const proto = Object.getPrototypeOf(element)
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(element, value)
    element.dispatchEvent(new dom.window.Event(element.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }))
  })
}
const officer = { name: 'Asha Devi', designation: 'Owner', phone: '+91 98765 43210', email: 'asha@example.in' }
const recorded = {
  ticket: 'PSH-C-ABCDEFGH', status: 'received', statusLabel: 'Received', topic: 'Delivery', orderReference: '', message: 'My parcel has not arrived.',
  createdAt: '2027-01-01T10:00:00Z', resolveBy: '2027-02-01T10:00:00Z', updates: []
}

test('the grievance officer is shown in the footer and on the contact page, and nothing is shown while unnamed', async () => {
  overrides = { legal: { ...settings.legal, grievanceOfficer: officer } }
  for (const name of ['components/Footer', 'pages/Contact']) {
    const c = await mount(await page(name))
    assert.match(c.textContent, /Grievance officer/i, name)
    assert.match(c.textContent, /Asha Devi.*Owner/s, name)
    assert.ok(c.querySelector('a[href="tel:+919876543210"]'), name)
    assert.ok(c.querySelector('a[href="mailto:asha@example.in"]'), name)
    assert.ok(c.querySelector('a[href="/complaints"]'), name)
    await act(async () => mounted.unmount())
  }
  // An API that is still on the previous version has no such field.
  overrides = { legal: { businessName: 'X' } }
  for (const name of ['components/Footer', 'pages/Contact']) {
    const c = await mount(await page(name))
    assert.doesNotMatch(c.textContent, /Grievance officer/i, name)
    await act(async () => mounted.unmount())
  }
  mounted = null
})

test('a complaint is sent, then shown back as recorded with its ticket', async () => {
  routes['/api/complaint'] = () => ({ success: true, emailed: true, complaint: recorded })
  const c = await mount(await page('pages/Complaints'))
  await setValue(c.querySelector('#complaint-name'), 'Asha')
  await setValue(c.querySelector('#complaint-email'), 'a@b.in')
  await setValue(c.querySelector('#complaint-topic'), 'delivery')
  await setValue(c.querySelector('#complaint-message'), recorded.message)
  await click(button(c, /^Send complaint$/))
  assert.equal(calls.at(-1).body.topic, 'delivery')
  assert.match(c.textContent, /PSH-C-ABCDEFGH/)
  assert.match(c.textContent, /My parcel has not arrived/)
  assert.match(c.textContent, /copy.*email/i)
  assert.match(document.activeElement.textContent, /PSH-C-ABCDEFGH/, 'the ticket is brought into view')
})

test('when no copy could be emailed the page says so, and a refused complaint keeps what was typed', async () => {
  routes['/api/complaint'] = () => ({ success: true, emailed: false, complaint: recorded })
  const Complaints = await page('pages/Complaints')
  let c = await mount(Complaints)
  const fill = async () => {
    for (const [id, value] of [['name', 'Asha'], ['email', 'a@b.in'], ['topic', 'delivery'], ['message', recorded.message]]) await setValue(c.querySelector(`#complaint-${id}`), value)
  }
  await fill()
  await click(button(c, /^Send complaint$/))
  assert.match(c.textContent, /could not email/i)
  await act(async () => mounted.unmount())
  routes['/api/complaint'] = () => ({ status: 400, data: { success: false, message: 'Enter a valid email address.' } })
  c = await mount(Complaints)
  await fill()
  await click(button(c, /^Send complaint$/))
  assert.match(c.querySelector('[role="alert"]').textContent, /valid email/)
  assert.equal(c.querySelector('#complaint-message').value, recorded.message)
})

test('a complaint can be tracked with its ticket and email', async () => {
  routes['/api/complaint/track'] = () => ({ success: true, complaint: { ...recorded, statusLabel: 'Resolved', updates: [{ statusLabel: 'Resolved', reply: 'Refunded today.', at: '2027-01-02T10:00:00Z' }] } })
  const c = await mount(await page('pages/Complaints'))
  await setValue(c.querySelector('#track-ticket'), 'PSH-C-ABCDEFGH')
  await setValue(c.querySelector('#track-email'), 'a@b.in')
  await click(button(c, /^Check status$/))
  assert.match(c.textContent, /Refunded today\./)
})

const product = extra => ({
  _id: 'p1', slug: 's', name: 'Silk Saree', productType: 'saree', category: 'Sarees', price: 800, mrp: 1500, details: {}, images: [],
  variants: [{ _id: 'v1', sku: 'A1', active: true, stockOnHand: 5, reserved: 0, price: 800, priorPrice: null }], ...extra
})
const declarations = {
  makerRole: 'manufacturer', makerName: 'Example Weaves', makerAddress: '1 Mill Road, Surat', netQuantity: '1 piece', dimensions: '5.5 m x 1.1 m',
  countryOfOrigin: 'China', importerName: 'Example Imports', importerAddress: 'Mumbai', hsnCode: '5007', gstRatePercent: 5
}

test('the product page states who made it, size, quantity, origin, importer and MRP', async () => {
  const Info = await page('components/ProductDeclarations')
  const c = await mount(() => h(Info, { product: product({ declarations }), support: { email: 'help@example.in' } }))
  for (const expected of [/Manufactured by.*Example Weaves.*Surat/, /1 piece/, /5\.5 m x 1\.1 m/, /Country of origin.*China/, /Imported by.*Example Imports/, /MRP.*₹1,500.*inclusive of all taxes/i, /help@example\.in/]) assert.match(c.textContent, expected)
  await act(async () => mounted.unmount())
  const old = await mount(() => h(Info, { product: product({ mrp: undefined }), support: {} }))
  assert.equal(old.textContent.trim(), '', 'nothing is claimed when nothing was entered')
})

test('only a real earlier price is struck through, never the MRP', async () => {
  const ProductItem = await page('components/ProductItem')
  let c = await mount(() => h(ProductItem, { product: product() }))
  assert.doesNotMatch(c.textContent, /off|1,500/)
  await act(async () => mounted.unmount())
  c = await mount(() => h(ProductItem, { product: product({ variants: [{ ...product().variants[0], priorPrice: 1000 }] }) }))
  assert.match(c.querySelector('.product-price').textContent, /₹800.*₹1,000.*20% off/)
})

test('a review entered by the shop is labelled, and a customer review is not', async () => {
  const ReviewCard = await page('components/ReviewCard')
  const review = { rating: 5, body: 'Nice', displayName: 'Asha', date: 1 }
  const c = await mount(() => h('div', null, h(ReviewCard, { review: { ...review, enteredByStore: true } }), h(ReviewCard, { review })))
  assert.equal(c.querySelectorAll('.review-card__source').length, 1)
  assert.match(c.textContent, /added by our shop/i)
})

test('sign-up links to the privacy policy and terms; signing in does not repeat it', async () => {
  const c = await mount(await page('pages/Login'))
  assert.equal(c.querySelector('a[href="/privacy-policy"]'), null)
  await click(button(c, /^Create an account$/))
  assert.ok(c.querySelector('a[href="/privacy-policy"]') && c.querySelector('a[href="/terms-and-conditions"]'))
})

test('the checkout summary says how much GST is included, for the way of paying that is chosen', async () => {
  localStorage.setItem('token', 'tok')
  routes['/api/cart/get'] = () => ({ success: true, cartData: { p1: { v1: 1 } } })
  const quote = { success: true, lines: [], subtotalPaise: 100000, shippingPaise: 5000, totalPaise: 105000, onlineDiscountPaise: 5000, taxPaise: 5000, onlineTaxPaise: 4762 }
  routes['/api/order/quote'] = () => quote
  const Summary = await page('components/CheckoutSummary')
  let c = await mount(Summary)
  assert.match(c.textContent, /Includes GST.*₹50(?!\d)/)
  await act(async () => mounted.unmount())
  c = await mount(() => h(Summary, { paysOnline: true }))
  assert.match(c.textContent, /Includes GST.*₹47\.62/)
  await act(async () => mounted.unmount())
  routes['/api/order/quote'] = () => ({ ...quote, taxPaise: null, onlineTaxPaise: null })
  c = await mount(Summary)
  assert.doesNotMatch(c.textContent, /GST/)
})

test('payment help covers safety, charge-back and Razorpay, and appears only when online payment works', async () => {
  const Help = await page('components/PaymentHelp')
  let c = await mount(Help)
  assert.equal(c.textContent, '')
  await act(async () => mounted.unmount())
  overrides = { checkout: { ...settings.checkout, prepaidAvailable: true } }
  c = await mount(Help)
  for (const expected of [/UPI/, /no extra/i, /charge-?back/i, /Razorpay/, /OTP/]) assert.match(c.textContent, expected)
  assert.ok(c.querySelector('a[href="https://razorpay.com/support/"]'))
})

test('the self-audit link appears in the footer only once it is published', async () => {
  const Footer = await page('components/Footer')
  let c = await mount(Footer)
  assert.equal(c.querySelector('a[href="/self-audit"]'), null)
  await act(async () => mounted.unmount())
  overrides = { policies: { ...settings.policies, selfAudit: 'Signed text' } }
  c = await mount(Footer)
  assert.ok(c.querySelector('a[href="/self-audit"]'))
})

test('the footer is one block: the shop identity sits under the brand, every way to reach the shop in one column', async () => {
  overrides = { legal: { ...settings.legal, businessName: 'Shop', gstin: 'G1', registeredAddress: 'Addr', grievanceOfficer: officer }, support: { ...settings.support, phone: '+91 9876543210', email: 'a@b.in' } }
  const c = await mount(await page('components/Footer'))
  assert.equal(c.querySelector('.footer-brand a[href^="tel:"], .footer-brand a[href^="mailto:"]'), null)
  const contact = c.querySelector('.footer-reach')
  assert.match(contact.querySelector('h2').textContent, /Get in touch/)
  assert.match(contact.textContent, /Grievance officer.*Asha Devi/s)
  assert.ok(contact.querySelector('a[href="mailto:a@b.in"]'))
  assert.match(c.querySelector('.footer-brand .footer-legal').textContent, /Shop.*Addr.*G1/s)
  assert.ok([...c.querySelectorAll('.footer-legal')].every(node => node.closest('.footer-main')), 'no separate strip')
})

test('the footer shows the founding year, and payment logos only while online payment is available', async () => {
  const Footer = await page('components/Footer')
  overrides = { checkout: { ...settings.checkout, prepaidAvailable: true }, support: { ...settings.support, email: 'asha@example.in' }, legal: { ...settings.legal, grievanceOfficer: officer } }
  let c = await mount(Footer)
  assert.match(c.textContent, /since 2008/i)
  assert.deepEqual([...c.querySelectorAll('.footer-payments img')].map(image => image.alt), ['Visa', 'Mastercard', 'RuPay', 'UPI', 'Google Pay', 'PhonePe', 'Paytm'])
  for (const image of c.querySelectorAll('.footer-payments img')) {
    assert.ok(existsSync(new URL(`../public${image.getAttribute('src')}`, import.meta.url)), image.alt)
  }
  assert.equal(c.querySelectorAll('a[href="mailto:asha@example.in"]').length, 1, 'the same address is not listed twice')
  await act(async () => mounted.unmount())
  overrides = { checkout: { ...settings.checkout, prepaidAvailable: false } }
  c = await mount(Footer)
  assert.equal(c.querySelector('.footer-payments'), null)
})
