// Rendered tests for the forgotten-password pages. Components run for real in jsdom; axios is an in-memory mock.
import test, { before, after, afterEach, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url: 'http://localhost/' })
const defineGlobal = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
for (const name of ['window', 'document', 'HTMLElement', 'Node', 'Event', 'MouseEvent', 'getComputedStyle', 'localStorage', 'URL']) {
  if (name === 'URL') continue
  defineGlobal(name, name === 'getComputedStyle' ? dom.window.getComputedStyle.bind(dom.window) : dom.window[name] ?? dom.window)
}
defineGlobal('window', dom.window)
defineGlobal('navigator', dom.window.navigator)
defineGlobal('IS_REACT_ACT_ENVIRONMENT', true)
window.scrollTo = () => {}
URL.createObjectURL = () => `blob:mock-${Math.random()}`
URL.revokeObjectURL = () => {}

const React = (await import('react')).default
const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { MemoryRouter } = await import('react-router-dom')
const { createServer } = await import('vite')
const axios = (await import('axios')).default

const h = React.createElement
let vite
let mods
let mounted
const calls = []
let handlers

before(async () => {
  vite = await createServer({
    root, configFile: path.join(root, 'vite.config.js'), appType: 'custom', logLevel: 'error',
    server: { middlewareMode: true, hmr: false, watch: null }
  })
  mods = {
    ctx: await vite.ssrLoadModule('/src/context/ShopContext.jsx'),
    Login: (await vite.ssrLoadModule('/src/pages/Login.jsx')).default,
    ForgotPassword: (await vite.ssrLoadModule('/src/pages/ForgotPassword.jsx')).default,
    ResetPassword: (await vite.ssrLoadModule('/src/pages/ResetPassword.jsx')).default
  }
})
after(async () => { await vite.close() })

const respond = async (method, url, body) => {
  calls.push({ method, url, body })
  for (const [pattern, fn, verb] of handlers) if (url.includes(pattern) && (!verb || verb === method)) return { data: await fn(body) }
  throw new Error(`unmocked ${method} ${url}`)
}
beforeEach(() => {
  calls.length = 0
  handlers = []
  axios.get = (url, config) => respond('GET', url, config)
  axios.post = (url, body) => respond('POST', url, body)
})
afterEach(async () => {
  if (!mounted) return
  await act(async () => { mounted.reactRoot.unmount() })
  mounted.container.remove()
  mounted = null
})

const text = el => el.textContent.replace(/\s+/g, ' ').trim()
const flush = async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)) }) }
const mount = async tree => {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const reactRoot = createRoot(container)
  await act(async () => { reactRoot.render(tree) })
  mounted = { reactRoot, container }
  await flush()
  return container
}
const TOKEN = 'a'.repeat(64)
let tokenValue
const page = (component, entry = '/') => h(MemoryRouter, { initialEntries: [entry] },
  h(mods.ctx.ShopContext.Provider, {
    value: { backendUrl: 'http://mock.test', token: '', navigate: () => {}, setToken: value => { tokenValue = value } }
  }, h(component)))
const type = async (c, id, value) => {
  const input = c.querySelector(id)
  await act(async () => {
    Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value').set.call(input, value)
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  })
}
const submit = async c => {
  await act(async () => { c.querySelector('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })) })
  await flush()
}
const apiError = (status, data) => () => { throw Object.assign(new Error('request failed'), { response: { status, data } }) }

test('sign-in links to the forgotten-password page', async () => {
  const c = await mount(page(mods.Login))
  assert.ok(c.querySelector('a[href="/forgot-password"]'))
})

test('requesting a link sends the email and shows the confirmation', async () => {
  handlers = [['/api/user/forgot-password', () => ({ success: true, message: 'If an account exists, a link is on its way.' })]]
  const c = await mount(page(mods.ForgotPassword))
  await type(c, '#forgot-email', 'asha@example.com')
  await submit(c)
  assert.deepEqual(calls[0].body, { email: 'asha@example.com' })
  assert.match(text(c.querySelector('[role="status"]')), /link is on its way/)
  assert.equal(c.querySelector('form'), null)
})

test('when email is unavailable the page points to the contact page', async () => {
  handlers = [['/api/user/forgot-password', apiError(503, { success: false, code: 'EMAIL_UNAVAILABLE', message: 'Please contact us for help.' })]]
  const c = await mount(page(mods.ForgotPassword))
  await type(c, '#forgot-email', 'asha@example.com')
  await submit(c)
  assert.match(text(c.querySelector('[role="alert"]')), /contact us/i)
  assert.ok(c.querySelector('a[href="/contact"]'))
})

test('the reset page sends the token from the link, clears the old session and offers sign-in', async () => {
  handlers = [['/api/user/reset-password', () => ({ success: true, message: 'Your password has been changed. Please sign in.' })]]
  localStorage.setItem('token', 'old-session')
  tokenValue = 'old-session'
  const c = await mount(page(mods.ResetPassword, `/reset-password#token=${TOKEN}`))
  await type(c, '#reset-password', 'NewPassw0rd')
  await type(c, '#reset-confirm', 'NewPassw0rd')
  await submit(c)
  assert.deepEqual(calls[0].body, { token: TOKEN, password: 'NewPassw0rd' })
  assert.equal(localStorage.getItem('token'), null)
  assert.equal(tokenValue, '')
  assert.ok(c.querySelector('a[href="/login"]'))
})

test('mismatched passwords are not sent', async () => {
  const c = await mount(page(mods.ResetPassword, `/reset-password#token=${TOKEN}`))
  await type(c, '#reset-password', 'NewPassw0rd')
  await type(c, '#reset-confirm', 'Different1')
  await submit(c)
  assert.equal(calls.length, 0)
  assert.match(text(c.querySelector('[role="alert"]')), /do not match/)
})

test('a missing or expired link offers a new one', async () => {
  let c = await mount(page(mods.ResetPassword, '/reset-password'))
  assert.equal(c.querySelector('form'), null)
  assert.ok(c.querySelector('a[href="/forgot-password"]'))
  await act(async () => { mounted.reactRoot.unmount() })
  mounted.container.remove()
  handlers = [['/api/user/reset-password', apiError(400, { success: false, code: 'RESET_LINK_INVALID', message: 'This reset link is invalid or has expired.' })]]
  c = await mount(page(mods.ResetPassword, `/reset-password#token=${TOKEN}`))
  await type(c, '#reset-password', 'NewPassw0rd')
  await type(c, '#reset-confirm', 'NewPassw0rd')
  await submit(c)
  assert.match(text(c), /invalid or has expired/)
  assert.ok(c.querySelector('a[href="/forgot-password"]'))
})
