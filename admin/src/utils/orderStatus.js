// Fulfilment statuses the server can store (backend/utils/orderFulfillment.js); a test keeps the two in step.
export const FULFILMENT_STATUSES = Object.freeze([
  'Order Placed', 'Processing', 'Packing', 'Packed', 'Shipped', 'Out for delivery', 'Delivery Failed',
  'Delivered', 'Return Requested', 'Return Approved', 'Returned', 'Cancelled'
])

// The server decides the next steps for each order, so the control is only locked when there are none.
export const canChangeStatus = order => (order?.allowedStatuses || []).some(status => status !== order.status)

export const needsRestockChoice = status => status === 'Returned'

export const STATUS_TONE = {
  'Order Placed': 'info', Processing: 'info', Packing: 'info', Packed: 'info',
  Shipped: 'progress', 'Out for delivery': 'progress', 'Delivery Failed': 'warning', Delivered: 'success',
  Cancelled: 'muted', 'Return Requested': 'warning', 'Return Approved': 'warning', Returned: 'muted'
}

export const hasAdvance = order => order?.paymentMethod === 'COD' && order.codAdvancePaise > 0
export const isAdvancePaid = order => hasAdvance(order) && Boolean(order.advancePaidAt)
const ADVANCE_LABEL = { pending: 'Awaiting advance', cod_pending: 'COD, advance paid', expired: 'Advance not paid' }

export const paymentLabel = order => {
  if (order.testPayment) return 'Test order, no money taken'
  const status = order.paymentStatus || (order.payment ? 'paid' : 'pending')
  return (hasAdvance(order) && ADVANCE_LABEL[status]) || PAYMENT_LABEL[status] || status
}

export const PAYMENT_LABEL = {
  cod_pending: 'COD', pending: 'Awaiting payment', authorized: 'Authorised', paid: 'Paid',
  failed: 'Failed', expired: 'Expired', refunded: 'Refunded'
}
