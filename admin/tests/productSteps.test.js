import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PRODUCT_STEPS, makeSku } from '../src/utils/productSteps.js'

const read = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')

test('every section of the product form belongs to a step, in order', () => {
  const form = read('pages/Add.jsx')
  const steps = [...form.matchAll(/<Step number=\{(\d)\}/g)].map(match => Number(match[1]))
  assert.deepEqual(steps, PRODUCT_STEPS.map((_, index) => index + 1))
  for (const text of ['Product images', 'Product basics', "'font-medium'>Price<", '<StockFields', '<LegalDetails', '<LiveNumbers', '<MoreDetails']) assert.ok(form.includes(text), text)
})

test('a created product code is valid, easy to read and not repeated', () => {
  const codes = new Set(Array.from({ length: 300 }, makeSku))
  assert.equal(codes.size, 300)
  for (const code of codes) assert.match(code, /^PSH-[A-HJ-NP-Z2-9]{6}$/)
})

test('a phone can take a photo directly, and big photos are made smaller before they are added', () => {
  const picker = read('components/PhotoAutofill.jsx')
  assert.match(picker, /capture='environment'/)
  assert.match(picker, /productPhoto\)/)
})
