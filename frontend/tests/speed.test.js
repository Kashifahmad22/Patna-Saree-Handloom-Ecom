import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')

for (const app of ['frontend', 'admin']) {
  const root = `../../${app}/`
  const config = JSON.parse(read(`${root}vercel.json`))
  const cacheOf = source => config.headers.find(rule => rule.source === source)?.headers.find(header => header.key === 'Cache-Control')?.value || ''

  test(`${app}: files with a version in their name are kept by the browser, pages are not`, () => {
    assert.match(cacheOf('/assets/(.*)'), /max-age=31536000.*immutable/)
    assert.equal(cacheOf('/(.*)'), '')
  })

  test(`${app}: fonts come from our own site, without waiting for Google`, () => {
    for (const file of ['index.html', 'src/index.css', 'src/fonts.css', 'vercel.json']) assert.doesNotMatch(read(root + file), /fonts\.(googleapis|gstatic)\.com/, file)
    const fonts = [...read(`${root}src/fonts.css`).matchAll(/url\('([^']+)'\)/g)].map(match => match[1])
    assert.ok(fonts.length >= 3)
    for (const font of fonts) assert.ok(existsSync(new URL(`${root}src/${font}`, import.meta.url)), font)
  })
}

test('the strip at the bottom of every page is a light picture', () => {
  assert.ok(statSync(new URL('../public/art/footer-folk-border.webp', import.meta.url)).size < 80 * 1024)
})

test('the footer does not jump while a page, a product or a list loads', () => {
  assert.match(read('../src/styles/theme.css'), /\.page-loading \{[^}]*min-height: 100vh/)
  assert.match(read('../src/pages/Collection.jsx'), /loading && items\.length === 0 && <p className='min-h-screen/)
  const page = read('../src/pages/Product.jsx')
  assert.match(page, /if \(loading\) return <[^>]*min-h-screen/)
})

test('rating stars never share an id', () => {
  assert.match(read('../src/components/RatingBadge.jsx'), /useId/)
})
