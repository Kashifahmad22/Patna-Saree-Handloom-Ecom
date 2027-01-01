import { useState } from 'react'
import PropTypes from 'prop-types'
import axios from 'axios'
import { toast } from 'react-toastify'

const RETURN_REASONS = [
  ['damaged', 'Arrived damaged'],
  ['defective', 'Defective'],
  ['wrong_item', 'Wrong item delivered'],
  ['not_as_described', 'Not as described'],
  ['late_delivery', 'Delivered later than promised']
]

const COPY = {
  cancel: {
    open: 'Cancel order',
    intro: 'This cancels the whole order straight away and cannot be undone.',
    submit: 'Yes, cancel this order'
  },
  request: {
    open: 'Request cancellation',
    intro: 'You have already paid, so our team will refund your payment first and then cancel the order.',
    submit: 'Send cancellation request'
  },
  return: {
    open: 'Request a return',
    intro: 'Tell us what went wrong. Keep the item unused, with its tags and packaging. If it is damaged or wrong, take photos or a video: our team will ask for them. If we accept the return, we pay the return courier.',
    submit: 'Send return request'
  }
}

// The server decides what is possible for each order (cancelMode, returnUntil); this only offers it.
const OrderRequests = ({ order, backendUrl, token, onChanged }) => {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [details, setDetails] = useState('')
  const [busy, setBusy] = useState(false)

  if (order.cancellationRequest === 'open') {
    return <p className='order-note'>We have your cancellation request. Our team will refund your payment and then cancel this order.</p>
  }
  const kind = order.cancelMode || (order.returnUntil ? 'return' : '')
  const declined = order.cancellationRequest === 'declined' &&
    <p className='order-note'>Your cancellation request could not be accepted. Please contact us if you need help.</p>
  if (!kind) return declined || null

  const copy = COPY[kind]
  const fieldId = `${kind}-${order._id}`
  const submit = async event => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    try {
      const response = await axios.post(`${backendUrl}/api/order/${kind === 'return' ? 'return' : 'cancel'}`, {
        orderId: order._id, reason: reason.trim(), ...(kind === 'return' ? { details: details.trim() } : {})
      }, { headers: { token } })
      if (!response.data.success) throw new Error(response.data.message)
      toast.success(response.data.message)
      setOpen(false)
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Unable to send your request. Please try again.')
    } finally {
      setBusy(false)
      await onChanged()
    }
  }

  if (!open) {
    return (
      <div className='order-request'>
        <button type='button' className='button button--outline' onClick={() => setOpen(true)}>{copy.open}</button>
        {kind === 'return' && (
          <p>Available until {new Date(order.returnUntil).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}.</p>
        )}
      </div>
    )
  }

  return (
    <form className='order-request order-request--open' onSubmit={submit}>
      <p>{copy.intro}</p>
      {kind === 'return' ? (
        <>
          <label htmlFor={`${fieldId}-reason`}>What is the problem?</label>
          <select id={`${fieldId}-reason`} required value={reason} onChange={event => setReason(event.target.value)}>
            <option value=''>Choose a reason</option>
            {RETURN_REASONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <label htmlFor={`${fieldId}-details`}>Describe the problem</label>
          <textarea id={`${fieldId}-details`} required minLength={5} maxLength={500} rows={3}
            value={details} onChange={event => setDetails(event.target.value)} />
        </>
      ) : (
        <>
          <label htmlFor={`${fieldId}-reason`}>Reason (optional)</label>
          <input id={`${fieldId}-reason`} maxLength={120} value={reason} onChange={event => setReason(event.target.value)} />
        </>
      )}
      <div className='order-request__actions'>
        <button type='submit' className='button button--wine' disabled={busy}>{busy ? 'Please wait…' : copy.submit}</button>
        <button type='button' className='button button--outline' disabled={busy} onClick={() => setOpen(false)}>Not now</button>
      </div>
    </form>
  )
}

OrderRequests.propTypes = {
  order: PropTypes.object.isRequired,
  backendUrl: PropTypes.string,
  token: PropTypes.string.isRequired,
  onChanged: PropTypes.func.isRequired
}

export default OrderRequests
