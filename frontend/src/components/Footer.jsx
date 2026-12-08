import { useContext, useState } from 'react'
import PropTypes from 'prop-types'
import axios from 'axios'
import { Link } from 'react-router-dom'
import { campaigns } from '../config/campaigns'
import { ShopContext } from '../context/ShopContext'
import { policyPages } from '../config/policies'
import { getWhatsAppSupportUrl } from '../config/support'
import { catalogueState, storefrontNavigation } from '../config/productCategories'
import Icon, { socialIconFor } from './Icons'
import MadhubaniArtwork from './MadhubaniArtwork'
import BrandMark from './BrandMark'

const FooterLink = ({ link }) => link.url.startsWith('/')
  ? <Link to={link.url}>{link.label}</Link>
  : <a href={link.url} target='_blank' rel='noreferrer'>{link.label}</a>

const Newsletter = ({ backendUrl }) => {
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [state, setState] = useState({ status: 'idle', message: '' })

  const submit = async event => {
    event.preventDefault()
    if (!consent) {
      setState({ status: 'error', message: 'Please tick the box to agree to receive emails.' })
      return
    }
    setState({ status: 'sending', message: '' })
    try {
      const response = await axios.post(`${backendUrl}/api/newsletter/subscribe`, { email, consent: true })
      setState({ status: 'done', message: response.data.message || 'Thank you for subscribing.' })
      setEmail('')
      setConsent(false)
    } catch (error) {
      setState({ status: 'error', message: error.response?.data?.message || 'Could not subscribe right now. Please try again.' })
    }
  }

  return (
    <form className='newsletter' onSubmit={submit} noValidate>
      <label htmlFor='newsletter-email' className='sr-only'>Email address</label>
      <div className='newsletter__row'>
        <input id='newsletter-email' type='email' required autoComplete='email' value={email}
          onChange={event => setEmail(event.target.value)} placeholder='Enter your email' maxLength={254} />
        <button type='submit' disabled={state.status === 'sending'}>{state.status === 'sending' ? 'Joining…' : 'Join'}</button>
      </div>
      <label className='newsletter__consent'>
        <input type='checkbox' checked={consent} onChange={event => setConsent(event.target.checked)} />
        <span>Email me new arrivals and offers. Unsubscribe any time.</span>
      </label>
      {state.message && (
        <p role='status' className={`newsletter__message newsletter__message--${state.status}`}>{state.message}</p>
      )}
    </form>
  )
}

Newsletter.propTypes = { backendUrl: PropTypes.string }

