import test from 'node:test'
import assert from 'node:assert/strict'
import { blankProduct, formSnapshot, prepareProduct, productFromServer } from '../src/utils/productForm.js'

const photo = { role: 'primary', altText: '' }
const ready = (changes = {}) => ({
  ...blankProduct(), name: 'Maroon saree', description: 'A saree', price: '1499.50', mrp: '1999',
  variants: [{ sku: '', stockOnHand: '3', options: {} }], ...changes
})
const prepare = (product, more = {}) => prepareProduct({ product, uploads: [photo], collectionTags: '', savedDetails: undefined, savedImages: undefined, ...more })

test('a complete product becomes the data the server expects', () => {
  const { payload, error } = prepare(ready({ lowStock: true }), { collectionTags: 'Silk, Diwali, Silk, ' })
  assert.equal(error, undefined)
  assert.equal(payload.pricePaise, 149950)
  assert.equal(payload.mrpPaise, 199900)
  assert.deepEqual(payload.collections, ['Silk', 'Diwali'])
  assert.equal(payload.variants[0].stockOnHand, 3)
  assert.equal(payload.variants[0].priceOverridePaise, null)
  assert.match(payload.variants[0].sku, /^[A-Z0-9][A-Z0-9._-]{1,39}$/)
  for (const key of ['price', 'mrp', 'lowStock']) assert.ok(!(key in payload), key)
  assert.ok(!('priceOverride' in payload.variants[0]))
})

test('each problem names the step where it can be put right', () => {
  const published = { status: 'published', details: { ...blankProduct().details, blousePieceIncluded: true } }
  const cases = [
    [ready({ price: '' }), {}, 3, /price and MRP/],
    [ready({ price: '500', mrp: '400' }), {}, 3, /price and MRP/],
    [ready(), { uploads: [] }, 1, /at least one product image/],
    [ready(), { uploads: Array(13).fill(photo) }, 1, /up to 12 images/],
    [ready(published), { uploads: [{ role: 'other' }] }, 1, /primary product image/],
    [ready({ status: 'published' }), {}, 2, /blouse piece/],
    [ready({ ...published, variants: [{ _id: 'a', sku: 'A-1', stockOnHand: 1, active: false }] }), {}, 3, /active SKU/],
    [ready({ variants: [{ sku: '!', stockOnHand: '1' }] }), {}, 3, /needs a SKU/],
    [ready({ variants: [{ sku: 'a-1', stockOnHand: '1' }, { sku: 'A-1', stockOnHand: '1' }] }), {}, 3, /unique SKU/],
    [ready({ variants: [{ sku: 'A-1', stockOnHand: '-1' }] }), {}, 3, /whole number/],
    [ready({ variants: [{ sku: 'A-1', stockOnHand: '1', options: { Colour: ' ' } }] }), {}, 3, /option name and value/],
    [ready({ variants: [{ sku: 'A-1', stockOnHand: '1', priceOverride: '5000' }] }), {}, 3, /variant price/],
    [ready({ details: { ...blankProduct().details, fabric: 'N/A' } }), {}, 2, /./]
  ]
  for (const [product, more, step, message] of cases) {
    const result = prepare(product, more)
    assert.equal(result.payload, undefined, String(message))
    assert.match(result.error, message)
    assert.equal(result.step, step, String(message))
  }
})

test('a stored product opens with rupee prices and every field present', () => {
  const form = productFromServer({ _id: '1', name: 'Saree', pricePaise: 149950, mrpPaise: null, details: { fabric: 'Silk' }, variants: [{ _id: 'v', sku: 'A-1', priceOverridePaise: 120000 }] })
  assert.equal(form.price, '1499.50')
  assert.equal(form.mrp, '')
  assert.equal(form.details.fabric, 'Silk')
  assert.equal(form.details.border, '')
  assert.equal(form.declarations.countryOfOrigin, 'India')
  assert.equal(form.variants[0].priceOverride, '1200.00')
  assert.equal(form.showViewing, false)
})

test('a stock change on a saved SKU is not an unsaved edit', () => {
  const product = stockOnHand => ({ ...blankProduct(), variants: [{ _id: 'v', sku: 'A-1', stockOnHand }] })
  assert.equal(formSnapshot(product(1), ''), formSnapshot(product(9), ''))
  assert.notEqual(formSnapshot(product(1), ''), formSnapshot(product(1), 'Silk'))
})
