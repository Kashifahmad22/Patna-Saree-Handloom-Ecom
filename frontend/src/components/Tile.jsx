import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import OptimizedImage from './OptimizedImage'
import { getProductImage } from '../utils/productDisplay'

// Photo tile that opens a filtered part of the catalogue: occasions, price bands and festive collections all use it.
const Tile = ({ to, product, note, title, action = 'Shop now' }) => {
  const image = product && getProductImage(product)
  return (
    <li>
      <Link to={to} className='tile'>
        {image && (
          <OptimizedImage className='tile__photo' src={image.url} alt='' widths={[240, 360, 480, 720]}
            sizes='(min-width: 1024px) 22vw, 50vw' />
        )}
        <span className='tile__body'>
          <span className='tile__note'>{note}</span>
          <span className='tile__title'>{title}</span>
          <span className='tile__cta'>{action} <span aria-hidden='true'>→</span></span>
        </span>
      </Link>
    </li>
  )
}

Tile.propTypes = {
  to: PropTypes.string.isRequired,
  product: PropTypes.object,
  note: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  action: PropTypes.string
}

export default Tile
