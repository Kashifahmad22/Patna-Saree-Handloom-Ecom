// Pure refund helpers for the admin Orders page. Amounts are integer paise; no floating-point rupee maths.
import { hasAdvance } from './orderStatus.js'

export const REFUND_STATUS_LABELS = Object.freeze({
  requested: 'Requested – not yet confirmed by Razorpay',
  pending: 'Pending – Razorpay is processing',
  processed: 'Processed',
  failed: 'Failed'
})

// "1,299.50" or "1299" -> paise, or null when the text is not a valid positive amount with at most 2 decimals.
export const rupeesToPaise = text => {
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(String(text ?? '').trim().replace(/,/g, ''))
  if (!match) return null
  const paise = Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0') || 0)
  return paise > 0 ? paise : null
}

export const formatPaise = paise => `₹${Math.floor(paise / 100).toLocaleString('en-IN')}.${String(paise % 100).padStart(2, '0')}`

export const validateRefundForm = ({ amountText, reason }, remainingPaise) => {
  const paise = rupeesToPaise(amountText)
  if (paise === null) return { error: 'Enter a refund amount in rupees, with up to 2 decimals.' }
  if (paise > remainingPaise) return { error: `Only ${formatPaise(remainingPaise)} can still be refunded.` }
  const trimmed = String(reason ?? '').trim()
  if (trimmed.length < 5 || trimmed.length > 120) return { error: 'Enter a reason of 5 to 120 characters.' }
  return { paise, reason: trimmed }
}

// While the courier still has the balance to collect, the server refuses to refund the advance.
const advanceRefundable = order => hasAdvance(order) && (order.paymentStatus === 'paid' ||
  (order.paymentStatus === 'cod_pending' && !['Shipped', 'Out for delivery', 'Delivered'].includes(order.status)))

export const canShowRefundForm = order =>
  ((order.paymentMethod === 'Razorpay' && order.paymentStatus === 'paid') || advanceRefundable(order)) && (order.refundSummary?.remainingPaise || 0) > 0

export const hasInFlightRefund = order =>
  (order.refunds || []).some(refund => ['requested', 'pending'].includes(refund.status))

// The whole amount to send back for a cancelled order or an open cancellation request, or 0 when there is nothing to do.
export const refundToSend = order =>
  (order.status === 'Cancelled' || order.cancellationRequest?.status === 'open') && canShowRefundForm(order) && !hasInFlightRefund(order)
    ? order.refundSummary.remainingPaise : 0

// Razorpay may hold a payment this store never recorded, for example when the customer closed the page too early.
export const canCheckPayment = order =>
  !order.testPayment && (order.paymentMethod === 'Razorpay' || hasAdvance(order)) && Boolean(order.razorpayOrderId) &&
  ['pending', 'authorized', 'failed', 'expired'].includes(order.paymentStatus)

export const paymentCheckMessage = outcome => {
  if (outcome === 'settled') return 'Razorpay has this payment. The order is now marked as paid.'
  if (['settled_on_hold', 'duplicate_recorded', 'needs_review'].includes(outcome)) return 'Razorpay has this payment. Review it below: you can refund it or release the order.'
  if (outcome === 'already_settled') return 'This payment was already recorded.'
  if (outcome === 'no_capture') return 'Razorpay did not collect any money for this order, so there is nothing to refund. If the customer’s bank shows a deduction, Razorpay returns it on its own.'
  if (outcome === 'mismatch') return 'Razorpay has a payment that does not match this order. Open Payment exceptions to review it.'
  return 'Razorpay could not be checked just now. Please try again in a minute.'
}

export const refundIdempotencyKey = () => crypto.randomUUID()


// Cash orders have no gateway payment: the store sends the money itself and records it here.
export const COD_REFUND_METHODS = Object.freeze({ upi: 'UPI', bank: 'Bank transfer', cash: 'Cash' })

// Cash collected and not yet sent back; an advance has its own online refund.
export const cashRefundable = order => (order.cashRefundSummary || order.refundSummary)?.remainingPaise || 0

export const canRecordCodRefund = order =>
  order.paymentMethod === 'COD' && order.paymentStatus === 'paid' && cashRefundable(order) > 0

export const codRefundError = ({ method, reference }) =>
  method !== 'cash' && String(reference ?? '').trim().length < 4 ? 'Enter the UPI or bank reference number (at least 4 characters).' : ''
