const rupees = paise => `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

export const tidyCode = value => (typeof value === 'string' ? value : '').replace(/\s+/g, '').toUpperCase().slice(0, 20)

const KEY = 'couponCode'
export const loadCouponCode = () => {
  try { return tidyCode(sessionStorage.getItem(KEY)) } catch { return '' }
}
export const saveCouponCode = code => {
  try {
    if (code) sessionStorage.setItem(KEY, code)
    else sessionStorage.removeItem(KEY)
  } catch { /* storage unavailable */ }
}

// Every condition of an offer, so nothing about it is a surprise at checkout.
export const offerText = offer => {
  const percent = offer.discountType === 'percent'
  const title = percent ? `${offer.discountValue}% off` : `${rupees(offer.discountValue * 100)} off`
  const terms = [
    percent && offer.maxDiscountPaise && `up to ${rupees(offer.maxDiscountPaise)}`,
    offer.minOrderPaise > 0 && `on orders from ${rupees(offer.minOrderPaise)}`,
    offer.firstOrderOnly && 'first order only',
    offer.allowWithSale === false && 'not during a sale',
    offer.endsAt && `until ${new Date(offer.endsAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })}`
  ].filter(Boolean)
  return { title, terms: terms.join(' · ') }
}
