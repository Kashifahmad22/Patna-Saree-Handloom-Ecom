const IST = '+05:30'
const IST_MS = 5.5 * 60 * 60 * 1000
const rupees = paise => `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

export const SALE_NAMES = ['Pre-Wedding Sale', 'Christmas Sale', 'End of Season Sale', 'Clearance Sale', 'Diwali Sale', 'New Year Sale']

export const blankSale = () => ({ name: '', discountType: 'percent', discountValue: '', startsNow: true, startsAt: '', endsAt: '' })

// Date boxes hold Indian time without a zone.
export const fromIst = value => new Date(`${value}:00${IST}`).toISOString()
export const toIst = value => new Date(new Date(value).getTime() + IST_MS).toISOString().slice(0, 16)

export const formFromSale = sale => ({
  name: sale.name, discountType: sale.discountType, discountValue: String(sale.discountValue),
  startsNow: false, startsAt: toIst(sale.startsAt), endsAt: toIst(sale.endsAt)
})

export const reusedSale = sale => ({ ...blankSale(), name: sale.name, discountType: sale.discountType, discountValue: String(sale.discountValue) })

const amount = form => /^\d+$/.test(form.discountValue) ? Number(form.discountValue) : 0
const MAX = { percent: 90, flat: 100000 }

export const saleRequest = form => {
  const name = form.name.trim()
  const discountValue = amount(form)
  if (name.length < 3) return { error: 'Give the sale a name.' }
  if (discountValue < 1 || discountValue > MAX[form.discountType]) {
    return { error: form.discountType === 'percent' ? 'Enter a whole percentage from 1 to 90.' : 'Enter a whole rupee amount.' }
  }
  if (!form.startsNow && !form.startsAt) return { error: 'Choose when the sale starts.' }
  if (!form.endsAt) return { error: 'Choose when the sale ends.' }
  return { body: { name, discountType: form.discountType, discountValue, startsAt: form.startsNow ? null : fromIst(form.startsAt), endsAt: fromIst(form.endsAt) } }
}

// Same calculation as the server (backend/utils/sales.js); a test keeps the two equal.
export const salePricePaise = (pricePaise, { discountType, discountValue }) => {
  const reduced = discountType === 'percent'
    ? Math.floor(pricePaise * (100 - discountValue) / 10000) * 100
    : Math.floor((pricePaise - discountValue * 100) / 100) * 100
  return reduced >= 100 && reduced < pricePaise ? reduced : pricePaise
}

// What the sale does to the lowest-priced product, where a flat amount matters most.
export const saleEffect = (form, cheapest) => {
  const discountValue = amount(form)
  if (!cheapest || discountValue < 1 || discountValue > MAX[form.discountType]) return null
  const price = salePricePaise(cheapest.pricePaise, { ...form, discountValue })
  const percent = Math.round((cheapest.pricePaise - price) / cheapest.pricePaise * 100)
  let warning = ''
  if (price === cheapest.pricePaise) warning = `Products that cost ${rupees(discountValue * 100)} or less keep their normal price.`
  else if (percent > 50) warning = `That is ${percent}% off this product. Check that you still want to sell it at this price.`
  return { text: `Your lowest-priced product, ${cheapest.name}: ${rupees(cheapest.pricePaise)} becomes ${rupees(price)}.`, warning }
}

export const discountText = sale => sale.discountType === 'percent' ? `${sale.discountValue}% off` : `₹${sale.discountValue.toLocaleString('en-IN')} off each item`
