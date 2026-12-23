import PropTypes from 'prop-types'
import { SectionHeading } from './ProductRail'
import Tile from './Tile'
import { occasionsFromProducts } from '../utils/occasions'

const CAPTIONS = {
  Wedding: 'The wedding edit',
  Festive: 'Festive ready',
  'Haldi & Mehendi': 'Haldi & mehendi',
  Party: 'Party & cocktail',
  Office: 'Workwear drapes',
  Casual: 'Everyday ethnic'
}

const OccasionGrid = ({ products }) => {
  const occasions = occasionsFromProducts(products)
  if (occasions.length < 2) return null
  return (
    <section className='shop-section' aria-labelledby='home-occasions-heading'>
      <SectionHeading id='home-occasions-heading' eyebrow='Dress for the day' title='Shop by' highlight='Occasion' to='/collection' linkLabel='View all' />
      <ul className='tile-grid'>
        {occasions.map(({ name, count, product }) => (
          <Tile key={name} to={`/collection?occasion=${encodeURIComponent(name)}`} product={product}
            note={`${count} ${count === 1 ? 'style' : 'styles'}`} title={CAPTIONS[name] || name} />
        ))}
      </ul>
    </section>
  )
}

OccasionGrid.propTypes = {
  products: PropTypes.arrayOf(PropTypes.object).isRequired
}

export default OccasionGrid
