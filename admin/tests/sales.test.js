import assert from 'node:assert/strict'
import test from 'node:test'
import { blankSale, formFromSale, fromIst, reusedSale, saleEffect, salePricePaise, saleRequest, toIst } from '../src/utils/sales.js'
import { salePricePaise as serverPrice } from '../../backend/utils/sales.js'

test('the example in the form is the price the shop will charge', () => {
  for (const pricePaise of [100, 9950, 20000, 20100, 129900, 999999]) {
    for (const [discountType, discountValue] of [['percent', 2], ['percent', 20], ['percent', 90], ['flat', 200], ['flat', 1]]) {
      assert.equal(salePricePaise(pricePaise, { discountType, discountValue }), serverPrice(pricePaise, { discountType, discountValue }))
    }
  }
})

test('dates are entered and shown in Indian time, wherever the computer is', () => {
  assert.equal(fromIst('2027-02-14T21:30'), '2027-02-14T16:00:00.000Z')
  assert.equal(toIst('2027-02-14T16:00:00.000Z'), '2027-02-14T21:30')
})

test('the form becomes the request; an empty start means now', () => {
  const form = { ...blankSale(), name: 'Christmas Sale', discountValue: '20', endsAt: '2027-12-26T23:59' }
  assert.deepEqual(saleRequest(form).body, { name: 'Christmas Sale', discountType: 'percent', discountValue: 20, startsAt: null, endsAt: '2027-12-26T18:29:00.000Z' })
  assert.equal(saleRequest({ ...form, startsNow: false, startsAt: '2027-12-20T00:00' }).body.startsAt, '2027-12-19T18:30:00.000Z')
  for (const bad of [{ name: ' ' }, { discountValue: '' }, { discountValue: '2.5' }, { discountValue: '95' }, { endsAt: '' }, { startsNow: false, startsAt: '' }]) {
    assert.ok(saleRequest({ ...form, ...bad }).error, JSON.stringify(bad))
  }
})

test('an old sale can be used again with new dates', () => {
  const old = { _id: 'x', name: 'Clearance Sale', discountType: 'flat', discountValue: 200, startsAt: '2027-01-01T00:00:00Z', endsAt: '2027-01-05T00:00:00Z' }
  assert.deepEqual(reusedSale(old), { ...blankSale(), name: 'Clearance Sale', discountType: 'flat', discountValue: '200' })
  assert.equal(formFromSale(old).startsAt, '2027-01-01T05:30')
})

test('the owner is warned before a flat amount gives too much away or does nothing', () => {
  const cheapest = { name: 'Dupatta', pricePaise: 30000 }
  assert.match(saleEffect({ discountType: 'flat', discountValue: '200' }, cheapest).text, /Dupatta.*₹300.*₹100/)
  assert.match(saleEffect({ discountType: 'flat', discountValue: '200' }, cheapest).warning, /67%/)
  assert.match(saleEffect({ discountType: 'flat', discountValue: '500' }, cheapest).warning, /₹500 or less keep their normal price/)
  assert.equal(saleEffect({ discountType: 'percent', discountValue: '5' }, cheapest).warning, '')
  assert.equal(saleEffect({ discountType: 'percent', discountValue: '' }, cheapest), null)
  assert.equal(saleEffect({ discountType: 'percent', discountValue: '5' }, null), null)
})
