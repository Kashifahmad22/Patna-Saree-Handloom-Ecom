import PropTypes from 'prop-types'
import BrandMark from './BrandMark'

// Full logo: the draped-saree mark beside the "Patna Saree / Handloom" wordmark. The wordmark is live
// text in the site serif, so it stays sharp at every size and is read out as "Patna Saree Handloom".
const BrandLogo = ({ size = 56, className = '' }) => (
  <span className={`brand-logo ${className}`.trim()}>
    <BrandMark className='brand-logo__mark' size={size} />
    <span className='brand-logo__word'>
      <span className='brand-logo__name'>Patna Saree</span>
      <span className='brand-logo__sub'><span className='sr-only'> </span>Handloom</span>
    </span>
  </span>
)

BrandLogo.propTypes = {
  size: PropTypes.number,
  className: PropTypes.string
}

export default BrandLogo
