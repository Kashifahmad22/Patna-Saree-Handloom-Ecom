// Makes the app icons from one square SVG or PNG. Usage: node icons.mjs logo.svg public/icons "#1e1218"
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'

const [logo, folder, background = '#ffffff'] = process.argv.slice(2)
if (!logo || !folder) { console.error('Usage: node icons.mjs logo.svg public/icons "#1e1218"'); process.exit(2) }
const { chromium } = createRequire(path.join(process.cwd(), 'x.js'))('playwright')
const source = `data:image/${logo.endsWith('.svg') ? 'svg+xml' : 'png'};base64,${fs.readFileSync(logo).toString('base64')}`
fs.mkdirSync(folder, { recursive: true })
const browser = await chromium.launch()
// Android cuts a maskable icon into a circle, so its drawing stays inside the middle 60%.
for (const [name, size, part] of [['icon-192', 192, 0.84], ['icon-512', 512, 0.84], ['icon-maskable-512', 512, 0.6], ['apple-touch-icon', 180, 0.8]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:${background}"><img src="${source}" style="width:${part * 100}%;height:${part * 100}%;object-fit:contain">`)
  await page.locator('img').evaluate(image => image.decode())
  await page.screenshot({ path: path.join(folder, `${name}.png`) })
  await page.close()
}
await browser.close()
console.log(`4 icons in ${folder}. Look at them before use.`)
