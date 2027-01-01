import assert from 'node:assert/strict'
import test from 'node:test'
import {
  canCheckPayment,
  canShowRefundForm,
  paymentCheckMessage,
  refundToSend,
  formatPaise,
  hasInFlightRefund,
  rupeesToPaise,
  validateRefundForm
} from '../src/utils/refunds.js'

test('rupees convert to integer paise without floating-point drift', () => {
  assert.equal(rupeesToPaise('1299'), 129900)
  assert.equal(rupeesToPaise('1,299.5'), 129950)
  assert.equal(rupeesToPaise('0.07'), 7)
  assert.equal(rupeesToPaise('19.99'), 1999)
  for (const bad of ['', '0', '0.00', '-5', '1.234', 'abc', '1e3', '12.', null, undefined]) {
    assert.equal(rupeesToPaise(bad), null, String(bad))
  }
})

test('the refund form rejects amounts above the remaining balance and short reasons', () => {
  assert.equal(validateRefundForm({ amountText: '100', reason: 'Customer returned item' }, 10000).paise, 10000)
  assert.match(validateRefundForm({ amountText: '100.01', reason: 'Customer returned item' }, 10000).error, /Only ₹100\.00/)
  assert.match(validateRefundForm({ amountText: '10', reason: 'no' }, 10000).error, /reason/)
})

test('the refund form is offered only for paid Razorpay orders with a balance', () => {
  const base = { paymentMethod: 'Razorpay', paymentStatus: 'paid', refundSummary: { remainingPaise: 500 } }
  assert.equal(canShowRefundForm(base), true)
  assert.equal(canShowRefundForm({ ...base, paymentStatus: 'refunded' }), false)
  assert.equal(canShowRefundForm({ ...base, paymentMethod: 'COD' }), false)
  assert.equal(canShowRefundForm({ ...base, refundSummary: { remainingPaise: 0 } }), false)
})

test('in-flight refunds are detected and paise format as rupees', () => {
  assert.equal(hasInFlightRefund({ refunds: [{ status: 'processed' }, { status: 'pending' }] }), true)
  assert.equal(hasInFlightRefund({ refunds: [{ status: 'failed' }] }), false)
  assert.equal(formatPaise(250005), '₹2,500.05')
})

test('an advance can be refunded online, but not while the courier still has to collect the balance', () => {
  const base = { paymentMethod: 'COD', codAdvancePaise: 30000, paymentStatus: 'cod_pending', status: 'Order Placed', refundSummary: { remainingPaise: 30000 } }
  assert.equal(canShowRefundForm(base), true)
  for (const status of ['Shipped', 'Out for delivery', 'Delivered']) assert.equal(canShowRefundForm({ ...base, status }), false)
  assert.equal(canShowRefundForm({ ...base, status: 'Delivered', paymentStatus: 'paid' }), true)
  assert.equal(canShowRefundForm({ ...base, paymentStatus: 'pending' }), false)
})

test('a cancelled order, or one with a cancellation request, asks for its refund by exact amount', () => {
  const base = { paymentMethod: 'COD', codAdvancePaise: 30000, paymentStatus: 'cod_pending', status: 'Cancelled', refunds: [], refundSummary: { remainingPaise: 30000 } }
  assert.equal(refundToSend(base), 30000)
  assert.equal(refundToSend({ ...base, status: 'Packed' }), 0)
  assert.equal(refundToSend({ ...base, status: 'Packed', cancellationRequest: { status: 'open' } }), 30000)
  assert.equal(refundToSend({ ...base, refunds: [{ status: 'pending' }] }), 0, 'never while another refund is on its way')
  assert.equal(refundToSend({ ...base, refunds: [{ status: 'failed' }] }), 30000)
  assert.equal(refundToSend({ ...base, paymentStatus: 'refunded', refundSummary: { remainingPaise: 0 } }), 0)
})

test('an online payment that was never recorded as paid can be checked with Razorpay', () => {
  const base = { paymentMethod: 'COD', codAdvancePaise: 30000, paymentStatus: 'authorized', status: 'Cancelled', razorpayOrderId: 'order_1' }
  for (const paymentStatus of ['pending', 'authorized', 'failed', 'expired']) assert.equal(canCheckPayment({ ...base, paymentStatus }), true)
  for (const paymentStatus of ['cod_pending', 'paid', 'refunded']) assert.equal(canCheckPayment({ ...base, paymentStatus }), false)
  assert.equal(canCheckPayment({ ...base, razorpayOrderId: '' }), false)
  assert.equal(canCheckPayment({ ...base, codAdvancePaise: 0 }), false)
  assert.match(paymentCheckMessage('settled_on_hold'), /refund/i)
  assert.match(paymentCheckMessage('no_capture'), /nothing to refund/i)
  assert.match(paymentCheckMessage('timeout'), /try again/i)
})
