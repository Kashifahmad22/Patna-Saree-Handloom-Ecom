import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src')
const read = file => fs.readFileSync(path.join(src, file), 'utf8')
const pages = fs.readdirSync(path.join(src, 'pages')).filter(file => file.endsWith('.jsx'))

test('every admin page opens with the shared page header and no heading of its own', () => {
  assert.ok(pages.length >= 8)
  for (const file of pages) {
    assert.match(read(`pages/${file}`), /<PageHeader/, file)
    assert.doesNotMatch(read(`pages/${file}`), /<h1/, file)
  }
})

test('no admin page shows navigation between its own sections', () => {
  for (const file of [...pages.map(page => `pages/${page}`), 'index.css']) assert.doesNotMatch(read(file), /settings-nav/, file)
})

test('buttons and cards use the shared styles, not one-off borders', () => {
  const files = ['pages', 'components'].flatMap(dir => fs.readdirSync(path.join(src, dir)).map(file => `${dir}/${file}`)).filter(file => file.endsWith('.jsx'))
  for (const file of files) {
    for (const [tag] of read(file).matchAll(/<(?:button|Link)\b[\s\S]*?className='[^']*'/g)) assert.doesNotMatch(tag, /className='[^']*\bborder\b/, `${file}: ${tag}`)
    assert.doesNotMatch(read(file), /<section[^>]*className='[^']*(?:\bborder\b|w-full grid)/, file)
  }
})
