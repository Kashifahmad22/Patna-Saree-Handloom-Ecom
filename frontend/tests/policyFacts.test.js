import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { policyFacts } from '../src/utils/policyFacts.js'

const read = key => readFileSync(new URL(`../../backend/policy-content/${key}.md`, import.meta.url), 'utf8')

test('the times on the product page are the ones in the published policies', () => {
  assert.deepEqual(policyFacts({ shipping: read('shipping'), returns: read('returns') }), {
    dispatchTime: '1–3 business days', deliveryTime: '5–10 business days', returnDays: 7, noChangeOfMind: true
  })
})

test('a policy that says nothing about times gives no times', () => {
  const none = { dispatchTime: '', deliveryTime: '', returnDays: 0, noChangeOfMind: false }
  assert.deepEqual(policyFacts({ shipping: 'We ship from Patna.', returns: '' }), none)
  assert.deepEqual(policyFacts(undefined), none)
})
