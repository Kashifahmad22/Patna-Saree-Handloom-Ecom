import { fromIst, toIst } from './sales.js'

const rupees = paise => `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
const text = value => value == null ? '' : String(value)

export const blankCoupon = () => ({
  code: '', note: '', discountType: 'percent', discountValue: '', maxDiscount: '', minOrder: '', startsNow: true, startsAt: '', endsAt: '',
  usageLimit: '', perCustomerLimit: '1', firstOrderOnly: false, allowWithSale: true, listed: false
})

// Letters and numbers that are not mistaken for each other when read aloud or copied by hand.
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const randomCode = (random = size => crypto.getRandomValues(new Uint32Array(size))) =>
  `PSH${[...random(6)].map(value => LETTERS[value % LETTERS.length]).join('')}`

export const formFromCoupon = coupon => ({
  ...blankCoupon(), code: coupon.code, note: coupon.note || '', discountType: coupon.discountType, discountValue: text(coupon.discountValue),
  maxDiscount: coupon.maxDiscountPaise ? text(coupon.maxDiscountPaise / 100) : '', minOrder: coupon.minOrderPaise ? text(coupon.minOrderPaise / 100) : '',
  startsNow: false, startsAt: toIst(coupon.startsAt), endsAt: coupon.endsAt ? toIst(coupon.endsAt) : '',
  usageLimit: text(coupon.usageLimit), perCustomerLimit: text(coupon.perCustomerLimit),
  firstOrderOnly: coupon.firstOrderOnly, allowWithSale: coupon.allowWithSale, listed: coupon.listed
})

const MAX = { percent: 90, flat: 100000 }

export const couponRequest = form => {
  const code = form.code.trim().toUpperCase()
  if (!/^[A-Z0-9]{3,20}$/.test(code)) return { error: 'The code must be 3 to 20 letters and numbers, without spaces.' }
  const numbers = {}
  for (const [field, label] of [['discountValue', 'The discount'], ['maxDiscount', 'The maximum discount'], ['minOrder', 'The minimum order'], ['usageLimit', 'The number of uses'], ['perCustomerLimit', 'Uses for each customer']]) {
    const value = form[field].trim()
    if (value && !/^\d{1,7}$/.test(value)) return { error: `${label} must be a whole number.` }
    numbers[field] = value ? Number(value) : null
  }
  if (!numbers.discountValue || numbers.discountValue > MAX[form.discountType]) {
    return { error: form.discountType === 'percent' ? 'Enter a whole percentage from 1 to 90.' : 'Enter a whole rupee amount.' }
  }
  if (form.discountType === 'flat' && (numbers.minOrder || 0) <= numbers.discountValue) return { error: 'The minimum order must be more than the discount.' }
  if (!form.startsNow && !form.startsAt) return { error: 'Choose when the coupon starts.' }
  return { body: {
    code, note: form.note.trim(), discountType: form.discountType, discountValue: numbers.discountValue,
    maxDiscountRupees: form.discountType === 'percent' ? numbers.maxDiscount : null, minOrderRupees: numbers.minOrder || 0,
    startsAt: form.startsNow ? null : fromIst(form.startsAt), endsAt: form.endsAt ? fromIst(form.endsAt) : null,
    usageLimit: numbers.usageLimit, perCustomerLimit: numbers.perCustomerLimit,
    firstOrderOnly: form.firstOrderOnly, allowWithSale: form.allowWithSale, listed: form.listed
  } }
}

export const couponStatus = (coupon, now = Date.now()) => {
  if (!coupon.active) return 'off'
  if (coupon.endsAt && new Date(coupon.endsAt).getTime() <= now) return 'expired'
  if (new Date(coupon.startsAt).getTime() > now) return 'scheduled'
  return coupon.usageLimit && coupon.uses >= coupon.usageLimit ? 'used' : 'on'
}

export const couponRules = coupon => [
  coupon.discountType === 'percent' ? `${coupon.discountValue}% off${coupon.maxDiscountPaise ? ` up to ${rupees(coupon.maxDiscountPaise)}` : ''}` : `${rupees(coupon.discountValue * 100)} off`,
  coupon.minOrderPaise > 0 && `orders from ${rupees(coupon.minOrderPaise)}`,
  coupon.perCustomerLimit ? `${coupon.perCustomerLimit} per customer` : 'any number per customer',
  coupon.firstOrderOnly && 'first order only',
  !coupon.allowWithSale && 'not during a sale',
  coupon.listed ? 'shown to everyone' : 'private code'
].filter(Boolean).join(' · ')

export const couponResult = coupon => {
  const limit = coupon.usageLimit ? ` of ${coupon.usageLimit.toLocaleString('en-IN')}` : ''
  const uses = `Used ${coupon.uses.toLocaleString('en-IN')}${limit} ${coupon.uses === 1 && !limit ? 'time' : 'times'}`
  return coupon.uses ? `${uses} · ${rupees(coupon.discountPaise)} given · ${rupees(coupon.salesPaise)} in orders` : uses
}
