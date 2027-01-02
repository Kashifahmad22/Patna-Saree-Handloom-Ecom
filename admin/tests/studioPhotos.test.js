import assert from 'node:assert/strict'
import test from 'node:test'
import { SCENES, SETS, placeFinished, rawUploads, suggestSet } from '../src/utils/studioPhotos.js'
import { SCENES as SERVER_SCENES, SETS as SERVER_SETS } from '../../backend/utils/studioPhotos.js'
import { applyDraft, typedFacts } from '../src/utils/productAssist.js'
import { blankProduct } from '../src/utils/productForm.js'

const raw = [1, 2, 3].map(name => ({ name: `raw${name}.jpg` }))
const uploads = raw.map((file, index) => ({ file, role: index === 0 ? 'primary' : 'other', altText: '' }))
const done = scene => ({ scene, file: { name: `${scene}.png` }, name: 'Red Saree', used: raw })
const names = list => list.map(item => item.file.name)

test('the admin panel offers exactly the pictures the server can make', () => {
  assert.deepEqual(SCENES.map(scene => scene.id).sort(), Object.keys(SERVER_SCENES).sort())
  assert.deepEqual(SETS.map(set => set.id).sort(), Object.keys(SERVER_SETS).sort())
})

test('finished pictures come first in shop order, whichever is ready first, and one real photo stays at the end', () => {
  let list = placeFinished(uploads, { ...done('border'), keepReal: true })
  assert.deepEqual(names(list), ['border.png', 'raw1.jpg'])
  list = placeFinished(list, { ...done('main'), keepReal: true })
  assert.deepEqual(names(list), ['main.png', 'border.png', 'raw1.jpg'])
  assert.deepEqual(list.map(item => item.role), ['primary', 'border', 'other'])
  assert.match(list[0].altText, /^Red Saree, /)
  assert.deepEqual(names(placeFinished(uploads, { ...done('studio'), keepReal: false })), ['studio.png'])
})

test('the background is suggested to stand apart from the colour of the saree', () => {
  const cases = { 'Red and Gold': 'gold', 'deep maroon': 'gold', 'Rani pink': 'jasmine', 'Mustard yellow with red border': 'maroon', 'Off-white': 'maroon', 'Bottle green': 'haveli', 'Navy Blue': 'haveli', Credible: 'haveli', '': 'haveli' }
  for (const [colour, set] of Object.entries(cases)) assert.equal(suggestSet(colour), set, colour)
})

test('making one again replaces it in place and keeps what the admin set', () => {
  const list = placeFinished(placeFinished(uploads, { ...done('main'), keepReal: true }), { ...done('studio'), keepReal: true })
  const edited = list.map(item => (item.scene === 'studio' ? { ...item, role: 'detail', altText: 'Mine' } : item))
  const again = placeFinished(edited, { ...done('studio'), file: { name: 'new.png' }, keepReal: true })
  assert.deepEqual(names(again), ['main.png', 'new.png', 'raw1.jpg'])
  assert.deepEqual([again[1].role, again[1].altText], ['detail', 'Mine'])
})

test('a photo added later by hand is never removed', () => {
  const extra = { file: { name: 'later.jpg' }, role: 'other', altText: '' }
  const list = placeFinished([...uploads, extra], { ...done('studio'), keepReal: false })
  assert.deepEqual(names(list), ['studio.png', 'later.jpg'])
})

test('pictures are always made from the real photos, also after those left the list', () => {
  const list = placeFinished(uploads, { ...done('studio'), keepReal: true })
  assert.deepEqual(rawUploads(list, raw), raw)
  assert.deepEqual(rawUploads(uploads, []), raw)
})

test('only what the admin typed or a label proved is sent as a fact', () => {
  const product = blankProduct()
  Object.assign(product.details, { fabric: 'Banarasi Silk', zariType: 'Tested', colour: 'Red', blousePieceIncluded: true })
  assert.deepEqual(typedFacts(product, { 'details.zariType': 'copied' }), { fabric: 'Banarasi Silk', blousePieceIncluded: true })
})

test('"Write again" replaces a typed name and description only when asked to', () => {
  const product = { ...blankProduct(), name: 'Mine', description: 'Mine' }
  product.details.fabric = 'Silk'
  const draft = { name: 'AI', description: 'AI', details: { fabric: 'Cotton' } }
  assert.equal(applyDraft(product, {}, draft).product.description, 'Mine')
  const replaced = applyDraft(product, {}, draft, { rewrite: true })
  assert.deepEqual([replaced.product.name, replaced.product.description, replaced.product.details.fabric], ['AI', 'AI', 'Silk'])
  assert.equal(replaced.marks.description, 'ai')
})
