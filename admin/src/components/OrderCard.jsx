import { useState } from 'react'
import axios from 'axios'
import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import { toast } from 'react-toastify'
import { backendUrl } from '../config'
import CodRefundPanel from './CodRefundPanel'
import OrderActivity from './OrderActivity'
import PaymentReviewPanel from './PaymentReviewPanel'
import RefundDue from './RefundDue'
import RefundPanel from './RefundPanel'
import { orderReference } from '../utils/orderDocument'
import { RETURN_REASONS } from '../utils/orderRequests'
import { STATUS_TONE, canChangeStatus, hasAdvance, isAdvancePaid, needsRestockChoice, paymentLabel } from '../utils/orderStatus'
import { canCheckPayment, formatPaise, paymentCheckMessage } from '../utils/refunds'

const PAYMENT_REVIEW_LABELS = {
  payment_mismatch: 'Razorpay captured a payment that does not match this order (amount, currency or order id)',
  stock_unavailable: 'Payment captured but stock is unavailable',
  inventory_conflict: 'Payment captured but the reservation was invalid',
  order_cancelled: 'Payment captured on a cancelled order',
  duplicate_payment: 'A second, different payment was captured',
  authorized_on_closed_order: 'Payment authorised after the order closed'
}

const NOT_DEDUCTED = ['stock_unavailable', 'inventory_conflict', 'order_cancelled']
const when = value => new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
const savedShipping = order => ({
  courierName: order.shipping?.courierName || '',
  trackingNumber: order.shipping?.trackingNumber || '',
  trackingUrl: order.shipping?.trackingUrl || '',
  notes: order.shipping?.notes || ''
})

