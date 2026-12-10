import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import { useContext, useMemo } from 'react'
import { ShopContext } from '../context/ShopContext'
import { policyPages } from '../config/policies'
import { parsePolicyText } from '../utils/policyFormat'
import InfoPageLayout from '../components/InfoPageLayout'
import Icon from '../components/Icons'

const sectionId = index => `policy-section-${index + 1}`

const Policy = ({ policyKey }) => {
  const { siteSettings, siteSettingsError, siteSettingsLoaded } = useContext(ShopContext)
  const page = policyPages.find(item => item.key === policyKey)
  const text = (siteSettings.policies?.[policyKey] || '').trim()
  const loading = !siteSettingsLoaded && !siteSettingsError
  const blocks = useMemo(() => (text ? parsePolicyText(text) : []), [text])
  const headings = blocks.flatMap((block, index) => block.type === 'heading' ? [{ index, text: block.text }] : [])
  const headingNumber = new Map(headings.map((heading, order) => [heading.index, order]))

  return (
    <InfoPageLayout
      className='policy-page'
      section='Policies'
      eyebrow={siteSettings.brand.publicName}
      title={page.label}
      intro={page.description}
    >
      <section aria-live='polite' className='info-prose'>
        {loading && <p role='status' className='info-notice'>Loading…</p>}

        {!loading && headings.length >= 3 && (
          <nav className='policy-toc' aria-label='On this page'>
            <p className='policy-toc__title'>On this page</p>
            <ol>
              {headings.map((heading, order) => (
                <li key={heading.index}><a href={`#${sectionId(order)}`}>{heading.text}</a></li>
              ))}
            </ol>
          </nav>
        )}

        {!loading && blocks.map((block, index) => {
          if (block.type === 'heading') {
            return <h2 key={index} id={sectionId(headingNumber.get(index))} className='policy-page__heading'>{block.text}</h2>
          }
          if (block.type === 'list') {
            const List = block.ordered ? 'ol' : 'ul'
            return <List key={index} className='policy-page__list'>{block.items.map((item, i) => <li key={i}>{item}</li>)}</List>
          }
          return <p key={index} className='policy-page__paragraph'>{block.text}</p>
        })}

        {!loading && !text && siteSettingsError && (
          <div role='alert' className='info-notice info-notice--error'>
            <Icon name='shield' size={22} />
            <div>
              <p className='info-notice__title'>This policy could not be loaded</p>
              <p>Please refresh the page or try again shortly.</p>
            </div>
          </div>
        )}
        {!loading && !text && !siteSettingsError && (
          <div role='status' className='info-notice'>
            <Icon name='chat' size={22} />
            <div>
              <p className='info-notice__title'>This policy has not been published yet</p>
              <p>Please contact the store for details before placing an order.</p>
              <Link to='/contact' className='info-notice__link'>Contact us <Icon name='arrowRight' size={14} /></Link>
            </div>
          </div>
        )}
      </section>
    </InfoPageLayout>
  )
}

Policy.propTypes = { policyKey: PropTypes.oneOf(['privacy', 'terms', 'shipping', 'returns']).isRequired }

export default Policy
