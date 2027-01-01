import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import Icon from './Icons'
import InfoBox from './InfoBox'
import ProductDetailsBox from './ProductDetailsBox'
import { policyPages } from '../config/policies'
import { formatRupees } from '../utils/currency'
import { policyFacts } from '../utils/policyFacts'

const text = value => (typeof value === 'string' ? value.trim() : '')
const policyPage = key => policyPages.find(page => page.key === key)
const MoreLink = ({ to, children }) => <Link to={to} className='info-box__link'>{children}<Icon name='arrowRight' size={15} strokeWidth={2} /></Link>
MoreLink.propTypes = { to: PropTypes.string.isRequired, children: PropTypes.node }

const Steps = ({ items }) => (
  <ol className='info-steps'>
    {items.map(([icon, title, detail]) => (
      <li key={title}><span className='info-steps__icon'><Icon name={icon} size={18} /></span><strong>{title}</strong><span>{detail}</span></li>
    ))}
  </ol>
)
Steps.propTypes = { items: PropTypes.array.isRequired }

const ReturnsBox = ({ hasPolicy, facts }) => (
  <InfoBox icon='returns' title='Returns and exchanges'
    summary={!hasPolicy ? 'Ask us before you order' : facts.returnDays ? `Ask within ${facts.returnDays} days of delivery` : 'See our returns policy'}>
    {hasPolicy
      ? <>
          <Steps items={[
            ['calendar', 'Ask for a return', facts.returnDays ? `within ${facts.returnDays} days of delivery` : 'from My orders'],
            ['shield', 'We check it', 'photos help us decide'],
            ['cash', 'Refund or exchange', 'once it is approved']
          ]} />
          {facts.noChangeOfMind && (
            <p className='info-box__notice'>
              <Icon name='alert' size={18} />
              <span>Returns are for an item that is damaged, defective, wrong, late or not as described. We cannot take one back only because you changed your mind.</span>
            </p>
          )}
          <p className='info-box__links'><MoreLink to='/orders'>Start a return</MoreLink><MoreLink to={policyPage('returns').path}>Returns policy</MoreLink></p>
        </>
      : <p>Questions about returns or exchanges? <Link to='/contact'>Ask us</Link></p>}
  </InfoBox>
)
ReturnsBox.propTypes = { hasPolicy: PropTypes.bool, facts: PropTypes.object.isRequired }

const ShippingBox = ({ shipping, checkout, hasPolicy, facts }) => {
  const { feePaise, freeShippingThresholdPaise: threshold } = shipping
  const validFee = Number.isSafeInteger(feePaise) && feePaise >= 0
  const fee = !validFee ? '' : feePaise === 0 ? 'Free delivery' : `${formatRupees(feePaise / 100)} flat shipping`
  const dispatched = ['box', 'Dispatched', facts.dispatchTime ? `in ${facts.dispatchTime}` : 'with tracking, where available']
  const { codAdvancePercent: advance, onlineDiscountPercent: discount } = checkout
  return (
    <InfoBox icon='truck' title='Shipping' summary={[fee, facts.dispatchTime && `Dispatched in ${facts.dispatchTime}`].filter(Boolean).join(' · ')}>
      {checkout.prepaidAvailable && (
        <section className='pay-route pay-route--best'>
          <h3>Pay online{discount > 0 && <span className='pay-route__tag'>{discount}% off</span>}</h3>
          <Steps items={[['card', 'Pay now', 'UPI, card or netbanking'], dispatched, ['home', 'Delivered', facts.deliveryTime ? `${facts.deliveryTime} after dispatch` : 'to your door']]} />
        </section>
      )}
      {checkout.codAvailable && (
        <section className='pay-route'>
          <h3>Cash on delivery{advance > 0 && <span className='pay-route__tag'>{advance}% now</span>}</h3>
          <Steps items={[
            advance > 0 ? ['card', `Pay ${advance}% now`, 'to confirm the order'] : ['bag', 'Place your order', 'nothing to pay now'],
            dispatched,
            ['cash', advance > 0 ? 'Pay the rest' : 'Pay in cash', 'when it is delivered']
          ]} />
        </section>
      )}
      {validFee && <p>{feePaise === 0 ? 'No shipping charge.' : `${fee} per order.`}{feePaise > 0 && threshold > 0 && ` Free shipping on orders of ${formatRupees(threshold / 100)} or more.`}</p>}
      {text(shipping.message) && <p>{text(shipping.message)}</p>}
      {hasPolicy && <p className='info-box__links'><MoreLink to={policyPage('shipping').path}>Shipping policy</MoreLink></p>}
    </InfoBox>
  )
}
ShippingBox.propTypes = { shipping: PropTypes.object.isRequired, checkout: PropTypes.object.isRequired, hasPolicy: PropTypes.bool, facts: PropTypes.object.isRequired }

