import PropTypes from 'prop-types'
import Icon from './Icons'

// One box of the product page's drop-down list. The shared `name` lets the browser close the others when one opens.
const InfoBox = ({ icon, title, summary = '', open = false, children }) => (
  <details className='info-box' name='product-information' open={open}>
    <summary>
      <span className='icon-tile'><Icon name={icon} size={20} /></span>
      <span className='info-box__heading'>
        <h2>{title}</h2>
        {summary && <span>{summary}</span>}
      </span>
      <Icon name='chevronDown' size={18} className='info-box__arrow' />
    </summary>
    <div className='info-box__body'>{children}</div>
  </details>
)

InfoBox.propTypes = {
  icon: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  summary: PropTypes.string,
  open: PropTypes.bool,
  children: PropTypes.node
}

export default InfoBox
