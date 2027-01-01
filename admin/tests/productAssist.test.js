import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { applyDraft, applySupplier, copyProduct, marksInside, visibleDraft, withoutMark } from '../src/utils/productAssist.js'

const source = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const product = (details = {}, declarations = {}, rest = {}) => ({ name: '', description: '', details, declarations, ...rest })

test('AI fills blank fields, marks them, and never overwrites what was typed', () => {
  const current = product({ colour: 'Red', pattern: '' }, { makerName: '' })
  const result = applyDraft(current, {}, { name: 'Blue Saree', details: { colour: 'Blue', pattern: 'Floral' }, declarations: { makerName: 'Mill' } })
  assert.equal(result.product.details.colour, 'Red')
  assert.equal(result.product.details.pattern, 'Floral')
  assert.deepEqual(result.marks, { name: 'ai', 'details.pattern': 'ai', 'declarations.makerName': 'ai' })
  assert.equal(result.count, 3)
  assert.equal(current.details.pattern, '')
})

test('a second AI run may replace unchecked copied or AI values, but not supplier details', () => {
  const marks = { 'details.pattern': 'copied', 'declarations.makerName': 'supplier' }
  const result = applyDraft(product({ pattern: 'Plain' }, { makerName: 'Mill' }), marks, { details: { pattern: 'Floral' }, declarations: { makerName: 'Other' } })
  assert.equal(result.product.details.pattern, 'Floral')
  assert.equal(result.product.declarations.makerName, 'Mill')
})

test('a supplier replaces the maker as a whole and fills only the blank remaining legal fields', () => {
  const supplier = { makerRole: 'packer', makerName: 'Mill', makerAddress: 'Surat', countryOfOrigin: 'India', hsnCode: '5407', gstRatePercent: 5 }
  const { product: next, marks } = applySupplier(product({}, { makerName: 'Old', importerName: 'Old importer', hsnCode: '5007', gstRatePercent: null }), {}, supplier)
  assert.equal(next.declarations.makerName, 'Mill')
  assert.equal(next.declarations.importerName, '')
  assert.equal(next.declarations.hsnCode, '5007')
  assert.equal(next.declarations.gstRatePercent, 5)
  assert.equal(marks['declarations.gstRatePercent'], 'supplier')
  assert.equal(marks['declarations.hsnCode'], undefined)
})

test('copying leaves out everything that belongs to one piece', () => {
  const blank = { name: '', slug: '', description: '', productType: 'saree', category: 'Sarees', subCategory: '', price: '', mrp: '', status: 'draft', bestseller: false, fastSelling: false, declarations: { hsnCode: '', gstRatePercent: null }, details: { fabric: '', colour: '', blousePieceIncluded: null }, variants: [{ sku: '' }], images: [] }
  const found = { _id: 'x', name: 'Old', slug: 'old', description: 'Text', category: 'Silk', productType: 'saree', pricePaise: 5, status: 'published', bestseller: true, ratingSummary: { count: 2 }, details: { fabric: 'Silk', colour: 'Red', blousePieceIncluded: false }, declarations: { hsnCode: '5007', gstRatePercent: 0 }, variants: [{ _id: 'v', sku: 'A' }], images: [{ url: 'u' }] }
  const { product: copy, marks } = copyProduct(found, blank)
  assert.deepEqual([copy.name, copy.slug, copy.price, copy.status, copy.bestseller, copy.details.colour], ['', '', '', 'draft', false, ''])
  assert.deepEqual([copy.images, copy.variants], [[], [{ sku: '' }]])
  assert.equal(copy._id, undefined)
  assert.equal(copy.ratingSummary, undefined)
  assert.equal(copy.details.fabric, 'Silk')
  assert.deepEqual([copy.details.blousePieceIncluded, copy.declarations.gstRatePercent], [false, 0])
  assert.equal(marks['details.fabric'], 'copied')
  assert.equal(marks['declarations.gstRatePercent'], 'copied')
  assert.equal(marks.name, undefined)
})

test('marks can be removed one at a time and counted for a folded section', () => {
  const marks = { name: 'ai', 'details.pattern': 'ai' }
  assert.deepEqual(withoutMark(marks, 'name'), { 'details.pattern': 'ai' })
  assert.equal(withoutMark(marks, 'other'), marks)
  assert.equal(marksInside(marks, ['details.pattern', 'details.border']), 1)
})

test('the form puts photos first, folds optional fields and will not save unchecked details', () => {
  const form = source('../src/pages/Add.jsx')
  const at = text => { assert.ok(form.includes(text), text); return form.indexOf(text) }
  assert.ok(at('<h2 className=\'font-medium\'>Product images</h2>') < at('<h2 className=\'font-medium\'>Product basics</h2>'))
  assert.ok(at('<MoreDetails') < at('{SAREE_FIELDS.map'))
  assert.match(form, /if \(uncheckedCount > 0\)/)
  const picker = source('../src/components/PhotoAutofill.jsx')
  assert.match(picker, /Fill from photos/)
  assert.match(picker, /aria-label='Add product photos'/, 'photos are added and read in one place')
  assert.doesNotMatch(form, /type='file'/)
  assert.match(source('../src/components/CatalogueItem.jsx'), /\/add\?copy=\$\{product\._id\}/)
})

test('a draft only fills fields that are on screen', () => {
  const draft = { name: 'A', details: { fabric: 'Cotton', colour: 'Red', border: 'Gold', blouseColour: 'Red' } }
  const on = (productType, blousePieceIncluded) => Object.keys(visibleDraft({ productType, details: { blousePieceIncluded } }, draft).details)
  assert.deepEqual(on('kurti', null), ['fabric', 'colour'])
  assert.deepEqual(on('saree', null), ['fabric', 'colour', 'border'])
  assert.deepEqual(on('saree', true), ['fabric', 'colour', 'border', 'blouseColour'])
})
