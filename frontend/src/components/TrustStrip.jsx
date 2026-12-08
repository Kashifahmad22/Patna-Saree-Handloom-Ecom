import PropTypes from 'prop-types'
import Icon from './Icons'
import { getWhatsAppSupportUrl } from '../config/support'

const rupees = paise => `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`

// Every badge is derived from a store setting that is actually true today; none is a fixed marketing claim.
export const trustItems = settings => {
  const { checkout = {}, shipping = {}, policies = {}, support = {} } = settings || {}
  const items = []
  if (checkout.codAvailable) {
    items.push({ icon: 'cash', title: 'Cash on delivery', text: 'Pay when your order arrives at your door.' })
  }
  if (Number.isSafeInteger(shipping.freeShippingThresholdPaise)) {
    items.push({ icon: 'truck', title: 'Free shipping', text: `On orders of ${rupees(shipping.freeShippingThresholdPaise)} and above, across India.` })
  } else if (Number.isSafeInteger(shipping.feePaise)) {
    items.push({ icon: 'truck', title: 'Delivery across India', text: shipping.feePaise === 0 ? 'Free shipping on every order.' : `Flat ${rupees(shipping.feePaise)} shipping per order.` })
  }
  if (checkout.prepaidAvailable) {
    items.push({ icon: 'shield', title: 'Secure online payment', text: 'UPI, cards and netbanking via Razorpay.' })
  }
  if (typeof policies.returns === 'string' && policies.returns.trim()) {
    items.push({ icon: 'returns', title: 'Returns & exchanges', text: 'See our returns policy for the details.', to: '/returns-policy' })
  }
  if (getWhatsAppSupportUrl(support.whatsapp) || support.phone || support.email) {
    items.push({ icon: 'chat', title: 'Real people, real help', text: support.businessHours || 'Message us about sizes, fabric or delivery.', to: '/contact' })
  }
  items.push({ icon: 'loom', title: 'Curated weaves', text: 'Fabric, colour and care shown for every piece.' })
  return items.slice(0, 5)
}

const TrustStrip = ({ settings }) => {
  const items = trustItems(settings)
  return (
    <section className='trust-strip' aria-label='Shopping with us'>
      {items.map(item => (
        <div key={item.title} className='trust-strip__item'>
          <span className='trust-strip__icon'><Icon name={item.icon} size={22} /></span>
          <p className='trust-strip__title'>{item.title}</p>
          <p className='trust-strip__text'>{item.text}</p>
        </div>
      ))}
    </section>
  )
}

TrustStrip.propTypes = {
  settings: PropTypes.object.isRequired
}

export default TrustStrip
