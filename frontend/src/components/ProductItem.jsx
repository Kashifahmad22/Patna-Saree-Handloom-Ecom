import { useState } from 'react'
import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import ProductPrice from './ProductPrice'
import OptimizedImage from './OptimizedImage'
import MerchandisingBadges from './MerchandisingBadges'
import { RatingBadge } from './RatingBadge'
import WishlistButton from './WishlistButton'
import { getAvailableStock, getCardAttributes, getPriceSummary, getProductImage, imagesForVariant, isOnSale, showLowStockNote } from '../utils/productDisplay'

const ProductItem = ({ product }) => {
  const image = getProductImage(product)
  const hoverImage = imagesForVariant(product.images).find(item => item.url !== image?.url) || null
  // The second (pallu/detail) photo is only fetched once a mouse or keyboard reaches the card, so touch
  // shoppers scrolling a grid never download images they cannot see.
  const [wantsHoverImage, setWantsHoverImage] = useState(false)
  const requestHoverImage = event => {
    if (!hoverImage || wantsHoverImage) return
    if (event.type === 'focus' || event.pointerType === 'mouse') setWantsHoverImage(true)
  }
  const { price, from, priorPrice } = getPriceSummary(product)
  const onSale = isOnSale(product)
  const availableStock = getAvailableStock(product)
  const attributes = getCardAttributes(product)

  return (
    <div className='product-card-wrap'>
      <Link
        onClick={() => window.scrollTo(0, 0)}
        className='product-card group min-w-0'
        to={`/product/${product.slug || product._id}`}
        aria-label={`View ${product.name}`}
        onPointerEnter={requestHoverImage}
        onFocus={requestHoverImage}
      >
        <div className='product-card__image'>
          {image && (
            <OptimizedImage
              className='product-card__photo'
              src={image.url}
              alt={image.altText || product.name}
              widths={[240, 360, 480, 720]}
              sizes='(min-width: 1024px) 22vw, 50vw'
            />
          )}
          {hoverImage && wantsHoverImage && (
            <OptimizedImage
              className='product-card__photo product-card__photo--hover'
              src={hoverImage.url}
              alt=''
              widths={[240, 360, 480, 720]}
              sizes='(min-width: 1024px) 22vw, 50vw'
            />
          )}
          {(priorPrice || onSale) && (
            <span className={`product-card__badge ${onSale ? 'product-card__badge--sale' : ''}`}>
              {priorPrice ? `${Math.round((priorPrice - price) / priorPrice * 100)}% off` : 'Sale'}
            </span>
          )}
          {!availableStock && <span className='product-card__sold-out'>Unavailable</span>}
        </div>
        <div className='product-card__details'>
          {attributes.length > 0 && <p className='product-card__attributes'>{attributes.join(' · ')}</p>}
          <p className='product-card__name'>{product.name}</p>
          <ProductPrice price={price} priorPrice={priorPrice} from={from} onSale={onSale} compact />
          <RatingBadge summary={product.ratingSummary} />
          <MerchandisingBadges product={product} className='merch-badges--card' hideLowStock />
          {showLowStockNote(product) && <p className='product-card__low-stock'>Only a few left</p>}
        </div>
      </Link>
      <WishlistButton productId={product._id} productName={product.name} className='product-card__wish' />
    </div>
  )
}

ProductItem.propTypes = {
  product: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    slug: PropTypes.string,
    name: PropTypes.string.isRequired,
    images: PropTypes.arrayOf(PropTypes.shape({
      url: PropTypes.string,
      role: PropTypes.string,
      altText: PropTypes.string,
      order: PropTypes.number
    })),
    price: PropTypes.number,
    bestseller: PropTypes.bool,
    fastSelling: PropTypes.bool,
    lowStock: PropTypes.bool,
    ratingSummary: PropTypes.shape({ count: PropTypes.number, average: PropTypes.number }),
    details: PropTypes.object,
    variants: PropTypes.arrayOf(PropTypes.shape({
      active: PropTypes.bool,
      stockOnHand: PropTypes.number,
      reserved: PropTypes.number,
      price: PropTypes.number,
      priorPrice: PropTypes.number,
      regularPrice: PropTypes.number
    }))
  }).isRequired
}

export default ProductItem
