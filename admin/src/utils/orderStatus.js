// Fulfilment statuses the server can store (backend/utils/orderFulfillment.js); a test keeps the two in step.
export const FULFILMENT_STATUSES = Object.freeze([
  'Order Placed', 'Processing', 'Packing', 'Packed', 'Shipped', 'Out for delivery', 'Delivery Failed',
  'Delivered', 'Return Requested', 'Return Approved', 'Returned', 'Cancelled'
])

// The server decides the next steps for each order, so the control is only locked when there are none.
export const canChangeStatus = order => (order?.allowedStatuses || []).some(status => status !== order.status)

export const needsRestockChoice = status => status === 'Returned'
