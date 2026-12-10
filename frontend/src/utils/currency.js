// One rupee format for the bag and checkout totals: ₹2,890 for whole amounts, ₹2,890.50 when there are paise.
const wholeRupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 0 })
const withPaise = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const formatRupees = amount => {
  const value = Number(amount)
  if (!Number.isFinite(value)) return ''
  return Number.isInteger(Math.round(value * 100) / 100) ? wholeRupees.format(value) : withPaise.format(value)
}
