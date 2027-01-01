import { Link } from 'react-router-dom'
import { FOUNDED_YEAR } from '../config/siteSettings'
import { useSale } from '../hooks/useSale'

// The banner under the delivery check: the live sale, or the shop itself when no sale is on.
const ProductBanner = () => {
  const sale = useSale()
  const [name, offer, action] = sale
    ? [sale.name, `Extra ${sale.discount} off`, 'Shop the sale']
    : ['Your saree shop', `Since ${FOUNDED_YEAR}`, 'Shop all']
  return (
    <Link to='/collection' className='product-banner'>
      <span className='product-banner__name'>{name}</span>
      <span className='product-banner__offer'><strong>{offer}</strong><span>{action}</span></span>
    </Link>
  )
}

export default ProductBanner
