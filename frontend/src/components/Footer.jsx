import { useContext, useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import axios from 'axios'
import { Link } from 'react-router-dom'
import { campaigns } from '../config/campaigns'
import { ShopContext } from '../context/ShopContext'
import { policyPages } from '../config/policies'
import { FOUNDED_YEAR } from '../config/siteSettings'
import { getWhatsAppSupportUrl } from '../config/support'
import { storefrontNavigation } from '../config/productCategories'
import { resolveCategorySlug } from '../config/canonicalCategories'
import Icon from './Icons'
import { socialIconFor } from '../utils/socialIcon'
import BrandMark from './BrandMark'
import GrievanceOfficer from './GrievanceOfficer'

// The brands' own logos, in public/payments. All of them are taken by the Razorpay checkout; the apps pay through UPI.
const PAYMENT_LOGOS = [
  ['Visa', 'visa'], ['Mastercard', 'mastercard'], ['RuPay', 'rupay'], ['UPI', 'upi'],
  ['Google Pay', 'google-pay'], ['PhonePe', 'phonepe'], ['Paytm', 'paytm']
]

const WIDE_FOOTER_QUERY = '(min-width: 768px)'

const FooterLink = ({ link }) => link.url.startsWith('/')
  ? <Link to={link.url}>{link.label}</Link>
  : <a href={link.url} target='_blank' rel='noreferrer'>{link.label}</a>

// Link groups are always open on tablets and desktops; on phones they fold into tap-to-open sections so the
// footer is a short list of headings instead of several screens of links.
const useWideFooter = () => {
  const [wide, setWide] = useState(() =>
    typeof window === 'undefined' || !window.matchMedia ? true : window.matchMedia(WIDE_FOOTER_QUERY).matches)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined
    const query = window.matchMedia(WIDE_FOOTER_QUERY)
    const update = () => setWide(query.matches)
    update()
    query.addEventListener?.('change', update)
    return () => query.removeEventListener?.('change', update)
  }, [])
  return wide
}

