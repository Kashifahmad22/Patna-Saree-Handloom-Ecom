// Takes pictures of pages, and compares two sets, to prove that a clean-up changed nothing people can see.
// Usage: node look.mjs take <base-url> <folder> /,/cart,/login [--script setup.mjs] [--widths 390,1280]
//        node look.mjs compare <before-folder> <after-folder>
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import fs from 'node:fs'
import path from 'node:path'

const [mode, a, b, list = '/'] = process.argv.slice(2)
const option = (name, fallback) => (process.argv.includes(`--${name}`) ? process.argv[process.argv.indexOf(`--${name}`) + 1] : fallback)
let chromium
for (const base of [path.join(process.cwd(), 'x.js'), import.meta.url]) {
  try { ({ chromium } = createRequire(base)('playwright')); break } catch { /* try the next place */ }
}
if (!chromium || !['take', 'compare'].includes(mode) || !b) { console.error('See the usage lines at the top of this file. Playwright is needed.'); process.exit(2) }
const browser = await chromium.launch()

if (mode === 'take') {
  fs.mkdirSync(b, { recursive: true })
  const jobs = option('widths', '390,1280').split(',').flatMap(width => list.split(',').map(page => ({ width: Number(width), page })))
  const contexts = new Map()
  const setup = option('script') && (await import(pathToFileURL(path.resolve(option('script'))))).default
  for (const width of new Set(jobs.map(job => job.width))) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' })
    if (setup) await setup(context)
    contexts.set(width, context)
  }
  const shoot = async ({ width, page }) => {
    const tab = await contexts.get(width).newPage()
    await tab.goto(new URL(page, a).href, { waitUntil: 'load' })
    await tab.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {})
    // Scroll through once so that late images and effects are loaded, then hold everything still.
    await tab.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise(r => setTimeout(r, 40)) }
      scrollTo(0, 0); await document.fonts.ready
    })
    await tab.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}' }).catch(() => {})
    await tab.waitForTimeout(400)
    await tab.screenshot({ path: path.join(b, `${width}${page.replace(/[^\w-]+/g, '_')}.png`), fullPage: true })
    await tab.close()
  }
  while (jobs.length) await Promise.all(jobs.splice(0, 4).map(job => shoot(job).catch(error => console.log('FAILED', job.page, error.message.split('\n')[0]))))
  console.log(`${fs.readdirSync(b).length} pictures in ${b}`)
} else {
  const tab = await browser.newPage()
  let changed = 0
  for (const file of fs.readdirSync(a).filter(name => name.endsWith('.png')).sort()) {
    if (!fs.existsSync(path.join(b, file))) { console.log('MISSING', file); changed++; continue }
    const [one, two] = [a, b].map(folder => `data:image/png;base64,${fs.readFileSync(path.join(folder, file)).toString('base64')}`)
    const result = one === two ? null : await tab.evaluate(async sources => {
      const images = await Promise.all(sources.map(async src => { const i = new Image(); i.src = src; await i.decode(); return i }))
      const [x, y] = images
      if (x.width !== y.width || x.height !== y.height) return `size ${x.width}x${x.height} -> ${y.width}x${y.height}`
      const pixels = images.map(i => { const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height).data })
      let count = 0, top = Infinity, bottom = 0
      for (let p = 0; p < pixels[0].length; p += 4) {
        if (Math.abs(pixels[0][p] - pixels[1][p]) + Math.abs(pixels[0][p + 1] - pixels[1][p + 1]) + Math.abs(pixels[0][p + 2] - pixels[1][p + 2]) > 30) {
          count++; const row = Math.floor(p / 4 / x.width); top = Math.min(top, row); bottom = Math.max(bottom, row)
        }
      }
      return count ? `${count} pixels, between ${top}px and ${bottom}px from the top` : null
    }, [one, two])
    if (result) { changed++; console.log('CHANGED', file, result) }
  }
  console.log(changed ? `${changed} pages look different` : 'Every page looks the same')
  process.exitCode = changed ? 1 : 0
}
await browser.close()
