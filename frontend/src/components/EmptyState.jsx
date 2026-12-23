import PropTypes from 'prop-types'
import Icon from './Icons'

// Shown wherever a page has nothing to list: what happened, and one clear way forward.
const EmptyState = ({ icon = 'bag', title, text, children }) => (
  <div className='empty-state'>
    <span className='empty-state__icon'><Icon name={icon} size={30} /></span>
    <h2>{title}</h2>
    {text && <p>{text}</p>}
    {children && <div className='empty-state__actions'>{children}</div>}
  </div>
)

EmptyState.propTypes = {
  icon: PropTypes.string,
  title: PropTypes.string.isRequired,
  text: PropTypes.node,
  children: PropTypes.node
}

export default EmptyState
