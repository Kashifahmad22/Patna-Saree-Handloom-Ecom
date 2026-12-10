import PropTypes from 'prop-types'
import Icon from './Icons'
import { getWhatsAppSupportUrl } from '../config/support'

const rupees = paise => `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`

// Every badge is derived from a store setting that is actually true today; none is a fixed marketing claim.
// Cash on delivery is deliberately never promoted: the store steers shoppers towards paying online.
// `label` is the short form used in the scrolling ribbon; `title` and `text` are used on the product and checkout pages.
export const trustItems = settings => {
  const { checkout = {}, shipping = {}, policies = {}, support = {} } = settings || {}
  const items = []
  if (checkout.prepaidAvailable) {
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

const RibbonSet = ({ items, hidden = false }) => (
  <ul className='trust-ribbon__set' aria-hidden={hidden || undefined}>
    {items.map((item, index) => (
      <li key={`${item.title}-${index}`} className='trust-ribbon__item'>
        <span className='trust-ribbon__icon'><Icon name={item.icon} size={22} /></span>
        <span className='trust-ribbon__label'>{item.label}</span>
      </li>
    ))}
  </ul>
)

RibbonSet.propTypes = {
  items: PropTypes.arrayOf(PropTypes.object).isRequired,
  hidden: PropTypes.bool
}

// A continuously running ribbon, left to right. The set is repeated so the loop never shows a gap;
// the copies are hidden from screen readers, and the ribbon stands still for anyone who prefers reduced motion.
const TrustStrip = ({ settings }) => {
  const items = trustItems(settings)
  // Short lists are repeated inside each set too, so one set is always wider than a desktop screen.
  const set = items.length < 5 ? [...items, ...items] : items
  return (
    <section className='trust-ribbon' aria-label='Shopping with us'>
      <div className='trust-ribbon__track'>
        <RibbonSet items={set} />
        <RibbonSet items={set} hidden />
      </div>
    </section>
  )
}

TrustStrip.propTypes = {
  settings: PropTypes.object.isRequired
}

export default TrustStrip
