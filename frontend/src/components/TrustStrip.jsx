import PropTypes from 'prop-types'
import Icon from './Icons'
import { trustItems } from '../utils/trustItems'

const RibbonSet = ({ items, hidden = false }) => (
  <ul className='trust-ribbon__set' aria-hidden={hidden || undefined}>
    {items.map((item, index) => (
      <li key={`${item.title}-${index}`} className='trust-ribbon__item'>
        <span className='trust-ribbon__icon'><Icon name={item.icon} size={22} /></span>
        <span className='trust-ribbon__label'>{item.label}</span>
      </li>
    ))}
  </ul>
)

RibbonSet.propTypes = {
  items: PropTypes.arrayOf(PropTypes.object).isRequired,
  hidden: PropTypes.bool
}

// A continuously running ribbon, left to right. The set is repeated so the loop never shows a gap;
// the copies are hidden from screen readers, and the ribbon stands still for anyone who prefers reduced motion.
const TrustStrip = ({ settings }) => {
  const items = trustItems(settings)
  // Short lists are repeated inside each set too, so one set is always wider than a desktop screen.
  const set = items.length < 5 ? [...items, ...items] : items
  return (
    <section className='trust-ribbon' aria-label='Shopping with us'>
      <div className='trust-ribbon__track'>
        <RibbonSet items={set} />
        <RibbonSet items={set} hidden />
      </div>
    </section>
  )
}

TrustStrip.propTypes = {
  settings: PropTypes.object.isRequired
}

export default TrustStrip
