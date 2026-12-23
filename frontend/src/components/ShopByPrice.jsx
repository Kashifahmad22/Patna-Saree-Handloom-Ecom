import { useMemo } from 'react'
import PropTypes from 'prop-types'
import { SectionHeading } from './ProductRail'
import Tile from './Tile'
import { bandsWithProducts } from '../config/priceBands'

const ShopByPrice = ({ products }) => {
  const bands = useMemo(() => bandsWithProducts(products), [products])
  if (bands.length < 2) return null

  return (
    <section className='shop-section' aria-labelledby='home-price-heading'>
      <SectionHeading id='home-price-heading' eyebrow='Find your drape, within your budget' title='Shop by' highlight='Price' />
      <ul className='tile-grid'>
        {bands.map(band => (
          <Tile key={band.key} to={band.path} product={band.product} note={band.note} title={band.title} />
        ))}
      </ul>
    </section>
  )
}

ShopByPrice.propTypes = {
  products: PropTypes.arrayOf(PropTypes.object).isRequired
}

export default ShopByPrice
