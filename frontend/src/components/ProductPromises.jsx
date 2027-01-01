import PropTypes from 'prop-types'
import Icon from './Icons'
import { formatRupees } from '../utils/currency'

// Four short facts in a row. Each one follows a store setting, so none can promise more than the shop does.
const ProductPromises = ({ settings }) => {
  const { shipping = {}, checkout, policies = {}, support = {} } = settings
  const threshold = shipping.freeShippingThresholdPaise
  const delivery = shipping.feePaise === 0 ? 'Free delivery' : threshold > 0 ? `Free delivery over ${formatRupees(threshold / 100)}` : 'Delivery across India'
  const items = [
    ['truck', delivery],
    checkout?.prepaidAvailable && ['card', 'Secure payment'],
    policies.returns?.trim() && ['returns', 'Returns & exchanges'],
    support.whatsapp?.trim() && ['whatsapp', 'Help on WhatsApp']
  ].filter(Boolean)
  return (
    <ul className='product-promises' aria-label='Shopping with us'>
      {items.map(([icon, label]) => <li key={icon}><Icon name={icon} size={22} /><span>{label}</span></li>)}
    </ul>
  )
}

ProductPromises.propTypes = {
  settings: PropTypes.shape({ shipping: PropTypes.object, checkout: PropTypes.object, policies: PropTypes.object, support: PropTypes.object }).isRequired
}

export default ProductPromises
