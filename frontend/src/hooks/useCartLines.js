import { useContext, useMemo } from 'react'
import { ShopContext } from '../context/ShopContext'
import { availableQuantity, isVariantAvailable } from '../utils/productDisplay.js'

// Cart lines shared by the bag page and the slide-out drawer. cartItems is { productId: { variantId: quantity } }.
export const buildCartLines = (cartItems = {}, products = []) =>
  Object.entries(cartItems).flatMap(([productId, variants]) => {
    const product = products.find(item => item._id === productId)
    return Object.entries(variants || {}).filter(([, quantity]) => quantity > 0).map(([variantId, quantity]) => ({
      productId,
      variantId,
      quantity,
      product,
      variant: product?.variants?.find(item => item._id === variantId)
    }))
  })

export const canCheckoutLines = lines => lines.length > 0 && lines.every(item =>
  item.product && item.variant && isVariantAvailable(item.variant) && item.quantity <= availableQuantity(item.variant))

export const lineUnitPaise = line => (line.variant ? (line.variant.priceOverridePaise ?? line.product?.pricePaise) : null)

// Progress toward the free-shipping threshold configured in Storefront Settings (paise). Disabled when the
// store has no threshold, so no promise is shown that the server would not honour.
export const freeShippingProgress = (subtotalPaise, thresholdPaise) => {
  if (!Number.isSafeInteger(thresholdPaise) || thresholdPaise <= 0) return { enabled: false }
  const subtotal = Number.isSafeInteger(subtotalPaise) && subtotalPaise > 0 ? subtotalPaise : 0
  const unlocked = subtotal >= thresholdPaise
  return {
    enabled: true,
    unlocked,
    remainingPaise: unlocked ? 0 : thresholdPaise - subtotal,
    ratio: Math.min(subtotal / thresholdPaise, 1)
  }
}

const useCartLines = () => {
  const { cartItems, products } = useContext(ShopContext)
  const lines = useMemo(() => buildCartLines(cartItems, products), [cartItems, products])
  return { lines, canCheckout: canCheckoutLines(lines) }
}

export default useCartLines
