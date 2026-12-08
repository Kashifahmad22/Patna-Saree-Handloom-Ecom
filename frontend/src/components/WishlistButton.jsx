import PropTypes from 'prop-types'
import Icon from './Icons'
import { useWishlist } from '../utils/wishlist'

const WishlistButton = ({ productId, productName, className = '', withLabel = false }) => {
  const { has, toggle } = useWishlist()
  const saved = has(productId)
  return (
    <button
      type='button'
      className={`wishlist-button ${saved ? 'wishlist-button--saved' : ''} ${className}`.trim()}
      aria-pressed={saved}
      aria-label={withLabel ? undefined : `${saved ? 'Remove' : 'Save'} ${productName} ${saved ? 'from' : 'to'} wishlist`}
      onClick={event => {
        event.preventDefault()
        event.stopPropagation()
        toggle(productId)
      }}
    >
      <Icon name='heart' size={withLabel ? 18 : 19} filled={saved} />
      {withLabel && <span>{saved ? 'Saved to wishlist' : 'Add to wishlist'}</span>}
    </button>
  )
}

WishlistButton.propTypes = {
  productId: PropTypes.string.isRequired,
  productName: PropTypes.string.isRequired,
  className: PropTypes.string,
  withLabel: PropTypes.bool
}

export default WishlistButton
