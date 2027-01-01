import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import { policyPages } from '../config/policies'
import { formatRupees } from '../utils/currency'

const hasText = value => typeof value === 'string' && value.trim().length > 0
const rupees = paise => formatRupees(paise / 100)
const policyPage = key => policyPages.find(page => page.key === key)

// Every statement here comes from public store settings or from checkout behaviour that already exists.
// A row only says something useful: no filler for a blank setting, and no delivery time, return window or
// serviceability is ever implied. Paying online comes first; cash on delivery is stated with its advance.
const ProductTrustInfo = ({ settings, loaded, error }) => {
  if (!loaded && !error) return null

  if (error) {
    return (
      <section className='product-trust' aria-labelledby='product-trust-heading'>
        <h2 id='product-trust-heading' className='product-trust__heading'>Shipping, returns &amp; payment</h2>
        <p role='status' className='product-trust__note'>
          Store details could not be loaded right now. Shipping and payment details are confirmed at checkout.
        </p>
        <ul className='product-trust__links'>
          {['shipping', 'returns'].map(key => (
            <li key={key}><Link to={policyPage(key).path}>{policyPage(key).label}</Link></li>
          ))}
        </ul>
      </section>
    )
  }

  const policies = settings.policies || {}
  const shipping = settings.shipping || {}
  const checkout = settings.checkout || {}
  const support = settings.support || {}
  const fee = shipping.feePaise
  const threshold = shipping.freeShippingThresholdPaise
  const validFee = Number.isSafeInteger(fee) && fee >= 0
  const validThreshold = Number.isSafeInteger(threshold) && threshold > 0
  const hasShippingPolicy = hasText(policies.shipping)
  const hasReturnsPolicy = hasText(policies.returns)
  const hasSupport = hasText(support.phone) || hasText(support.email) || hasText(support.businessHours)

  return (
    <section className='product-trust' aria-labelledby='product-trust-heading'>
      <h2 id='product-trust-heading' className='product-trust__heading'>Shipping, returns &amp; payment</h2>
      <dl>
        {(validFee || hasText(shipping.message) || hasShippingPolicy) && (
          <div>
            <dt>Shipping</dt>
            <dd>
              {validFee && (
                <p>{fee === 0 ? 'No shipping charge.' : `${rupees(fee)} flat shipping per order.`}</p>
              )}
              {validFee && fee > 0 && validThreshold && <p>Free shipping on orders of {rupees(threshold)} or more.</p>}
              {hasText(shipping.message) && <p>{shipping.message.trim()}</p>}
              {hasShippingPolicy && <p><Link to={policyPage('shipping').path}>Shipping &amp; delivery policy</Link></p>}
            </dd>
          </div>
        )}
        <div>
          <dt>Returns</dt>
          <dd>
            {hasReturnsPolicy
              ? <p><Link to={policyPage('returns').path}>Returns, exchanges &amp; refund policy</Link></p>
              : <p>Questions about returns or exchanges? <Link to='/contact'>Ask us</Link></p>}
          </dd>
        </div>
        <div>
          <dt>Payment</dt>
          <dd>
            {checkout.prepaidAvailable && <p>Pay online with UPI, cards or netbanking at checkout.</p>}
            {checkout.codAvailable && (
              <p>{checkout.codAdvancePercent > 0
                ? `Cash on delivery: pay ${checkout.codAdvancePercent}% online to confirm the order and the rest in cash.`
                : 'Cash on delivery is available.'}</p>
            )}
            {!checkout.prepaidAvailable && !checkout.codAvailable && <p>Payment options are shown at checkout.</p>}
          </dd>
        </div>
        <div>
          <dt>Support</dt>
          <dd>
            {hasText(support.phone) && <p>Phone: {support.phone.trim()}</p>}
            {hasText(support.email) && <p>Email: <a href={`mailto:${support.email.trim()}`}>{support.email.trim()}</a></p>}
            {hasText(support.businessHours) && <p>Hours: {support.businessHours.trim()}</p>}
            <p>{hasSupport ? <Link to='/contact'>Contact us</Link> : <>Need help choosing? <Link to='/contact'>Contact us</Link></>}</p>
          </dd>
        </div>
      </dl>
    </section>
  )
}

ProductTrustInfo.propTypes = {
  settings: PropTypes.shape({
    policies: PropTypes.object,
    shipping: PropTypes.object,
    checkout: PropTypes.object,
    support: PropTypes.object
  }).isRequired,
  loaded: PropTypes.bool,
  error: PropTypes.string
}

export default ProductTrustInfo
