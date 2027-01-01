import PropTypes from 'prop-types'
import { formatPaise, refundToSend } from '../utils/refunds'
import { useRefund } from '../utils/useRefund'

// The whole refund for a cancelled order in one click, at the top of the order where it cannot be missed.
const RefundDue = ({ order, token, onChanged }) => {
  const { send, sending, error } = useRefund({ order, token, onChanged })
  const amount = refundToSend(order)
  if (!amount) return null
  const cancelled = order.status === 'Cancelled'
  return (
    <div role='note' className='order-alert'>
      <p><strong>Refund due: {formatPaise(amount)}.</strong> {cancelled
        ? 'This order is cancelled, but the customer has not been sent their money yet.'
        : 'Send this if you accept the cancellation.'}</p>
      <p>It goes back through Razorpay to the payment method the customer used.</p>
      <button type='button' className='admin-button admin-button--primary' disabled={sending}
        onClick={() => send(amount, cancelled ? 'Order cancelled' : 'Cancellation requested by the customer')}>
        {sending ? 'Sending…' : `Refund ${formatPaise(amount)}`}
      </button>
      {error && <p role='alert' className='text-red-700'>{error}</p>}
    </div>
  )
}

RefundDue.propTypes = {
  order: PropTypes.object.isRequired,
  token: PropTypes.string.isRequired,
  onChanged: PropTypes.func.isRequired
}

export default RefundDue
