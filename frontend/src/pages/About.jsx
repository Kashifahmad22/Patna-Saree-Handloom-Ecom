import { Link } from 'react-router-dom'
import { useContext } from 'react'
import { ShopContext } from '../context/ShopContext'
import InfoPageLayout from '../components/InfoPageLayout'
import Icon from '../components/Icons'

const About = () => {
  const { siteSettings } = useContext(ShopContext)
  const { brand, checkout, support = {} } = siteSettings
  const hasSupport = Boolean(support.whatsapp || support.phone || support.email)

  // Each promise below is a plain description of how the store works; none is a claim the data cannot back.
  const promises = [
    { icon: 'loom', title: 'Details you can trust', text: 'Photographs, prices, specifications and availability come straight from our live catalogue.' },
    hasSupport && { icon: 'chat', title: 'Help when you need it', text: 'Questions about a drape, a colour or an order? Our team is a message away.' },
    checkout.prepaidAvailable && { icon: 'card', title: 'Secure online payment', text: 'Pay with UPI, cards or netbanking through Razorpay, and nothing is due when your order arrives.' }
  ].filter(Boolean)

  return (
    <InfoPageLayout
      className='about-page'
      section='Help'
      eyebrow={brand.tagline}
      title={brand.publicName}
      intro='Sarees and ethnic wear, chosen with care and presented honestly.'
    >
      <section className='info-prose'>
        <h2>Indian style, thoughtfully presented</h2>
        <p className='info-prose__lead'>
          PSH is an online store for sarees and ethnic wear. Browse the collection, compare product details
          and choose from the options listed for each item.
        </p>
        {brand.description && <p>{brand.description}</p>}

        <h2>What you can expect</h2>
        <ul className='about-promises'>
          {promises.map(promise => (
            <li key={promise.title} className='about-promise'>
              <span className='about-promise__icon'><Icon name={promise.icon} size={22} /></span>
              <p className='about-promise__title'>{promise.title}</p>
              <p className='about-promise__text'>{promise.text}</p>
            </li>
          ))}
        </ul>

        <h2>The PSH edit</h2>
        <p>Sarees lead our collection today. Suits, suit sets and dresses are planned as the catalogue grows.</p>

        <div className='info-actions'>
          <Link to='/collection' className='button button--wine'>Explore the collection</Link>
          <Link to='/contact' className='info-actions__secondary'>Contact us <Icon name='arrowRight' size={14} /></Link>
        </div>
      </section>
    </InfoPageLayout>
  )
}

export default About
