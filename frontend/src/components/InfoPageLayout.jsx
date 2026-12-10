import { useContext } from 'react'
import PropTypes from 'prop-types'
import { Link, NavLink } from 'react-router-dom'
import { ShopContext } from '../context/ShopContext'
import { policyPages } from '../config/policies'
import { getWhatsAppSupportUrl } from '../config/support'
import Icon from './Icons'

const HELP_LINKS = [
  { label: 'About us', url: '/about' },
  { label: 'Contact us', url: '/contact' },
  { label: 'My orders', url: '/orders' },
  { label: 'Wishlist', url: '/wishlist' }
]

const NavGroup = ({ title, links }) => (
  <div className='info-nav__group'>
    <p className='info-nav__title'>{title}</p>
    <ul>
      {links.map(link => (
        <li key={link.url}>
          <NavLink to={link.url} end className={({ isActive }) => `info-nav__link${isActive ? ' is-active' : ''}`}>
            <span>{link.label}</span>
            <Icon name='chevronRight' size={14} />
          </NavLink>
        </li>
      ))}
    </ul>
  </div>
)

// Contact card built only from published support settings; nothing is shown that the store has not set.
export const SupportCard = ({ heading = 'Need a hand?' }) => {
  const { siteSettings } = useContext(ShopContext)
  const support = siteSettings.support || {}
  const whatsappUrl = getWhatsAppSupportUrl(support.whatsapp)
  if (!whatsappUrl && !support.phone && !support.email) return null
  return (
    <div className='info-support'>
      <p className='info-support__title'>{heading}</p>
      <ul>
        {whatsappUrl && <li><Icon name='whatsapp' size={16} /><a href={whatsappUrl} target='_blank' rel='noreferrer'>Chat on WhatsApp</a></li>}
        {support.phone && <li><Icon name='phone' size={16} /><a href={`tel:${support.phone.replace(/[\s()-]/g, '')}`}>{support.phone}</a></li>}
        {support.email && <li><Icon name='mail' size={16} /><a href={`mailto:${support.email}`}>{support.email}</a></li>}
      </ul>
      {support.businessHours && <p className='info-support__hours'>{support.businessHours}</p>}
    </div>
  )
}

const InfoPageLayout = ({ eyebrow, title, intro, section, className = '', aside, hideSupport = false, children }) => (
  <main className={`info-page ${className}`.trim()}>
    <nav aria-label='Breadcrumb' className='info-page__crumbs'>
      <ol>
        <li><Link to='/'>Home</Link></li>
        <li aria-hidden='true'>/</li>
        <li><span>{section}</span></li>
        <li aria-hidden='true'>/</li>
        <li aria-current='page'>{title}</li>
      </ol>
    </nav>
    <header className='info-page__hero'>
      {eyebrow && <p className='info-page__eyebrow'>{eyebrow}</p>}
      <h1>{title}</h1>
      {intro && <p className='info-page__intro'>{intro}</p>}
    </header>
    <div className='info-page__body'>
      <div className='info-page__content'>{children}</div>
      <aside className='info-page__aside' aria-label='Help and policies'>
        {aside}
        <nav className='info-nav' aria-label='Help and policy pages'>
          <NavGroup title='Help' links={HELP_LINKS} />
          <NavGroup title='Policies' links={policyPages.map(page => ({ label: page.label, url: page.path }))} />
        </nav>
        {!hideSupport && <SupportCard />}
      </aside>
    </div>
  </main>
)

NavGroup.propTypes = {
  title: PropTypes.string.isRequired,
  links: PropTypes.arrayOf(PropTypes.shape({ label: PropTypes.string, url: PropTypes.string })).isRequired
}

SupportCard.propTypes = { heading: PropTypes.string }

InfoPageLayout.propTypes = {
  eyebrow: PropTypes.string,
  title: PropTypes.string.isRequired,
  intro: PropTypes.node,
  section: PropTypes.string.isRequired,
  className: PropTypes.string,
  aside: PropTypes.node,
  hideSupport: PropTypes.bool,
  children: PropTypes.node
}

export default InfoPageLayout
