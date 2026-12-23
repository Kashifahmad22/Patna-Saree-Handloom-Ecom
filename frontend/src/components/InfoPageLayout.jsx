import { useContext } from 'react'
import PropTypes from 'prop-types'
import { ShopContext } from '../context/ShopContext'
import { getWhatsAppSupportUrl } from '../config/support'
import Icon from './Icons'
import PageHeading from './PageHeading'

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

const InfoPageLayout = ({ eyebrow, title, intro, className = '', hideSupport = false, children }) => (
  <main className={`info-page ${className}`.trim()}>
    <PageHeading eyebrow={eyebrow} title={title} intro={intro} />
    <div className='info-page__content'>{children}</div>
    {!hideSupport && <SupportCard />}
  </main>
)

SupportCard.propTypes = { heading: PropTypes.string }

InfoPageLayout.propTypes = {
  eyebrow: PropTypes.string,
  title: PropTypes.string.isRequired,
  intro: PropTypes.node,
  className: PropTypes.string,
  hideSupport: PropTypes.bool,
  children: PropTypes.node
}

export default InfoPageLayout
