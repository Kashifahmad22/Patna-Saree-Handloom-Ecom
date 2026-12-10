// Pure tests for the "Shop by price" bands. Products are MOCK data shaped like the public API (rupee prices).
import test from 'node:test'
import assert from 'node:assert/strict'
import { PRICE_BANDS, bandsWithProducts, priceBandPath } from '../src/config/priceBands.js'

const product = (id, ...prices) => ({
  _id: id,
  name: id,
  images: [{ url: `https://mock.test/${id}.jpg`, role: 'primary' }],
  variants: prices.map((price, index) => ({ _id: `${id}-${index}`, price, active: true }))
})

test('bands are contiguous whole-rupee ranges with no gaps or overlaps', () => {
  for (let index = 1; index < PRICE_BANDS.length; index += 1) {
    assert.equal(PRICE_BANDS[index].min, PRICE_BANDS[index - 1].max + 1)
  }
  assert.equal(PRICE_BANDS[0].min, undefined)
  assert.equal(PRICE_BANDS.at(-1).max, undefined)
})

test('band links use the catalogue minPrice/maxPrice filters, cheapest first', () => {
  assert.equal(priceBandPath(PRICE_BANDS[0]), '/collection?maxPrice=1499&sort=price-asc')
  assert.equal(priceBandPath(PRICE_BANDS[1]), '/collection?minPrice=1500&maxPrice=3999&sort=price-asc')
  assert.equal(priceBandPath(PRICE_BANDS.at(-1)), '/collection?minPrice=10000&sort=price-asc')
})

test('a product is placed by its "from" price, matching how the catalogue filters', () => {
  const bands = bandsWithProducts([product('a', 1499), product('b', 1500, 9000), product('c', 24500)])
  assert.deepEqual(bands.map(band => [band.key, band.count]), [['under-1500', 1], ['1500-3999', 1], ['10000-plus', 1]])
  assert.equal(bands[1].product._id, 'b')
})

test('empty bands are not offered, and inactive variants do not count', () => {
  const inactiveCheap = { ...product('x', 500), variants: [{ _id: 'x0', price: 500, active: false }, { _id: 'x1', price: 5000, active: true }] }
  const bands = bandsWithProducts([inactiveCheap])
  assert.deepEqual(bands.map(band => band.key), ['4000-9999'])
  assert.deepEqual(bandsWithProducts([]), [])
})
