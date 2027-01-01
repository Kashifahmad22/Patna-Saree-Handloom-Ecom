import assert from 'node:assert/strict'
import test from 'node:test'
import { blankCoupon, couponRequest, couponResult, couponRules, couponStatus, formFromCoupon, randomCode } from '../src/utils/coupons.js'
import { parseCoupon } from '../../backend/utils/coupons.js'

const filled = { ...blankCoupon(), code: 'welcome10', discountValue: '10', maxDiscount: '300', minOrder: '999', usageLimit: '100', endsAt: '2090-01-31T23:59' }

test('the form becomes a request the server accepts, and an edit brings every value back', () => {
  const { body } = couponRequest(filled)
  const saved = parseCoupon(body)
  assert.deepEqual([saved.code, saved.maxDiscountPaise, saved.minOrderPaise, saved.usageLimit, saved.perCustomerLimit], ['WELCOME10', 30000, 99900, 100, 1])
  const again = couponRequest(formFromCoupon(JSON.parse(JSON.stringify(saved)))).body
  assert.deepEqual({ ...again, startsAt: null }, body)
})

test('empty limits mean no limit', () => {
  const { body } = couponRequest({ ...filled, usageLimit: '', perCustomerLimit: '', maxDiscount: '', endsAt: '' })
  assert.deepEqual([body.usageLimit, body.perCustomerLimit, body.maxDiscountRupees, body.endsAt], [null, null, null, null])
})

test('mistakes are explained before anything is sent', () => {
  for (const bad of [{ code: 'A B C' }, { code: 'AB' }, { discountValue: '' }, { discountValue: '95' }, { discountValue: '2.5' }, { usageLimit: '-1' }, { startsNow: false }, { discountType: 'flat', discountValue: '200', minOrder: '200' }]) {
    assert.ok(couponRequest({ ...filled, ...bad }).error, JSON.stringify(bad))
  }
})

test('a made-up code is valid and has no look-alike characters', () => {
  for (let i = 0; i < 50; i += 1) assert.match(randomCode(), /^PSH[A-HJKMNP-Z2-9]{6}$/)
})

test('the list says what a coupon does, whether it works, and what it brought in', () => {
  const now = Date.parse('2027-01-10')
  const coupon = { active: true, startsAt: '2027-01-01', endsAt: null, usageLimit: 5, uses: 2, discountPaise: 40000, salesPaise: 360000, discountType: 'flat', discountValue: 200, minOrderPaise: 99900, perCustomerLimit: 1, firstOrderOnly: true, allowWithSale: false, listed: false }
  assert.equal(couponRules(coupon), '₹200 off · orders from ₹999 · 1 per customer · first order only · not during a sale · private code')
  assert.equal(couponResult(coupon), 'Used 2 of 5 times · ₹400 given · ₹3,600 in orders')
  const status = change => couponStatus({ ...coupon, ...change }, now)
  assert.deepEqual([status(), status({ active: false }), status({ endsAt: '2027-01-09' }), status({ startsAt: '2027-02-01' }), status({ uses: 5 })], ['on', 'off', 'expired', 'scheduled', 'used'])
})
