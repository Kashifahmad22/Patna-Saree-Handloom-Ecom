import { Link } from 'react-router-dom'
import PropTypes from 'prop-types'
import OptimizedImage from './OptimizedImage'

// Only the image the admin uploaded: no text of ours on it, and nothing at all without one.
const ProductPoster = ({ poster = null, label }) => {
  if (!poster?.imageUrl) return null
  return (
    <Link to='/collection' className='product-poster'>
      <OptimizedImage src={poster.imageUrl} width={poster.width} height={poster.height} alt={label}
        widths={[480, 800, 1200]} sizes='(min-width: 768px) 45vw, 100vw' />
    </Link>
  )
}

ProductPoster.propTypes = {
  poster: PropTypes.shape({ imageUrl: PropTypes.string, width: PropTypes.number, height: PropTypes.number }),
  label: PropTypes.string.isRequired
}

export default ProductPoster
