import { useState } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'
import { backendUrl } from '../config'
import { refundIdempotencyKey } from './refunds'

// Sends one online refund. The request key makes a double click or a retry safe; the last error stays on screen.
export const useRefund = ({ order, token, onChanged }) => {
  const [key, setKey] = useState(refundIdempotencyKey)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [canCloseTest, setCanCloseTest] = useState(false)

  const send = async (amountPaise, reason) => {
    if (sending) return false
    setSending(true)
    setError('')
    setCanCloseTest(false)
    try {
      const { data } = await axios.post(`${backendUrl}/api/order/refund`,
        { orderId: order._id, amountPaise, reason, idempotencyKey: key }, { headers: { token } })
      toast.info(data.message || 'Refund submitted.')
      setKey(refundIdempotencyKey())
      return true
    } catch (failure) {
      // Keep the key only when the outcome is unknown (no response / 5xx); a definitive answer needs a fresh key.
      const status = failure.response?.status
      if (status && status < 500) setKey(refundIdempotencyKey())
      setCanCloseTest(Boolean(failure.response?.data?.canCloseTest))
      setError(failure.response?.data?.message || 'The refund could not be sent. Check your connection and try again.')
      return false
    } finally {
      setSending(false)
      await onChanged()
    }
  }

  // For an order paid with Razorpay's test keys: the server checks again that no real payment exists.
  const closeTest = async () => {
    if (sending || !window.confirm('Close this as a test order? Do this only if you paid in Razorpay test mode. No money is sent to anyone.')) return
    setSending(true)
    try {
      const { data } = await axios.post(`${backendUrl}/api/order/refund/close-test`, { orderId: order._id }, { headers: { token } })
      toast.success(data.message)
      setError('')
      setCanCloseTest(false)
    } catch (failure) {
      setError(failure.response?.data?.message || 'The order could not be closed. Try again.')
    } finally {
      setSending(false)
      await onChanged()
    }
  }

  return { send, sending, error, canCloseTest, closeTest }
}
