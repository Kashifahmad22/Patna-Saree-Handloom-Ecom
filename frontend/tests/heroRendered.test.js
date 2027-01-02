// The home page banner, rendered for real in jsdom: only the picture on screen is downloaded at first.
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
const defineGlobal = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
for (const name of ['document', 'HTMLElement', 'Node', 'Event', 'MouseEvent']) defineGlobal(name, dom.window[name])
defineGlobal('window', dom.window)
defineGlobal('navigator', dom.window.navigator)
defineGlobal('IS_REACT_ACT_ENVIRONMENT', true)

const { createElement: h, act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { MemoryRouter } = await import('react-router-dom')
const { createServer } = await import('vite')
let vite, Hero

before(async () => {
  vite = await createServer({
    root, configFile: path.join(root, 'vite.config.js'), appType: 'custom', logLevel: 'error',
    server: { middlewareMode: true, hmr: false, watch: null }
  })
  Hero = (await vite.ssrLoadModule('/src/components/Hero.jsx')).default
})
after(async () => { await vite.close() })

const pictures = () => [...document.querySelectorAll('.hero-carousel__slide')].map(slide =>
  Boolean(slide.querySelector('img')) && Boolean(slide.querySelector('.hero-carousel__backdrop').style.backgroundImage))

test('the other banners load a little later, or at once when the shopper goes to them', async context => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  window.setTimeout = globalThis.setTimeout
  window.clearTimeout = globalThis.clearTimeout
  const slides = ['a', 'b', 'c'].map(name => ({ imageUrl: `https://shop.test/${name}.webp`, title: name }))
  const rootNode = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => rootNode.render(h(MemoryRouter, null, h(Hero, { slides, brand: { publicName: 'Shop' } }))))
  assert.deepEqual(pictures(), [true, false, false])

  await act(async () => document.querySelector('[aria-label="Previous slide"]').click())
  assert.deepEqual(pictures(), [true, false, true])

  await act(async () => context.mock.timers.tick(3000))
  assert.deepEqual(pictures(), [true, true, true])
  await act(async () => rootNode.unmount())
})
