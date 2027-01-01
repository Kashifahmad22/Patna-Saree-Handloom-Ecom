import assert from 'node:assert/strict'
import test from 'node:test'
import { buildOrderDocument, orderReference } from '../src/utils/orderDocument.js'
import { orderReference as backendReference } from '../../backend/utils/orderSerializers.js'
import { codRefundError, canRecordCodRefund } from '../src/utils/refunds.js'
import { COD_REFUND_METHODS as BACKEND_METHODS } from '../../backend/utils/codRefunds.js'
import { RETURN_REASONS as BACKEND_REASONS } from '../../backend/utils/orderRequests.js'
import { COD_REFUND_METHODS } from '../src/utils/refunds.js'
import { RETURN_REASONS, buildOrderListRequest } from '../src/utils/orderRequests.js'

const order = {
  _id: '665f1c2e8f1b2c0012345678', date: Date.UTC(2026, 11, 23, 12), paymentMethod: 'COD', paymentStatus: 'cod_pending', status: 'Packed',
  items: [{ name: 'Silk Saree', sku: 'S1', quantity: 2, unitPricePaise: 250000, price: 2500 }],
  subtotalPaise: 500000, shippingPaise: 5000, totalPaise: 505000, amount: 5050,
  address: { firstName: 'Asha', lastName: 'Devi', street: '1 Rd', city: 'Patna', state: 'Bihar', zipcode: '800001', country: 'India', phone: '9876543210' }
}
const settings = { brand: { publicName: 'PSH' }, legal: { businessName: 'Patna Saree Handloom', registeredAddress: 'Begusarai', gstin: '' }, support: { phone: '1', email: '' } }

test('the printed order uses the same reference the customer sees', () => {
  assert.equal(orderReference(order._id), backendReference(order._id))
})

test('an order prints its lines, totals, address and the cash the courier must collect', () => {
  const doc = buildOrderDocument(order, settings)
  assert.deepEqual(doc.lines, [{ name: 'Silk Saree', sku: 'S1', quantity: 2, unit: '₹2,500.00', total: '₹5,000.00' }])
  assert.deepEqual(doc.totals, [['Subtotal', '₹5,000.00'], ['Shipping', '₹50.00'], ['Total', '₹5,050.00']])
  assert.equal(doc.collect, '₹5,050.00')
  assert.deepEqual(doc.shipTo, ['Asha Devi', '1 Rd', 'Patna, Bihar 800001', 'India', 'Phone: 9876543210'])
  assert.equal(doc.seller[0], 'Patna Saree Handloom')
  assert.equal(doc.seller.some(line => /GSTIN/.test(line)), false)
})

test('nothing is collected on a paid, refunded or cancelled order, and a refund is shown', () => {
  assert.equal(buildOrderDocument({ ...order, paymentMethod: 'Razorpay', paymentStatus: 'paid' }, settings).collect, '')
  assert.equal(buildOrderDocument({ ...order, status: 'Cancelled' }, settings).collect, '')
  const refunded = buildOrderDocument({ ...order, paymentStatus: 'refunded', refundedPaise: 505000 }, settings)
  assert.deepEqual(refunded.totals.at(-1), ['Refunded', '₹5,050.00'])
})

test('older orders without a stored breakdown still print, and missing store details are left out', () => {
  const doc = buildOrderDocument({ _id: order._id, date: order.date, amount: 100, items: [{ name: 'Old', quantity: 1, price: 100 }], paymentMethod: 'COD' }, undefined)
  assert.deepEqual(doc.totals, [['Total', '₹100.00']])
  assert.deepEqual(doc.shipTo, [])
  assert.ok(doc.seller.length > 0)
})

test('a COD refund form appears only for collected cash with something left to refund', () => {
  const cod = { paymentMethod: 'COD', paymentStatus: 'paid', refundSummary: { remainingPaise: 100 } }
  assert.equal(canRecordCodRefund(cod), true)
  assert.equal(canRecordCodRefund({ ...cod, paymentStatus: 'cod_pending' }), false)
  assert.equal(canRecordCodRefund({ ...cod, paymentStatus: 'refunded' }), false)
  assert.equal(canRecordCodRefund({ ...cod, paymentMethod: 'Razorpay' }), false)
})

test('a bank or UPI refund needs its reference number, cash does not', () => {
  assert.match(codRefundError({ method: 'upi', reference: '' }), /reference/i)
  assert.equal(codRefundError({ method: 'upi', reference: 'UTR1' }), '')
  assert.equal(codRefundError({ method: 'cash', reference: '' }), '')
})

test('refund methods and return reasons match the server', () => {
  assert.deepEqual({ ...COD_REFUND_METHODS }, { ...BACKEND_METHODS })
  assert.deepEqual({ ...RETURN_REASONS }, { ...BACKEND_REASONS })
})

test('the order list request carries only the filters in use', () => {
  assert.deepEqual(buildOrderListRequest({ search: '  asha ', status: 'all', paymentStatus: 'paid', attention: '' }, 2),
    { page: 2, limit: 25, search: 'asha', paymentStatus: 'paid' })
})

test('an advance order prints the advance and asks the courier to collect only the balance', () => {
  const doc = buildOrderDocument({ ...order, codAdvancePaise: 30000, advancePaidAt: '2026-12-23', balancePaise: 475000 }, settings)
  assert.deepEqual(doc.totals.slice(-2), [['Total', '₹5,050.00'], ['Advance paid online', '₹300.00']])
  assert.equal(doc.collect, '₹4,750.00')
  assert.equal(doc.payment, 'Cash on delivery, advance paid')
  const unpaid = buildOrderDocument({ ...order, codAdvancePaise: 30000, paymentStatus: 'pending' }, settings)
  assert.equal(unpaid.collect, '')
  assert.equal(unpaid.payment, 'Awaiting advance')
})

test('the online payment discount is printed between shipping and the total', () => {
  const doc = buildOrderDocument({ ...order, paymentMethod: 'Razorpay', paymentStatus: 'paid', onlineDiscountPaise: 25000, totalPaise: 480000 }, settings)
  assert.deepEqual(doc.totals.slice(-2), [['Online payment discount', '-₹250.00'], ['Total', '₹4,800.00']])
})

const taxed = { ...order, tax: { taxablePaise: 480952, taxPaise: 24048, lines: [
  { hsnCode: '5007', ratePercent: 5, taxablePaise: 240476, taxPaise: 12024 }, { hsnCode: '5007', ratePercent: 5, taxablePaise: 240476, taxPaise: 12024 }
] } }

test('the invoice splits GST into CGST and SGST inside Bihar and shows IGST for other states', () => {
  const registered = { ...settings, legal: { ...settings.legal, gstin: '10ABCDE1234F1Z5' } }
  assert.deepEqual(buildOrderDocument({ ...taxed, address: { ...order.address, state: ' bihar ' } }, registered).tax, {
    columns: ['HSN', 'GST rate', 'Taxable value', 'CGST', 'SGST'],
    rows: [['5007', '5%', '₹4,809.52', '₹120.24', '₹120.24']]
  })
  assert.deepEqual(buildOrderDocument({ ...taxed, address: { ...order.address, state: 'Delhi' } }, registered).tax.columns.at(-1), 'IGST')
})

test('without a GSTIN no CGST, SGST or IGST is claimed, and without rates no tax table is printed', () => {
  assert.deepEqual(buildOrderDocument(taxed, settings).tax.columns, ['HSN', 'GST rate', 'Taxable value', 'GST included'])
  assert.equal(buildOrderDocument({ ...order, tax: null }, settings).tax, null)
  assert.equal(buildOrderDocument(order, settings).tax, null)
})
