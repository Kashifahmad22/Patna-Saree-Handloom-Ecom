import { useState } from 'react'
import axios from 'axios'
import PropTypes from 'prop-types'
import { toast } from 'react-toastify'
import { backendUrl } from '../config'
import {
  REFUND_STATUS_LABELS,
  canShowRefundForm,
  formatPaise,
  validateRefundForm
} from '../utils/refunds'
import RefundError from './RefundError'
import { hasAdvance, isAdvancePaid } from '../utils/orderStatus'
import { useRefund } from '../utils/useRefund'

const formatDate = value => value ? new Date(value).toLocaleString('en-IN') : ''

// Refund records are shown exactly as the backend reports them: a pending refund is never styled as complete.
const RefundPanel = ({ order, token, onChanged }) => {
  const [amountText, setAmountText] = useState('')
  const [reason, setReason] = useState('')
  const [syncing, setSyncing] = useState(false)
  const { send, sending, error, canCloseTest, closeTest } = useRefund({ order, token, onChanged })
  const busy = sending || syncing
  const refunds = (order.refunds || []).filter(refund => !refund.method)
  const summary = order.refundSummary || {}
  const captured = isAdvancePaid(order) || (order.paymentMethod === 'Razorpay' && ['paid', 'refunded'].includes(order.paymentStatus))
  if (!captured && refunds.length === 0) return null

  const submit = async event => {
    event.preventDefault()
    const checked = validateRefundForm({ amountText, reason }, summary.remainingPaise || 0)
    if (checked.error) { toast.error(checked.error); return }
    if (await send(checked.paise, checked.reason)) { setAmountText(''); setReason('') }
  }

  const sync = async () => {
    setSyncing(true)
    try {
      await axios.post(`${backendUrl}/api/order/refund/sync`, { orderId: order._id }, { headers: { token } })
      toast.info('Refund status checked with Razorpay.')
    } catch (failure) {
      toast.error(failure.response?.data?.message || 'Could not check refund status.')
    } finally {
      setSyncing(false)
      await onChanged()
    }
  }

  return (
    <div className='order-panel' aria-label='Refunds'>
      <h3>{hasAdvance(order) ? 'Refund of the advance' : 'Refunds'}</h3>
      <p>Captured : {formatPaise(summary.capturedPaise || 0)} · Refunded : {formatPaise(summary.processedPaise || 0)} · In progress : {formatPaise(summary.inFlightPaise || 0)} · Refundable : {formatPaise(summary.remainingPaise || 0)}</p>
      {refunds.length === 0 && <p className='text-stone-500'>No refunds recorded.</p>}
      <ul className='mt-2 grid gap-2'>
        {refunds.map((refund, index) => (
          <li key={refund.internalId || refund.refundId || index} className='rounded-xl border p-3'>
            <p><span className='font-medium'>{formatPaise(refund.amountPaise)}</span> – {REFUND_STATUS_LABELS[refund.status] || refund.status}</p>
            {refund.reason && <p>Reason : {refund.reason}</p>}
            {refund.refundId && <p>Razorpay refund : {refund.refundId}</p>}
            <p>Initiated : {formatDate(refund.requestedAt) || 'earlier (before tracking)'}{refund.processedAt ? ` · Processed : ${formatDate(refund.processedAt)}` : ''}</p>
            {refund.status === 'failed' && refund.failureReason && <p className='text-red-700'>{refund.failureReason}</p>}
          </li>
        ))}
      </ul>
      {refunds.some(refund => ['requested', 'pending'].includes(refund.status)) && (
        <button type='button' onClick={sync} disabled={busy} className='admin-button admin-button--ghost mt-2'>
          {syncing ? 'Checking…' : 'Check refund status'}
        </button>
      )}
      {canShowRefundForm(order) && (
        <form onSubmit={submit} className='mt-3 grid gap-2 sm:grid-cols-2'>
          <label className='grid gap-1'>Refund amount (₹)
            <input inputMode='decimal' value={amountText} onChange={event => setAmountText(event.target.value)} className='border p-2' />
          </label>
          <label className='grid gap-1'>Reason (5–120 characters)
            <input value={reason} maxLength={120} onChange={event => setReason(event.target.value)} className='border p-2' />
          </label>
          <p className='sm:col-span-2 text-stone-600'>Refunding does not restock inventory or clear a review hold.</p>
          <button type='submit' disabled={busy} className='min-h-10 bg-rose-950 px-4 py-2 text-white disabled:opacity-50'>
            {sending ? 'Submitting…' : 'Request refund'}
          </button>
          <RefundError error={error} canCloseTest={canCloseTest} busy={busy} onCloseTest={closeTest} />
        </form>
      )}
    </div>
  )
}

RefundPanel.propTypes = {
  order: PropTypes.object.isRequired,
  token: PropTypes.string.isRequired,
  onChanged: PropTypes.func.isRequired
}

export default RefundPanel
