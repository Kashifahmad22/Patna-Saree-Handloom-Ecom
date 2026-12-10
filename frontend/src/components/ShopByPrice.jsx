import { useMemo } from 'react'
import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import OptimizedImage from './OptimizedImage'
import { bandsWithProducts } from '../config/priceBands'
import { getProductImage } from '../utils/productDisplay'

const ShopByPrice = ({ products }) => {
  const bands = useMemo(() => bandsWithProducts(products), [products])
  if (bands.length < 2) return null

  return (
    <section className='shop-section' aria-labelledby='home-price-heading'>
      <div className='shop-heading shop-heading--center'>
        <div>
          <p className='shop-heading__kicker'>Find your drape, within your budget</p>
          <h2 id='home-price-heading'>Shop by <span>Price</span></h2>
        </div>
      </div>
      <ul className='price-band-grid'>
        {bands.map(band => {
          const image = band.product && getProductImage(band.product)
          return (
            <li key={band.key}>
              <Link to={band.path} className='price-band'>
                {image && (
                  <OptimizedImage className='price-band__photo' src={image.url} alt=''
                    widths={[240, 360, 480]} sizes='(min-width: 1024px) 22vw, 50vw' />
                )}
                <span className='price-band__body'>
                  <span className='price-band__note'>{band.note}</span>
                  <span className='price-band__title'>{band.title}</span>
                  <span className='price-band__cta'>Shop now <span aria-hidden='true'>→</span></span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

ShopByPrice.propTypes = {
  products: PropTypes.arrayOf(PropTypes.object).isRequired
}

export default ShopByPrice