const OrderCard = ({ order, token, onChanged }) => {
  const [choosingRestock, setChoosingRestock] = useState(false)
  const [draft, setDraft] = useState(null)
  const [busy, setBusy] = useState('')
  const shipping = draft || savedShipping(order)
  const address = order.address || {}
  const underReview = order.paymentReviewRequired || order.fulfillmentHold
  const totalPaise = Number.isSafeInteger(order.totalPaise) ? order.totalPaise : Math.round((order.amount || 0) * 100)

  // Every change is confirmed by the server and then reloaded, so the card never shows a guess.
  const send = async (name, path, body) => {
    if (busy) return false
    setBusy(name)
    try {
      const response = await axios.post(`${backendUrl}/api/order/${path}`, { orderId: order._id, ...body }, { headers: { token } })
      if (!response.data.success) throw new Error(response.data.message)
      toast.success(response.data.message)
      return true
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Unable to save this change.')
      return false
    } finally {
      setBusy('')
      await onChanged()
    }
  }

  const changeStatus = event => {
    const status = event.target.value
    if (needsRestockChoice(status)) setChoosingRestock(true)
    else send('status', 'status', { status })
  }
  const receiveParcel = restock => {
    setChoosingRestock(false)
    send('status', 'status', { status: 'Returned', restock })
  }
  const saveShipping = async event => {
    event.preventDefault()
    if (await send('shipping', 'shipping', { shipping })) setDraft(null)
  }
  const checkPayment = async () => {
    setBusy('check')
    try {
      const { data } = await axios.post(`${backendUrl}/api/order/reconcile`, { orderId: order._id }, { headers: { token } })
      toast.info(paymentCheckMessage(data.results?.[0]?.outcome), { autoClose: 12000 })
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to check this payment.')
    } finally {
      setBusy('')
      await onChanged()
    }
  }
  const setShipping = field => event => setDraft({ ...shipping, [field]: event.target.value })

  return (
    <article className='admin-card order-card' aria-label={`Order ${orderReference(order._id)}`}>
      <div className='admin-card__header'>
        <div>
          <h2>{orderReference(order._id)}</h2>
          <p className='admin-card__meta'>{when(order.date)}</p>
        </div>
        <div className='order-card__summary'>
          <strong>{formatPaise(totalPaise)}</strong>
          <span className='status-pill status-pill--muted'>{paymentLabel(order)}</span>
          <span className={`status-pill status-pill--${STATUS_TONE[order.status] || 'info'}`}>{order.status}</span>
        </div>
      </div>

      {order.cancellationRequest?.status === 'open' && (
        <div role='note' className='order-alert'>
          <p><strong>The customer asked to cancel this order</strong> on {when(order.cancellationRequest.requestedAt)}
            {order.cancellationRequest.reason && <>: “{order.cancellationRequest.reason}”</>}</p>
          <p>To accept, refund the payment, wait until it is processed, then set the status to Cancelled. It cannot be shipped until you decide.</p>
          <button type='button' className='admin-button admin-button--ghost' disabled={Boolean(busy)}
            onClick={() => send('decline', 'cancellation/decline', {})}>Decline request</button>
        </div>
      )}
      <RefundDue order={order} token={token} onChanged={onChanged} />
      {order.returnRequest?.requestedAt && (
        <div role='note' className='order-alert'>
          <p><strong>Return requested: {RETURN_REASONS[order.returnRequest.reason]}</strong>, {when(order.returnRequest.requestedAt)}</p>
          <p>“{order.returnRequest.details}”</p>
          {order.status === 'Return Requested' && <p>Ask the customer for photos, then set the status to Return Approved, or back to Delivered to refuse.</p>}
        </div>
      )}
      {underReview && (
        <div role='note' className='order-alert'>
          <p><strong>Payment needs your review:</strong> {PAYMENT_REVIEW_LABELS[order.paymentReviewReason] || 'reason not recorded'}</p>
          <p>Payment captured: {isAdvancePaid(order) || ['paid', 'refunded'].includes(order.paymentStatus) ? 'yes' : 'not confirmed'} · Stock deducted: {
            NOT_DEDUCTED.includes(order.paymentReviewReason) ? 'no' : order.paymentReviewReason ? 'yes' : 'unknown'}</p>
          <p>{order.status === 'Cancelled' && order.paymentStatus === 'authorized'
            ? 'The bank approved this payment but Razorpay has not collected it, so there is nothing to refund yet. Use “Check payment with Razorpay” below; uncollected money goes back to the customer on its own.'
            : 'Nothing has been refunded unless a refund is shown below.'}</p>
        </div>
      )}

      <div className='order-card__grid'>
        <section>
          <h3>Items</h3>
          <ul>
            {order.items.map((item, index) => (
              <li key={`${item.variantId}-${index}`}>{item.name} × {item.quantity}<small>{[item.sku || item.size, item.saleName].filter(Boolean).join(' · ')}</small></li>
            ))}
          </ul>
        </section>
        <section>
          <h3>Deliver to</h3>
          <p>{address.firstName} {address.lastName}</p>
          <p>{address.street}</p>
          <p>{[address.city, address.state, address.zipcode].filter(Boolean).join(', ')}</p>
          <p>{address.phone}</p>
          <p className='order-card__email'>{address.email}</p>
        </section>
        <section>
          <h3>Payment</h3>
          <p>{order.paymentMethod === 'COD' ? 'Cash on delivery' : 'Online (Razorpay)'}</p>
          {order.couponDiscountPaise > 0 && <p>Coupon {order.couponCode}: -{formatPaise(order.couponDiscountPaise)}</p>}
          {order.onlineDiscountPaise > 0 && <p>Online payment discount: {formatPaise(order.onlineDiscountPaise)}</p>}
          {hasAdvance(order) && (
            <>
              <p>Advance: {formatPaise(order.codAdvancePaise)}, {isAdvancePaid(order) ? 'paid online' : 'not paid'}</p>
              <p>Cash on delivery: {formatPaise(order.balancePaise)}{order.paidAt ? ', collected' : ''}</p>
            </>
          )}
          {order.refundedPaise > 0 && <p>Refunded: {formatPaise(order.refundedPaise)}</p>}
          {order.razorpayPaymentId && <p><small>{order.razorpayPaymentId}</small></p>}
          {order.razorpayOrderId && <p><small>{order.razorpayOrderId}</small></p>}
          {canCheckPayment(order) && (
            <button type='button' className='admin-link' disabled={Boolean(busy)} onClick={checkPayment}>
              {busy === 'check' ? 'Checking…' : 'Check payment with Razorpay'}
            </button>
          )}
        </section>
        <section>
          <h3>Next step</h3>
          <select onChange={changeStatus} value={order.status} disabled={!canChangeStatus(order) || Boolean(busy)} aria-label='Order status'>
            {(order.allowedStatuses || [order.status]).map(status => <option value={status} key={status}>{status}</option>)}
          </select>
          <div className='order-card__print'>
            <Link className='admin-link' to={`/orders/${order._id}/print`}>Invoice</Link>
            <Link className='admin-link' to={`/orders/${order._id}/print?type=packing`}>Packing slip</Link>
          </div>
        </section>
      </div>

      {choosingRestock && (
        <div role='group' aria-label='Parcel received back' className='order-alert'>
          <p>Is the parcel back with you, and can the items be sold again?</p>
          <div className='order-alert__actions'>
            <button type='button' className='admin-button admin-button--ghost' onClick={() => receiveParcel(true)}>Yes, add back to stock</button>
            <button type='button' className='admin-button admin-button--ghost' onClick={() => receiveParcel(false)}>Received, but damaged</button>
            <button type='button' className='admin-button admin-button--ghost' onClick={() => setChoosingRestock(false)}>Not yet</button>
          </div>
        </div>
      )}

      <section className='order-panel'>
        <h3>Shipping</h3>
        <form onSubmit={saveShipping} className='order-form'>
          <label className='admin-field'>Courier name
            <input value={shipping.courierName} onChange={setShipping('courierName')} maxLength={100} />
          </label>
          <label className='admin-field'>AWB / tracking number
            <input value={shipping.trackingNumber} onChange={setShipping('trackingNumber')} maxLength={100} />
          </label>
          <label className='admin-field'>Tracking link (https)
            <input type='url' value={shipping.trackingUrl} onChange={setShipping('trackingUrl')} maxLength={2048} placeholder='https://…' />
          </label>
          <label className='admin-field'>Private note (admin only)
            <input value={shipping.notes} onChange={setShipping('notes')} maxLength={1000} />
          </label>
          <button type='submit' disabled={Boolean(busy)} className='admin-button admin-button--ghost'>
            {busy === 'shipping' ? 'Saving…' : 'Save shipping details'}
          </button>
          {order.shipping?.dispatchDate && <p className='order-panel__hint'>Dispatched {when(order.shipping.dispatchDate)}</p>}
        </form>
      </section>

      <RefundPanel order={order} token={token} onChanged={onChanged} />
      <CodRefundPanel order={order} token={token} onChanged={onChanged} />
      {underReview && <PaymentReviewPanel order={order} token={token} onChanged={onChanged} />}
      <OrderActivity order={order} token={token} onChanged={onChanged} />
      {order.reconciliation?.lastAttemptAt && (
        <p className='order-panel__hint'>Last checked with Razorpay {when(order.reconciliation.lastAttemptAt)}: {String(order.reconciliation.lastOutcome).replace(/_/g, ' ')}</p>
      )}
    </article>
  )
}

OrderCard.propTypes = {
  order: PropTypes.object.isRequired,
  token: PropTypes.string.isRequired,
  onChanged: PropTypes.func.isRequired
}

export default OrderCard
