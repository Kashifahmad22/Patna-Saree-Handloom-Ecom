import test from 'node:test'
import assert from 'node:assert/strict'
import { parsePolicyDocument, parsePolicyText, splitInline, splitLabel } from '../src/utils/policyFormat.js'

const types = blocks => blocks.map(block => block.type === 'heading' ? `h${block.level}` : block.type)

test('plain lists and ALL-CAPS headings still work', () => {
  const blocks = parsePolicyText('Items may be returned if unused.\nKeep the tags on.\n\n- Original packaging\n- Invoice\n\n1. Contact us\n2. Ship it back\n\nSHIPPING\n\nWe ship across India.')
  assert.deepEqual(types(blocks), ['paragraph', 'list', 'list', 'h2', 'paragraph'])
  assert.equal(blocks[0].text, 'Items may be returned if unused. Keep the tags on.')
  assert.deepEqual(blocks[1], { type: 'list', ordered: false, items: ['Original packaging', 'Invoice'] })
  assert.equal(blocks[2].ordered, true)
})

test('a lone short line or sentence is never turned into a heading', () => {
  assert.equal(parsePolicyText('Only line')[0].type, 'paragraph')
  assert.equal(parsePolicyText('Sentence ends here.\n\nBody text follows.')[0].type, 'paragraph')
  assert.deepEqual(parsePolicyText('  \n\n '), [])
})

test('Markdown: no #, ** or duplicate title reaches the page', () => {
  const doc = parsePolicyDocument('# Return Policy\n**Patna Saree Handloom (PSH)**\n\n**Last Updated: 13 December 2026**\n\nIntro.\n\n## 1. Return Eligibility\nReport within **48 hours**.\n\nWe recommend:\n- Photos\n- Packaging')
  assert.equal(doc.updated, '13 December 2026')
  assert.deepEqual(types(doc.blocks), ['paragraph', 'h2', 'paragraph', 'paragraph', 'list'])
  assert.equal(doc.blocks[1].text, 'Return Eligibility')
  assert.equal(doc.blocks[3].text, 'We recommend:')
})

test('numbered plain-text sections, sub-headings and one-item-per-line lists', () => {
  const doc = parsePolicyDocument('Intro text here.\n\n1. Information We Collect\n\nWe may collect:\n\nPersonal Information\n\nFull name\n\nMobile number\n\nWe do not store card numbers or UPI PINs at any point, and payments are processed by authorised providers.\n\n2. How We Use Your Information\n\nWe use it to:\n\nProcess orders.\n\nProvide support.')
  assert.deepEqual(types(doc.blocks), ['paragraph', 'h2', 'paragraph', 'h3', 'list', 'paragraph', 'h2', 'paragraph', 'list'])
  assert.equal(doc.blocks[1].text, 'Information We Collect')
  assert.deepEqual(doc.blocks[4].items, ['Full name', 'Mobile number'])
  assert.deepEqual(doc.blocks[8].items, ['Process orders.', 'Provide support.'])
})

test('contact blocks become details and the closing tagline a sign-off', () => {
  const blocks = parsePolicyText('Contact us:\n\n**Email:** help@example.com  \n**Phone/WhatsApp:** +91 9304290028\n\n**Store – Tradition & Trust.**')
  assert.deepEqual(types(blocks), ['paragraph', 'details', 'signoff'])
  assert.deepEqual(blocks[1].rows[0], { label: 'Email', value: 'help@example.com' })
  assert.equal(blocks[2].text, 'Store – Tradition & Trust.')
})

test('inline text: bold, email and phone links; labels on list items', () => {
  assert.deepEqual(splitInline('Within **48 hours**, mail a@b.com or call 9304290028.').map(s => s.type),
    ['text', 'strong', 'text', 'email', 'text', 'phone', 'text'])
  assert.equal(splitInline('call 9304290028')[1].href, 'tel:+919304290028')
  assert.deepEqual(splitLabel('Payment Providers: To process payments.'), { label: 'Payment Providers', text: 'To process payments.' })
  assert.equal(splitLabel('Process and deliver your orders.'), null)
})