const FooterSection = ({ title, wide, children }) => {
  const [open, setOpen] = useState(false)
  return (
    <details className='footer-section' open={wide || open}
      onToggle={event => { if (!wide) setOpen(event.currentTarget.open) }}>
      <summary className='footer-heading' tabIndex={wide ? -1 : undefined}
        onClick={event => { if (wide) event.preventDefault() }}>
        {title}
        <span className='footer-section__chevron' aria-hidden='true'><Icon name='chevronRight' size={16} /></span>
      </summary>
      <ul className='footer-links'>{children}</ul>
    </details>
  )
}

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
  const { products, siteSettings, siteSettingsError, backendUrl } = useContext(ShopContext)
  const { brand, legal, support, shipping, checkout } = siteSettings
  const wide = useWideFooter()
  const activeCampaigns = campaigns.filter(campaign =>
    products.some(product => (product.collections || []).includes(campaign.collectionTag))
  )
  const whatsappUrl = getWhatsAppSupportUrl(support.whatsapp)
  const categories = storefrontNavigation(products)
  // A link to a category set in the admin panel is hidden too while that category has no products.
  const isEmptyCategoryUrl = url => {
    const slug = url.startsWith('/category/') && resolveCategorySlug(url.slice('/category/'.length))?.category.slug
    return Boolean(slug) && !categories.some(category => category.slug === slug)
  }
  const shopLinks = siteSettings.footerLinks.filter(link => link.group === 'shop' && !isEmptyCategoryUrl(link.url))
  const supportLinks = siteSettings.footerLinks.filter(link => link.group === 'support')
  const configuredPolicyLinks = siteSettings.footerLinks.filter(link => link.group === 'policies')
  const configuredPolicyUrls = new Set(configuredPolicyLinks.map(link => link.url))
  const policyLinks = [
    ...policyPages.filter(page => !configuredPolicyUrls.has(page.path) &&
      (page.key !== 'selfAudit' || siteSettings.policies?.selfAudit))
      .map(page => ({ label: page.label, url: page.path })),
    ...configuredPolicyLinks
  ]
  const listedShopUrls = new Set(shopLinks.map(link => link.url))
  const availableCategoryLinks = categories.filter(category =>
    !listedShopUrls.has(`/category/${category.slug}`))
  const hasLegalDetails = Boolean(legal.businessName || legal.registeredAddress || legal.gstin || legal.sellerInformation)
  // The same address is not printed twice when the officer also answers the support email.
  const officer = legal.grievanceOfficer && {
    ...legal.grievanceOfficer,
    email: legal.grievanceOfficer.email === support.email ? '' : legal.grievanceOfficer.email
  }
  const hasContact = Boolean(legal.grievanceOfficer?.name || support.phone || whatsappUrl || support.email || support.businessHours)

  return (
    <footer className={`site-footer${brand.footerArtwork === 'madhubani' ? ' site-footer--art' : ''}`}>
      <div className='footer-intro'>
        <div>
          <h2>Your saree shop since {FOUNDED_YEAR}.</h2>
          <p>Get new arrivals and festive offers by email.</p>
        </div>
        <Newsletter backendUrl={backendUrl} />
      </div>

      <div className='footer-main'>
        <div className='footer-brand'>
          <Link to='/' className='footer-brand__lockup'>
            {brand.logoUrl ? <img src={brand.logoUrl} alt='' /> : <BrandMark className='brand-lockup__mark' size={48} />}
            <span>{brand.publicName}</span>
          </Link>
          {brand.tagline && <p className='footer-brand__tagline'>{brand.tagline}</p>}
          {hasLegalDetails && (
            <p className='footer-legal'>
              {legal.businessName && <span>Sold by <strong>{legal.businessName}</strong></span>}
              {legal.registeredAddress && <span>{legal.registeredAddress}</span>}
              {legal.gstin && <span>GSTIN: {legal.gstin}</span>}
              {legal.sellerInformation && <span>{legal.sellerInformation}</span>}
            </p>
          )}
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
        </div>

        <FooterSection title='Shop' wide={wide}>
          <li><Link to='/collection?sort=newest'>New arrivals</Link></li>
          {shopLinks.map(link => <li key={`${link.label}-${link.url}`}><FooterLink link={link} /></li>)}
          {availableCategoryLinks.map(category => (
            <li key={category.slug}><Link to={`/category/${category.slug}`}>{category.label}</Link></li>
          ))}
          {activeCampaigns.map(campaign => (
            <li key={campaign.slug}><Link to={`/collections/${campaign.slug}`}>{campaign.name} collection</Link></li>
          ))}
        </FooterSection>

        <FooterSection title='Help' wide={wide}>
          {supportLinks.map(link => <li key={`${link.label}-${link.url}`}><FooterLink link={link} /></li>)}
          <li><Link to='/complaints'>Complaints</Link></li>
        </FooterSection>

        <FooterSection title='Policies' wide={wide}>
          {policyLinks.map(link => <li key={`${link.label}-${link.url}`}><FooterLink link={link} /></li>)}
        </FooterSection>

        {hasContact && (
          <section className='footer-reach' aria-labelledby='footer-reach-heading'>
            <h2 id='footer-reach-heading' className='footer-heading'>Get in touch</h2>
            <ul className='footer-contact'>
              {support.phone && <li><Icon name='phone' size={16} /><a href={`tel:${support.phone.replace(/[\s()-]/g, '')}`}>{support.phone}</a></li>}
              {whatsappUrl && <li><Icon name='whatsapp' size={16} /><a href={whatsappUrl} target='_blank' rel='noreferrer'>Chat on WhatsApp</a></li>}
              {support.email && <li className='footer-contact__wide'><Icon name='mail' size={16} /><a href={`mailto:${support.email}`}>{support.email}</a></li>}
              {support.businessHours && <li className='footer-contact__wide'><Icon name='clock' size={16} /><span>{support.businessHours}</span></li>}
            </ul>
            {legal.grievanceOfficer?.name && (
              <p className='footer-legal'><span>Grievance officer</span><span><GrievanceOfficer officer={officer} /></span></p>
            )}
          </section>
        )}
      </div>

      {/* One quiet closing line, part of the footer rather than a separate bar under it. */}
      <div className='footer-bottom'>
        {checkout?.prepaidAvailable && (
          <div className='footer-payments'>
            <p>Secure payments by Razorpay</p>
            <ul>
              {PAYMENT_LOGOS.map(([name, file]) => (
                <li key={file}><img src={`/payments/${file}.svg`} alt={name} width='40' height='20' loading='lazy' /></li>
              ))}
            </ul>
          </div>
        )}
        <p className='footer-bottom__copyright'>
          © {FOUNDED_YEAR}–{new Date().getFullYear()} {brand.publicName}. All rights reserved.
          {shipping.message && <span className='footer-factual-note'> {shipping.message}</span>}
        </p>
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

FooterSection.propTypes = {
  title: PropTypes.string.isRequired,
  wide: PropTypes.bool.isRequired,
  children: PropTypes.node
}

export default Footer
