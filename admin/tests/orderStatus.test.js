import assert from 'node:assert/strict'
import test from 'node:test'
import { FULFILMENT_STATUSES, canChangeStatus, needsRestockChoice, paymentLabel } from '../src/utils/orderStatus.js'
import { FULFILLMENT_STATUSES as BACKEND_STATUSES } from '../../backend/utils/orderFulfillment.js'

test('the status control follows what the server allows, including unpaid and refunded online orders', () => {
  assert.equal(canChangeStatus({ paymentMethod: 'Razorpay', paymentStatus: 'pending', status: 'Order Placed', allowedStatuses: ['Order Placed', 'Cancelled'] }), true)
  assert.equal(canChangeStatus({ paymentMethod: 'Razorpay', paymentStatus: 'refunded', status: 'Packed', allowedStatuses: ['Packed', 'Cancelled'] }), true)
  assert.equal(canChangeStatus({ status: 'Cancelled', allowedStatuses: ['Cancelled'] }), false)
  assert.equal(canChangeStatus({ status: 'Order Placed' }), false)
})

test('only receiving a parcel back asks what to do with the stock', () => {
  assert.equal(needsRestockChoice('Returned'), true)
  assert.equal(needsRestockChoice('Return Approved'), false)
  assert.equal(needsRestockChoice('Cancelled'), false)
})

test('the status filter offers every status the server can store', () => {
  assert.deepEqual([...FULFILMENT_STATUSES].sort(), [...BACKEND_STATUSES].sort())
})

test('payment labels tell an unpaid advance from a paid one', async () => {
  const { paymentLabel } = await import('../src/utils/orderStatus.js')
  const order = { paymentMethod: 'COD', codAdvancePaise: 30000 }
  assert.equal(paymentLabel({ ...order, paymentStatus: 'pending' }), 'Awaiting advance')
  assert.equal(paymentLabel({ ...order, paymentStatus: 'cod_pending' }), 'COD, advance paid')
  assert.equal(paymentLabel({ paymentMethod: 'COD', paymentStatus: 'cod_pending' }), 'COD')
  assert.equal(paymentLabel({ payment: true }), 'Paid')
})

test('an order closed as a test says that no money was taken', () => {
  assert.equal(paymentLabel({ paymentMethod: 'COD', codAdvancePaise: 100, paymentStatus: 'expired', testPayment: true }), 'Test order, no money taken')
})