const HelpBox = ({ support, stylistUrl }) => {
  const phone = text(support.phone)
  const email = text(support.email)
  return (
    <InfoBox icon='headset' title='Need help?' summary={text(support.businessHours) || 'We are happy to help'}>
      {stylistUrl && (
        <a href={stylistUrl} target='_blank' rel='noopener noreferrer' className='product-whatsapp'>
          <span className='product-whatsapp__icon'><Icon name='whatsapp' size={20} /></span>
          <span className='product-whatsapp__text'><strong>Ask a stylist on WhatsApp</strong><span>Request more photos or a live video of this piece</span></span>
          <span className='sr-only'> (opens WhatsApp)</span>
        </a>
      )}
      {(phone || email) && (
        <ul className='info-list'>
          {phone && <li><Icon name='phone' size={18} /><a href={`tel:${phone.replace(/[^\d+]/g, '')}`}>{phone}</a></li>}
          {email && <li><Icon name='mail' size={18} /><a href={`mailto:${email}`}>{email}</a></li>}
        </ul>
      )}
      <p className='info-box__links'><MoreLink to='/contact'>Contact us</MoreLink></p>
    </InfoBox>
  )
}
HelpBox.propTypes = { support: PropTypes.object.isRequired, stylistUrl: PropTypes.string }

// The product page's drop-down boxes. Every statement comes from the product, the store settings or the published
// policies; whatever is blank there is left out here.
const ProductInfoBoxes = ({ product, sku, stylistUrl = '', settings, loaded, error = '' }) => {
  const { policies = {}, shipping = {}, support = {}, legal = {}, checkout } = settings
  const facts = policyFacts(policies)
  const origin = text(product.declarations?.countryOfOrigin)
  const seller = text(legal.businessName)
  const address = text(legal.registeredAddress)
  return (
    <div className='info-boxes'>
      <ProductDetailsBox product={product} sku={sku} support={loaded ? support : {}} />
      {loaded && !error && (
        <>
          <ReturnsBox hasPolicy={Boolean(text(policies.returns))} facts={facts} />
          <ShippingBox shipping={shipping} checkout={checkout || {}} hasPolicy={Boolean(text(policies.shipping))} facts={facts} />
          {seller && (
            <InfoBox icon='store' title='Seller information' summary={[seller, origin && `Made in ${origin}`].filter(Boolean).join(' · ')}>
              <ul className='info-list'>
                <li><Icon name='pin' size={18} /><span><strong>{seller}</strong>{address && <><br />{address}</>}</span></li>
                {origin && <li><Icon name='flag' size={18} /><span>Country of origin: {origin}</span></li>}
              </ul>
            </InfoBox>
          )}
          <HelpBox support={support} stylistUrl={stylistUrl} />
        </>
      )}
      {error && (
        <>
          <p role='status' className='info-box__note'>Store details could not be loaded right now. Shipping and payment details are confirmed at checkout.</p>
          <p className='info-box__links'>{['shipping', 'returns'].map(key => <MoreLink key={key} to={policyPage(key).path}>{policyPage(key).label}</MoreLink>)}</p>
        </>
      )}
    </div>
  )
}

ProductInfoBoxes.propTypes = {
  product: PropTypes.object.isRequired,
  sku: PropTypes.string,
  stylistUrl: PropTypes.string,
  settings: PropTypes.object.isRequired,
  loaded: PropTypes.bool,
  error: PropTypes.string
}

export default ProductInfoBoxes
