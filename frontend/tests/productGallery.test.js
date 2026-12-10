// WhatsApp link helpers (pure) and the product gallery rendered in jsdom via Vite's SSR loader.
// Images and numbers are MOCK data; nothing here touches the backend.
import test, { before, after, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'
import { getWhatsAppProductUrl, getWhatsAppSupportUrl } from '../src/config/support.js'

test('a bare 10-digit Indian mobile gets the 91 country code', () => {
  assert.equal(getWhatsAppSupportUrl('9876543210'), 'https://wa.me/919876543210')
  assert.equal(getWhatsAppSupportUrl('+91 98765-43210'), 'https://wa.me/919876543210')
  assert.equal(getWhatsAppSupportUrl('09876543210'), 'https://wa.me/919876543210')
  assert.equal(getWhatsAppSupportUrl('919876543210'), 'https://wa.me/919876543210')
})

test('missing or malformed numbers produce no link', () => {
  for (const value of ['', '   ', '12345', undefined, null, 9876543210]) assert.equal(getWhatsAppSupportUrl(value), '')
  assert.equal(getWhatsAppProductUrl('', { productName: 'Saree' }), '')
  assert.equal(getWhatsAppProductUrl('9876543210', {}), '')
})

test('the product message names the piece, its SKU and page, and is URL-encoded', () => {
  const url = getWhatsAppProductUrl('9876543210', {
    productName: 'Navy Blue Banarasi Silk Saree', sku: 'NB-01', pageUrl: 'https://shop.test/product/navy?variant=NB-01'
  })
  assert.match(url, /^https:\/\/wa\.me\/919876543210\?text=/)
  const text = decodeURIComponent(url.split('?text=')[1])
  assert.match(text, /"Navy Blue Banarasi Silk Saree" \(SKU: NB-01\)/)
  assert.match(text, /live video/)
  assert.match(text, /https:\/\/shop\.test\/product\/navy\?variant=NB-01$/)
  assert.doesNotMatch(url.split('?text=')[1], /[\s"]/)
})

// ---------- Rendered gallery ----------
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
const { createServer } = await import('vite')
const h = React.createElement

let vite
let ProductGallery
let mounted

before(async () => {
  vite = await createServer({
    root,
    configFile: path.join(root, 'vite.config.js'),
    appType: 'custom',
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false, watch: null }
  })
  ProductGallery = (await vite.ssrLoadModule('/src/components/ProductGallery.jsx')).default
})
after(async () => { await vite.close() })
afterEach(async () => {
  if (!mounted) return
  await act(async () => { mounted.reactRoot.unmount() })
  mounted.container.remove()
  mounted = null
})

const images = [
  { url: 'https://mock.test/drape.jpg', role: 'primary' },
  { url: 'https://mock.test/pallu.jpg', role: 'pallu' },
  { url: 'https://mock.test/weave.jpg', role: 'detail' }
]
const render = async (list = images) => {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const reactRoot = createRoot(container)
  await act(async () => { reactRoot.render(h(ProductGallery, { images: list, productName: 'Navy Saree' })) })
  mounted = { reactRoot, container }
  return container
}
const mainSrc = el => el.querySelector('.product-gallery__main img').getAttribute('src')
const click = async el => { await act(async () => { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })) }) }
const pointer = async (el, type, x, pointerType = 'touch') => {
  const event = new window.MouseEvent(type, { bubbles: true, clientX: x, clientY: 100 })
  Object.defineProperty(event, 'pointerType', { value: pointerType })
  await act(async () => { el.dispatchEvent(event) })
}

test('arrows step through the photos with a live counter, wrapping at the ends', async () => {
  const el = await render()
  assert.equal(el.querySelector('.product-gallery__counter').textContent.replace(/\s+/g, ' ').trim(), 'Image 1 / of 3')
  await click(el.querySelector('.product-gallery__nav--next'))
  assert.match(mainSrc(el), /pallu/)
  await click(el.querySelector('.product-gallery__nav--prev'))
  await click(el.querySelector('.product-gallery__nav--prev'))
  assert.match(mainSrc(el), /weave/, 'previous from the first photo wraps to the last')
  assert.equal(el.querySelector('[aria-pressed="true"]').getAttribute('aria-label'), 'View detail image 3')
})

test('a horizontal swipe changes photo and does not open the enlarged view', async () => {
  const el = await render()
  const main = el.querySelector('.product-gallery__main')
  await pointer(main, 'pointerdown', 300)
  await pointer(main, 'pointerup', 200)
  await click(el.querySelector('.product-gallery__zoom-trigger'))
  assert.match(mainSrc(el), /pallu/)
  assert.equal(document.querySelector('.product-lightbox'), null)
})

test('the enlarged view takes focus, navigates with arrow keys and returns focus on Escape', async () => {
  const el = await render()
  const trigger = el.querySelector('.product-gallery__zoom-trigger')
  await click(trigger)
  const dialog = document.querySelector('.product-lightbox')
  assert.ok(dialog)
  assert.equal(document.activeElement, dialog.querySelector('.product-lightbox__close'))
  await act(async () => { window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight' })) })
  assert.match(dialog.querySelector('img').getAttribute('src'), /pallu/)
  assert.equal(document.activeElement, dialog.querySelector('.product-lightbox__close'), 'changing photo keeps focus in place')
  await act(async () => { window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' })) })
  assert.equal(document.querySelector('.product-lightbox'), null)
  assert.equal(document.activeElement, trigger)
  assert.equal(document.body.style.overflow, '')
})

test('a single photo shows no arrows or counter', async () => {
  const el = await render(images.slice(0, 1))
  assert.equal(el.querySelector('.product-gallery__nav'), null)
  assert.equal(el.querySelector('.product-gallery__counter'), null)
})
