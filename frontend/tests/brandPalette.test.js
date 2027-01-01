// The sale, live badge and coupon styles may only use the brand's colours. Green is kept for stock, delivery and success.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const css = readFileSync(new URL('../src/styles/theme.css', import.meta.url), 'utf8')
const marketing = css.slice(css.indexOf('/* ---------- Store-wide sale'))
const ALLOWED = new Set([
  '#fff',
  '#e9cf9c', // light gold on maroon, as in the announcement bar
  '#ddd0d6', // field border
  '#f3c2d3', // pink border, as on the saved wishlist heart
  '#fffaf0' // light gold panel, as in the checkout note
])

const luminance = hex => {
  const full = hex.length === 4 ? [...hex.slice(1)].map(c => c + c).join('') : hex.slice(1)
  const [r, g, b] = [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }
const token = name => css.match(new RegExp(`--${name}: (#[0-9a-f]+)`, 'i'))[1]

test('sale, badge and coupon styles use only brand colours', () => {
  const used = [...new Set(marketing.match(/#[0-9a-f]{3,8}\b/gi).map(value => value.toLowerCase()))]
  assert.deepEqual(used.filter(value => !ALLOWED.has(value)), [])
})

test('every pair of text and background used there is easy to read', () => {
  const pairs = [['wine', '#fff'], ['wine-strong', token('blush')], ['wine-dark', token('blush')], ['muted', token('blush')], ['gold-text', '#fff'], ['gold-text', token('blush')]]
  for (const [name, background] of pairs) assert.ok(contrast(token(name), background) >= 4.5, `${name} on ${background}`)
  for (const text of ['#ffffff', '#e9cf9c']) assert.ok(contrast(text, token('wine-strong')) >= 4.5, `${text} on the sale bar`)
})
