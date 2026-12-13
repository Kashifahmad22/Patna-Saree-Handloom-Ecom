import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import { useContext, useMemo } from 'react'
import { ShopContext } from '../context/ShopContext'
import { policyPages } from '../config/policies'
import { parsePolicyDocument, splitInline, splitLabel } from '../utils/policyFormat'
import InfoPageLayout from '../components/InfoPageLayout'
import Icon from '../components/Icons'

const sectionId = index => `policy-section-${index + 1}`
const pad = n => String(n).padStart(2, '0')

// Inline text: bold runs, email and phone links. Everything is React text, never HTML.
const Inline = ({ text }) => splitInline(text).map((segment, i) => {
  if (segment.type === 'strong') return <strong key={i}>{segment.value}</strong>
  if (segment.type === 'email') return <a key={i} href={`mailto:${segment.value}`}>{segment.value}</a>
  if (segment.type === 'phone') return <a key={i} href={segment.href}>{segment.value}</a>
  return <span key={i}>{segment.value}</span>
})

const ListItem = ({ item }) => {
  const labelled = splitLabel(item)
  if (!labelled) return <li><Inline text={item} /></li>
  return <li><strong>{labelled.label}:</strong> <Inline text={labelled.text} /></li>
}

const Policy = ({ policyKey }) => {
  const { siteSettings, siteSettingsError, siteSettingsLoaded } = useContext(ShopContext)
  const page = policyPages.find(item => item.key === policyKey)
  const text = (siteSettings.policies?.[policyKey] || '').trim()
  const loading = !siteSettingsLoaded && !siteSettingsError
  const { updated, blocks } = useMemo(() => (text ? parsePolicyDocument(text) : { updated: null, blocks: [] }), [text])
  const sections = blocks.flatMap((block, index) => block.type === 'heading' && block.level === 2 ? [{ index, text: block.text }] : [])
  const sectionNumber = new Map(sections.map((section, order) => [section.index, order]))
  const leadIndex = blocks.findIndex(block => block.type === 'paragraph')

  return (
    <InfoPageLayout
      className='policy-page'
      section='Policies'
      eyebrow={siteSettings.brand.publicName}
      title={page.label}
      intro={page.description}
    >
      <article aria-live='polite' className='info-prose policy-doc'>
        {loading && <p role='status' className='info-notice'>Loading…</p>}

        {!loading && updated && (
          <p className='policy-doc__updated'>
            Last updated <time>{updated}</time>
          </p>
        )}

        {!loading && sections.length >= 3 && (
          <nav className='policy-toc' aria-label='On this page'>
            <p className='policy-toc__title'>On this page</p>
            <ol>
              {sections.map((section, order) => (
                <li key={section.index}>
                  <a href={`#${sectionId(order)}`}>
                    <span className='policy-toc__num' aria-hidden='true'>{pad(order + 1)}</span>
                    <span>{section.text}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}

        {!loading && blocks.map((block, index) => {
          if (block.type === 'heading' && block.level === 2) {
            const order = sectionNumber.get(index)
            return (
              <h2 key={index} id={sectionId(order)} className='policy-doc__h2'>
                <span className='policy-doc__num' aria-hidden='true'>{pad(order + 1)}</span>
                <span>{block.text}</span>
              </h2>
            )
          }
          if (block.type === 'heading') return <h3 key={index} className='policy-doc__h3'>{block.text}</h3>
          if (block.type === 'list') {
            const List = block.ordered ? 'ol' : 'ul'
            return (
              <List key={index} className={`policy-doc__list${block.ordered ? ' policy-doc__list--steps' : ''}`}>
                {block.items.map((item, i) => <ListItem key={i} item={item} />)}
              </List>
            )
          }
          if (block.type === 'details') {
            return (
              <dl key={index} className='policy-doc__details'>
                {block.rows.map(row => (
                  <div key={row.label}>
                    <dt>{row.label}</dt>
                    <dd><Inline text={row.value} /></dd>
                  </div>
                ))}
              </dl>
            )
          }
          if (block.type === 'signoff') return <p key={index} className='policy-doc__signoff'>{block.text}</p>
          return (
            <p key={index} className={index === leadIndex ? 'policy-doc__lead' : 'policy-doc__p'}>
              <Inline text={block.text} />
            </p>
          )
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
              <p className='info-notice__title'>We&apos;re updating this page</p>
              <p>Our team will gladly answer any question about this policy.</p>
              <Link to='/contact' className='info-notice__link'>Contact us <Icon name='arrowRight' size={14} /></Link>
            </div>
          </div>
        )}
      </article>
    </InfoPageLayout>
  )
}

Inline.propTypes = { text: PropTypes.string.isRequired }
ListItem.propTypes = { item: PropTypes.string.isRequired }
Policy.propTypes = { policyKey: PropTypes.oneOf(['privacy', 'terms', 'shipping', 'returns']).isRequired }

export default Policy
