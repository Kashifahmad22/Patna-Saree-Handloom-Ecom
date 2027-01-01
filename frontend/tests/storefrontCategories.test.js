import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { storefrontNavigation } from '../src/config/productCategories.js'

const slugs = products => storefrontNavigation(products).map(category => category.slug)

test('an empty store lists no categories, not even sarees', () => {
  assert.deepEqual(storefrontNavigation([]), [])
})

test('a category is listed only when a product exists for it, in the canonical order', () => {
  const products = [
    { _id: '1', productType: 'other', category: 'Kurtis' },
    { _id: '2', productType: 'lehenga' },
    { _id: '3', productType: 'saree' }
  ]
  const nav = storefrontNavigation(products)
  assert.deepEqual(nav.map(category => category.label), ['Sarees', 'Lehengas', 'Kurtis'])
  assert.deepEqual(nav.map(category => category.product._id), ['3', '2', '1'])
})

test('labels and types outside the four categories never add one', () => {
  assert.deepEqual(slugs([
    { _id: '1', productType: 'dress', category: 'Dresses' },
    { _id: '2', productType: 'other', category: 'Dupatta' }
  ]), [])
  assert.deepEqual(slugs([
    { _id: '1', productType: 'saree', category: 'Silk Sarees' },
    { _id: '2', productType: 'suit-piece', category: 'Suit Pants' },
    { _id: '3', productType: 'other', category: 'cotton  SAREES' }
  ]), ['sarees', 'suit-pieces'])
})

test('label and case variants resolve to one entry', () => {
  assert.deepEqual(slugs(['Lehenga', 'lehengas', ' LEHENGA ', 'Lehengas']
    .map((category, index) => ({ _id: String(index), productType: 'other', category }))), ['lehengas'])
})

test('productType wins over a conflicting label', () => {
  assert.deepEqual(slugs([{ _id: '1', productType: 'saree', category: 'Kurti' }]), ['sarees'])
})

test('suit, suit-set, suit-piece and kurti types list their category', () => {
  for (const [productType, slug] of [['suit', 'suit-pieces'], ['suit-set', 'suit-pieces'], ['suit-piece', 'suit-pieces'],
    ['kurti', 'kurtis'], ['lehenga', 'lehengas']]) {
    assert.deepEqual(slugs([{ _id: '1', productType }]), [slug], productType)
  }
})

test('no category is announced as coming soon anywhere in the storefront', () => {
  const source = new URL('../src', import.meta.url).pathname
  let found = ''
  try { found = execFileSync('grep', ['-rniE', 'coming-soon|upcoming|>Coming soon<', source], { encoding: 'utf8' }) } catch { /* grep exits 1 when nothing matches */ }
  assert.equal(found, '')
})
