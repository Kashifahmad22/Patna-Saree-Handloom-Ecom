import { hasAdvance, isAdvancePaid } from './orderStatus.js'
import { formatPaise } from './refunds.js'

// Same reference the customer sees (backend/utils/orderSerializers.js); a test keeps the two in step.
export const orderReference = id => {
  const value = String(id ?? '')
  return /^[0-9a-f]{12,}$/i.test(value) ? `PSH-${value.slice(-12).toUpperCase()}` : value
}

const PAYMENT_TEXT = {
  cod_pending: 'Cash on delivery', pending: 'Awaiting online payment', authorized: 'Online payment authorised',
  paid: 'Paid', failed: 'Payment failed', expired: 'Payment expired', refunded: 'Refunded'
}

const ADVANCE_TEXT = { pending: 'Awaiting advance', cod_pending: 'Cash on delivery, advance paid' }
const paymentText = order => {
  if (order.paymentMethod === 'COD' && order.paymentStatus === 'paid') return 'Cash on delivery, collected'
  return (hasAdvance(order) && ADVANCE_TEXT[order.paymentStatus]) || PAYMENT_TEXT[order.paymentStatus] || ''
}

const toPaise = rupees => Math.round(Number(rupees || 0) * 100)

// GST inside the total, one row per HSN code and rate. CGST and SGST apply when the shop and the customer are in the
// same state, IGST otherwise; without a GSTIN no such split is claimed.
const buildTax = (tax, gstin, state) => {
  if (!tax?.lines?.length) return null
  const groups = new Map()
  for (const line of tax.lines) {
    const key = `${line.hsnCode}|${line.ratePercent}`
    const group = groups.get(key) || { ...line, taxablePaise: 0, taxPaise: 0 }
    group.taxablePaise += line.taxablePaise
    group.taxPaise += line.taxPaise
    groups.set(key, group)
  }
  const sameState = gstin?.startsWith('10') && (state || '').trim().toLowerCase() === 'bihar'
  const names = !gstin ? ['GST included'] : sameState ? ['CGST', 'SGST'] : ['IGST']
  return {
    columns: ['HSN', 'GST rate', 'Taxable value', ...names],
    rows: [...groups.values()].map(group => {
      const half = Math.floor(group.taxPaise / 2)
      const amounts = sameState ? [half, group.taxPaise - half] : [group.taxPaise]
      return [group.hsnCode, `${group.ratePercent}%`, formatPaise(group.taxablePaise), ...amounts.map(formatPaise)]
    })
  }
}

// Everything the printed invoice and packing slip show. Details the store has not filled in are left out, never guessed.
export const buildOrderDocument = (order, settings) => {
  const { brand = {}, legal = {}, support = {} } = settings || {}
  const address = order.address || {}
  const totalPaise = Number.isSafeInteger(order.totalPaise) ? order.totalPaise : toPaise(order.amount)
  const totals = []
  if (Number.isSafeInteger(order.subtotalPaise)) totals.push(['Subtotal', formatPaise(order.subtotalPaise)])
  if (Number.isSafeInteger(order.shippingPaise)) totals.push(['Shipping', order.shippingPaise ? formatPaise(order.shippingPaise) : 'Free'])
  if (order.couponDiscountPaise > 0) totals.push([`Coupon ${order.couponCode}`, `-${formatPaise(order.couponDiscountPaise)}`])
  if (order.onlineDiscountPaise > 0) totals.push(['Online payment discount', `-${formatPaise(order.onlineDiscountPaise)}`])
  totals.push(['Total', formatPaise(totalPaise)])
  if (isAdvancePaid(order)) totals.push(['Advance paid online', formatPaise(order.codAdvancePaise)])
  if (order.refundedPaise > 0) totals.push(['Refunded', formatPaise(order.refundedPaise)])

  const awaitingCash = order.paymentMethod === 'COD' && order.paymentStatus === 'cod_pending' &&
    !['Cancelled', 'Returned'].includes(order.status)
  return {
    reference: orderReference(order._id),
    date: new Date(order.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }),
    payment: paymentText(order),
    seller: [
      legal.businessName || brand.publicName || 'PSH Sarees & Ethnic Wear',
      legal.registeredAddress,
      legal.gstin && `GSTIN: ${legal.gstin}`,
      support.phone && `Phone: ${support.phone}`,
      support.email && `Email: ${support.email}`
    ].filter(Boolean),
    shipTo: [
      [address.firstName, address.lastName].filter(Boolean).join(' '),
      address.street,
      [[address.city, address.state].filter(Boolean).join(', '), address.zipcode].filter(Boolean).join(' '),
      address.country,
      address.phone && `Phone: ${address.phone}`
    ].filter(Boolean),
    lines: (order.items || []).map(item => {
      const unit = Number.isSafeInteger(item.unitPricePaise) ? item.unitPricePaise : toPaise(item.price)
      return {
        name: item.name || 'Item', sku: item.sku || item.size || '', quantity: item.quantity || 1,
        unit: formatPaise(unit), total: formatPaise(unit * (item.quantity || 1))
      }
    }),
    totals,
    tax: buildTax(order.tax, legal.gstin, address.state),
    collect: awaitingCash ? formatPaise(totalPaise - (order.codAdvancePaise || 0)) : '',
    courier: [order.shipping?.courierName, order.shipping?.trackingNumber].filter(Boolean).join(' · ')
  }
}
