// Asks Chrome whether a site can be installed as an app, and whether it opens without internet.
// Usage: node check.mjs http://localhost:5174/
import { createRequire } from 'node:module'
import path from 'node:path'

const url = process.argv[2]
if (!url) { console.error('Give the address of the built site.'); process.exit(2) }
const { chromium, devices } = createRequire(path.join(process.cwd(), 'x.js'))('playwright')
const browser = await chromium.launch()
const context = await browser.newContext({ ...devices['Pixel 7'] })
const page = await context.newPage()
let bad = 0
const say = (name, good, detail = '') => { if (!good) bad++; console.log(good ? 'PASS' : 'FAIL', name, good ? '' : detail) }
await page.goto(url, { waitUntil: 'load' })
const worker = await page.evaluate(() => Promise.race([navigator.serviceWorker?.ready.then(() => true), new Promise(r => setTimeout(r, 5000, false))]))
say('service worker runs', worker)
const chrome = await context.newCDPSession(page)
const manifest = await chrome.send('Page.getAppManifest')
say('manifest is read without errors', Boolean(manifest.url) && !manifest.errors.length, JSON.stringify(manifest.errors))
const { installabilityErrors } = await chrome.send('Page.getInstallabilityErrors')
const errors = installabilityErrors.filter(error => error.errorId !== 'in-incognito')
say('Chrome offers to install it', Boolean(manifest.url) && !errors.length, manifest.url ? JSON.stringify(errors) : 'there is no manifest')
say('iPhone icon', await page.locator('link[rel=apple-touch-icon]').count() > 0, 'add <link rel="apple-touch-icon">')
const width = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
say('fits the phone screen', width <= 0, `${width}px too wide`)
await context.setOffline(true)
const offline = await page.goto(url).then(() => page.innerText('body'), () => '')
say('shows a page without internet', offline.trim().length > 0)
await browser.close()
process.exit(bad ? 1 : 0)
