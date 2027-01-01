import { Link } from 'react-router-dom'
import { useContext } from 'react'
import { ShopContext } from '../context/ShopContext'
import { getWhatsAppSupportUrl } from '../config/support'
import InfoPageLayout from '../components/InfoPageLayout'
import GrievanceOfficer from '../components/GrievanceOfficer'
import Icon from '../components/Icons'
import PaymentHelp from '../components/PaymentHelp'

const QUICK_LINKS = [
  { icon: 'bag', label: 'Track an order', text: 'See the status of orders placed with your account.', url: '/orders' },
  { icon: 'truck', label: 'Shipping & delivery', text: 'How and where we deliver.', url: '/shipping-policy' },
  { icon: 'returns', label: 'Returns & exchanges', text: 'What to do if something is not right.', url: '/returns-policy' },
  { icon: 'chat', label: 'Make a complaint', text: 'Get a ticket number and a reply within 48 hours.', url: '/complaints' }
]

const Contact = () => {
  const { siteSettings } = useContext(ShopContext)
  const { support, legal } = siteSettings
  const whatsappUrl = getWhatsAppSupportUrl(support.whatsapp)
  const hasContact = Boolean(whatsappUrl || support.phone || support.email)

  const methods = [
    whatsappUrl && { icon: 'whatsapp', title: 'WhatsApp', text: 'Send a photo or a product link and we will help you choose.', action: 'Start a chat', href: whatsappUrl, external: true },
    support.phone && { icon: 'phone', title: 'Call us', text: support.phone, action: 'Call now', href: `tel:${support.phone.replace(/[\s()-]/g, '')}` },
    support.email && { icon: 'mail', title: 'Email', text: support.email, action: 'Write to us', href: `mailto:${support.email}` }
  ].filter(Boolean)

  return (
    <InfoPageLayout
      className='contact-page'
      eyebrow={siteSettings.brand.publicName}
      title='How can we help?'
      intro='For product questions or help with an order, reach us using the details below.'
      hideSupport
    >
      <section className='info-prose'>
        <h2>Get in touch</h2>
        {support.description && <p>{support.description}</p>}

        {methods.length > 0 && (
          <ul className='contact-methods'>
            {methods.map(method => (
              <li key={method.title}>
                <a className='contact-method' href={method.href}
                  {...(method.external ? { target: '_blank', rel: 'noreferrer' } : {})}>
                  <span className='contact-method__icon'><Icon name={method.icon} size={22} /></span>
                  <span className='contact-method__title'>{method.title}</span>
                  <span className='contact-method__text'>{method.text}</span>
                  <span className='contact-method__action'>{method.action} <Icon name='arrowRight' size={14} /></span>
                </a>
              </li>
            ))}
          </ul>
        )}

        {support.businessHours && (
          <p className='contact-hours'><Icon name='chat' size={16} /><span><strong>Hours:</strong> {support.businessHours}</span></p>
        )}

        {!hasContact && (
          <div role='status' className='info-notice contact-notice'>
            <Icon name='chat' size={22} />
            <div>
              <p className='info-notice__title'>Contact details coming soon</p>
              <p>Support contact details will be published here soon.</p>
            </div>
          </div>
        )}

        <h2>Quick answers</h2>
        <ul className='help-links'>
          {QUICK_LINKS.map(link => (
            <li key={link.url}>
              <Link to={link.url} className='help-link'>
                <span className='help-link__icon'><Icon name={link.icon} size={20} /></span>
                <span className='help-link__copy'>
                  <span className='help-link__label'>{link.label}</span>
                  <span className='help-link__text'>{link.text}</span>
                </span>
                <Icon name='chevronRight' size={16} />
              </Link>
            </li>
          ))}
        </ul>
        <PaymentHelp />

        {legal.grievanceOfficer?.name && (
          <>
            <h2>Grievance officer</h2>
            <p>If we have not solved your problem, this person is responsible for complaints: <GrievanceOfficer officer={legal.grievanceOfficer} /></p>
          </>
        )}
      </section>
    </InfoPageLayout>
  )
}

export default Contact
