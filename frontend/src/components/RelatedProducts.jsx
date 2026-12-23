import { useContext, useMemo } from 'react'
import PropTypes from 'prop-types'
import { ShopContext } from '../context/ShopContext'
import ProductRail from './ProductRail'

const RelatedProducts = ({ product }) => {
  const { products } = useContext(ShopContext)
  const related = useMemo(() => products.filter(item =>
    item._id !== product._id &&
    (item.category === product.category || (item.collections || []).some(collection =>
      (product.collections || []).includes(collection)))
  ).slice(0, 8), [products, product])

  return (
    <ProductRail
      id='related-products'
      eyebrow='More to explore'
      title='You may'
      highlight='also like'
      products={related}
      to='/collection'
      linkLabel='View all'
    />
  )
}

RelatedProducts.propTypes = {
  product: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    category: PropTypes.string,
    collections: PropTypes.arrayOf(PropTypes.string)
  }).isRequired
}

export default RelatedProducts
