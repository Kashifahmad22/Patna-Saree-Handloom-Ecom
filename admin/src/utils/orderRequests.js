// Mirrors backend/utils/orderRequests.js; a test keeps the two in step.
export const RETURN_REASONS = Object.freeze({
  damaged: 'Arrived damaged',
  defective: 'Defective',
  wrong_item: 'Wrong item delivered',
  not_as_described: 'Not as described',
  late_delivery: 'Delivered later than promised'
})

export const ORDERS_PER_PAGE = 25

// Only the filters in use are sent, so an untouched page asks for the newest orders.
export const buildOrderListRequest = ({ search, status, paymentStatus, attention }, page) => ({
  page,
  limit: ORDERS_PER_PAGE,
  ...(search?.trim() ? { search: search.trim() } : {}),
  ...(status && status !== 'all' ? { status } : {}),
  ...(paymentStatus && paymentStatus !== 'all' ? { paymentStatus } : {}),
  ...(attention ? { attention } : {})
})
