import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { GST_RATES as BACKEND_RATES, MAKER_ROLES, parseDeclarations } from '../../backend/utils/productDeclarations.js'
import { COMPLAINT_TOPICS } from '../../backend/utils/complaints.js'
import { BLANK_DECLARATIONS, GST_RATES, MAKER_ROLE_LABELS, toDeclarationsPayload } from '../src/utils/declarations.js'

test('the product form offers exactly the values the server accepts', () => {
  assert.deepEqual(GST_RATES, [...BACKEND_RATES])
  assert.deepEqual(Object.keys(MAKER_ROLE_LABELS), [...MAKER_ROLES])
})

test('the form sends only the known fields, with the rate as a number or nothing', () => {
  const payload = toDeclarationsPayload({ ...BLANK_DECLARATIONS, makerName: ' A ', gstRatePercent: '5', _id: 'x' })
  assert.equal(payload.gstRatePercent, 5)
  assert.equal('_id' in payload, false)
  assert.equal(toDeclarationsPayload(BLANK_DECLARATIONS).gstRatePercent, null)
  assert.equal(toDeclarationsPayload({ ...BLANK_DECLARATIONS, gstRatePercent: 0 }).gstRatePercent, 0)
  assert.equal(parseDeclarations(payload).makerName, 'A')
})

test('the storefront complaint form offers the same topics as the server', () => {
  const page = readFileSync(new URL('../../frontend/src/pages/Complaints.jsx', import.meta.url), 'utf8')
  const topics = Object.fromEntries([...page.slice(page.indexOf('TOPICS = ['), page.indexOf('const EMPTY')).matchAll(/\['(\w+)', '([^']+)'\]/g)].map(match => match.slice(1)))
  assert.deepEqual(topics, { ...COMPLAINT_TOPICS })
})
