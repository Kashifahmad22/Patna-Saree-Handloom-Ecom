import { useState } from 'react'
import axios from 'axios'
import PropTypes from 'prop-types'
import { toast } from 'react-toastify'
import { backendUrl } from '../config'
import {
  COD_REFUND_METHODS, canRecordCodRefund, cashRefundable, codRefundError, formatPaise, refundIdempotencyKey, validateRefundForm
} from '../utils/refunds'
import { hasAdvance } from '../utils/orderStatus'

const EMPTY = { amountText: '', reason: '', method: 'upi', reference: '' }

const CodRefundPanel = ({ order, token, onChanged }) => {
  const [form, setForm] = useState(EMPTY)
  const [formKey, setFormKey] = useState(refundIdempotencyKey)
  const [busy, setBusy] = useState(false)
  const refunds = (order.refunds || []).filter(refund => refund.method)
  const allowed = canRecordCodRefund(order)
  if (order.paymentMethod !== 'COD' || (!allowed && refunds.length === 0)) return null

  const set = field => event => setForm(current => ({ ...current, [field]: event.target.value }))
  const submit = async event => {
    event.preventDefault()
    if (busy) return
    const checked = validateRefundForm(form, cashRefundable(order))
    const problem = checked.error || codRefundError(form)
    if (problem) { toast.error(problem); return }
    setBusy(true)
    try {
      const response = await axios.post(`${backendUrl}/api/order/refund/cod`, {
        orderId: order._id, amountPaise: checked.paise, reason: checked.reason,
        method: form.method, reference: form.reference.trim(), idempotencyKey: formKey
      }, { headers: { token } })
      toast.success(response.data.message || 'Refund recorded.')
      setForm(EMPTY)
      setFormKey(refundIdempotencyKey())
    } catch (error) {
      // The key is kept when the outcome is unknown, so trying again can never record the refund twice.
      if (error.response && error.response.status < 500) setFormKey(refundIdempotencyKey())
      toast.error(error.response?.data?.message || 'Unable to record this refund. Try again.')
    } finally {
      setBusy(false)
      await onChanged()
    }
  }

  return (
    <section className='order-panel' aria-label='Cash refund'>
      <h3>{hasAdvance(order) ? 'Refund of the cash collected' : 'Refund'}</h3>
      {refunds.map(refund => (
        <p key={refund.internalId}>
          <strong>{formatPaise(refund.amountPaise)}</strong> sent by {COD_REFUND_METHODS[refund.method] || 'the store'}
          {refund.reference && `, reference ${refund.reference}`} · {refund.reason}
        </p>
      ))}
      {allowed && (
        <form onSubmit={submit} className='order-form'>
          <p className='order-form__wide order-panel__hint'>
            Send the money to the customer first, then record it here. Up to {formatPaise(cashRefundable(order))} can be refunded. The customer is emailed.
          </p>
          <label className='admin-field'>Amount (₹)
            <input inputMode='decimal' required value={form.amountText} onChange={set('amountText')} />
          </label>
          <label className='admin-field'>Sent by
            <select value={form.method} onChange={set('method')}>
              {Object.entries(COD_REFUND_METHODS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className='admin-field'>UPI or bank reference
            <input maxLength={60} required={form.method !== 'cash'} value={form.reference} onChange={set('reference')} />
          </label>
          <label className='admin-field'>Reason
            <input minLength={5} maxLength={120} required value={form.reason} onChange={set('reason')} />
          </label>
          <button type='submit' disabled={busy} className='admin-button admin-button--primary'>{busy ? 'Saving…' : 'Record refund'}</button>
        </form>
      )}
    </section>
  )
}

CodRefundPanel.propTypes = {
  order: PropTypes.object.isRequired,
  token: PropTypes.string.isRequired,
  onChanged: PropTypes.func.isRequired
}

export default CodRefundPanel
