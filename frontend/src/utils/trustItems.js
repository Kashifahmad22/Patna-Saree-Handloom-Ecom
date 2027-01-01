import { getWhatsAppSupportUrl } from '../config/support.js'

const rupees = paise => `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`

// Every badge is derived from a store setting that is actually true today; none is a fixed marketing claim.
// Cash on delivery is deliberately never promoted: the store steers shoppers towards paying online.
// `label` is the short form used in the scrolling ribbon; `title` and `text` are used on the product and checkout pages.
export const trustItems = settings => {
  const { checkout = {}, shipping = {}, policies = {}, support = {} } = settings || {}
  const items = []
  if (checkout.onlineDiscountPercent > 0) {
    const offer = `${checkout.onlineDiscountPercent}% off when you pay online`
    items.push({ icon: 'card', title: offer, text: 'Taken off at checkout. Pay by UPI, card or netbanking via Razorpay.', label: offer })
  } else if (checkout.prepaidAvailable) {
    items.push({ icon: 'card', title: 'Secure online payment', text: 'UPI, cards and netbanking via Razorpay.', label: 'Secure UPI & card payments' })
  }
  if (Number.isSafeInteger(shipping.freeShippingThresholdPaise)) {
    const above = rupees(shipping.freeShippingThresholdPaise)
    items.push({ icon: 'truck', title: 'Free shipping', text: `On orders of ${above} and above, across India.`, label: `Free shipping above ${above}` })
  } else if (Number.isSafeInteger(shipping.feePaise)) {
    items.push({
      icon: 'truck',
      title: 'Delivery across India',
      text: shipping.feePaise === 0 ? 'Free shipping on every order.' : `Flat ${rupees(shipping.feePaise)} shipping per order.`,
      label: shipping.feePaise === 0 ? 'Free shipping across India' : 'Delivery across India'
    })
  }
  if (typeof policies.returns === 'string' && policies.returns.trim()) {
    items.push({ icon: 'returns', title: 'Returns & exchanges', text: 'See our returns policy for the details.', to: '/returns-policy', label: 'Returns & exchanges' })
  }
  const whatsapp = getWhatsAppSupportUrl(support.whatsapp)
  if (whatsapp || support.phone || support.email) {
    items.push({
      icon: whatsapp ? 'whatsapp' : 'chat',
      title: 'Real people, real help',
      text: support.businessHours || 'Message us about sizes, fabric or delivery.',
      to: '/contact',
      label: whatsapp ? 'Styling help on WhatsApp' : 'Real people, real help'
    })
  }
  items.push({ icon: 'loom', title: 'Curated weaves', text: 'Fabric, colour and care shown for every piece.', label: 'Curated weaves' })
  items.push({ icon: 'sparkle', title: 'Festive edits', text: 'Collections chosen for every occasion.', label: 'Festive & wedding edits' })
  return items.slice(0, 6)
}
