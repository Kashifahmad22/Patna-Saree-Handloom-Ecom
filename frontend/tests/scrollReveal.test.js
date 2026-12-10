// Rendered tests for useScrollReveal in jsdom, with a controllable IntersectionObserver stand-in.
import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const defineGlobal = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
defineGlobal('window', dom.window)
defineGlobal('document', dom.window.document)
defineGlobal('navigator', dom.window.navigator)
defineGlobal('HTMLElement', dom.window.HTMLElement)
defineGlobal('Node', dom.window.Node)
defineGlobal('IS_REACT_ACT_ENVIRONMENT', true)

const observers = []
class FakeIntersectionObserver {
  constructor (callback) { this.callback = callback; this.targets = new Set(); observers.push(this) }
  observe (el) { this.targets.add(el) }
  unobserve (el) { this.targets.delete(el) }
  disconnect () { this.targets.clear() }
  enter (el) { this.callback([{ target: el, isIntersecting: true }]) }
}
let reducedMotion = false
window.IntersectionObserver = FakeIntersectionObserver
window.matchMedia = query => ({ matches: reducedMotion && query.includes('reduce') })

const React = (await import('react')).default
const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { default: useScrollReveal, canAnimateReveal } = await import('../src/hooks/useScrollReveal.js')
const h = React.createElement

let mounted
const render = async children => {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const Shell = ({ items }) => {
    useScrollReveal('reveal-root')
    return h('div', { id: 'reveal-root' }, items)
  }
  await act(async () => { root.render(h(Shell, { items: children })) })
  mounted = { root, container, rerender: next => act(async () => { root.render(h(Shell, { items: next })) }) }
  return container
}

afterEach(async () => {
  if (mounted) {
    await act(async () => { mounted.root.unmount() })
    mounted.container.remove()
    mounted = null
  }
  observers.length = 0
  reducedMotion = false
})

const card = key => h('article', { key, className: 'product-card', 'data-testid': key }, key)

test('off-screen cards are hidden until they intersect, then revealed', async () => {
  const container = await render([card('a')])
  const el = container.querySelector('[data-testid="a"]')
  assert.ok(el.classList.contains('reveal'))
  await act(async () => { observers[0].enter(el) })
  assert.ok(el.classList.contains('is-revealed'))
  assert.equal(observers[0].targets.has(el), false, 'each element animates once')
})

test('cards already on screen are never hidden', async () => {
  const original = window.HTMLElement.prototype.getBoundingClientRect
  window.HTMLElement.prototype.getBoundingClientRect = () => ({ top: 10, left: 10, bottom: 200, right: 200 })
  try {
    const container = await render([card('a')])
    assert.equal(container.querySelector('[data-testid="a"]').classList.contains('reveal'), false)
  } finally {
    window.HTMLElement.prototype.getBoundingClientRect = original
  }
})

test('cards rendered later (after data loads) are picked up too', async () => {
  const container = await render([])
  await mounted.rerender([card('late')])
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.ok(container.querySelector('[data-testid="late"]').classList.contains('reveal'))
})

test('reduced motion leaves everything visible and untouched', async () => {
  reducedMotion = true
  assert.equal(canAnimateReveal(window), false)
  const container = await render([card('a')])
  assert.equal(container.querySelector('[data-testid="a"]').classList.contains('reveal'), false)
  assert.equal(observers.length, 0)
})

test('motion stylesheet animates only compositor-friendly properties and honours reduced motion', () => {
  const css = readFileSync(new URL('../src/styles/motion.css', import.meta.url), 'utf8')
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/)
  for (const [, body] of css.matchAll(/@keyframes [\w-]+ \{([\s\S]*?)\n\}/g)) {
    assert.doesNotMatch(body, /\b(width|height|top|left|margin|padding)\s*:/)
  }
  const hook = readFileSync(new URL('../src/hooks/useScrollReveal.js', import.meta.url), 'utf8')
  const cssDuration = css.match(/--motion-slow:\s*(\d+)ms/)[1]
  assert.match(hook, new RegExp(`REVEAL_DURATION_MS = ${cssDuration}\\b`), 'hook timing matches the CSS token')
})
