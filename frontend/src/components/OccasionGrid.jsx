import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import Icon from './Icons'
import OptimizedImage from './OptimizedImage'
import { SectionHeading } from './ProductRail'
import { getProductImage } from '../utils/productDisplay'

const PREFERRED_ORDER = ['Wedding', 'Festive', 'Haldi & Mehendi', 'Party', 'Office', 'Casual']
const CAPTIONS = {
  Wedding: 'The wedding edit',
  Festive: 'Festive ready',
  'Haldi & Mehendi': 'Haldi & mehendi',
  Party: 'Party & cocktail',
  Office: 'Workwear drapes',
  Casual: 'Everyday ethnic'
}

// Occasions come only from the `occasion` detail of published products, so every tile leads to real stock.
export const occasionsFromProducts = products => {
  const byOccasion = new Map()
  for (const product of products || []) {
    const occasion = typeof product.details?.occasion === 'string' ? product.details.occasion.trim() : ''
    if (!occasion) continue
    const entry = byOccasion.get(occasion) || { name: occasion, count: 0, product: null }
    entry.count += 1
    if (!entry.product && getProductImage(product)) entry.product = product
    byOccasion.set(occasion, entry)
  }
  const rank = name => {
    const index = PREFERRED_ORDER.indexOf(name)
    return index === -1 ? PREFERRED_ORDER.length : index
  }
  return [...byOccasion.values()]
    .filter(entry => entry.product)
    .sort((a, b) => rank(a.name) - rank(b.name) || b.count - a.count)
    .slice(0, 6)
}

const OccasionGrid = ({ products }) => {
  const occasions = occasionsFromProducts(products)
  if (occasions.length < 2) return null
  return (
    <section className='shop-section' aria-labelledby='home-occasions-heading'>
      <SectionHeading id='home-occasions-heading' title='Shop by' highlight='Occasion' to='/collection' linkLabel='View all' />
      <div className={`occasion-grid occasion-grid--${occasions.length}`}>
        {occasions.map(({ name, count, product }, index) => {
          const image = getProductImage(product)
          return (
            <Link key={name} to={`/collection?occasion=${encodeURIComponent(name)}`}
              className={`occasion-tile ${index === 0 ? 'occasion-tile--feature' : ''}`}>
              <OptimizedImage src={image.url} alt='' widths={[360, 520, 760]}
                sizes={index === 0 ? '(min-width: 1024px) 30vw, 100vw' : '(min-width: 1024px) 25vw, 50vw'} />
              <span className='occasion-tile__shade' aria-hidden='true' />
              <span className='occasion-tile__copy'>
                <span className='occasion-tile__name'>{CAPTIONS[name] || name}</span>
                <span className='occasion-tile__meta'>
                  {count} {count === 1 ? 'style' : 'styles'} <Icon name='arrowRight' size={14} strokeWidth={2} />
                </span>
              </span>
            </Link>
          )
        })}
      </div>
    </section>
  )
}

OccasionGrid.propTypes = {
  products: PropTypes.arrayOf(PropTypes.object).isRequired
}

export default OccasionGrid
