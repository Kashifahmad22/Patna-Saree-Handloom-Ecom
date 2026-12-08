import { useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import axios from 'axios'
import { Link } from 'react-router-dom'
import Icon from './Icons'
import { SectionHeading, ScrollRail } from './ProductRail'

const Stars = ({ rating }) => (
  <span className='review-card__stars' aria-label={`${rating} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map(value => (
      <Icon key={value} name='star' size={15} strokeWidth={1.4} filled={value <= rating} />
    ))}
  </span>
)

Stars.propTypes = { rating: PropTypes.number.isRequired }

const formatDate = value => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
}

// Shows the newest approved customer reviews exactly as moderated. Nothing renders until real reviews exist.
const ReviewsStrip = ({ backendUrl }) => {
  const [reviews, setReviews] = useState([])

  useEffect(() => {
    if (!backendUrl) return undefined
    let cancelled = false
    axios.get(`${backendUrl}/api/review/recent`, { params: { limit: 8 } })
      .then(response => { if (!cancelled && response.data.success) setReviews(response.data.reviews || []) })
      .catch(() => { /* the strip is optional; product pages still show reviews */ })
    return () => { cancelled = true }
  }, [backendUrl])

  if (reviews.length === 0) return null

  return (
    <section className='shop-section' aria-labelledby='home-reviews-heading'>
      <SectionHeading id='home-reviews-heading' title='Reviews &' highlight='Ratings' eyebrow='From our customers' />
      <ScrollRail label='Customer reviews' className='scroll-rail--reviews'>
        {reviews.map(review => (
          <figure key={review._id} className='review-card'>
            <div className='review-card__top'>
              <Stars rating={review.rating} />
              {review.verifiedPurchase && <span className='review-card__verified'>Verified purchase</span>}
            </div>
            {review.title && <p className='review-card__title'>{review.title}</p>}
            <blockquote className='review-card__body'>{review.body}</blockquote>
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
        ))}
      </ScrollRail>
    </section>
  )
}

ReviewsStrip.propTypes = { backendUrl: PropTypes.string }

export default ReviewsStrip
