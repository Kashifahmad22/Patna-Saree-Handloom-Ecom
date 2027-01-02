import test from 'node:test'
import assert from 'node:assert/strict'
import { blankProduct } from '../src/utils/productForm.js'
import { readFileSync } from 'node:fs'
import { previewText } from '../src/utils/liveNumbers.js'

const read = file => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8')

test('the preview shows exactly the parts that are switched on', () => {
  assert.deepEqual(previewText({ showViewing: true, boughtWindow: '24h' }), ['12 bought in 24 hours', '5 viewing now'])
  assert.deepEqual(previewText({ showViewing: false, boughtWindow: '30d' }), ['12 bought in the last 30 days'])
  assert.deepEqual(previewText({ showViewing: false, boughtWindow: '' }), [])
})

test('the live numbers have their own section, in view and on for a new product', () => {
  const form = read('pages/Add.jsx')
  assert.ok(form.indexOf('<LiveNumbers') > 0 && form.indexOf('<LiveNumbers') < form.indexOf('<MoreDetails'), 'not folded away')
  const { showViewing, boughtWindow } = blankProduct()
  assert.deepEqual({ showViewing, boughtWindow }, { showViewing: true, boughtWindow: '30d' })
})

test('the poster has its own page and menu entry', () => {
  assert.match(read('App.jsx'), /path='\/poster'/)
  assert.match(read('utils/adminNav.js'), /Product poster/)
})
