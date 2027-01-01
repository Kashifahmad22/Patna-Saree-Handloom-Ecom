import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import Icon from './Icons'

const formatDate = value => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

// One customer review, shown the same way on the homepage and on the product page.
const ReviewCard = ({ review, clamp = false }) => (
  <figure className={`review-card ${clamp ? 'review-card--clamp' : ''}`.trim()}>
    <div className='review-card__top'>
      <span className='review-card__stars' role='img' aria-label={`${review.rating} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map(value => (
          <Icon key={value} name='star' size={15} strokeWidth={1.4} filled={value <= review.rating} />
        ))}
      </span>
      {review.verifiedPurchase && <span className='review-card__verified'>Verified purchase</span>}
      {review.enteredByStore && <span className='review-card__source'>Added by our shop for a customer</span>}
    </div>
    {review.title && <h3 className='review-card__title'>{review.title}</h3>}
    <blockquote className='review-card__body'>{review.body}</blockquote>
    {review.images?.length > 0 && (
      <ul className='review-card__photos'>
        {review.images.map((image, index) => (
          <li key={image.url}>
            <a href={image.url} target='_blank' rel='noopener noreferrer' aria-label={`Open customer photo ${index + 1} from ${review.displayName}'s review`}>
              <img src={image.url} alt={`Customer photo ${index + 1} from ${review.displayName}'s review`} loading='lazy' />
            </a>
          </li>
        ))}
      </ul>
    )}
    <figcaption className='review-card__author'>
      <span className='review-card__avatar' aria-hidden='true'>{review.displayName.slice(0, 1).toUpperCase()}</span>
      <span>
        <strong>{review.displayName}</strong>
        <small>
          {formatDate(review.date)}
          {review.product && <> · <Link to={`/product/${review.product.slug || review.product._id}`}>{review.product.name}</Link></>}
        </small>
      </span>
    </figcaption>
  </figure>
)

ReviewCard.propTypes = {
  review: PropTypes.shape({
    rating: PropTypes.number.isRequired,
    title: PropTypes.string,
    body: PropTypes.string,
    displayName: PropTypes.string.isRequired,
    date: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    verifiedPurchase: PropTypes.bool,
    enteredByStore: PropTypes.bool,
    images: PropTypes.arrayOf(PropTypes.shape({ url: PropTypes.string })),
    product: PropTypes.shape({ _id: PropTypes.string, slug: PropTypes.string, name: PropTypes.string })
  }).isRequired,
  clamp: PropTypes.bool
}

export default ReviewCard
