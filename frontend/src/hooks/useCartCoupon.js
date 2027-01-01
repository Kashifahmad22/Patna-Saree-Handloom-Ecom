import { useContext, useEffect, useState } from 'react'
import axios from 'axios'
import { ShopContext } from '../context/ShopContext'

const NONE = { applied: null, message: '', loading: false }

// Asks the server what the chosen coupon is worth for the cart. It is checked again when the order is placed.
export const useCartCoupon = ready => {
  const { backendUrl, token, cartItems, couponCode = '', pricesVersion } = useContext(ShopContext)
  const [state, setState] = useState(NONE)

  useEffect(() => {
    const items = Object.entries(cartItems).flatMap(([productId, variants]) =>
      Object.entries(variants).filter(([, quantity]) => quantity > 0).map(([variantId, quantity]) => ({ productId, variantId, quantity })))
    if (!couponCode || !ready || items.length === 0) { setState(NONE); return undefined }
    let cancelled = false
    setState(current => ({ ...current, loading: true }))
    axios.post(`${backendUrl}/api/coupon/check`, { couponCode, items }, token ? { headers: { token } } : undefined)
      .then(response => { if (!cancelled) setState({ applied: response.data.coupon, message: '', loading: false }) })
      .catch(error => {
        if (!cancelled) setState({ applied: null, message: error.response?.data?.message || 'The coupon could not be checked just now. Please try again.', loading: false })
      })
    return () => { cancelled = true }
  }, [backendUrl, token, cartItems, couponCode, pricesVersion, ready])

  return state
}