const Footer = () => {
  const { products, productsLoading, productsError, siteSettings, siteSettingsError, backendUrl } = useContext(ShopContext)
  const { brand, legal, support, shipping, checkout } = siteSettings
  const activeCampaigns = campaigns.filter(campaign =>
    products.some(product => (product.collections || []).includes(campaign.collectionTag))
  )
  const whatsappUrl = getWhatsAppSupportUrl(support.whatsapp)
  const shopLinks = siteSettings.footerLinks.filter(link => link.group === 'shop')
  const supportLinks = siteSettings.footerLinks.filter(link => link.group === 'support')
  const configuredPolicyLinks = siteSettings.footerLinks.filter(link => link.group === 'policies')
  const configuredPolicyUrls = new Set(configuredPolicyLinks.map(link => link.url))
  const policyLinks = [
    ...policyPages.filter(page => !configuredPolicyUrls.has(page.path))
      .map(page => ({ label: page.label, url: page.path })),
    ...configuredPolicyLinks
  ]
  const categories = storefrontNavigation(products, catalogueState({ productsLoading, productsError }))
  const listedShopUrls = new Set(shopLinks.map(link => link.url))
  const availableCategoryLinks = categories.filter(category =>
    category.status === 'upcoming' || !listedShopUrls.has(`/category/${category.slug}`))
  const hasLegalDetails = Boolean(legal.businessName || legal.gstin || legal.registeredAddress ||
    legal.sellerInformation || legal.grievanceContact)

  return (
    <footer className='site-footer'>
      {brand.footerArtwork === 'madhubani' && <MadhubaniArtwork variant='footer' />}
      <div className='footer-main'>
        <div className='footer-brand'>
          <Link to='/' className='footer-brand__lockup'>
            {brand.logoUrl ? <img src={brand.logoUrl} alt='' /> : <BrandMark className='brand-lockup__mark' size={48} />}
            <span>{brand.publicName}</span>
          </Link>
          {brand.tagline && <p className='footer-brand__tagline'>{brand.tagline}</p>}
          {brand.description && <p className='footer-brand__description'>{brand.description}</p>}
          {siteSettings.socialLinks.length > 0 && (
            <ul className='footer-social-links' aria-label='Follow us'>
              {siteSettings.socialLinks.map(link => (
                <li key={`${link.label}-${link.url}`}>
                  <a href={link.url} target='_blank' rel='noreferrer' aria-label={link.label}>
                    <Icon name={socialIconFor(link.label)} size={18} />
                  </a>
                </li>
              ))}
            </ul>
          )}
          <div className='footer-payments'>
            <p className='footer-heading footer-heading--small'>Ways to pay</p>
            <ul>
              {checkout.codAvailable && <li>Cash on delivery</li>}
              {checkout.prepaidAvailable ? <li>UPI · Cards · Netbanking</li> : <li className='footer-payments__muted'>Online payment coming soon</li>}
            </ul>
          </div>
        </div>

        <div>
          <h2 className='footer-heading'>Shop online</h2>
          <ul className='footer-links'>
            <li><Link to='/collection?sort=newest'>New arrivals</Link></li>
            {shopLinks.map(link => <li key={`${link.label}-${link.url}`}><FooterLink link={link} /></li>)}
            {availableCategoryLinks.map(category => (
              <li key={category.slug}>
                {category.status === 'upcoming'
                  ? <span className='footer-links__upcoming'>{category.label}<span className='sr-only'> – </span><span className='coming-soon-badge'>Coming soon</span></span>
                  : <Link to={`/category/${category.slug}`}>{category.label}</Link>}
              </li>
            ))}
            {activeCampaigns.map(campaign => (
              <li key={campaign.slug}><Link to={`/collections/${campaign.slug}`}>{campaign.name} collection</Link></li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className='footer-heading'>Customer care</h2>
          <ul className='footer-links'>
            {supportLinks.map(link => <li key={`${link.label}-${link.url}`}><FooterLink link={link} /></li>)}
            <li><Link to='/wishlist'>Wishlist</Link></li>
            {policyLinks.map(link => <li key={`${link.label}-${link.url}`}><FooterLink link={link} /></li>)}
          </ul>
        </div>

        <div className='footer-connect'>
          <h2 className='footer-heading'>Stay connected</h2>
          <p className='footer-connect__intro'>New arrivals, festive edits and offers, straight to your inbox.</p>
          <Newsletter backendUrl={backendUrl} />
          <ul className='footer-contact'>
            {legal.registeredAddress && <li><Icon name='pin' size={16} /><span>{legal.registeredAddress}</span></li>}
            {support.phone && <li><Icon name='phone' size={16} /><a href={`tel:${support.phone.replace(/[\s()-]/g, '')}`}>{support.phone}</a></li>}
            {whatsappUrl && <li><Icon name='whatsapp' size={16} /><a href={whatsappUrl} target='_blank' rel='noreferrer'>Chat on WhatsApp</a></li>}
            {support.email && <li><Icon name='mail' size={16} /><a href={`mailto:${support.email}`}>{support.email}</a></li>}
            {support.businessHours && <li className='footer-hours'>{support.businessHours}</li>}
          </ul>
        </div>
      </div>

      <div className='footer-bottom'>
        <div className='footer-bottom__facts'>
          {hasLegalDetails && (
            <p className='footer-legal'>
              {legal.businessName && <span>Seller: {legal.businessName}</span>}
              {legal.gstin && <span>GSTIN: {legal.gstin}</span>}
              {legal.sellerInformation && <span>{legal.sellerInformation}</span>}
              {legal.grievanceContact && <span>Grievance contact: {legal.grievanceContact}</span>}
            </p>
          )}
          {shipping.message && <p className='footer-factual-note'>{shipping.message}</p>}
          {checkout.codAvailable && <p className='footer-factual-note'>Cash on delivery is available at checkout.</p>}
          {!checkout.prepaidAvailable && <p className='footer-factual-note'>Online payment is not available yet.</p>}
        </div>
        <span>© {new Date().getFullYear()} {brand.publicName}. All rights reserved.</span>
      </div>
      {siteSettingsError && <p role='status' className='footer-settings-notice'>Some store details could not be loaded.</p>}
    </footer>
  )
}

FooterLink.propTypes = {
  link: PropTypes.shape({
    label: PropTypes.string.isRequired,
    url: PropTypes.string.isRequired
  }).isRequired
}

export default Footer
